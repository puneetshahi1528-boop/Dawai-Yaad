-- ============================================================
-- Dawai Yaad — Supabase-compatible SQL Schema
-- ============================================================
-- Uses: uuid (via gen_random_uuid()), timestamptz, text/boolean
-- Enable RLS on every table after creation.
-- ============================================================

-- Enable the pgcrypto extension for gen_random_uuid() (Supabase enables this by default)
create extension if not exists "pgcrypto";

-- ============================================================
-- 1. elder — the primary user (elderly person)
-- ============================================================
create table elder (
  id          uuid primary key default gen_random_uuid(),
  full_name   text not null,
  date_of_birth date,
  gender      text,                          -- 'male', 'female', 'other'
  phone       text,
  email       text,
  language    text default 'en',
  timezone    text default 'Asia/Kolkata',
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- RLS: elders can read/update their own row; family members via family_member FK

-- ============================================================
-- 2. family_member — relatives / caregivers linked to an elder
-- ============================================================
create table family_member (
  id          uuid primary key default gen_random_uuid(),
  elder_id    uuid not null references elder(id) on delete cascade,
  full_name   text not null,
  relation    text,                          -- e.g. 'son', 'daughter', 'spouse'
  phone       text,
  email       text,
  is_primary  boolean not null default false,
  auth_uid    uuid,                          -- Supabase Auth uid for login
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index idx_family_member_elder on family_member(elder_id);

-- RLS: family members can read their own elder's data

-- ============================================================
-- 3. medicine — catalogue of medicines an elder takes
-- ============================================================
create table medicine (
  id              uuid primary key default gen_random_uuid(),
  elder_id        uuid not null references elder(id) on delete cascade,
  name            text not null,
  generic_name    text,
  dosage          text,                      -- e.g. '500 mg'
  form            text default 'tablet',     -- tablet, capsule, syrup, injection
  instructions    text,                      -- e.g. 'take after food'
  frequency       text,                      -- e.g. 'twice daily', 'every 8 hours'
  schedule_times  text[],                    -- array of HH:MM strings: {'08:00','20:00'}
  start_date      date,
  end_date        date,                      -- null = ongoing
  is_active       boolean not null default true,
  prescribed_by   text,
  image_url       text,                      -- photo of the medicine / prescription
  notes           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index idx_medicine_elder on medicine(elder_id);

-- RLS: scoped to elder_id via family_member or elder auth

-- ============================================================
-- 4. dose_event — tracks each scheduled or taken dose
-- ============================================================
create table dose_event (
  id              uuid primary key default gen_random_uuid(),
  medicine_id     uuid not null references medicine(id) on delete cascade,
  elder_id        uuid not null references elder(id) on delete cascade,
  scheduled_at    timestamptz not null,
  taken_at        timestamptz,               -- null = not yet taken
  status          text not null default 'pending',  -- pending, taken, skipped, missed
  confirmed_by    text,                      -- 'elder', 'family', 'auto'
  notes           text,
  created_at      timestamptz not null default now()
);

create index idx_dose_event_elder     on dose_event(elder_id);
create index idx_dose_event_medicine  on dose_event(medicine_id);
create index idx_dose_event_scheduled on dose_event(scheduled_at);

-- RLS: scoped to elder_id

-- ============================================================
-- 5. interaction — drug-drug or drug-food interaction warnings
-- ============================================================
create table interaction (
  id              uuid primary key default gen_random_uuid(),
  medicine_a_id   uuid not null references medicine(id) on delete cascade,
  medicine_b_id   uuid references medicine(id) on delete cascade,  -- null when food/condition
  interaction_type text not null default 'drug-drug',  -- drug-drug, drug-food, drug-condition
  severity        text not null default 'moderate',    -- mild, moderate, severe
  description     text not null,
  recommendation  text,
  source          text,                      -- e.g. 'Gemini AI', 'DrugBank'
  created_at      timestamptz not null default now()
);

create index idx_interaction_a on interaction(medicine_a_id);
create index idx_interaction_b on interaction(medicine_b_id);

-- RLS: readable by elder & their family members

-- ============================================================
-- 6. alert — real-time alerts / reminders sent to users
-- ============================================================
create table alert (
  id              uuid primary key default gen_random_uuid(),
  elder_id        uuid not null references elder(id) on delete cascade,
  alert_rule_id   uuid,                      -- FK added after alert_rule is created
  type            text not null,             -- 'reminder', 'missed_dose', 'interaction', 'refill', 'custom'
  title           text not null,
  body            text,
  severity        text not null default 'info',  -- info, warning, critical
  channel         text not null default 'push',  -- push, sms, whatsapp, call, in_app
  status          text not null default 'pending',  -- pending, sent, delivered, read, failed
  sent_at         timestamptz,
  read_at         timestamptz,
  metadata        jsonb default '{}',        -- flexible payload (dose_event_id, etc.)
  created_at      timestamptz not null default now()
);

create index idx_alert_elder  on alert(elder_id);
create index idx_alert_status on alert(status);

-- RLS: scoped to elder_id

-- ============================================================
-- 7. alert_rule — configurable rules that trigger alerts
-- ============================================================
create table alert_rule (
  id              uuid primary key default gen_random_uuid(),
  elder_id        uuid not null references elder(id) on delete cascade,
  name            text not null,
  type            text not null,             -- 'missed_dose', 'refill', 'interaction', 'custom'
  is_enabled      boolean not null default true,
  config          jsonb not null default '{}',  -- rule-specific params (grace_minutes, threshold…)
  notify_elder    boolean not null default true,
  notify_family   boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index idx_alert_rule_elder on alert_rule(elder_id);

-- Now add the FK from alert → alert_rule
alter table alert
  add constraint fk_alert_rule
  foreign key (alert_rule_id) references alert_rule(id) on delete set null;

-- RLS: scoped to elder_id

-- ============================================================
-- 8. privacy_setting — per-elder privacy / consent preferences
-- ============================================================
create table privacy_setting (
  id                    uuid primary key default gen_random_uuid(),
  elder_id              uuid not null references elder(id) on delete cascade,
  share_with_family     boolean not null default true,
  share_with_doctor     boolean not null default false,
  allow_ai_analysis     boolean not null default true,
  allow_sms_reminders   boolean not null default true,
  allow_call_reminders  boolean not null default false,
  data_retention_days   int default 365,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint uq_privacy_elder unique (elder_id)
);

-- RLS: only the elder or their primary family member can read/update

-- ============================================================
-- 9. notification_log — audit trail of every notification sent
-- ============================================================
create table notification_log (
  id              uuid primary key default gen_random_uuid(),
  alert_id        uuid references alert(id) on delete set null,
  elder_id        uuid not null references elder(id) on delete cascade,
  recipient_type  text not null,             -- 'elder', 'family_member'
  recipient_id    uuid,                      -- family_member.id or elder.id
  channel         text not null,             -- push, sms, whatsapp, call, in_app
  provider        text,                      -- 'twilio', 'fcm', 'supabase_realtime'
  status          text not null default 'queued',  -- queued, sent, delivered, failed
  error_message   text,
  payload         jsonb default '{}',
  sent_at         timestamptz,
  delivered_at    timestamptz,
  created_at      timestamptz not null default now()
);

create index idx_notif_log_elder on notification_log(elder_id);
create index idx_notif_log_alert on notification_log(alert_id);

-- RLS: scoped to elder_id

-- ============================================================
-- Row Level Security — enable on all tables
-- ============================================================
-- Uncomment and customise policies once Supabase Auth is wired up.
--
-- alter table elder             enable row level security;
-- alter table family_member     enable row level security;
-- alter table medicine          enable row level security;
-- alter table dose_event        enable row level security;
-- alter table interaction       enable row level security;
-- alter table alert             enable row level security;
-- alter table alert_rule        enable row level security;
-- alter table privacy_setting   enable row level security;
-- alter table notification_log  enable row level security;
--
-- Example policy (elder reads own row):
-- create policy "Elders read own data"
--   on elder for select
--   using (auth.uid() = id);
--
-- Example policy (family member reads their elder):
-- create policy "Family reads elder data"
--   on elder for select
--   using (
--     id in (
--       select elder_id from family_member
--       where auth_uid = auth.uid()
--     )
--   );

-- ============================================================
-- Updated-at trigger (auto-set updated_at on UPDATE)
-- ============================================================
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_elder_updated_at
  before update on elder for each row execute function set_updated_at();

create trigger trg_family_member_updated_at
  before update on family_member for each row execute function set_updated_at();

create trigger trg_medicine_updated_at
  before update on medicine for each row execute function set_updated_at();

create trigger trg_alert_rule_updated_at
  before update on alert_rule for each row execute function set_updated_at();

create trigger trg_privacy_setting_updated_at
  before update on privacy_setting for each row execute function set_updated_at();
