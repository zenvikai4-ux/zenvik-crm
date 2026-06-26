import React, { useState, useEffect } from 'react';
import { api, supabase } from '../../lib/api';

export default function Dashboard() {
  const [stats, setStats] = useState({});
  const [notifs, setNotifs] = useState([]);
  const [products, setProducts] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState('');
  const [selectedTier, setSelectedTier] = useState('safe');
  const [launching, setLaunching] = useState(false);

  useEffect(() => { fetchAll(); }, []);

  // Real-time notifications
  useEffect(() => {
    const ch = supabase.channel('notifs')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'crm_notifications' }, () => fetchAll())
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, []);

  async function fetchAll() {
    const [statsR, notifsR, productsR, sessionsR] = await Promise.allSettled([
      api.get('/api/leads/stats/pipeline'),
      api.get('/api/notifications'),
      api.get('/api/products'),
      api.get('/api/outreach/sessions'),
    ]);
    if (statsR.status === 'fulfilled') setStats(statsR.value.data);
    if (notifsR.status === 'fulfilled') setNotifs(notifsR.value.data || []);
    if (productsR.status === 'fulfilled') setProducts(productsR.value.data || []);
    if (sessionsR.status === 'fulfilled') setSessions(sessionsR.value.data || []);
  }

  async function markRead(id) {
    await api.patch(`/api/notifications/${id}/read`);
    setNotifs(notifs.map(n => n.id === id ? { ...n, read: true } : n));
  }

  async function startOutreach() {
    if (!selectedProduct) return alert('Select a product first');
    setLaunching(true);
    try {
      const r = await api.post('/api/outreach/start', { product_id: selectedProduct, tier: selectedTier });
      alert(`Outreach started! ${r.data.total_leads} leads queued.`);
      fetchAll();
    } catch (e) {
      alert(e.response?.data?.error || 'Failed to start outreach');
    }
    setLaunching(false);
  }

  async function pauseSession(id) {
    await api.patch(`/api/outreach/${id}/pause`);
    fetchAll();
  }

  const totalLeads = Object.values(stats).reduce((a, b) => a + b, 0);
  const unreadNotifs = notifs.filter(n => !n.read);

  const METRIC_CARDS = [
    { label: 'Total leads', val: totalLeads, color: '#534AB7' },
    { label: 'Reached out', val: stats['Reached out'] || 0, color: '#185FA5' },
    { label: 'Interested', val: (stats['Interested'] || 0) + (stats['Liked'] || 0), color: '#3B6D11' },
    { label: 'Owner handling', val: stats['Owner handling'] || 0, color: '#A32D2D' },
  ];

  const NOTIF_ICONS = {
    interested: { icon: 'ti-star', bg: '#EEEDFE', color: '#534AB7' },
    no_reply: { icon: 'ti-bell', bg: '#FAEEDA', color: '#854F0B' },
    owner_needed: { icon: 'ti-user', bg: '#FCEBEB', color: '#A32D2D' },
    demo_sent: { icon: 'ti-video', bg: '#EAF3DE', color: '#3B6D11' },
  };

  return (
    <div style={{ flex: 1, overflowY: 'auto', paddingBottom: 24 }}>
      {/* Metric cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, padding: '16px 16px 0' }}>
        {METRIC_CARDS.map(m => (
          <div key={m.label} style={{ background: '#f0eef8', borderRadius: 10, padding: 14 }}>
            <div style={{ fontSize: 12, color: '#888', marginBottom: 6 }}>{m.label}</div>
            <div style={{ fontSize: 26, fontWeight: 500, color: m.color }}>{m.val}</div>
          </div>
        ))}
      </div>

      {/* Outreach controls */}
      <div style={{ padding: '16px 16px 0' }}>
        <div style={{ fontSize: 13, fontWeight: 500, color: '#888', marginBottom: 10 }}>Outreach controls</div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <select value={selectedProduct} onChange={e => setSelectedProduct(e.target.value)}
            style={{ border: '0.5px solid #ddd', borderRadius: 8, padding: '7px 12px', fontSize: 13 }}>
            <option value="">Select product...</option>
            {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select value={selectedTier} onChange={e => setSelectedTier(e.target.value)}
            style={{ border: '0.5px solid #ddd', borderRadius: 8, padding: '7px 12px', fontSize: 13 }}>
            <option value="safe">🐢 Safe — 50/day, 5 min gap</option>
            <option value="moderate">🚶 Moderate — 100/day, 3 min gap</option>
            <option value="established">🏃 Established — 200/day, 1 min gap</option>
          </select>
          <button onClick={startOutreach} disabled={launching}
            style={{
              background: '#534AB7', color: '#fff', border: 'none', borderRadius: 8,
              padding: '7px 16px', fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
            }}>
            <i className="ti ti-player-play" style={{ fontSize: 15 }} />
            {launching ? 'Starting...' : 'Start AI outreach'}
          </button>
          <button style={{
            border: '0.5px solid #ddd', borderRadius: 8, padding: '7px 16px',
            fontSize: 13, cursor: 'pointer', background: '#fff', display: 'flex', alignItems: 'center', gap: 6,
          }}>
            <i className="ti ti-file-export" style={{ fontSize: 15 }} /> Export report
          </button>
        </div>

        {/* Active sessions */}
        {sessions.filter(s => s.status === 'running' || s.status === 'paused').map(s => (
          <div key={s.id} style={{
            marginTop: 10, background: '#fff', border: '0.5px solid #e8e6f8', borderRadius: 10,
            padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 12, fontSize: 13,
          }}>
            <i className={`ti ${s.status === 'running' ? 'ti-player-play' : 'ti-player-pause'}`}
              style={{ color: s.status === 'running' ? '#3B6D11' : '#854F0B', fontSize: 16 }} />
            <span style={{ fontWeight: 500 }}>{s.crm_products?.name}</span>
            <span style={{ color: '#888' }}>{s.sent_count} / {s.total_leads} sent</span>
            <div style={{ flex: 1, background: '#f0eef8', borderRadius: 999, height: 4 }}>
              <div style={{
                width: `${s.total_leads ? Math.round((s.sent_count / s.total_leads) * 100) : 0}%`,
                height: '100%', background: '#534AB7', borderRadius: 999,
              }} />
            </div>
            <span style={{ color: '#888', fontSize: 12 }}>
              {s.total_leads ? Math.round((s.sent_count / s.total_leads) * 100) : 0}%
            </span>
            {s.status === 'running' && (
              <button onClick={() => pauseSession(s.id)}
                style={{ border: '0.5px solid #ddd', borderRadius: 6, padding: '3px 10px', fontSize: 12, cursor: 'pointer' }}>
                Pause
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Notifications */}
      <div style={{ padding: '16px 16px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <span style={{ fontSize: 13, fontWeight: 500, color: '#888' }}>Notifications</span>
          {unreadNotifs.length > 0 && (
            <span style={{ fontSize: 11, background: '#FCEBEB', color: '#A32D2D', padding: '1px 7px', borderRadius: 999, fontWeight: 500 }}>
              {unreadNotifs.length} new
            </span>
          )}
          {unreadNotifs.length > 0 && (
            <button onClick={() => api.patch('/api/notifications/read-all').then(fetchAll)}
              style={{ marginLeft: 'auto', fontSize: 12, border: 'none', background: 'none', color: '#534AB7', cursor: 'pointer' }}>
              Mark all read
            </button>
          )}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {notifs.slice(0, 15).map(n => {
            const ic = NOTIF_ICONS[n.type] || NOTIF_ICONS.interested;
            return (
              <div key={n.id} style={{
                background: n.read ? '#fff' : '#faf9ff',
                border: `0.5px solid ${n.read ? '#e8e6f8' : '#c7c4e8'}`,
                borderRadius: 10, padding: '10px 14px',
                display: 'flex', alignItems: 'center', gap: 12,
              }}>
                <div style={{
                  width: 34, height: 34, borderRadius: '50%',
                  background: ic.bg, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 16, color: ic.color, flexShrink: 0,
                }}>
                  <i className={`ti ${ic.icon}`} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: n.read ? 400 : 500 }}>{n.message}</div>
                  <div style={{ fontSize: 11, color: '#aaa', marginTop: 2 }}>
                    {new Date(n.created_at).toLocaleString()}
                  </div>
                </div>
                {!n.read && (
                  <button onClick={() => markRead(n.id)}
                    style={{ border: '0.5px solid #ddd', borderRadius: 6, padding: '3px 10px', fontSize: 12, cursor: 'pointer', flexShrink: 0 }}>
                    Mark read
                  </button>
                )}
              </div>
            );
          })}
          {notifs.length === 0 && (
            <div style={{ padding: 24, textAlign: 'center', color: '#aaa', fontSize: 13 }}>
              No notifications yet — start an outreach to see activity here
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
