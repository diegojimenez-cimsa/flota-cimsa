-- Datos de la app "Gestión de flota" (entregas, personas, desvíos, etc.).
-- Cada registro es un documento JSON dentro de una colección; no toca las tablas existentes.
create table public.flota_docs (
  coleccion  text not null,
  id         text not null,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text default (auth.jwt() ->> 'email'),
  primary key (coleccion, id)
);
comment on table public.flota_docs is 'App Gestión de flota: documentos JSON por colección (vehiculos, personas, entregas, desvios, viajes, service, infracciones, siniestros, config, imputaciones).';

create or replace function public.flota_docs_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.jwt() ->> 'email';
  return new;
end; $$;
create trigger flota_docs_touch before update on public.flota_docs
  for each row execute function public.flota_docs_touch();

alter table public.flota_docs enable row level security;
create policy flota_select on public.flota_docs for select to authenticated using ((select public.es_usuario_flota()));
create policy flota_insert on public.flota_docs for insert to authenticated with check ((select public.es_usuario_flota()));
create policy flota_update on public.flota_docs for update to authenticated using ((select public.es_usuario_flota())) with check ((select public.es_usuario_flota()));
create policy flota_delete on public.flota_docs for delete to authenticated using ((select public.es_usuario_flota()));

-- Actualización parcial (merge) atómica de un documento
create or replace function public.flota_merge(p_coleccion text, p_id text, p_patch jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  update public.flota_docs set data = data || p_patch
   where coleccion = p_coleccion and id = p_id
  returning data;
$$;
revoke execute on function public.flota_merge(text, text, jsonb) from public, anon;
grant execute on function public.flota_merge(text, text, jsonb) to authenticated;

-- Cambios en tiempo real
alter publication supabase_realtime add table public.flota_docs;

-- Fotos de devolución
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('flota-fotos', 'flota-fotos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy flota_fotos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'flota-fotos' and (select public.es_usuario_flota()));
create policy flota_fotos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'flota-fotos' and (select public.es_usuario_flota()));
