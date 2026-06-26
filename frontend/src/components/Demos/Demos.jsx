import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../lib/api';

const PRODUCT_COLORS = { purple: '#534AB7', teal: '#0F6E56', blue: '#185FA5', green: '#3B6D11', amber: '#854F0B', red: '#A32D2D' };
const PRODUCT_BG = { purple: '#EEEDFE', teal: '#E1F5EE', blue: '#E6F1FB', green: '#EAF3DE', amber: '#FAEEDA', red: '#FCEBEB' };

export default function Demos() {
  const [products, setProducts] = useState([]);
  const [uploading, setUploading] = useState({});
  const fileRefs = useRef({});

  useEffect(() => { fetchProducts(); }, []);

  async function fetchProducts() {
    const r = await api.get('/api/products');
    setProducts(r.data || []);
  }

  async function uploadVideo(productId, file) {
    setUploading(u => ({ ...u, [productId]: true }));
    const form = new FormData();
    form.append('video', file);
    try {
      await api.post(`/api/products/${productId}/video`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      fetchProducts();
    } catch (e) {
      alert(e.response?.data?.error || 'Upload failed');
    }
    setUploading(u => ({ ...u, [productId]: false }));
  }

  return (
    <div style={{ flex: 1, overflowY: 'auto' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 14, padding: 16 }}>
        {products.map(p => {
          const bg = PRODUCT_BG[p.color] || '#EEEDFE';
          const color = PRODUCT_COLORS[p.color] || '#534AB7';
          const rules = p.auto_send_rules || [];
          return (
            <div key={p.id} style={{ background: '#fff', border: '0.5px solid #e8e6f8', borderRadius: 12, overflow: 'hidden' }}>
              {/* Thumbnail */}
              <div style={{ height: 110, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className={`ti ${p.icon || 'ti-bolt'}`} style={{ fontSize: 36, color }} />
              </div>
              <div style={{ padding: 14 }}>
                <div style={{ fontWeight: 500, fontSize: 14, marginBottom: 4 }}>{p.name}</div>
                <div style={{ fontSize: 12, color: '#888', marginBottom: 12 }}>{p.description}</div>

                {/* Video status */}
                {p.demo_video_url ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#3B6D11', marginBottom: 10 }}>
                    <i className="ti ti-circle-check" />
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.demo_video_name || 'Demo video uploaded'}
                    </span>
                    <a href={p.demo_video_url} target="_blank" rel="noreferrer" style={{ color: '#534AB7', fontSize: 11 }}>
                      Preview
                    </a>
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: '#aaa', marginBottom: 10, fontStyle: 'italic' }}>No demo video yet</div>
                )}

                {/* Upload */}
                <input
                  type="file" accept="video/*"
                  ref={el => fileRefs.current[p.id] = el}
                  onChange={e => { const f = e.target.files?.[0]; if (f) uploadVideo(p.id, f); e.target.value = ''; }}
                  style={{ display: 'none' }}
                />
                <div
                  onClick={() => fileRefs.current[p.id]?.click()}
                  style={{
                    border: '1.5px dashed #c7c4e8', borderRadius: 8, padding: '8px 0',
                    textAlign: 'center', fontSize: 12, color: '#888', cursor: 'pointer',
                    marginBottom: 12,
                  }}>
                  <i className={`ti ${uploading[p.id] ? 'ti-loader' : p.demo_video_url ? 'ti-replace' : 'ti-upload'}`}
                    style={{ marginRight: 6 }} />
                  {uploading[p.id] ? 'Uploading...' : p.demo_video_url ? 'Replace video' : 'Upload demo video'}
                </div>

                {/* Auto-send rules */}
                {rules.length > 0 && (
                  <div>
                    <div style={{ fontSize: 11, color: '#888', fontWeight: 500, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Auto-send rules
                    </div>
                    {rules.map((r, i) => (
                      <div key={i} style={{
                        display: 'flex', alignItems: 'center', gap: 8, fontSize: 12,
                        padding: '6px 10px', background: '#faf9ff', borderRadius: 8, marginBottom: 4,
                      }}>
                        <i className="ti ti-bolt" style={{ color, fontSize: 14 }} />
                        <span style={{ flex: 1 }}>Send after {r.delay_messages} reply{r.delay_messages > 1 ? 's' : ''}</span>
                        <span style={{
                          fontSize: 10, background: '#EAF3DE', color: '#3B6D11',
                          padding: '1px 7px', borderRadius: 999, fontWeight: 500,
                        }}>{p.demo_video_url ? 'Active' : 'No video'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
