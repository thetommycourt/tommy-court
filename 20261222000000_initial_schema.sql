-- Tommy Court database schema reconstructed from the project's Supabase
-- column, constraint, and index exports (December 2026).
-- Apply only to a NEW/EMPTY Supabase project. Do not run against the live
-- production database: this file creates tables and is not an upgrade script.

create extension if not exists pgcrypto;

create table public.cases (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null default ''::text,
  category text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '21 minutes'),
  status text not null default 'open'::text,
  verdict_choice text,
  verdict_quote text,
  closed_at timestamptz,
  submitter_key_hash text,
  tommy_verdict text,
  tommy_reason text,
  constraint cases_21_minute_window check (expires_at = created_at + interval '21 minutes'),
  constraint cases_body_check check (char_length(body) <= 700),
  constraint cases_category_check check (category = any (array[
    'Double standard', 'Overrated or underrated', 'Unpopular opinion',
    'Everyday hypocrisy', 'Meme court'
  ]::text[])),
  constraint cases_status_check check (status = any (array['open', 'closed', 'hidden']::text[])),
  constraint cases_submitter_key_hash_check check (
    submitter_key_hash is null or submitter_key_hash ~ '^[a-f0-9]{64}$'
  ),
  constraint cases_title_check check (char_length(title) between 5 and 110)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  body text not null,
  visitor_key_hash text not null,
  created_at timestamptz not null default now(),
  status text not null default 'visible'::text,
  constraint comments_body_check check (char_length(body) between 1 and 240),
  constraint comments_status_check check (status = any (array['visible', 'hidden', 'flagged']::text[])),
  constraint comments_visitor_key_hash_check check (visitor_key_hash ~ '^[a-f0-9]{64}$')
);

create table public.court_aliases (
  visitor_key_hash text primary key,
  alias text not null,
  created_at timestamptz not null default now(),
  constraint court_aliases_alias_key unique (alias)
);

create table public.votes (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  voter_key_hash text not null,
  choice text not null,
  created_at timestamptz not null default now(),
  constraint one_vote_per_case_identity unique (case_id, voter_key_hash),
  constraint votes_choice_check check (char_length(choice) between 1 and 60),
  constraint votes_voter_key_hash_check check (voter_key_hash ~ '^[a-f0-9]{64}$')
);

create index cases_feed_idx on public.cases using btree (created_at desc);
create index comments_case_idx on public.comments using btree (case_id, created_at);
create index court_aliases_alias_idx on public.court_aliases using btree (alias);
create index votes_case_idx on public.votes using btree (case_id);

-- The application accesses these tables through the server-side Edge Function.
-- Enable RLS and remove direct client-role table access. The Edge Function's
-- server-side service key bypasses RLS; never place it in frontend code.
alter table public.cases enable row level security;
alter table public.votes enable row level security;
alter table public.comments enable row level security;
alter table public.court_aliases enable row level security;

revoke all on table public.cases, public.votes, public.comments, public.court_aliases
  from anon, authenticated;
grant all on table public.cases, public.votes, public.comments, public.court_aliases
  to service_role;
