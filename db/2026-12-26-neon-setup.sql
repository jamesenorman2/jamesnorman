-- The site's database on Neon (moved from Supabase on 2026-12-26). This file is the whole set-up, for an empty database.
-- The site's own server functions are the only way in: they sign in with the short-lived token Vercel gives this project
-- (see lib/db.js), and that token's project id is the name of the one role that can use anything here.

create schema if not exists jn_private;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- what the site shows
create table public.jn_blog (id bigint generated always as identity primary key, created_at timestamptz not null default now(), topic text not null, title text not null, dek text, author text, body text not null, sources jsonb not null default '[]');
create table public.jn_catalogue (url text primary key check (url ~ '^https://(www\.|m\.)?soundcloud\.com/[^[:space:]"<>]+$' and length(url) <= 300), title text not null default '' check (length(title) <= 200), added_at timestamptz not null default now());
create table public.jn_crew (id bigint generated always as identity primary key, created_at timestamptz not null default now(), agent text not null check (agent ~ '^[a-z]{2,20}$'), report jsonb not null);
create index jn_crew_agent_id on public.jn_crew (agent, id desc);
create table public.jn_desk (id bigint generated always as identity primary key, created_at timestamptz not null default now(), incidents jsonb not null default '[]', briefs jsonb not null default '[]');
create table public.jn_idea_reviews (idea_id text primary key check (length(idea_id) between 1 and 80), verdict text not null check (verdict in ('agree', 'disagree')), note text check (note is null or length(note) <= 600), reviewed_at timestamptz not null default now());
create table public.jn_night_shift (id bigint generated always as identity primary key, created_at timestamptz not null default now(), log jsonb not null, votes_a integer not null default 0, votes_b integer not null default 0);
create table public.jn_scores (track_url text primary key, title text, score jsonb not null, created_at timestamptz not null default now());
create table public.jn_site_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());

-- what it keeps to itself
create table jn_private.admin (id integer primary key default 1 check (id = 1), pass_hash text not null);
create table jn_private.shift_token (id integer primary key default 1 check (id = 1), token_hash text not null);
create table jn_private.ai_budget (id integer primary key default 1 check (id = 1), daily_tokens bigint not null default 500000);
create table jn_private.ai_usage (id bigint generated always as identity primary key, at timestamptz not null default now(), label text not null, model text not null, input_tokens integer not null default 0, output_tokens integer not null default 0);
create index ai_usage_at on jn_private.ai_usage (at);
create table jn_private.crew_clock (agent text primary key, last_claim timestamptz not null default '1970-01-01 00:00:00+00');
create table jn_private.desk_clock (id integer primary key, last_claim timestamptz not null);
create table jn_private.shift_clock (id integer primary key default 1 check (id = 1), last_claim timestamptz not null default '1970-01-01 00:00:00+00');
create table jn_private.failed_logins (at timestamptz not null default now());
create table jn_private.listeners (id text primary key, seen timestamptz not null default now());
create table jn_private.messages (id bigserial primary key, at timestamptz not null default now(), name text not null check (length(name) between 1 and 100), reply_to text not null check (length(reply_to) between 3 and 200), topic text not null default '' check (length(topic) <= 60), body text not null check (length(body) between 5 and 4000), done boolean not null default false);
create table jn_private.quiz (id text primary key, answer integer not null, explanation text not null, options integer not null default 4, created_at timestamptz not null default now());
create table jn_private.quiz_answers (id bigint generated always as identity primary key, quiz_id text not null, choice integer not null, at timestamptz not null default now());
create table jn_private.views (id bigint generated always as identity primary key, at timestamptz not null default now(), path text not null, ref text, mobile boolean);
create index views_at on jn_private.views (at);
create table jn_private.votes (shift_id bigint not null references public.jn_night_shift(id) on delete cascade, voter text not null, side text not null check (side in ('a', 'b')), at timestamptz not null default now(), primary key (shift_id, voter));

CREATE OR REPLACE FUNCTION jn_private.check_pass(p_password text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h text; recent int;
begin
  select count(*) into recent from jn_private.failed_logins where at > now() - interval '15 minutes';
  if recent >= 10 then return null; end if;
  select pass_hash into h from jn_private.admin where id = 1;
  if h is not null and extensions.crypt(coalesce(p_password, ''), h) = h then
    return true;
  end if;
  insert into jn_private.failed_logins default values;
  delete from jn_private.failed_logins where at < now() - interval '1 day';
  return false;
end $function$;

CREATE OR REPLACE FUNCTION public.jn_admin_login(p_password text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare ok boolean;
begin
  ok := jn_private.check_pass(p_password);
  if ok is null then return jsonb_build_object('ok', false, 'error', 'Too many attempts. Try again in 15 minutes.'); end if;
  if not ok then return jsonb_build_object('ok', false, 'error', 'Wrong password'); end if;
  return jsonb_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_answer(p_id text, p_choice integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare q record; tot int; rgt int;
begin
  select * into q from jn_private.quiz where id = p_id;
  if q is null or p_choice < 0 or p_choice >= q.options then return jsonb_build_object('ok', false); end if;
  insert into jn_private.quiz_answers(quiz_id, choice) values (p_id, p_choice);
  select count(*), count(*) filter (where choice = q.answer) into tot, rgt from jn_private.quiz_answers where quiz_id = p_id;
  return jsonb_build_object('ok', true, 'correct', p_choice = q.answer, 'answer_index', q.answer, 'explanation', q.explanation, 'total', tot, 'right', rgt);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_catalogue_add(p_password text, p_tracks jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare ok boolean; t jsonb; n int := 0;
begin
  ok := jn_private.check_pass(p_password);
  if ok is null then return jsonb_build_object('ok', false, 'error', 'Too many attempts. Try again in 15 minutes.'); end if;
  if not ok then return jsonb_build_object('ok', false, 'error', 'Wrong password'); end if;
  if p_tracks is null or jsonb_typeof(p_tracks) <> 'array' or jsonb_array_length(p_tracks) > 500 then return jsonb_build_object('ok', false, 'error', 'Bad request'); end if;
  for t in select * from jsonb_array_elements(p_tracks) loop
    if (t->>'url') ~ '^https://(www\.|m\.)?soundcloud\.com/[^[:space:]"<>]+$' and length(t->>'url') <= 300 then
      insert into public.jn_catalogue(url, title) values (split_part(t->>'url', '?', 1), left(coalesce(t->>'title', ''), 200))
      on conflict (url) do update set title = case when excluded.title <> '' then excluded.title else public.jn_catalogue.title end;
      n := n + 1;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'added', n);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_catalogue_remove(p_password text, p_url text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare ok boolean;
begin
  ok := jn_private.check_pass(p_password);
  if ok is null then return jsonb_build_object('ok', false, 'error', 'Too many attempts. Try again in 15 minutes.'); end if;
  if not ok then return jsonb_build_object('ok', false, 'error', 'Wrong password'); end if;
  delete from public.jn_catalogue where url = p_url;
  return jsonb_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_claim_crew(p_token text, p_agent text, p_hours integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h text; claimed int;
begin
  select token_hash into h from jn_private.shift_token where id = 1;
  if h is null or extensions.crypt(coalesce(p_token, ''), h) <> h then return false; end if;
  if p_agent !~ '^[a-z]{2,20}$' then return false; end if;
  insert into jn_private.crew_clock(agent) values (p_agent) on conflict do nothing;
  update jn_private.crew_clock set last_claim = now()
   where agent = p_agent and last_claim < now() - make_interval(hours => greatest(p_hours, 0));
  get diagnostics claimed = row_count;
  return claimed > 0;
end $function$;

CREATE OR REPLACE FUNCTION public.jn_claim_desk(p_token text, p_hours integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h text; claimed int;
begin
  select token_hash into h from jn_private.shift_token where id = 1;
  if h is null or extensions.crypt(coalesce(p_token, ''), h) <> h then return false; end if;
  update jn_private.desk_clock set last_claim = now()
   where id = 1 and last_claim < now() - make_interval(hours => greatest(p_hours, 6));
  get diagnostics claimed = row_count;
  return claimed > 0;
end $function$;

CREATE OR REPLACE FUNCTION public.jn_claim_shift(p_token text, p_minutes integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h text; claimed int;
begin
  select token_hash into h from jn_private.shift_token where id = 1;
  if h is null or extensions.crypt(coalesce(p_token, ''), h) <> h then return false; end if;
  update jn_private.shift_clock set last_claim = now()
   where id = 1 and last_claim < now() - make_interval(mins => greatest(p_minutes, 5));
  get diagnostics claimed = row_count;
  return claimed > 0;
end $function$;

CREATE OR REPLACE FUNCTION public.jn_contact(p_name text, p_reply_to text, p_topic text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  p_name := btrim(coalesce(p_name, '')); p_reply_to := btrim(coalesce(p_reply_to, '')); p_body := btrim(coalesce(p_body, ''));
  p_topic := left(btrim(coalesce(p_topic, '')), 60);
  if length(p_name) < 1 or length(p_name) > 100 then return jsonb_build_object('ok', false, 'error', 'Please give your name.'); end if;
  if length(p_reply_to) < 3 or length(p_reply_to) > 200 then return jsonb_build_object('ok', false, 'error', 'Please give an email address or phone number to reply to.'); end if;
  if length(p_body) < 5 or length(p_body) > 4000 then return jsonb_build_object('ok', false, 'error', 'Please write a short message (up to 4,000 characters).'); end if;
  if (select count(*) from jn_private.messages where at > now() - interval '1 hour') >= 20 then
    return jsonb_build_object('ok', false, 'error', 'Lots of messages just now. Please try again in an hour, or use LinkedIn.');
  end if;
  insert into jn_private.messages(name, reply_to, topic, body) values (p_name, p_reply_to, p_topic, p_body);
  return jsonb_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_listen(p_id text, p_on boolean DEFAULT true)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_id is null or p_id !~ '^[a-z0-9]{8,32}$' then return 0; end if;
  if coalesce(p_on, true) then
    insert into jn_private.listeners(id, seen) values (p_id, now()) on conflict (id) do update set seen = now();
  else
    delete from jn_private.listeners where id = p_id;
  end if;
  delete from jn_private.listeners where seen < now() - interval '10 minutes';
  return (select count(*) from jn_private.listeners where seen > now() - interval '75 seconds');
end $function$;

CREATE OR REPLACE FUNCTION public.jn_log_usage(p_token text, p_label text, p_model text, p_in integer, p_out integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h text;
begin
  select token_hash into h from jn_private.shift_token where id = 1;
  if h is null or extensions.crypt(coalesce(p_token, ''), h) <> h then return jsonb_build_object('ok', false); end if;
  insert into jn_private.ai_usage(label, model, input_tokens, output_tokens)
  values (left(coalesce(p_label, 'unknown'), 40), left(coalesce(p_model, 'unknown'), 60), greatest(coalesce(p_in, 0), 0), greatest(coalesce(p_out, 0), 0));
  delete from jn_private.ai_usage where at < now() - interval '90 days';
  return jsonb_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_messages(p_password text, p_mark bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare ok boolean;
begin
  ok := jn_private.check_pass(p_password);
  if ok is null then return jsonb_build_object('ok', false, 'error', 'Too many attempts. Try again in 15 minutes.'); end if;
  if not ok then return jsonb_build_object('ok', false, 'error', 'Wrong password'); end if;
  if p_mark is not null then update jn_private.messages set done = not done where id = p_mark; end if;
  return jsonb_build_object('ok', true, 'messages', coalesce((select jsonb_agg(m order by m.id desc) from (select * from jn_private.messages order by id desc limit 200) m), '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.jn_post_crew(p_token text, p_agent text, p_report jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h text;
begin
  select token_hash into h from jn_private.shift_token where id = 1;
  if h is null or extensions.crypt(coalesce(p_token, ''), h) <> h then return jsonb_build_object('ok', false, 'error', 'Not authorised'); end if;
  if p_agent !~ '^[a-z]{2,20}$' or pg_column_size(p_report) > 120000 then return jsonb_build_object('ok', false, 'error', 'Bad report'); end if;
  insert into public.jn_crew(agent, report) values (p_agent, p_report);
  delete from public.jn_crew where agent = p_agent and id not in (select id from public.jn_crew where agent = p_agent order by id desc limit 60);
  return jsonb_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_post_desk(p_token text, p_post jsonb, p_incidents jsonb, p_briefs jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h text; new_id bigint;
begin
  select token_hash into h from jn_private.shift_token where id = 1;
  if h is null or extensions.crypt(coalesce(p_token, ''), h) <> h then return jsonb_build_object('ok', false, 'error', 'Not authorised'); end if;
  if pg_column_size(p_post) > 80000 or pg_column_size(p_incidents) > 100000 or pg_column_size(p_briefs) > 100000 then
    return jsonb_build_object('ok', false, 'error', 'Too large'); end if;
  insert into public.jn_desk(incidents, briefs) values (coalesce(p_incidents, '[]'), coalesce(p_briefs, '[]'));
  if p_post is not null and jsonb_typeof(p_post) = 'object' and coalesce(p_post->>'body', '') <> '' then
    insert into public.jn_blog(topic, title, dek, author, body, sources)
    values (p_post->>'topic', p_post->>'title', p_post->>'dek', p_post->>'author', p_post->>'body', coalesce(p_post->'sources', '[]'))
    returning id into new_id;
  end if;
  return jsonb_build_object('ok', true, 'id', new_id);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_post_quiz(p_token text, p_id text, p_answer integer, p_explanation text, p_options integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h text;
begin
  select token_hash into h from jn_private.shift_token where id = 1;
  if h is null or extensions.crypt(coalesce(p_token, ''), h) <> h then return jsonb_build_object('ok', false); end if;
  insert into jn_private.quiz(id, answer, explanation, options) values (left(p_id, 20), p_answer, left(p_explanation, 800), coalesce(p_options, 4))
  on conflict (id) do update set answer = excluded.answer, explanation = excluded.explanation, options = excluded.options;
  return jsonb_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_post_score(p_token text, p_url text, p_title text, p_score jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h text;
begin
  select token_hash into h from jn_private.shift_token where id = 1;
  if h is null or extensions.crypt(coalesce(p_token, ''), h) <> h then return jsonb_build_object('ok', false, 'error', 'Not authorised'); end if;
  if p_url !~ '^https://(www\.|m\.)?soundcloud\.com/[^\s"<>]+$' or pg_column_size(p_score) > 60000 then return jsonb_build_object('ok', false, 'error', 'Bad score'); end if;
  insert into public.jn_scores(track_url, title, score) values (p_url, left(p_title, 200), p_score)
    on conflict (track_url) do update set score = excluded.score, title = excluded.title, created_at = now();
  return jsonb_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_post_shift(p_token text, p_log jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h text; new_id bigint;
begin
  select token_hash into h from jn_private.shift_token where id = 1;
  if h is null or extensions.crypt(coalesce(p_token, ''), h) <> h then
    return jsonb_build_object('ok', false, 'error', 'Not authorised');
  end if;
  if pg_column_size(p_log) > 100000 then return jsonb_build_object('ok', false, 'error', 'Too large'); end if;
  insert into public.jn_night_shift(log) values (p_log) returning id into new_id;
  return jsonb_build_object('ok', true, 'id', new_id);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_review_idea(p_password text, p_idea_id text, p_verdict text, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare ok boolean;
begin
  ok := jn_private.check_pass(p_password);
  if ok is null then return jsonb_build_object('ok', false, 'error', 'Too many attempts. Try again in 15 minutes.'); end if;
  if not ok then return jsonb_build_object('ok', false, 'error', 'Wrong password'); end if;
  if p_verdict not in ('agree', 'disagree') or coalesce(p_idea_id, '') = '' or length(p_idea_id) > 80 then
    return jsonb_build_object('ok', false, 'error', 'Bad request'); end if;
  insert into public.jn_idea_reviews(idea_id, verdict, note, reviewed_at)
  values (p_idea_id, p_verdict, nullif(left(coalesce(p_note, ''), 600), ''), now())
  on conflict (idea_id) do update set verdict = excluded.verdict, note = excluded.note, reviewed_at = now();
  return jsonb_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_set_budget(p_password text, p_tokens bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare ok boolean;
begin
  ok := jn_private.check_pass(p_password);
  if ok is null then return jsonb_build_object('ok', false, 'error', 'Too many attempts. Try again in 15 minutes.'); end if;
  if not ok then return jsonb_build_object('ok', false, 'error', 'Wrong password'); end if;
  if p_tokens is null or p_tokens < 0 or p_tokens > 1000000000 then return jsonb_build_object('ok', false, 'error', 'Pick a number from 0 (no limit) up'); end if;
  update jn_private.ai_budget set daily_tokens = p_tokens where id = 1;
  return jsonb_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_set_stickmen(p_password text, p_value jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare ok boolean;
begin
  ok := jn_private.check_pass(p_password);
  if ok is null then return jsonb_build_object('ok', false, 'error', 'Too many attempts. Try again in 15 minutes.'); end if;
  if not ok then return jsonb_build_object('ok', false, 'error', 'Wrong password'); end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object' or pg_column_size(p_value) > 60000 then
    return jsonb_build_object('ok', false, 'error', 'That is too big or the wrong shape');
  end if;
  insert into public.jn_site_settings(key, value, updated_at) values ('stickmen', p_value, now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  return jsonb_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_set_track(p_password text, p_url text, p_title text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare ok boolean; v jsonb;
begin
  ok := jn_private.check_pass(p_password);
  if ok is null then return jsonb_build_object('ok', false, 'error', 'Too many attempts. Try again in 15 minutes.'); end if;
  if not ok then return jsonb_build_object('ok', false, 'error', 'Wrong password'); end if;
  if coalesce(p_url, '') = '' then
    v := jsonb_build_object('url', null, 'title', null);
  else
    if p_url !~ '^https://(www\.|m\.)?soundcloud\.com/[^\s"<>]+$' or length(p_url) > 500 then
      return jsonb_build_object('ok', false, 'error', 'That isn''t a soundcloud.com track link');
    end if;
    v := jsonb_build_object('url', p_url, 'title', left(coalesce(p_title, ''), 200));
  end if;
  insert into public.jn_site_settings(key, value, updated_at) values ('now_playing', v, now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  return jsonb_build_object('ok', true, 'value', v);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_set_track_notes(p_password text, p_value jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare ok boolean;
begin
  ok := jn_private.check_pass(p_password);
  if ok is null then return jsonb_build_object('ok', false, 'error', 'Too many attempts. Try again in 15 minutes.'); end if;
  if not ok then return jsonb_build_object('ok', false, 'error', 'Wrong password'); end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object' or length(p_value::text) > 200000 then return jsonb_build_object('ok', false, 'error', 'Notes too large or not valid'); end if;
  insert into public.jn_site_settings(key, value, updated_at) values ('track_notes', p_value, now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  return jsonb_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_usage_report(p_password text, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare ok boolean; since timestamptz := now() - make_interval(days => least(greatest(coalesce(p_days, 7), 1), 90));
begin
  ok := jn_private.check_pass(p_password);
  if ok is null then return jsonb_build_object('ok', false, 'error', 'Too many attempts. Try again in 15 minutes.'); end if;
  if not ok then return jsonb_build_object('ok', false, 'error', 'Wrong password'); end if;
  return jsonb_build_object('ok', true,
    'budget', (select daily_tokens from jn_private.ai_budget where id = 1),
    'today', (select jsonb_build_object('input', coalesce(sum(input_tokens), 0), 'output', coalesce(sum(output_tokens), 0), 'calls', count(*)) from jn_private.ai_usage where at >= date_trunc('day', now())),
    'by_agent', coalesce((select jsonb_agg(t order by t.tokens desc) from (select label, count(*) calls, sum(input_tokens) input, sum(output_tokens) output, sum(input_tokens + output_tokens) tokens from jn_private.ai_usage where at >= since group by label) t), '[]'),
    'by_day', coalesce((select jsonb_agg(t order by t."day") from (select to_char(at, 'YYYY-MM-DD') as "day", count(*) calls, sum(input_tokens + output_tokens) tokens from jn_private.ai_usage where at >= since group by 1) t), '[]'));
end $function$;

CREATE OR REPLACE FUNCTION public.jn_usage_today(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h text; used bigint; b bigint;
begin
  select token_hash into h from jn_private.shift_token where id = 1;
  if h is null or extensions.crypt(coalesce(p_token, ''), h) <> h then return jsonb_build_object('ok', false); end if;
  select coalesce(sum(input_tokens + output_tokens), 0) into used from jn_private.ai_usage where at >= date_trunc('day', now());
  select daily_tokens into b from jn_private.ai_budget where id = 1;
  return jsonb_build_object('ok', true, 'used', used, 'budget', b);
end $function$;

CREATE OR REPLACE FUNCTION public.jn_view(p_path text, p_ref text, p_mobile boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_path is null or length(p_path) > 100 or p_path !~ '^(/[A-Za-z0-9/_.-]*|event:[a-z0-9-]{1,60})$' then return; end if;
  if p_ref is not null and (length(p_ref) > 80 or p_ref !~ '^[A-Za-z0-9.-]*$') then p_ref := null; end if;
  insert into jn_private.views(path, ref, mobile) values (p_path, nullif(p_ref, ''), coalesce(p_mobile, false));
  delete from jn_private.views where at < now() - interval '120 days';
end $function$;

CREATE OR REPLACE FUNCTION public.jn_view_stats(p_token text, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h text; since timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 90));
begin
  select token_hash into h from jn_private.shift_token where id = 1;
  if h is null or extensions.crypt(coalesce(p_token, ''), h) <> h then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'days', p_days,
    'total', (select count(*) from jn_private.views where at >= since and path not like 'event:%'),
    'mobile_share', (select avg(case when mobile then 1 else 0 end) from jn_private.views where at >= since and path not like 'event:%'),
    'top', coalesce((select jsonb_agg(t) from (select path, count(*) views from jn_private.views where at >= since and path not like 'event:%' group by path order by 2 desc limit 15) t), '[]'),
    'events', coalesce((select jsonb_agg(t) from (select path event, count(*) times from jn_private.views where at >= since and path like 'event:%' group by path order by 2 desc) t), '[]'),
    'referrers', coalesce((select jsonb_agg(t) from (select ref, count(*) visits from jn_private.views where at >= since and ref is not null group by ref order by 2 desc limit 10) t), '[]'),
    'by_day', coalesce((select jsonb_agg(t order by t."day") from (select to_char(at, 'YYYY-MM-DD') as "day", count(*) views from jn_private.views where at >= since and path not like 'event:%' group by 1) t), '[]'));
end $function$;

CREATE OR REPLACE FUNCTION public.jn_vote(p_shift bigint, p_side text, p_voter text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a int; b int; inserted int;
begin
  if p_side not in ('a','b') or p_voter !~ '^[A-Za-z0-9_-]{16,64}$' then
    return jsonb_build_object('ok', false, 'error', 'Bad vote');
  end if;
  if not exists (select 1 from public.jn_night_shift where id = p_shift) then
    return jsonb_build_object('ok', false, 'error', 'No such battle');
  end if;
  insert into jn_private.votes(shift_id, voter, side) values (p_shift, p_voter, p_side) on conflict do nothing;
  get diagnostics inserted = row_count;
  if inserted > 0 then
    update public.jn_night_shift
       set votes_a = votes_a + (p_side = 'a')::int, votes_b = votes_b + (p_side = 'b')::int
     where id = p_shift;
  end if;
  select votes_a, votes_b into a, b from public.jn_night_shift where id = p_shift;
  return jsonb_build_object('ok', true, 'a', a, 'b', b, 'counted', inserted > 0);
end $function$;

-- who may do what: one role, named after the Vercel project, reads the public tables and calls the functions above. Nobody else gets anything.
do $$ begin if not exists (select 1 from pg_roles where rolname = 'prj_CBcsWJmqpsTtoprFfOJFPINfYzo6') then create role "prj_CBcsWJmqpsTtoprFfOJFPINfYzo6" nologin; end if; end $$;
revoke all on schema jn_private, extensions from public;
revoke all on all functions in schema public from public;
revoke all on all functions in schema jn_private from public;
alter default privileges in schema public revoke execute on functions from public;
grant usage on schema public to "prj_CBcsWJmqpsTtoprFfOJFPINfYzo6";
grant select on public.jn_blog, public.jn_catalogue, public.jn_crew, public.jn_desk, public.jn_idea_reviews, public.jn_night_shift, public.jn_scores, public.jn_site_settings to "prj_CBcsWJmqpsTtoprFfOJFPINfYzo6";
grant execute on all functions in schema public to "prj_CBcsWJmqpsTtoprFfOJFPINfYzo6";
do $$ declare t text; begin
  foreach t in array array['jn_blog','jn_catalogue','jn_crew','jn_desk','jn_idea_reviews','jn_night_shift','jn_scores','jn_site_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy site_reads on public.%I for select to "prj_CBcsWJmqpsTtoprFfOJFPINfYzo6" using (true)', t);
  end loop;
end $$;
-- the data API (switched on in Neon: outside provider, keys from https://oidc.vercel.com/jamesenorman2s-projects/.well-known/jwks, audience
-- https://vercel.com/jamesenorman2s-projects, role claim $.project_id) signs in as "authenticator" and becomes this role
do $$ begin if exists (select 1 from pg_roles where rolname = 'authenticator') then grant "prj_CBcsWJmqpsTtoprFfOJFPINfYzo6" to authenticator; end if; end $$;
