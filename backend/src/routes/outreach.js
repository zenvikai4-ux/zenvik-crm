const express = require('express');
const supabase = require('../lib/supabase');
const { sendText, sendVideo, interpolate } = require('../services/whatsapp');

const router = express.Router();

// Active sessions in memory (persisted to DB)
const activeSessions = new Map();

// POST /api/outreach/start
router.post('/start', async (req, res) => {
  try {
    const { product_id, stage_filter = 'New', delay_ms = 3000 } = req.body;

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
      .not('phone', 'is', null);

    if (!leads?.length) return res.status(400).json({ error: 'No leads found for this filter' });

    // Create session record
    const { data: session } = await supabase.from('crm_outreach_sessions').insert({
      product_id,
      status: 'running',
      total_leads: leads.length,
      sent_count: 0,
      started_at: new Date().toISOString(),
    }).select().single();

    res.json({ session_id: session.id, total_leads: leads.length, message: 'Outreach started' });

    // Run async outreach
    runOutreach(session.id, leads, product, templates, delay_ms);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

async function runOutreach(sessionId, leads, product, templates, delayMs) {
  const firstTemplate = templates[0];
  let sent = 0;

  for (const lead of leads) {
    // Check if session was paused/stopped
    const { data: session } = await supabase
      .from('crm_outreach_sessions').select('status').eq('id', sessionId).single();
    if (session?.status !== 'running') break;

    try {
      const body = interpolate(firstTemplate.body, { ...lead, product_name: product.name });
      const waResult = await sendText(lead.phone, body);

      await supabase.from('crm_messages').insert({
        lead_id: lead.id,
        direction: 'out',
        body,
        sender_type: 'ai',
        wa_message_id: waResult?.messages?.[0]?.id,
      });

      await supabase.from('crm_leads')
        .update({ stage: 'Reached out' })
        .eq('id', lead.id);

      sent++;
      await supabase.from('crm_outreach_sessions')
        .update({ sent_count: sent }).eq('id', sessionId);

    } catch (err) {
      console.error(`Failed to message lead ${lead.id}:`, err.message);
    }

    await new Promise(r => setTimeout(r, delayMs));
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
