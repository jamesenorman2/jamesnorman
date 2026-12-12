-- Contact messages, the live listener count and track notes (applied to the project on 2026-12-12)

-- 1. Contact form: anyone can leave a message (rate-limited); only the admin password reads them.
create table if not exists jn_private.messages (
  id bigserial primary key,
  at timestamptz not null default now(),
  name text not null check (length(name) between 1 and 100),
  reply_to text not null check (length(reply_to) between 3 and 200),
  topic text not null default '' check (length(topic) <= 60),
  body text not null check (length(body) between 5 and 4000),
  done boolean not null default false
);

create or replace function public.jn_contact(p_name text, p_reply_to text, p_topic text, p_body text)
returns jsonb language plpgsql security definer set search_path to '' as $$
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
end $$;

create or replace function public.jn_messages(p_password text, p_mark bigint default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare ok boolean;
begin
  ok := jn_private.check_pass(p_password);
  if ok is null then return jsonb_build_object('ok', false, 'error', 'Too many attempts. Try again in 15 minutes.'); end if;
  if not ok then return jsonb_build_object('ok', false, 'error', 'Wrong password'); end if;
  if p_mark is not null then update jn_private.messages set done = not done where id = p_mark; end if;
  return jsonb_build_object('ok', true, 'messages', coalesce((select jsonb_agg(m order by m.id desc) from (select * from jn_private.messages order by id desc limit 200) m), '[]'::jsonb));
end $$;

-- 2. Live listener count: a browser with music playing says so every 30 s under a random id; the count is who said so in the last 75 s.
create table if not exists jn_private.listeners (id text primary key, seen timestamptz not null default now());

create or replace function public.jn_listen(p_id text, p_on boolean default true)
returns integer language plpgsql security definer set search_path to '' as $$
begin
  if p_id is null or p_id !~ '^[a-z0-9]{8,32}$' then return 0; end if;
  if coalesce(p_on, true) then
    insert into jn_private.listeners(id, seen) values (p_id, now()) on conflict (id) do update set seen = now();
  else
    delete from jn_private.listeners where id = p_id;
  end if;
  delete from jn_private.listeners where seen < now() - interval '10 minutes';
  return (select count(*) from jn_private.listeners where seen > now() - interval '75 seconds');
end $$;

-- 3. Track notes (behind-the-track stories, BPM, key), edited on the admin page, read by everyone.
create policy "jn public read track_notes" on public.jn_site_settings for select to anon, authenticated using (key = 'track_notes');

create or replace function public.jn_set_track_notes(p_password text, p_value jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare ok boolean;
begin
  ok := jn_private.check_pass(p_password);
  if ok is null then return jsonb_build_object('ok', false, 'error', 'Too many attempts. Try again in 15 minutes.'); end if;
  if not ok then return jsonb_build_object('ok', false, 'error', 'Wrong password'); end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object' or length(p_value::text) > 200000 then return jsonb_build_object('ok', false, 'error', 'Notes too large or not valid'); end if;
  insert into public.jn_site_settings(key, value, updated_at) values ('track_notes', p_value, now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.jn_messages(text, bigint) from public;
grant execute on function public.jn_contact(text, text, text, text), public.jn_messages(text, bigint), public.jn_listen(text, boolean), public.jn_set_track_notes(text, jsonb) to anon, authenticated;
