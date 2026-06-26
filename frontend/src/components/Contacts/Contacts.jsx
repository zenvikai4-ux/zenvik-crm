import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../lib/api';

const STAGES = ['New','Reached out','Interested','Demo sent','Liked','Owner handling'];
const STAGE_COLORS = {
  'New': { bg: '#F1EFE8', color: '#5F5E5A' },
  'Reached out': { bg: '#E6F1FB', color: '#185FA5' },
  'Interested': { bg: '#EAF3DE', color: '#3B6D11' },
  'Demo sent': { bg: '#FAEEDA', color: '#854F0B' },
  'Liked': { bg: '#EEEDFE', color: '#534AB7' },
  'Owner handling': { bg: '#FCEBEB', color: '#A32D2D' },
};

const Badge = ({ label, style = {} }) => {
  const c = STAGE_COLORS[label] || { bg: '#F1EFE8', color: '#5F5E5A' };
  return (
    <span style={{
      fontSize: 11, padding: '2px 8px', borderRadius: 999,
      fontWeight: 500, background: c.bg, color: c.color, ...style,
    }}>{label}</span>
  );
};

export default function Contacts() {
  const [leads, setLeads] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ product_id: '', city: '', stage: '' });
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const fileRef = useRef();

  useEffect(() => { fetchLeads(); fetchProducts(); }, []);
  useEffect(() => { fetchLeads(); }, [search, filters]);

  async function fetchLeads() {
    setLoading(true);
    try {
      const params = { search, ...filters };
      Object.keys(params).forEach(k => !params[k] && delete params[k]);
      const r = await api.get('/api/leads', { params });
      setLeads(r.data.data || []);
    } catch { setLeads([]); }
    setLoading(false);
  }

  async function fetchProducts() {
    try {
      const r = await api.get('/api/products');
      setProducts(r.data || []);
    } catch {}
  }

  async function handleImport(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    const form = new FormData();
    form.append('file', file);
    try {
      const r = await api.post('/api/leads/import', form);
      setImportResult(r.data);
      fetchLeads();
    } catch (err) {
      setImportResult({ error: err.response?.data?.error || 'Import failed' });
    }
    setImporting(false);
    e.target.value = '';
  }

  async function updateStage(id, stage) {
    await api.patch(`/api/leads/${id}`, { stage });
    setLeads(leads.map(l => l.id === id ? { ...l, stage } : l));
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Toolbar */}
      <div style={{
        display: 'flex', gap: 8, padding: '10px 16px',
        borderBottom: '0.5px solid #e8e6f8', background: '#fff',
        flexShrink: 0, flexWrap: 'wrap', alignItems: 'center',
      }}>
        <input
          type="text" placeholder="Search business or city..."
          value={search} onChange={e => setSearch(e.target.value)}
          style={{ border: '0.5px solid #ddd', borderRadius: 8, padding: '6px 10px', fontSize: 13, width: 210 }}
        />
        <select value={filters.product_id} onChange={e => setFilters(f => ({ ...f, product_id: e.target.value }))}
          style={{ border: '0.5px solid #ddd', borderRadius: 8, padding: '6px 10px', fontSize: 13 }}>
          <option value="">All products</option>
          {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select value={filters.stage} onChange={e => setFilters(f => ({ ...f, stage: e.target.value }))}
          style={{ border: '0.5px solid #ddd', borderRadius: 8, padding: '6px 10px', fontSize: 13 }}>
          <option value="">All stages</option>
          {STAGES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 12, color: '#888' }}>{leads.length} leads</span>
        <input type="file" accept=".xlsx,.xls,.csv" ref={fileRef} onChange={handleImport} style={{ display: 'none' }} />
        <button
          onClick={() => fileRef.current.click()}
          disabled={importing}
          style={{
            background: '#534AB7', color: '#fff', border: 'none', borderRadius: 8,
            padding: '6px 14px', fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
          }}>
          <i className="ti ti-upload" style={{ fontSize: 15 }} />
          {importing ? 'Importing...' : 'Import Excel'}
        </button>
      </div>

      {importResult && (
        <div style={{
          margin: '10px 16px 0', padding: '10px 14px', borderRadius: 8, fontSize: 13,
          background: importResult.error ? '#FCEBEB' : '#EAF3DE',
          color: importResult.error ? '#A32D2D' : '#3B6D11',
          border: `0.5px solid ${importResult.error ? '#F7C1C1' : '#C0DD97'}`,
        }}>
          {importResult.error
            ? `Import failed: ${importResult.error}`
            : `✓ Imported ${importResult.imported} leads from ${importResult.total_rows} rows`}
        </div>
      )}

      {/* Upload zone (shown when no leads) */}
      {!loading && leads.length === 0 && (
        <div
          onClick={() => fileRef.current.click()}
          style={{
            margin: 16, border: '1.5px dashed #c7c4e8', borderRadius: 12,
            padding: 32, textAlign: 'center', color: '#888', cursor: 'pointer',
            background: '#faf9ff', display: 'flex', alignItems: 'center',
            justifyContent: 'center', gap: 12, fontSize: 14,
          }}>
          <i className="ti ti-file-spreadsheet" style={{ fontSize: 28, color: '#534AB7' }} />
          <span>Drop your Excel sheet here or <strong style={{ color: '#534AB7' }}>browse</strong> to upload leads</span>
        </div>
      )}

      {/* Table */}
      {leads.length > 0 && (
        <div style={{ flex: 1, overflowY: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#faf9ff' }}>
                {['Business','Product','City','Stage','Score','Last updated',''].map(h => (
                  <th key={h} style={{
                    textAlign: 'left', padding: '8px 16px', fontWeight: 500,
                    color: '#888', borderBottom: '0.5px solid #e8e6f8', fontSize: 12,
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {leads.map(l => (
                <tr key={l.id} style={{ borderBottom: '0.5px solid #f0eef8' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#faf9ff'}
                  onMouseLeave={e => e.currentTarget.style.background = ''}>
                  <td style={{ padding: '10px 16px' }}>
                    <div style={{ fontWeight: 500 }}>{l.business_name}</div>
                    {l.owner_name && <div style={{ fontSize: 12, color: '#888' }}>{l.owner_name}</div>}
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    {l.crm_products?.name && <Badge label={l.crm_products.name} />}
                  </td>
                  <td style={{ padding: '10px 16px', color: '#666' }}>{l.city}</td>
                  <td style={{ padding: '10px 16px' }}>
                    <select
                      value={l.stage}
                      onChange={e => updateStage(l.id, e.target.value)}
                      style={{
                        border: 'none', background: STAGE_COLORS[l.stage]?.bg || '#F1EFE8',
                        color: STAGE_COLORS[l.stage]?.color || '#5F5E5A',
                        borderRadius: 999, padding: '2px 8px', fontSize: 11,
                        fontWeight: 500, cursor: 'pointer',
                      }}>
                      {STAGES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <span style={{ fontWeight: 500, color: l.score >= 80 ? '#3B6D11' : l.score >= 60 ? '#854F0B' : '#888' }}>
                      {l.score}
                    </span>
                  </td>
                  <td style={{ padding: '10px 16px', fontSize: 12, color: '#888' }}>
                    {new Date(l.updated_at).toLocaleDateString()}
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <button style={{
                      border: '0.5px solid #e8e6f8', borderRadius: 8, padding: '4px 10px',
                      background: '#fff', fontSize: 12, cursor: 'pointer', color: '#534AB7',
                    }}>
                      <i className="ti ti-message-circle" style={{ fontSize: 14 }} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
