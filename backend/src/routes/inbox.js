const express = require('express');
const supabase = require('../lib/supabase');
const { sendText, sendVideo } = require('../services/whatsapp');

const router = express.Router();

// GET /api/inbox — all leads that have at least one message
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('crm_leads')
      .select(`
        id, business_name, city, stage, phone,
        crm_products(name, color, icon),
        crm_messages(id, body, direction, sender_type, timestamp)
      `)
      .order('updated_at', { ascending: false });

    if (error) throw error;

    // Only leads with messages, sorted by latest message
    const withMessages = data
      .filter(l => l.crm_messages?.length > 0)
      .map(l => {
        const msgs = [...l.crm_messages].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        const lastMsg = msgs[0];
        const hasManual = msgs.some(m => m.sender_type === 'manual');
        const hasAI = msgs.some(m => m.sender_type === 'ai');
        const chatType = hasManual && hasAI ? 'mixed' : hasManual ? 'manual' : 'ai';
        return { ...l, last_message: lastMsg, chat_type: chatType, crm_messages: msgs };
      })
      .sort((a, b) => new Date(b.last_message.timestamp) - new Date(a.last_message.timestamp));

    res.json(withMessages);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/inbox/:leadId/messages
router.get('/:leadId/messages', async (req, res) => {
  const { data, error } = await supabase
    .from('crm_messages')
    .select('*')
    .eq('lead_id', req.params.leadId)
    .order('timestamp', { ascending: true });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// POST /api/inbox/:leadId/send — manual message from owner
router.post('/:leadId/send', async (req, res) => {
  try {
    const { body, media_url, media_type } = req.body;
    const { data: lead } = await supabase
      .from('crm_leads').select('phone').eq('id', req.params.leadId).single();

    if (!lead?.phone) return res.status(400).json({ error: 'Lead has no phone number' });

    let waResult;
    if (media_url && media_type === 'video') {
      waResult = await sendVideo(lead.phone, media_url, body);
    } else {
      waResult = await sendText(lead.phone, body);
    }

    const { data: msg, error } = await supabase.from('crm_messages').insert({
      lead_id: req.params.leadId,
      direction: 'out',
      body,
      media_url,
      media_type,
      sender_type: 'manual',
      wa_message_id: waResult?.messages?.[0]?.id,
    }).select().single();

    if (error) throw error;
    res.json(msg);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
