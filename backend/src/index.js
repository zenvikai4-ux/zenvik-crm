require('dotenv').config();
const express = require('express');
const cors = require('cors');

const leadsRouter = require('./routes/leads');
const productsRouter = require('./routes/products');
const inboxRouter = require('./routes/inbox');
const outreachRouter = require('./routes/outreach');
const webhookRouter = require('./routes/webhook');
const notificationsRouter = require('./routes/notifications');

const app = express();

app.use(cors({ origin: '*' }));
app.use(express.json());

app.get('/health', (_, res) => res.json({ ok: true, service: 'zenvik-crm' }));

app.use('/api/leads', leadsRouter);
app.use('/api/products', productsRouter);
app.use('/api/inbox', inboxRouter);
app.use('/api/outreach', outreachRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/webhook', webhookRouter);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Zenvik CRM backend running on :${PORT}`));
