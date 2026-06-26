import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { api } from '../../lib/api';

const NAV = [
  { to: '/contacts', icon: 'ti-users', label: 'Contacts' },
  { to: '/inbox', icon: 'ti-message-circle', label: 'Inbox' },
  { to: '/pipeline', icon: 'ti-layout-kanban', label: 'Pipeline' },
  { to: '/dashboard', icon: 'ti-chart-bar', label: 'Dashboard' },
  { to: '/demos', icon: 'ti-video', label: 'Demos' },
  { to: '/products', icon: 'ti-package', label: 'Products' },
];

const TITLES = {
  '/contacts': 'Contacts',
  '/inbox': 'WhatsApp Inbox',
  '/pipeline': 'Pipeline',
  '/dashboard': 'Dashboard',
  '/demos': 'Demo Videos',
  '/products': 'Products',
};

export default function Layout() {
  const location = useLocation();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    api.get('/api/notifications').then(r => {
      setUnread(r.data.filter(n => !n.read).length);
    }).catch(() => {});
  }, [location.pathname]);

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: '#f8f7ff' }}>
      {/* Sidebar */}
      <div style={{
        width: 60, background: '#fff', borderRight: '0.5px solid #e8e6f8',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        padding: '12px 0', gap: 4, flexShrink: 0,
      }}>
        {/* Logo */}
        <div style={{
          width: 34, height: 34, borderRadius: 10, background: '#534AB7',
          display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 8,
        }}>
          <i className="ti ti-bolt" style={{ color: '#fff', fontSize: 18 }} />
        </div>

        <div style={{ width: '80%', height: '0.5px', background: '#e8e6f8', margin: '4px 0 8px' }} />

        {NAV.map(n => (
          <NavLink key={n.to} to={n.to} title={n.label} style={({ isActive }) => ({
            width: 40, height: 40, borderRadius: 8, border: 'none',
            background: isActive ? '#EEEDFE' : 'transparent',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: isActive ? '#534AB7' : '#888', fontSize: 20,
            textDecoration: 'none', cursor: 'pointer', position: 'relative',
            transition: 'background 0.15s',
          })}>
            <i className={`ti ${n.icon}`} />
            {n.to === '/dashboard' && unread > 0 && (
              <span style={{
                position: 'absolute', top: 6, right: 6, width: 8, height: 8,
                borderRadius: '50%', background: '#E24B4A',
              }} />
            )}
          </NavLink>
        ))}

        <div style={{ flex: 1 }} />
        <button style={{
          width: 40, height: 40, borderRadius: 8, border: 'none',
          background: 'transparent', color: '#888', fontSize: 20, cursor: 'pointer',
        }} title="Settings">
          <i className="ti ti-settings" />
        </button>
      </div>

      {/* Main */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{
          padding: '10px 20px', background: '#fff',
          borderBottom: '0.5px solid #e8e6f8',
          display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 500 }}>
            {TITLES[location.pathname] || 'Zenvik CRM'}
          </h2>
          <div style={{ flex: 1 }} />
          <span style={{ fontSize: 12, color: '#888' }}>Zenvik AI</span>
          <div style={{
            width: 30, height: 30, borderRadius: '50%', background: '#EEEDFE',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 12, fontWeight: 500, color: '#534AB7',
          }}>S</div>
        </div>
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
