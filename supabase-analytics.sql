-- salahzarab.com live analytics: run once in Supabase SQL Editor (project sjwncgaopectjwrlnzxf)
alter table public.posts add column if not exists downloads bigint not null default 0;

create table if not exists public.page_views (
  id uuid primary key default gen_random_uuid(),
  page_path text not null,
  post_id uuid references public.posts(id) on delete set null,
  session_id text not null,
  event_type text not null default 'page_view' check (event_type in ('page_view','download')),
  visited_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists page_views_created_idx on public.page_views(created_at desc);
create index if not exists page_views_session_idx on public.page_views(session_id);
create index if not exists page_views_post_idx on public.page_views(post_id);

alter table public.page_views enable row level security;
drop policy if exists "page_views insert anyone" on public.page_views;
create policy "page_views insert anyone" on public.page_views for insert to anon, authenticated with check (true);
drop policy if exists "page_views select admin" on public.page_views;
create policy "page_views select admin" on public.page_views for select to authenticated using (public.is_admin());
grant insert on public.page_views to anon, authenticated;
grant select on public.page_views to authenticated;

create or replace function public.increment_post_downloads(p_post_id uuid)
returns bigint language plpgsql security definer set search_path = public as $$
declare v bigint;
begin
  update public.posts set downloads = downloads + 1 where id = p_post_id returning downloads into v;
  return coalesce(v,0);
end; $$;
grant execute on function public.increment_post_downloads(uuid) to anon, authenticated;

-- Realtime for admin live stats (ignore error if already added)
do $$ begin
  alter publication supabase_realtime add table public.page_views;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.posts;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.comments;
exception when duplicate_object then null; end $$;
