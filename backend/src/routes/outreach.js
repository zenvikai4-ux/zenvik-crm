const express = require('express');
const supabase = require('../lib/supabase');
const { sendText, interpolate } = require('../services/whatsapp');

const router = express.Router();

// Safe send delays per tier (ms between messages)
const DELAY_TIERS = {
  safe:       { delay_ms: 300000, daily_limit: 50  },  // 5 min gap, 50/day
  moderate:   { delay_ms: 180000, daily_limit: 100 },  // 3 min gap, 100/day
  established:{ delay_ms: 60000,  daily_limit: 200 },  // 1 min gap, 200/day
};

// POST /api/outreach/start
router.post('/start', async (req, res) => {
  try {
    const {
      product_id,
      stage_filter = 'New',
      tier = 'safe',          // safe | moderate | established
      start_hour = 9,         // only send between start_hour and end_hour
      end_hour = 20,
    } = req.body;

    const { delay_ms, daily_limit } = DELAY_TIERS[tier] || DELAY_TIERS.safe;

    const { data: product } = await supabase
      .from('crm_products').select('*').eq('id', product_id).single();
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const templates = product.templates || [];
    if (!templates.length) return res.status(400).json({ error: 'No templates configured for this product' });

    const { data: leads } = await supabase
      .from('crm_leads')
      .select('*')
      .eq('product_id', product_id)
      .eq('stage', stage_filter)
      .not('phone', 'is', null)
      .neq('phone', '')
      .order('score', { ascending: false }); // highest score first

    if (!leads?.length) return res.status(400).json({ error: 'No leads with phone numbers found for this filter' });

    const { data: session } = await supabase.from('crm_outreach_sessions').insert({
      product_id,
      status: 'running',
      total_leads: leads.length,
      sent_count: 0,
      interested_count: 0,
      delay_ms,
      daily_limit,
      messages_today: 0,
      last_reset_date: new Date().toISOString().split('T')[0],
      started_at: new Date().toISOString(),
    }).select().single();

    res.json({
      session_id: session.id,
      total_leads: leads.length,
      tier,
      delay_between_messages: `${delay_ms / 60000} minutes`,
      daily_limit,
      estimated_days: Math.ceil(leads.length / daily_limit),
      message: `Outreach started. Will send to ${leads.length} leads over ~${Math.ceil(leads.length / daily_limit)} days at ${daily_limit} messages/day.`,
    });

    // Run async
    runOutreach(session.id, leads, product, templates, delay_ms, daily_limit, start_hour, end_hour);

  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function isWithinSendHours(startHour, endHour) {
  const hour = new Date().getHours();
  return hour >= startHour && hour < endHour;
}

async function runOutreach(sessionId, leads, product, templates, delayMs, dailyLimit, startHour, endHour) {
  const firstTemplate = templates[0];
  let sent = 0;
  let today = new Date().toISOString().split('T')[0];
  let todayCount = 0;

  for (const lead of leads) {
    // Check session status
    const { data: session } = await supabase
      .from('crm_outreach_sessions').select('status, messages_today, last_reset_date').eq('id', sessionId).single();
    if (!session || session.status !== 'running') break;

    // Reset daily counter if new day
    const currentDate = new Date().toISOString().split('T')[0];
    if (session.last_reset_date !== currentDate) {
      await supabase.from('crm_outreach_sessions').update({
        messages_today: 0,
        last_reset_date: currentDate,
      }).eq('id', sessionId);
      todayCount = 0;
      today = currentDate;
    } else {
      todayCount = session.messages_today || 0;
    }

    // Check daily limit
    if (todayCount >= dailyLimit) {
      // Wait until tomorrow 9am
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(startHour, 0, 0, 0);
      const waitMs = tomorrow.getTime() - now.getTime();
      console.log(`Daily limit reached. Waiting ${Math.round(waitMs / 3600000)}h until tomorrow.`);
      await sleep(waitMs);
      todayCount = 0;
    }

    // Wait until send hours
    while (!isWithinSendHours(startHour, endHour)) {
      await sleep(60000); // check every minute
      const { data: s } = await supabase
        .from('crm_outreach_sessions').select('status').eq('id', sessionId).single();
      if (!s || s.status !== 'running') return;
    }

    try {
      const body = interpolate(firstTemplate.body, { ...lead, product_name: product.name });

      // Random variation in delay (±20%) to look more human
      const variation = delayMs * 0.2;
      const actualDelay = delayMs + (Math.random() * variation * 2 - variation);

      const waResult = await sendText(lead.phone, body);

      await supabase.from('crm_messages').insert({
        lead_id: lead.id,
        direction: 'out',
        body,
        sender_type: 'ai',
        wa_message_id: waResult?.messages?.[0]?.id,
      });

      await supabase.from('crm_leads').update({ stage: 'Reached out' }).eq('id', lead.id);

      sent++;
      todayCount++;

      await supabase.from('crm_outreach_sessions').update({
        sent_count: sent,
        messages_today: todayCount,
      }).eq('id', sessionId);

      console.log(`Sent ${sent}/${leads.length} | Today: ${todayCount}/${dailyLimit} | To: ${lead.phone}`);

      await sleep(actualDelay);

    } catch (err) {
      console.error(`Failed lead ${lead.id}:`, err.message);
      await sleep(10000); // short wait on error
    }
  }

  await supabase.from('crm_outreach_sessions')
    .update({ status: 'done', updated_at: new Date().toISOString() }).eq('id', sessionId);
}

// PATCH /api/outreach/:sessionId/pause
router.patch('/:sessionId/pause', async (req, res) => {
  await supabase.from('crm_outreach_sessions').update({ status: 'paused' }).eq('id', req.params.sessionId);
  res.json({ ok: true });
});

// PATCH /api/outreach/:sessionId/resume
router.patch('/:sessionId/resume', async (req, res) => {
  await supabase.from('crm_outreach_sessions').update({ status: 'running' }).eq('id', req.params.sessionId);
  res.json({ ok: true });
});

// GET /api/outreach/sessions
router.get('/sessions', async (req, res) => {
  const { data, error } = await supabase
    .from('crm_outreach_sessions')
    .select('*, crm_products(name)')
    .order('started_at', { ascending: false })
    .limit(20);
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

module.exports = router;
