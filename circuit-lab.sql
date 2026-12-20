-- Circuit Lab update for the Lab Journal.
-- Lets students save "Build a circuit" answers, and keeps those entries for you to grade.
-- Paste into Supabase > SQL Editor and press Run. Safe to run more than once. It changes no data.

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

