-- ============================================================
-- Zenvik CRM — Supabase migrations
-- Run in: tacokztxcrzlomgeqfdh Supabase SQL editor
-- ============================================================

-- Products
create table if not exists crm_products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  pricing text,
  demo_video_url text,
  demo_video_name text,
  templates jsonb default '[]',        -- [{label, body}]
  auto_send_rules jsonb default '[]',  -- [{trigger, delay_messages, video}]
  color text default 'purple',
  icon text default 'ti-bolt',
  created_at timestamptz default now()
);

-- Leads / Contacts
create table if not exists crm_leads (
  id uuid primary key default gen_random_uuid(),
  business_name text not null,
  owner_name text,
  phone text,
  city text,
  state text,
  product_id uuid references crm_products(id),
  stage text default 'New' check (stage in ('New','Reached out','Interested','Demo sent','Liked','Owner handling')),
  score integer default 50,
  notes text,
  source text default 'excel_import',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- WhatsApp messages
create table if not exists crm_messages (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references crm_leads(id) on delete cascade,
  direction text check (direction in ('in','out')),
  body text,
  media_url text,
  media_type text,
  sender_type text default 'ai' check (sender_type in ('ai','manual')),
  wa_message_id text,
  timestamp timestamptz default now()
);

-- Notifications
create table if not exists crm_notifications (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references crm_leads(id) on delete cascade,
  type text check (type in ('interested','no_reply','owner_needed','demo_sent')),
  message text,
  read boolean default false,
  created_at timestamptz default now()
);

-- Outreach sessions
create table if not exists crm_outreach_sessions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references crm_products(id),
  status text default 'idle' check (status in ('idle','running','paused','done')),
  total_leads integer default 0,
  sent_count integer default 0,
  interested_count integer default 0,
  started_at timestamptz,
  updated_at timestamptz default now()
);

-- Indexes
create index if not exists idx_leads_stage on crm_leads(stage);
create index if not exists idx_leads_product on crm_leads(product_id);
create index if not exists idx_messages_lead on crm_messages(lead_id);
create index if not exists idx_notifs_read on crm_notifications(read);

-- Auto-update updated_at
create or replace function update_updated_at()
returns trigger as $$
begin new.updated_at = now(); return new; end;
$$ language plpgsql;

create or replace trigger leads_updated_at
  before update on crm_leads
  for each row execute function update_updated_at();

-- Enable realtime
alter publication supabase_realtime add table crm_messages;
alter publication supabase_realtime add table crm_notifications;
alter publication supabase_realtime add table crm_leads;

-- Seed default products
insert into crm_products (name, description, pricing, color, icon, templates, auto_send_rules) values
(
  'GymApp',
  'WhatsApp-native gym management — member tracking, attendance, renewals & broadcasts',
  '₹999/month per gym',
  'purple',
  'ti-barbell',
  '[{"label":"Initial outreach","body":"Hi {name}! I'\''m Sathvika from Zenvik AI. We help gyms automate WhatsApp communication, attendance & billing. Interested to know more?"},{"label":"Follow up","body":"Hey {name}, just checking in! Happy to show you a quick demo of GymApp — takes only 5 minutes. Want me to send it over?"},{"label":"Demo follow-up","body":"Hope you got a chance to watch the demo {name}! Any questions? I'\''m happy to walk you through it on a call."}]',
  '[{"trigger":"reply_received","delay_messages":2,"video":"gymapp_demo"}]'
),
(
  'ClinicBot',
  'Multi-clinic WhatsApp management — appointments, patient follow-up & billing for 5 clinic types',
  '₹1,499/month per clinic',
  'teal',
  'ti-stethoscope',
  '[{"label":"Initial outreach","body":"Hello {name}! Zenvik AI here. ClinicBot helps clinics automate appointment reminders, patient follow-ups & billing via WhatsApp — no app needed for patients."},{"label":"Follow up","body":"Hi {name}! Did you get a chance to review ClinicBot? We'\''re helping clinics in {city} save 3+ hours/day on patient communication. Want a demo?"}]',
  '[{"trigger":"reply_received","delay_messages":2,"video":"clinicbot_demo"}]'
),
(
  'EduSpark',
  'School management — attendance, fee tracking & parent communication via WhatsApp',
  '₹1,299/month per school',
  'blue',
  'ti-school',
  '[{"label":"Initial outreach","body":"Hi {name}! Zenvik AI here. EduSpark helps schools manage attendance, fees & parent communication — all through WhatsApp. Interested?"}]',
  '[{"trigger":"reply_received","delay_messages":2,"video":"eduspark_demo"}]'
)
on conflict do nothing;
