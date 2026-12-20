-- =====================================================================
-- Lab Journal: database setup for Supabase (Postgres)
-- Paste this whole file into Supabase > SQL Editor and press Run.
-- Safe to run on a new project. It stores NO student names:
-- students are a random sign-in code plus a label such as "P3-07".
-- =====================================================================

-- ---------- tables ----------------------------------------------------
create table if not exists public.teachers (
  user_id uuid primary key
);

create table if not exists public.course (
  id   int primary key default 1 check (id = 1),
  info jsonb not null default '{}'::jsonb
);

create table if not exists public.students (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique,
  label      text not null,
  section    text not null default '',
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  last_seen  timestamptz
);

create table if not exists public.entries (
  id         uuid primary key default gen_random_uuid(),
  unit       text not null default '',
  kind       text not null default 'lesson' check (kind in ('lesson','project')),
  title      text not null default 'Untitled',
  position   int  not null default 0,
  published  boolean not null default false,
  due_date   date,
  blocks     jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.responses (
  student_id uuid not null references public.students(id) on delete cascade,
  entry_id   uuid not null references public.entries(id)  on delete cascade,
  block_id   text not null,
  value      jsonb,
  updated_at timestamptz not null default now(),
  primary key (student_id, entry_id, block_id)
);

create table if not exists public.photos (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  entry_id   uuid not null references public.entries(id)  on delete cascade,
  block_id   text not null,
  data       text not null,
  created_at timestamptz not null default now()
);
create index if not exists photos_lookup on public.photos (student_id, entry_id);

create table if not exists public.submissions (
  student_id   uuid not null references public.students(id) on delete cascade,
  entry_id     uuid not null references public.entries(id)  on delete cascade,
  status       text not null default 'draft' check (status in ('draft','submitted','graded')),
  submitted_at timestamptz,
  feedback     text not null default '',
  primary key (student_id, entry_id)
);

create table if not exists public.grades (
  student_id uuid not null references public.students(id) on delete cascade,
  entry_id   uuid not null references public.entries(id)  on delete cascade,
  block_id   text not null,
  score      numeric,
  comment    text not null default '',
  auto       boolean not null default false,
  primary key (student_id, entry_id, block_id)
);

create table if not exists public.guides (
  id         uuid primary key default gen_random_uuid(),
  title      text not null default 'Untitled study guide',
  quiz_date  date,
  body       text not null default '',
  published  boolean not null default false,
  position   int not null default 0,
  file_name  text,
  file_mime  text,
  created_at timestamptz not null default now()
);

create table if not exists public.guide_files (
  guide_id uuid primary key references public.guides(id) on delete cascade,
  data     text not null
);

-- ---------- who is the teacher ----------------------------------------
create or replace function public.is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.teachers where user_id = auth.uid());
$$;

-- ---------- row level security -----------------------------------------
-- Only a signed-in teacher can touch tables directly.
-- Students never touch tables: they go through the functions below,
-- which check their sign-in code on every call.
do $$
declare t text;
begin
  foreach t in array array['course','students','entries','responses','photos',
                           'submissions','grades','guides','guide_files'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists teacher_all on public.%I', t);
    execute format('create policy teacher_all on public.%I for all to authenticated
                    using (public.is_teacher()) with check (public.is_teacher())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

alter table public.teachers enable row level security;
drop policy if exists teacher_self on public.teachers;
create policy teacher_self on public.teachers for select to authenticated
  using (user_id = auth.uid());
revoke all on public.teachers from anon;
grant select on public.teachers to authenticated;

-- ---------- helpers ----------------------------------------------------
create or replace function public._student(p_code text) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare sid uuid;
begin
  select id into sid from public.students
   where code = upper(trim(p_code)) and active;
  if sid is null then
    raise exception 'INVALID_CODE';
  end if;
  return sid;
end $$;

-- Removes the answer key from multiple-choice blocks before sending to students.
create or replace function public._strip_answers(p_blocks jsonb) returns jsonb
language sql immutable as $$
  select coalesce(jsonb_agg(b - 'answer' order by ord), '[]'::jsonb)
    from jsonb_array_elements(p_blocks) with ordinality as x(b, ord);
$$;

create or replace function public._block(p_entry uuid, p_block text) returns jsonb
language sql stable security definer set search_path = public as $$
  select b from public.entries e, jsonb_array_elements(e.blocks) b
   where e.id = p_entry and e.published and b->>'id' = p_block limit 1;
$$;

create or replace function public._is_open(p_student uuid, p_entry uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select status = 'draft' from public.submissions
                    where student_id = p_student and entry_id = p_entry), true);
$$;

-- ---------- student functions ------------------------------------------
create or replace function public.public_info() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'title',    coalesce((select info->>'title'    from public.course where id = 1), 'Lab Journal'),
    'subtitle', coalesce((select info->>'subtitle' from public.course where id = 1), ''));
$$;

create or replace function public.student_bootstrap(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sid uuid := public._student(p_code);
begin
  update public.students set last_seen = now() where id = sid;
  return jsonb_build_object(
    'student', (select jsonb_build_object('id', id, 'label', label, 'section', section)
                  from public.students where id = sid),
    'course',  coalesce((select info from public.course where id = 1), '{}'::jsonb),
    'entries', coalesce((select jsonb_agg(jsonb_build_object(
                   'id', id, 'unit', unit, 'kind', kind, 'title', title,
                   'position', position, 'due_date', due_date,
                   'blocks', public._strip_answers(blocks)) order by position, created_at)
                 from public.entries where published), '[]'::jsonb),
    'responses', coalesce((select jsonb_agg(jsonb_build_object(
                   'entry_id', entry_id, 'block_id', block_id, 'value', value))
                 from public.responses where student_id = sid), '[]'::jsonb),
    'photos', coalesce((select jsonb_agg(jsonb_build_object(
                   'id', id, 'entry_id', entry_id, 'block_id', block_id) order by created_at)
                 from public.photos where student_id = sid), '[]'::jsonb),
    'submissions', coalesce((select jsonb_agg(jsonb_build_object(
                   'entry_id', entry_id, 'status', status, 'submitted_at', submitted_at,
                   'feedback', case when status = 'graded' then feedback else '' end))
                 from public.submissions where student_id = sid), '[]'::jsonb),
    'grades', coalesce((select jsonb_agg(jsonb_build_object(
                   'entry_id', g.entry_id, 'block_id', g.block_id, 'score', g.score,
                   'comment', g.comment, 'auto', g.auto))
                 from public.grades g
                 join public.submissions s
                   on s.student_id = g.student_id and s.entry_id = g.entry_id
                where g.student_id = sid
                  and (s.status = 'graded' or (g.auto and s.status = 'submitted'))), '[]'::jsonb),
    'guides', coalesce((select jsonb_agg(jsonb_build_object(
                   'id', id, 'title', title, 'quiz_date', quiz_date, 'body', body,
                   'file_name', file_name) order by position, created_at)
                 from public.guides where published), '[]'::jsonb)
  );
end $$;

create or replace function public.student_save(p_code text, p_entry uuid, p_block text, p_value jsonb)
returns boolean
language plpgsql security definer set search_path = public as $$
declare sid uuid := public._student(p_code);
        blk jsonb := public._block(p_entry, p_block);
begin
  if blk is null or blk->>'type' not in ('short','mc','code','table','circuit') then
    raise exception 'UNKNOWN_QUESTION';
  end if;
  if not public._is_open(sid, p_entry) then
    raise exception 'ENTRY_LOCKED';
  end if;
  if length(p_value::text) > 60000 then
    raise exception 'TOO_LONG';
  end if;
  insert into public.responses (student_id, entry_id, block_id, value, updated_at)
  values (sid, p_entry, p_block, p_value, now())
  on conflict (student_id, entry_id, block_id)
  do update set value = excluded.value, updated_at = now();
  return true;
end $$;

create or replace function public.student_submit(p_code text, p_entry uuid) returns text
language plpgsql security definer set search_path = public as $$
declare sid uuid := public._student(p_code);
        ent public.entries;
        all_auto boolean;
        new_status text;
begin
  select * into ent from public.entries where id = p_entry and published;
  if ent.id is null then raise exception 'UNKNOWN_ENTRY'; end if;
  if not public._is_open(sid, p_entry) then raise exception 'ENTRY_LOCKED'; end if;

  -- auto-grade multiple choice
  insert into public.grades (student_id, entry_id, block_id, score, auto)
  select sid, p_entry, b->>'id',
         case when r.value is not null and r.value = b->'answer'
              then coalesce((b->>'points')::numeric, 0) else 0 end,
         true
    from jsonb_array_elements(ent.blocks) b
    left join public.responses r
      on r.student_id = sid and r.entry_id = p_entry and r.block_id = b->>'id'
   where b->>'type' = 'mc'
  on conflict (student_id, entry_id, block_id)
  do update set score = excluded.score, auto = true;

  -- if every question is multiple choice, the entry is fully graded right away
  select not exists (select 1 from jsonb_array_elements(ent.blocks) b
                      where b->>'type' in ('short','code','table','photo','circuit'))
         and exists (select 1 from jsonb_array_elements(ent.blocks) b where b->>'type' = 'mc')
    into all_auto;
  new_status := case when all_auto then 'graded' else 'submitted' end;

  insert into public.submissions (student_id, entry_id, status, submitted_at)
  values (sid, p_entry, new_status, now())
  on conflict (student_id, entry_id)
  do update set status = excluded.status, submitted_at = now();
  return new_status;
end $$;

create or replace function public.student_add_photo(p_code text, p_entry uuid, p_block text, p_data text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare sid uuid := public._student(p_code);
        blk jsonb := public._block(p_entry, p_block);
        new_id uuid;
begin
  if blk is null or blk->>'type' <> 'photo' then raise exception 'UNKNOWN_QUESTION'; end if;
  if not public._is_open(sid, p_entry) then raise exception 'ENTRY_LOCKED'; end if;
  if p_data !~ '^data:image/(jpeg|png|webp);base64,' then raise exception 'NOT_AN_IMAGE'; end if;
  if length(p_data) > 900000 then raise exception 'PHOTO_TOO_LARGE'; end if;
  if (select count(*) from public.photos
       where student_id = sid and entry_id = p_entry and block_id = p_block) >= 4 then
    raise exception 'PHOTO_LIMIT';
  end if;
  insert into public.photos (student_id, entry_id, block_id, data)
  values (sid, p_entry, p_block, p_data) returning id into new_id;
  return new_id;
end $$;

create or replace function public.student_delete_photo(p_code text, p_photo uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare sid uuid := public._student(p_code);
        ent uuid;
begin
  select entry_id into ent from public.photos where id = p_photo and student_id = sid;
  if ent is null then return false; end if;
  if not public._is_open(sid, ent) then raise exception 'ENTRY_LOCKED'; end if;
  delete from public.photos where id = p_photo and student_id = sid;
  return true;
end $$;

create or replace function public.student_get_photo(p_code text, p_photo uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare sid uuid := public._student(p_code);
begin
  return (select data from public.photos where id = p_photo and student_id = sid);
end $$;

create or replace function public.student_guide_file(p_code text, p_guide uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare sid uuid := public._student(p_code);
begin
  return (select jsonb_build_object('name', g.file_name, 'mime', g.file_mime, 'data', f.data)
            from public.guides g join public.guide_files f on f.guide_id = g.id
           where g.id = p_guide and g.published);
end $$;

-- ---------- teacher overview (one call for the progress grid) -----------
create or replace function public.teacher_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_teacher() then raise exception 'NOT_TEACHER'; end if;
  return jsonb_build_object(
    'submissions', coalesce((select jsonb_agg(jsonb_build_object(
        'student_id', student_id, 'entry_id', entry_id, 'status', status,
        'submitted_at', submitted_at, 'feedback', feedback)) from public.submissions), '[]'::jsonb),
    'totals', coalesce((select jsonb_agg(jsonb_build_object(
        'student_id', student_id, 'entry_id', entry_id, 'score', total))
        from (select student_id, entry_id, sum(score) as total
                from public.grades group by 1, 2) t), '[]'::jsonb),
    'started', coalesce((select jsonb_agg(jsonb_build_object(
        'student_id', student_id, 'entry_id', entry_id))
        from (select student_id, entry_id from public.responses
              union select student_id, entry_id from public.photos) u), '[]'::jsonb)
  );
end $$;

-- ---------- function permissions ----------------------------------------
revoke all on function public._student(text)              from public, anon, authenticated;
revoke all on function public._block(uuid, text)          from public, anon, authenticated;
revoke all on function public._is_open(uuid, uuid)        from public, anon, authenticated;
grant execute on function public.is_teacher()                               to anon, authenticated;
grant execute on function public.public_info()                              to anon, authenticated;
grant execute on function public.student_bootstrap(text)                    to anon, authenticated;
grant execute on function public.student_save(text, uuid, text, jsonb)      to anon, authenticated;
grant execute on function public.student_submit(text, uuid)                 to anon, authenticated;
grant execute on function public.student_add_photo(text, uuid, text, text)  to anon, authenticated;
grant execute on function public.student_delete_photo(text, uuid)           to anon, authenticated;
grant execute on function public.student_get_photo(text, uuid)              to anon, authenticated;
grant execute on function public.student_guide_file(text, uuid)             to anon, authenticated;
grant execute on function public.teacher_overview()                         to authenticated;

-- ---------- starter content (edit or delete it in the app) --------------
insert into public.course (id, info) values (1, jsonb_build_object(
  'title', 'Physical Computing',
  'subtitle', 'Lab journal, spring semester',
  'teacher', '', 'meets', '', 'room', '', 'contact', '',
  'announcement', '',
  'sections', jsonb_build_array(
    jsonb_build_object('heading', 'About this course', 'body', 'Add a course description here.'),
    jsonb_build_object('heading', 'How the lab journal works',
      'body', E'- Open an entry, read the lesson, and answer each question.\n- Your work saves as you type.\n- Press **Turn in** when you are done. You can''t edit after that unless your teacher reopens it.\n- Photos should show your circuit only, never faces.'),
    jsonb_build_object('heading', 'Grading', 'body', 'Add your grading policy here.'),
    jsonb_build_object('heading', 'Lab safety', 'body', 'Add your lab safety rules here.')
  )))
on conflict (id) do nothing;

insert into public.entries (unit, kind, title, position, published, blocks)
select 'Sample unit', 'lesson', 'Sample lab: Blink an LED', 0, false, jsonb_build_array(
  jsonb_build_object('id','b1','type','text','body',
    E'## Goal\nWire an LED to pin 13 through a resistor and make it blink.\n\n- Long leg of the LED goes toward the pin.\n- Use a **220 ohm** resistor.'),
  jsonb_build_object('id','b2','type','mc','prompt','What does the resistor do in this circuit?',
    'options', jsonb_build_array('Makes the LED brighter','Limits the current through the LED','Stores charge','Changes the blink speed'),
    'answer', 1, 'points', 2),
  jsonb_build_object('id','b3','type','code','prompt','Paste your sketch.','points',4),
  jsonb_build_object('id','b4','type','table','prompt','Measure the voltage across each part.',
    'columns', jsonb_build_array('Part','Voltage (V)'), 'rows', 3, 'points', 3),
  jsonb_build_object('id','b5','type','photo','prompt','Photograph your finished breadboard.','points',3),
  jsonb_build_object('id','b6','type','short','prompt','What went wrong the first time, and how did you fix it?','points',3))
where not exists (select 1 from public.entries);

-- ---------- LAST STEP: make yourself the teacher -------------------------
-- 1. In Supabase: Authentication > Users > Add user (your email + a password).
-- 2. Put that email in the line below, remove the two dashes, and run just that line.
-- insert into public.teachers select id from auth.users where email = 'you@school.org';
