-- شغّل هذا الملف كاملًا في Supabase SQL Editor مرة واحدة.
create table if not exists public.league_state (
  id bigint primary key, data jsonb not null, updated_at timestamptz not null default now()
);
alter table public.league_state enable row level security;
drop policy if exists "Public can read league" on public.league_state;
create policy "Public can read league" on public.league_state for select to anon, authenticated using (true);
revoke insert, update, delete on public.league_state from anon, authenticated;

-- إنشاء صفوف فارغة بالأعداد المطلوبة لكل فريق دون اختراع منافسين أو نتائج.
with cols as (
  select '[{"key":"team","label":"الفريق الأول"},{"key":"opponent","label":"الفريق الثاني"},{"key":"date","label":"التاريخ"},{"key":"time","label":"الوقت"},{"key":"score","label":"النتيجة"},{"key":"winner","label":"الفائز"}]'::jsonb as c
), seed as (
  select jsonb_build_object(
    'elite', jsonb_build_object('columns', c, 'matches', (select jsonb_agg(jsonb_build_object('team','نخبة الفتح (U15)','opponent','','date','','time','','score','','winner','')) from generate_series(1,12))),
    'champions', jsonb_build_object('columns', c, 'matches', (select jsonb_agg(jsonb_build_object('team','أبطال الفتح (U13)','opponent','','date','','time','','score','','winner','')) from generate_series(1,12))),
    'cubs1', jsonb_build_object('columns', c, 'matches', (select jsonb_agg(jsonb_build_object('team','أشبال الفتح 1 (U12)','opponent','','date','','time','','score','','winner','')) from generate_series(1,12))),
    'cubs2', jsonb_build_object('columns', c, 'matches', (select jsonb_agg(jsonb_build_object('team','أشبال الفتح 2 (U12)','opponent','','date','','time','','score','','winner','')) from generate_series(1,9)))
  ) as data from cols
)
insert into public.league_state (id, data) select 1, data from seed on conflict (id) do nothing;

-- أضف الجدول إلى Realtime فقط إذا لم يكن مضافًا مسبقًا.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'league_state'
  ) then
    alter publication supabase_realtime add table public.league_state;
  end if;
end
$$;
