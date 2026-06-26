const express = require('express');
const multer = require('multer');
const supabase = require('../lib/supabase');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 200 * 1024 * 1024 } });

// GET /api/products
router.get('/', async (req, res) => {
  const { data, error } = await supabase
    .from('crm_products')
    .select('*')
    .order('created_at', { ascending: true });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// GET /api/products/:id
router.get('/:id', async (req, res) => {
  const { data, error } = await supabase
    .from('crm_products').select('*').eq('id', req.params.id).single();
  if (error) return res.status(404).json({ error: error.message });
  res.json(data);
});

// POST /api/products
router.post('/', async (req, res) => {
  const { name, description, pricing, color, icon, templates, auto_send_rules } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  const { data, error } = await supabase
    .from('crm_products')
    .insert({ name, description, pricing, color: color || 'purple', icon: icon || 'ti-bolt', templates: templates || [], auto_send_rules: auto_send_rules || [] })
    .select().single();
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

// PATCH /api/products/:id
router.patch('/:id', async (req, res) => {
  const { data, error } = await supabase
    .from('crm_products')
    .update(req.body)
    .eq('id', req.params.id)
    .select().single();
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

// POST /api/products/:id/video — upload demo video to Supabase Storage
router.post('/:id/video', upload.single('video'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No video uploaded' });

    const ext = req.file.originalname.split('.').pop();
    const path = `demos/${req.params.id}/demo_${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(process.env.SUPABASE_STORAGE_BUCKET || 'crm-demos')
      .upload(path, req.file.buffer, { contentType: req.file.mimetype, upsert: true });

    if (uploadError) throw uploadError;

    const { data: urlData } = supabase.storage
      .from(process.env.SUPABASE_STORAGE_BUCKET || 'crm-demos')
      .getPublicUrl(path);

    const { data, error } = await supabase
      .from('crm_products')
      .update({ demo_video_url: urlData.publicUrl, demo_video_name: req.file.originalname })
      .eq('id', req.params.id)
      .select().single();

    if (error) throw error;
    res.json({ url: urlData.publicUrl, product: data });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /api/products/:id
router.delete('/:id', async (req, res) => {
  const { error } = await supabase.from('crm_products').delete().eq('id', req.params.id);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

module.exports = router;
