const axios = require('axios');

const BASE = 'https://graph.facebook.com/v18.0';
const PHONE_ID = () => process.env.META_PHONE_NUMBER_ID;
const TOKEN = () => process.env.META_ACCESS_TOKEN;

const headers = () => ({
  Authorization: `Bearer ${TOKEN()}`,
  'Content-Type': 'application/json',
});

async function sendText(to, body) {
  const res = await axios.post(`${BASE}/${PHONE_ID()}/messages`, {
    messaging_product: 'whatsapp',
    to,
    type: 'text',
    text: { body },
  }, { headers: headers() });
  return res.data;
}

async function sendVideo(to, videoUrl, caption = '') {
  const res = await axios.post(`${BASE}/${PHONE_ID()}/messages`, {
    messaging_product: 'whatsapp',
    to,
    type: 'video',
    video: { link: videoUrl, caption },
  }, { headers: headers() });
  return res.data;
}

async function sendTemplate(to, templateName, langCode = 'en', components = []) {
  const res = await axios.post(`${BASE}/${PHONE_ID()}/messages`, {
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: { name: templateName, language: { code: langCode }, components },
  }, { headers: headers() });
  return res.data;
}

// Interpolate template body with lead data
function interpolate(template, lead) {
  return template
    .replace(/{name}/g, lead.business_name || lead.owner_name || 'there')
    .replace(/{city}/g, lead.city || 'your city')
    .replace(/{product}/g, lead.product_name || '');
}

module.exports = { sendText, sendVideo, sendTemplate, interpolate };
