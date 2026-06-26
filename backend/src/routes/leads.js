const express = require('express');
const multer = require('multer');
const XLSX = require('xlsx');
const supabase = require('../lib/supabase');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// GET /api/leads — list with filters
router.get('/', async (req, res) => {
  try {
    const { search, product_id, city, stage, limit = 100, offset = 0 } = req.query;
    let query = supabase
      .from('crm_leads')
      .select('*, crm_products(name, color, icon)')
      .order('updated_at', { ascending: false })
      .range(Number(offset), Number(offset) + Number(limit) - 1);

    if (search) query = query.ilike('business_name', `%${search}%`);
    if (product_id) query = query.eq('product_id', product_id);
    if (city) query = query.ilike('city', `%${city}%`);
    if (stage) query = query.eq('stage', stage);

    const { data, error, count } = await query;
    if (error) throw error;
    res.json({ data, count });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/leads/:id
router.get('/:id', async (req, res) => {
  const { data, error } = await supabase
    .from('crm_leads')
    .select('*, crm_products(*)')
    .eq('id', req.params.id)
    .single();
  if (error) return res.status(404).json({ error: error.message });
  res.json(data);
});

// PATCH /api/leads/:id — update stage, notes etc.
router.patch('/:id', async (req, res) => {
  const { data, error } = await supabase
    .from('crm_leads')
    .update(req.body)
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

// DELETE /api/leads/:id
router.delete('/:id', async (req, res) => {
  const { error } = await supabase.from('crm_leads').delete().eq('id', req.params.id);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

// POST /api/leads/import — upload Excel file
router.post('/import', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws);

    if (!rows.length) return res.status(400).json({ error: 'Empty sheet' });

    // Flexible column mapping
    const mapped = rows.map(r => ({
      business_name: r['Business Name'] || r['Name'] || r['business_name'] || r['name'] || '',
      owner_name: r['Owner'] || r['Contact'] || r['owner_name'] || '',
      phone: String(r['Phone'] || r['Mobile'] || r['phone'] || r['mobile'] || '').replace(/\D/g, ''),
      city: r['City'] || r['city'] || '',
      state: r['State'] || r['state'] || '',
      product_id: req.body.product_id || null,
      stage: 'New',
      score: 50,
      source: 'excel_import',
    })).filter(r => r.business_name);

    // Upsert by phone to avoid duplicates
    const { data, error } = await supabase
      .from('crm_leads')
      .upsert(mapped, { onConflict: 'phone', ignoreDuplicates: true })
      .select();

    if (error) throw error;
    res.json({ imported: data.length, total_rows: rows.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/leads/stats/pipeline — counts per stage
router.get('/stats/pipeline', async (req, res) => {
  const { data, error } = await supabase
    .from('crm_leads')
    .select('stage');
  if (error) return res.status(500).json({ error: error.message });

  const stages = ['New','Reached out','Interested','Demo sent','Liked','Owner handling'];
  const counts = Object.fromEntries(stages.map(s => [s, 0]));
  data.forEach(r => { if (counts[r.stage] !== undefined) counts[r.stage]++; });
  res.json(counts);
});

module.exports = router;
