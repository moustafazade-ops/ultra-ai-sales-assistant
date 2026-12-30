-- Run once in a dedicated Supabase project with pgvector in extensions.
begin;
create extension if not exists vector with schema extensions;
set local search_path = public, extensions;
create table public.ultra_documents (
  id bigint generated always as identity primary key,
  content text not null,
  metadata jsonb not null default '{}',
  embedding vector(1536) not null
);
alter table public.ultra_documents enable row level security;
revoke all on public.ultra_documents from public, anon, authenticated;
grant select, insert on public.ultra_documents to service_role;

create function public.match_ultra_documents(
  query_embedding vector(1536),
  match_count int default 4,
  filter jsonb default '{}'
) returns table (id bigint, content text, metadata jsonb, similarity float)
language sql stable security invoker
set search_path = public, extensions
as $$
  select d.id, d.content, d.metadata, 1 - (d.embedding <=> query_embedding)
  from public.ultra_documents d
  where d.metadata @> coalesce(filter, '{}')
    and 1 - (d.embedding <=> query_embedding) >= 0.32
  order by d.embedding <=> query_embedding, d.id
  limit greatest(1, least(coalesce(match_count, 4), 8))
$$;
revoke execute on function public.match_ultra_documents(vector,int,jsonb) from public, anon, authenticated;
grant execute on function public.match_ultra_documents(vector,int,jsonb) to service_role;
commit;
