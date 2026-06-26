const express = require('express');
const supabase = require('../lib/supabase');
const { sendText, sendVideo, interpolate } = require('../services/whatsapp');
const { detectInterest } = require('../services/interest');

const router = express.Router();

// Webhook verification (Meta)
router.get('/', (req, res) => {
  const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query;
  if (mode === 'subscribe' && token === process.env.META_WEBHOOK_VERIFY_TOKEN) {
    return res.send(challenge);
  }
  res.sendStatus(403);
});

// Incoming messages
router.post('/', async (req, res) => {
  res.sendStatus(200); // Respond immediately to Meta

  try {
    const entry = req.body?.entry?.[0];
    const changes = entry?.changes?.[0]?.value;
    const messages = changes?.messages;
    if (!messages?.length) return;

    for (const msg of messages) {
      const from = msg.from; // phone number
      const body = msg.text?.body || msg.caption || '';
      const msgType = msg.type;

      // Find lead by phone
      const { data: lead } = await supabase
        .from('crm_leads')
        .select('*, crm_products(*)')
        .eq('phone', from)
        .single();

      if (!lead) continue;

      // Save incoming message
      await supabase.from('crm_messages').insert({
        lead_id: lead.id,
        direction: 'in',
        body,
        sender_type: 'ai', // tracked as AI-managed convo until owner takes over
        wa_message_id: msg.id,
      });

      // Detect interest
      const { interested, negative } = detectInterest(body);

      if (negative) {
        await supabase.from('crm_leads').update({ stage: 'New' }).eq('id', lead.id);
        continue;
      }

      if (interested && lead.stage !== 'Interested' && lead.stage !== 'Liked' && lead.stage !== 'Owner handling') {
        // Move to Interested
        await supabase.from('crm_leads').update({ stage: 'Interested' }).eq('id', lead.id);

        // Create notification
        await supabase.from('crm_notifications').insert({
          lead_id: lead.id,
          type: 'interested',
          message: `${lead.business_name} (${lead.city}) is interested in ${lead.crm_products?.name || 'your product'}`,
        });

        // Notify owner on WhatsApp
        if (process.env.OWNER_PHONE) {
          await sendText(
            process.env.OWNER_PHONE,
            `🔔 *Zenvik CRM Alert*\n\n*${lead.business_name}* (${lead.city}) just replied with interest!\n\nProduct: ${lead.crm_products?.name}\nPhone: ${from}\nMessage: "${body}"\n\n_Open CRM to take over the chat_`
          );
        }

        // Check auto-send rules — send demo video if configured
        const rules = lead.crm_products?.auto_send_rules || [];
        for (const rule of rules) {
          if (rule.trigger === 'reply_received') {
            // Count messages exchanged
            const { count } = await supabase
              .from('crm_messages')
              .select('*', { count: 'exact', head: true })
              .eq('lead_id', lead.id)
              .eq('direction', 'in');

            if (count >= (rule.delay_messages || 1) && lead.crm_products?.demo_video_url) {
              await sendVideo(
                from,
                lead.crm_products.demo_video_url,
                `Here's our ${lead.crm_products.name} demo! 🎥 Let me know if you'd like a personalised walkthrough.`
              );
              await supabase.from('crm_leads').update({ stage: 'Demo sent' }).eq('id', lead.id);
              await supabase.from('crm_messages').insert({
                lead_id: lead.id,
                direction: 'out',
                body: `[Demo video sent: ${lead.crm_products.name}]`,
                media_url: lead.crm_products.demo_video_url,
                media_type: 'video',
                sender_type: 'ai',
              });
            }
          }
        }

        // Send follow-up text if templates available
        const templates = lead.crm_products?.templates || [];
        if (templates.length > 1) {
          const followUp = templates.find(t => t.label?.toLowerCase().includes('follow')) || templates[1];
          if (followUp) {
            setTimeout(async () => {
              const msg = interpolate(followUp.body, lead);
              await sendText(from, msg);
              await supabase.from('crm_messages').insert({
                lead_id: lead.id, direction: 'out', body: msg, sender_type: 'ai',
              });
            }, 5000);
          }
        }
      }
    }
  } catch (err) {
    console.error('Webhook error:', err.message);
  }
});

module.exports = router;
