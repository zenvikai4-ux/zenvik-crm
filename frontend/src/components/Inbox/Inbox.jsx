import React, { useState, useEffect, useRef } from 'react';
import { api, supabase } from '../../lib/api';

const STAGE_COLORS = {
  'New': { bg: '#F1EFE8', color: '#5F5E5A' },
  'Reached out': { bg: '#E6F1FB', color: '#185FA5' },
  'Interested': { bg: '#EAF3DE', color: '#3B6D11' },
  'Demo sent': { bg: '#FAEEDA', color: '#854F0B' },
  'Liked': { bg: '#EEEDFE', color: '#534AB7' },
  'Owner handling': { bg: '#FCEBEB', color: '#A32D2D' },
};

function timeAgo(ts) {
  const diff = Date.now() - new Date(ts).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function initials(name) {
  return name?.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
}

const AV_COLORS = ['#EEEDFE:#534AB7','#E1F5EE:#0F6E56','#E6F1FB:#185FA5','#FAEEDA:#854F0B','#EAF3DE:#3B6D11'];
function avColor(i) { const [bg, c] = AV_COLORS[i % AV_COLORS.length].split(':'); return { bg, c }; }

export default function Inbox() {
  const [chats, setChats] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [filterType, setFilterType] = useState('all');
  const [search, setSearch] = useState('');
  const messagesEndRef = useRef();

  useEffect(() => { fetchChats(); }, []);
  useEffect(() => { if (selected) fetchMessages(selected.id); }, [selected]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  // Real-time subscription
  useEffect(() => {
    const channel = supabase.channel('inbox-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'crm_messages' }, payload => {
        if (selected && payload.new.lead_id === selected.id) {
          setMessages(prev => [...prev, payload.new]);
        }
        fetchChats();
      }).subscribe();
    return () => supabase.removeChannel(channel);
  }, [selected]);

  async function fetchChats() {
    try {
      const r = await api.get('/api/inbox');
      setChats(r.data || []);
    } catch {}
  }

  async function fetchMessages(leadId) {
    try {
      const r = await api.get(`/api/inbox/${leadId}/messages`);
      setMessages(r.data || []);
    } catch {}
  }

  async function sendMessage() {
    if (!input.trim() || !selected) return;
    setSending(true);
    try {
      await api.post(`/api/inbox/${selected.id}/send`, { body: input });
      setInput('');
      fetchMessages(selected.id);
    } catch {}
    setSending(false);
  }

  const filteredChats = chats.filter(c => {
    if (filterType === 'ai' && c.chat_type !== 'ai') return false;
    if (filterType === 'manual' && c.chat_type !== 'manual') return false;
    if (filterType === 'interested' && c.stage !== 'Interested') return false;
    if (search && !c.business_name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
      {/* Chat list */}
      <div style={{ width: 260, borderRight: '0.5px solid #e8e6f8', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
        <div style={{ padding: '10px 12px', borderBottom: '0.5px solid #e8e6f8', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input
            type="text" placeholder="Search..." value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ border: '0.5px solid #ddd', borderRadius: 8, padding: '6px 10px', fontSize: 13, width: '100%' }}
          />
          <div style={{ display: 'flex', gap: 4 }}>
            {[['all','All'],['ai','AI'],['manual','Manual'],['interested','⭐']].map(([v, l]) => (
              <button key={v} onClick={() => setFilterType(v)}
                style={{
                  flex: 1, border: '0.5px solid #e8e6f8', borderRadius: 6, padding: '3px 0',
                  fontSize: 11, cursor: 'pointer', fontWeight: 500,
                  background: filterType === v ? '#534AB7' : '#fff',
                  color: filterType === v ? '#fff' : '#888',
                }}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {filteredChats.map((c, i) => {
            const av = avColor(i);
            return (
              <div key={c.id}
                onClick={() => setSelected(c)}
                style={{
                  padding: '10px 12px', borderBottom: '0.5px solid #f0eef8', cursor: 'pointer',
                  background: selected?.id === c.id ? '#faf9ff' : '#fff',
                  borderLeft: selected?.id === c.id ? '3px solid #534AB7' : '3px solid transparent',
                }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <div style={{
                    width: 30, height: 30, borderRadius: '50%', background: av.bg,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 11, fontWeight: 500, color: av.c, flexShrink: 0,
                  }}>{initials(c.business_name)}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 500, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {c.business_name}
                    </div>
                    <div style={{ fontSize: 11, color: '#888' }}>{c.city} · {c.crm_products?.name}</div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3, flexShrink: 0 }}>
                    <span style={{ fontSize: 10, color: '#aaa' }}>{timeAgo(c.last_message?.timestamp)}</span>
                    <span style={{
                      fontSize: 10, padding: '1px 6px', borderRadius: 999, fontWeight: 500,
                      background: c.chat_type === 'ai' ? '#EEEDFE' : c.chat_type === 'manual' ? '#E6F1FB' : '#EAF3DE',
                      color: c.chat_type === 'ai' ? '#534AB7' : c.chat_type === 'manual' ? '#185FA5' : '#3B6D11',
                    }}>{c.chat_type === 'mixed' ? 'Mixed' : c.chat_type === 'ai' ? 'AI' : 'Manual'}</span>
                  </div>
                </div>
                <div style={{ fontSize: 12, color: '#888', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', paddingLeft: 38 }}>
                  {c.last_message?.body}
                </div>
              </div>
            );
          })}
          {filteredChats.length === 0 && (
            <div style={{ padding: 24, textAlign: 'center', color: '#aaa', fontSize: 13 }}>No chats yet</div>
          )}
        </div>
      </div>

      {/* Chat window */}
      {selected ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {/* Header */}
          <div style={{
            padding: '10px 16px', borderBottom: '0.5px solid #e8e6f8', background: '#fff',
            display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0,
          }}>
            <div style={{
              width: 34, height: 34, borderRadius: '50%', background: '#EEEDFE',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 12, fontWeight: 500, color: '#534AB7',
            }}>{initials(selected.business_name)}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 500, fontSize: 14 }}>{selected.business_name}</div>
              <div style={{ fontSize: 12, color: '#888', display: 'flex', alignItems: 'center', gap: 6 }}>
                {selected.city} · {selected.crm_products?.name}
                <span style={{
                  fontSize: 10, padding: '1px 7px', borderRadius: 999, fontWeight: 500,
                  background: STAGE_COLORS[selected.stage]?.bg || '#F1EFE8',
                  color: STAGE_COLORS[selected.stage]?.color || '#5F5E5A',
                }}>{selected.stage}</span>
              </div>
            </div>
            <span style={{
              fontSize: 11, padding: '3px 10px', borderRadius: 999, fontWeight: 500,
              background: selected.chat_type === 'ai' ? '#EEEDFE' : '#E6F1FB',
              color: selected.chat_type === 'ai' ? '#534AB7' : '#185FA5',
            }}>{selected.chat_type === 'ai' ? 'AI chat' : selected.chat_type === 'manual' ? 'Manual' : 'Mixed'}</span>
            <button style={{
              background: '#534AB7', color: '#fff', border: 'none', borderRadius: 8,
              padding: '6px 12px', fontSize: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
            }}>
              <i className="ti ti-pencil" style={{ fontSize: 14 }} /> Take over
            </button>
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 10, background: '#faf9ff' }}>
            {messages.map(m => (
              <div key={m.id}>
                <div style={{
                  maxWidth: '72%', padding: '9px 13px', borderRadius: 12, fontSize: 13, lineHeight: 1.5,
                  alignSelf: m.direction === 'out' ? 'flex-end' : 'flex-start',
                  background: m.direction === 'out' ? '#EEEDFE' : '#fff',
                  color: m.direction === 'out' ? '#26215C' : '#1a1a2e',
                  border: m.direction === 'in' ? '0.5px solid #e8e6f8' : 'none',
                  marginLeft: m.direction === 'out' ? 'auto' : 0,
                  borderBottomRightRadius: m.direction === 'out' ? 4 : 12,
                  borderBottomLeftRadius: m.direction === 'in' ? 4 : 12,
                }}>{m.body}</div>
                <div style={{
                  fontSize: 10, color: '#aaa', marginTop: 3,
                  textAlign: m.direction === 'out' ? 'right' : 'left',
                }}>
                  {m.sender_type === 'ai' ? '🤖 AI' : '👤 You'} · {timeAgo(m.timestamp)}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div style={{
            padding: '10px 14px', borderTop: '0.5px solid #e8e6f8', background: '#fff',
            display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0,
          }}>
            <i className="ti ti-paperclip" style={{ color: '#888', fontSize: 18, cursor: 'pointer' }} />
            <input
              type="text" placeholder="Type a message to jump in manually..."
              value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && sendMessage()}
              style={{ flex: 1, border: '0.5px solid #ddd', borderRadius: 8, padding: '7px 12px', fontSize: 13 }}
            />
            <button
              onClick={sendMessage} disabled={sending || !input.trim()}
              style={{
                background: '#534AB7', color: '#fff', border: 'none', borderRadius: 8,
                padding: '7px 14px', cursor: 'pointer', fontSize: 14,
              }}>
              <i className="ti ti-send" />
            </button>
          </div>
        </div>
      ) : (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#aaa', flexDirection: 'column', gap: 10 }}>
          <i className="ti ti-message-circle" style={{ fontSize: 40, color: '#c7c4e8' }} />
          <span style={{ fontSize: 14 }}>Select a chat to view the conversation</span>
        </div>
      )}
    </div>
  );
}
