import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';

const COLORS = ['purple','teal','blue','green','amber','red'];
const ICONS = ['ti-bolt','ti-barbell','ti-stethoscope','ti-school','ti-building','ti-home','ti-heart','ti-star','ti-package'];
const COLOR_MAP = { purple:'#534AB7', teal:'#0F6E56', blue:'#185FA5', green:'#3B6D11', amber:'#854F0B', red:'#A32D2D' };
const BG_MAP = { purple:'#EEEDFE', teal:'#E1F5EE', blue:'#E6F1FB', green:'#EAF3DE', amber:'#FAEEDA', red:'#FCEBEB' };

const EMPTY_FORM = {
  name: '', description: '', pricing: '', color: 'purple', icon: 'ti-bolt',
  templates: [{ label: 'Initial outreach', body: '' }],
  auto_send_rules: [{ trigger: 'reply_received', delay_messages: 2, video: '' }],
};

export default function Products() {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => { fetchProducts(); }, []);

  async function fetchProducts() {
    const r = await api.get('/api/products');
    setProducts(r.data || []);
  }

  function openNew() { setForm(EMPTY_FORM); setEditing(null); setShowForm(true); }
  function openEdit(p) {
    setForm({
      name: p.name, description: p.description || '', pricing: p.pricing || '',
      color: p.color || 'purple', icon: p.icon || 'ti-bolt',
      templates: p.templates?.length ? p.templates : [{ label: 'Initial outreach', body: '' }],
      auto_send_rules: p.auto_send_rules?.length ? p.auto_send_rules : [{ trigger: 'reply_received', delay_messages: 2, video: '' }],
    });
    setEditing(p.id);
    setShowForm(true);
  }

  async function save() {
    if (!form.name.trim()) return alert('Product name is required');
    setSaving(true);
    try {
      if (editing) {
        await api.patch(`/api/products/${editing}`, form);
      } else {
        await api.post('/api/products', form);
      }
      fetchProducts();
      setShowForm(false);
    } catch (e) {
      alert(e.response?.data?.error || 'Save failed');
    }
    setSaving(false);
  }

  async function deleteProduct(id) {
    if (!confirm('Delete this product? Leads linked to it will not be deleted.')) return;
    await api.delete(`/api/products/${id}`);
    fetchProducts();
  }

  function updateTemplate(i, key, val) {
    const t = [...form.templates];
    t[i] = { ...t[i], [key]: val };
    setForm(f => ({ ...f, templates: t }));
  }

  function addTemplate() { setForm(f => ({ ...f, templates: [...f.templates, { label: '', body: '' }] })); }
  function removeTemplate(i) { setForm(f => ({ ...f, templates: f.templates.filter((_, j) => j !== i) })); }

  const inputStyle = {
    border: '0.5px solid #ddd', borderRadius: 8, padding: '7px 10px',
    fontSize: 13, width: '100%', marginBottom: 10,
  };
  const labelStyle = { fontSize: 12, color: '#888', marginBottom: 4, display: 'block', fontWeight: 500 };

  return (
    <div style={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
      {/* Product list */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
          <button onClick={openNew} style={{
            background: '#534AB7', color: '#fff', border: 'none', borderRadius: 8,
            padding: '8px 16px', fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
          }}>
            <i className="ti ti-plus" style={{ fontSize: 15 }} /> Add product
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: 14 }}>
          {products.map(p => (
            <div key={p.id} style={{ background: '#fff', border: '0.5px solid #e8e6f8', borderRadius: 12, overflow: 'hidden' }}>
              <div style={{ height: 80, background: BG_MAP[p.color] || '#EEEDFE', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className={`ti ${p.icon}`} style={{ fontSize: 32, color: COLOR_MAP[p.color] || '#534AB7' }} />
              </div>
              <div style={{ padding: '12px 14px' }}>
                <div style={{ fontWeight: 500, fontSize: 14, marginBottom: 4 }}>{p.name}</div>
                <div style={{ fontSize: 12, color: '#888', marginBottom: 8 }}>{p.description}</div>
                {p.pricing && (
                  <div style={{ fontSize: 12, color: COLOR_MAP[p.color] || '#534AB7', fontWeight: 500, marginBottom: 10 }}>
                    {p.pricing}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 6 }}>
                  <div style={{ fontSize: 11, color: '#888', background: '#f0eef8', padding: '2px 8px', borderRadius: 999 }}>
                    {p.templates?.length || 0} templates
                  </div>
                  <div style={{ fontSize: 11, color: '#888', background: '#f0eef8', padding: '2px 8px', borderRadius: 999 }}>
                    {p.auto_send_rules?.length || 0} rules
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                  <button onClick={() => openEdit(p)} style={{
                    flex: 1, border: '0.5px solid #ddd', borderRadius: 8,
                    padding: '5px 0', fontSize: 12, cursor: 'pointer', background: '#fff',
                  }}>
                    <i className="ti ti-pencil" style={{ marginRight: 4 }} /> Edit
                  </button>
                  <button onClick={() => deleteProduct(p.id)} style={{
                    border: '0.5px solid #FCEBEB', borderRadius: 8,
                    padding: '5px 10px', fontSize: 12, cursor: 'pointer', background: '#FCEBEB', color: '#A32D2D',
                  }}>
                    <i className="ti ti-trash" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Side form */}
      {showForm && (
        <div style={{
          width: 360, borderLeft: '0.5px solid #e8e6f8', background: '#fff',
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}>
          <div style={{ padding: '12px 16px', borderBottom: '0.5px solid #e8e6f8', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontWeight: 500, fontSize: 14, flex: 1 }}>{editing ? 'Edit product' : 'Add product'}</span>
            <button onClick={() => setShowForm(false)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 18, color: '#888' }}>
              <i className="ti ti-x" />
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
            <label style={labelStyle}>Product name *</label>
            <input style={inputStyle} placeholder="e.g. GymApp" value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />

            <label style={labelStyle}>Description</label>
            <textarea style={{ ...inputStyle, resize: 'vertical', minHeight: 60 }}
              placeholder="What does this product do?"
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />

            <label style={labelStyle}>Pricing</label>
            <input style={inputStyle} placeholder="e.g. ₹999/month per gym" value={form.pricing}
              onChange={e => setForm(f => ({ ...f, pricing: e.target.value }))} />

            {/* Color picker */}
            <label style={labelStyle}>Color</label>
            <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              {COLORS.map(c => (
                <div key={c} onClick={() => setForm(f => ({ ...f, color: c }))}
                  style={{
                    width: 28, height: 28, borderRadius: '50%', background: COLOR_MAP[c],
                    cursor: 'pointer', border: form.color === c ? '3px solid #1a1a2e' : '3px solid transparent',
                  }} />
              ))}
            </div>

            {/* Icon picker */}
            <label style={labelStyle}>Icon</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
              {ICONS.map(ic => (
                <div key={ic} onClick={() => setForm(f => ({ ...f, icon: ic }))}
                  style={{
                    width: 34, height: 34, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: form.icon === ic ? BG_MAP[form.color] || '#EEEDFE' : '#f5f5f5',
                    color: form.icon === ic ? COLOR_MAP[form.color] || '#534AB7' : '#888',
                    border: `0.5px solid ${form.icon === ic ? COLOR_MAP[form.color] || '#534AB7' : '#e8e6f8'}`,
                    cursor: 'pointer', fontSize: 18,
                  }}>
                  <i className={`ti ${ic}`} />
                </div>
              ))}
            </div>

            {/* Message templates */}
            <div style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ ...labelStyle, marginBottom: 0, flex: 1 }}>WhatsApp message templates</span>
                <button onClick={addTemplate} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#534AB7', fontSize: 12 }}>
                  + Add
                </button>
              </div>
              {form.templates.map((t, i) => (
                <div key={i} style={{ background: '#faf9ff', border: '0.5px solid #e8e6f8', borderRadius: 8, padding: 10, marginBottom: 8 }}>
                  <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
                    <input style={{ ...inputStyle, marginBottom: 0, flex: 1 }}
                      placeholder="Template name (e.g. Initial outreach)"
                      value={t.label} onChange={e => updateTemplate(i, 'label', e.target.value)} />
                    {form.templates.length > 1 && (
                      <button onClick={() => removeTemplate(i)}
                        style={{ border: '0.5px solid #FCEBEB', borderRadius: 8, padding: '4px 8px', background: '#FCEBEB', color: '#A32D2D', cursor: 'pointer' }}>
                        <i className="ti ti-trash" style={{ fontSize: 13 }} />
                      </button>
                    )}
                  </div>
                  <textarea
                    style={{ ...inputStyle, marginBottom: 0, resize: 'vertical', minHeight: 70, fontSize: 12 }}
                    placeholder="Message body. Use {name}, {city}, {product} as variables."
                    value={t.body} onChange={e => updateTemplate(i, 'body', e.target.value)} />
                  <div style={{ fontSize: 10, color: '#aaa', marginTop: 4 }}>Variables: {'{name}'} {'{city}'} {'{product}'}</div>
                </div>
              ))}
            </div>

            {/* Auto-send rules */}
            <div>
              <label style={labelStyle}>Auto-send demo rule</label>
              {form.auto_send_rules.map((r, i) => (
                <div key={i} style={{ background: '#faf9ff', border: '0.5px solid #e8e6f8', borderRadius: 8, padding: 10, marginBottom: 8 }}>
                  <label style={{ ...labelStyle, marginBottom: 4 }}>Send demo video after how many replies?</label>
                  <input type="number" min={1} max={10} style={{ ...inputStyle, marginBottom: 0, width: 80 }}
                    value={r.delay_messages}
                    onChange={e => {
                      const rules = [...form.auto_send_rules];
                      rules[i] = { ...rules[i], delay_messages: Number(e.target.value) };
                      setForm(f => ({ ...f, auto_send_rules: rules }));
                    }} />
                  <div style={{ fontSize: 11, color: '#888', marginTop: 6 }}>
                    The demo video set in the Demos screen will be sent automatically.
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ padding: '12px 16px', borderTop: '0.5px solid #e8e6f8', display: 'flex', gap: 8 }}>
            <button onClick={() => setShowForm(false)}
              style={{ flex: 1, border: '0.5px solid #ddd', borderRadius: 8, padding: '8px 0', fontSize: 13, cursor: 'pointer', background: '#fff' }}>
              Cancel
            </button>
            <button onClick={save} disabled={saving}
              style={{ flex: 2, background: '#534AB7', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 0', fontSize: 13, cursor: 'pointer', fontWeight: 500 }}>
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Create product'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
