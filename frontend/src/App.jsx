import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout/Layout';
import Contacts from './components/Contacts/Contacts';
import Inbox from './components/Inbox/Inbox';
import Pipeline from './components/Pipeline/Pipeline';
import Dashboard from './components/Dashboard/Dashboard';
import Demos from './components/Demos/Demos';
import Products from './components/Products/Products';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/contacts" replace />} />
          <Route path="contacts" element={<Contacts />} />
          <Route path="inbox" element={<Inbox />} />
          <Route path="pipeline" element={<Pipeline />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="demos" element={<Demos />} />
          <Route path="products" element={<Products />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
