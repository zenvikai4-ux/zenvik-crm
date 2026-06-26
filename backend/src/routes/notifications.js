const express = require('express');
const supabase = require('../lib/supabase');
const router = express.Router();

router.get('/', async (req, res) => {
  const { data, error } = await supabase
    .from('crm_notifications')
    .select('*, crm_leads(business_name, city, crm_products(name))')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

router.patch('/:id/read', async (req, res) => {
  await supabase.from('crm_notifications').update({ read: true }).eq('id', req.params.id);
  res.json({ ok: true });
});

router.patch('/read-all', async (req, res) => {
  await supabase.from('crm_notifications').update({ read: true }).eq('read', false);
  res.json({ ok: true });
});

module.exports = router;
