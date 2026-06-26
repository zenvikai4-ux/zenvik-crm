import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';

const STAGES = ['New','Reached out','Interested','Demo sent','Liked','Owner handling'];
const STAGE_COLORS = {
  'New': '#5F5E5A', 'Reached out': '#185FA5', 'Interested': '#3B6D11',
  'Demo sent': '#854F0B', 'Liked': '#534AB7', 'Owner handling': '#A32D2D',
};

export default function Pipeline() {
  const [leads, setLeads] = useState([]);
  const [products, setProducts] = useState([]);
  const [filterProduct, setFilterProduct] = useState('');

  useEffect(() => {
    api.get('/api/leads', { params: { limit: 500 } }).then(r => setLeads(r.data.data || []));
    api.get('/api/products').then(r => setProducts(r.data || []));
  }, []);

  async function moveStage(leadId, newStage) {
    await api.patch(`/api/leads/${leadId}`, { stage: newStage });
    setLeads(leads.map(l => l.id === leadId ? { ...l, stage: newStage } : l));
  }

  const filtered = filterProduct ? leads.filter(l => l.product_id === filterProduct) : leads;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div style={{
        display: 'flex', gap: 8, padding: '10px 16px', borderBottom: '0.5px solid #e8e6f8',
        background: '#fff', flexShrink: 0, alignItems: 'center',
      }}>
        <select value={filterProduct} onChange={e => setFilterProduct(e.target.value)}
          style={{ border: '0.5px solid #ddd', borderRadius: 8, padding: '6px 10px', fontSize: 13 }}>
          <option value="">All products</option>
          {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 12, color: '#888' }}>{filtered.length} leads</span>
      </div>

      <div style={{ flex: 1, overflowX: 'auto', overflowY: 'hidden' }}>
        <div style={{ display: 'flex', gap: 12, padding: 16, height: '100%', minWidth: 'max-content' }}>
          {STAGES.map(stage => {
            const stageLeads = filtered.filter(l => l.stage === stage);
            return (
              <div key={stage} style={{ width: 190, display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span style={{ fontSize: 12, fontWeight: 500, color: '#888', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {stage}
                  </span>
                  <span style={{
                    fontSize: 11, color: '#888', background: '#f0eef8',
                    padding: '1px 8px', borderRadius: 999,
                  }}>{stageLeads.length}</span>
                </div>
                <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {stageLeads.map(l => (
                    <div key={l.id} style={{
                      background: '#fff', border: '0.5px solid #e8e6f8', borderRadius: 10,
                      padding: '10px 12px', cursor: 'pointer',
                      borderLeft: `3px solid ${STAGE_COLORS[stage]}`,
                    }}>
                      <div style={{ fontWeight: 500, fontSize: 13, marginBottom: 3 }}>{l.business_name}</div>
                      <div style={{ fontSize: 11, color: '#888', marginBottom: 8 }}>{l.city}</div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        {l.crm_products?.name && (
                          <span style={{ fontSize: 11, color: '#534AB7', background: '#EEEDFE', padding: '1px 7px', borderRadius: 999 }}>
                            {l.crm_products.name}
                          </span>
                        )}
                        <span style={{ fontSize: 11, fontWeight: 500, color: l.score >= 80 ? '#3B6D11' : '#888', marginLeft: 'auto' }}>
                          {l.score}
                        </span>
                      </div>
                      {/* Quick move */}
                      <select
                        value={l.stage}
                        onChange={e => moveStage(l.id, e.target.value)}
                        onClick={e => e.stopPropagation()}
                        style={{
                          marginTop: 8, width: '100%', border: '0.5px solid #e8e6f8',
                          borderRadius: 6, padding: '3px 6px', fontSize: 11, color: '#888', cursor: 'pointer',
                        }}>
                        {STAGES.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  ))}
                  {stageLeads.length === 0 && (
                    <div style={{
                      border: '1.5px dashed #e8e6f8', borderRadius: 10, padding: '20px 10px',
                      textAlign: 'center', color: '#ccc', fontSize: 12,
                    }}>Empty</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
