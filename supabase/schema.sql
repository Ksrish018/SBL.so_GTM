-- Storyline by SBL.so · Supabase schema (PRD §11). IDs are text because the app issues prefixed ids (cmp_…, ch_…).
-- The app writes a full campaign snapshot to campaign_docs on every change (simple, fast for the demo),
-- plus real click events and tracking links. The normalized tables mirror PRD §11 for reporting and later use.

create table if not exists campaign_docs (id text primary key, doc jsonb not null, updated_at timestamptz default now());
create table if not exists links (code text primary key, campaign_id text, chapter_id text, target_url text, utm jsonb);
create table if not exists events (id bigserial primary key, campaign_id text, chapter_id text, type text, count int default 1,
  simulated boolean not null, at timestamptz default now());

create table if not exists campaigns (id text primary key, title text, goal text, audience text, brand jsonb, voice jsonb,
  status text default 'draft', created_at timestamptz default now());
create table if not exists sources (id bigserial primary key, campaign_id text references campaigns on delete cascade, kind text, filename text, pages int, text text);
create table if not exists angles (id text, campaign_id text, type text, text text, location text, primary key (campaign_id, id));
create table if not exists claims (id text, campaign_id text, text text, quote text, location text, citation text, has_number boolean,
  fictional boolean default false, primary key (campaign_id, id));
create table if not exists channel_plans (campaign_id text, channel text, enabled boolean default true, score numeric, factors jsonb,
  fit_label text, cadence int, reason text, rank int, primary key (campaign_id, channel));
create table if not exists chapters (id text primary key, campaign_id text, channel text, n int, role text, title text, angle_id text,
  scheduled_at text, teases text, hooks jsonb, selected_hook int, variant_b int, body text, cta jsonb, cta_options jsonb,
  suggestions jsonb, checks jsonb, score numeric, score_breakdown jsonb, status text default 'draft', origin_rule text,
  edit_distance int, approved_at timestamptz);
create table if not exists recommendations (id text primary key, campaign_id text, chapter_id text, rule_id text, card_type text,
  title text, reason text, metric text, status text default 'open');
create table if not exists engagers (id text, campaign_id text, chapter_id text, role text, company_type text, action text,
  icp_fit boolean, score numeric, status text default 'new', simulated boolean default true, primary key (campaign_id, id));

-- Server-only access (service role key). Keep RLS on so the anon key can read nothing.
alter table campaign_docs enable row level security;
alter table links enable row level security;
alter table events enable row level security;
alter table campaigns enable row level security;
alter table sources enable row level security;
alter table angles enable row level security;
alter table claims enable row level security;
alter table channel_plans enable row level security;
alter table chapters enable row level security;
alter table recommendations enable row level security;
alter table engagers enable row level security;

-- Newer Supabase projects don't auto-grant table access to API roles. Grant the server-side service role only.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
