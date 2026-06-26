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

// GET /api/leads/stats/pipeline — counts per stage
router.get('/stats/pipeline', async (req, res) => {
  const { data, error } = await supabase.from('crm_leads').select('stage');
  if (error) return res.status(500).json({ error: error.message });
  const stages = ['New','Reached out','Interested','Demo sent','Liked','Owner handling'];
  const counts = Object.fromEntries(stages.map(s => [s, 0]));
  data.forEach(r => { if (counts[r.stage] !== undefined) counts[r.stage]++; });
  res.json(counts);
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

// PATCH /api/leads/:id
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

    // Fetch all products to build name -> id map
    const { data: products } = await supabase.from('crm_products').select('id, name');
    const productMap = {};
    (products || []).forEach(p => {
      productMap[p.name.toLowerCase().trim()] = p.id;
    });

    const mapped = rows.map(r => {
      // Resolve product by name from column
      const productName = String(r['Product'] || r['product'] || '').toLowerCase().trim();
      const resolvedProductId = productMap[productName] || req.body.product_id || null;

      // Clean score
      const rawScore = r['Score'] || r['score'];
      const score = rawScore && !isNaN(Number(rawScore))
        ? Math.min(100, Math.max(0, Math.round(Number(rawScore))))
        : 50;

      // Clean stage
      const stageMap = {
        'new': 'New', 'reached out': 'Reached out', 'interested': 'Interested',
        'demo sent': 'Demo sent', 'liked': 'Liked', 'owner handling': 'Owner handling',
      };
      const rawStage = String(r['Stage'] || r['stage'] || 'New').toLowerCase().trim();
      const stage = stageMap[rawStage] || 'New';

      // Clean phone
      const rawPhone = String(r['Phone'] || r['Mobile'] || r['phone'] || r['mobile'] || '');
      const phone = rawPhone.replace(/\D/g, '').slice(-10);

      return {
        business_name: String(r['Business Name'] || r['Name'] || r['business_name'] || r['name'] || '').trim(),
        owner_name: String(r['Owner'] || r['Contact'] || r['owner_name'] || '').trim(),
        phone: phone || null,
        city: String(r['City'] || r['city'] || '').trim(),
        state: String(r['State'] || r['state'] || '').trim(),
        product_id: resolvedProductId,
        stage,
        score,
        source: 'excel_import',
      };
    }).filter(r => r.business_name);

    // Insert in batches of 500
    let totalImported = 0;
    for (let i = 0; i < mapped.length; i += 500) {
      const batch = mapped.slice(i, i + 500);
      const { data, error } = await supabase
        .from('crm_leads')
        .upsert(batch, { onConflict: 'phone', ignoreDuplicates: false })
        .select();
      if (error) throw error;
      totalImported += data.length;
    }

    res.json({ imported: totalImported, total_rows: rows.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
