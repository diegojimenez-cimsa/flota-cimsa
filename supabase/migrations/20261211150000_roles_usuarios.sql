-- Roles de usuario: admin (todo), editor (carga y edita, no borra ni toca Ajustes/Usuarios),
-- consulta (solo ve y descarga). Las reglas se aplican en la base: la app solo oculta botones.

alter table public.usuarios_flota
  add column if not exists rol text not null default 'consulta'
  check (rol in ('admin', 'editor', 'consulta'));

-- quienes ya estaban habilitados podían hacer todo: pasan a admin
update public.usuarios_flota set rol = 'admin';

create or replace function public.rol_flota()
returns text language sql stable security definer set search_path = '' as $$
  select u.rol from public.usuarios_flota u
  where lower(u.email) = lower(coalesce((select auth.jwt()) ->> 'email', ''))
  limit 1;
$$;

create or replace function public.puede_editar()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.rol_flota() in ('admin', 'editor'), false);
$$;

create or replace function public.es_admin_flota()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.rol_flota() = 'admin', false);
$$;

revoke execute on function public.rol_flota(), public.puede_editar(), public.es_admin_flota() from anon, public;
grant execute on function public.rol_flota(), public.puede_editar(), public.es_admin_flota() to authenticated;

-- flota_docs: editores cargan y editan (menos la configuración de Ajustes); solo admin borra
drop policy if exists flota_insert on public.flota_docs;
drop policy if exists flota_update on public.flota_docs;
drop policy if exists flota_delete on public.flota_docs;
create policy flota_insert on public.flota_docs for insert to authenticated
  with check ((select public.puede_editar()) and (coleccion <> 'config' or (select public.es_admin_flota())));
create policy flota_update on public.flota_docs for update to authenticated
  using ((select public.puede_editar()) and (coleccion <> 'config' or (select public.es_admin_flota())))
  with check ((select public.puede_editar()) and (coleccion <> 'config' or (select public.es_admin_flota())));
create policy flota_delete on public.flota_docs for delete to authenticated
  using ((select public.es_admin_flota()));

-- tablas del cotizador con movimientos: editores cargan y editan, solo admin borra
do $$ declare t text; begin
  foreach t in array array['viajes', 'obras', 'solicitantes', 'cierres'] loop
    execute format('drop policy if exists flota_insert on public.%I', t);
    execute format('drop policy if exists flota_update on public.%I', t);
    execute format('drop policy if exists flota_delete on public.%I', t);
    execute format('create policy flota_insert on public.%I for insert to authenticated with check ((select public.puede_editar()))', t);
    execute format('create policy flota_update on public.%I for update to authenticated using ((select public.puede_editar())) with check ((select public.puede_editar()))', t);
    execute format('create policy flota_delete on public.%I for delete to authenticated using ((select public.es_admin_flota()))', t);
  end loop;
  -- tablas de configuración del cotizador: solo admin las cambia
  foreach t in array array['parametros', 'vehiculos', 'feriados', 'centros_costo'] loop
    execute format('drop policy if exists flota_insert on public.%I', t);
    execute format('drop policy if exists flota_update on public.%I', t);
    execute format('drop policy if exists flota_delete on public.%I', t);
    execute format('create policy flota_insert on public.%I for insert to authenticated with check ((select public.es_admin_flota()))', t);
    execute format('create policy flota_update on public.%I for update to authenticated using ((select public.es_admin_flota())) with check ((select public.es_admin_flota()))', t);
    execute format('create policy flota_delete on public.%I for delete to authenticated using ((select public.es_admin_flota()))', t);
  end loop;
end $$;

-- usuarios: todos los habilitados ven la lista; solo admin agrega, cambia roles o quita
drop policy if exists flota_insert on public.usuarios_flota;
drop policy if exists flota_update on public.usuarios_flota;
drop policy if exists flota_delete on public.usuarios_flota;
create policy flota_insert on public.usuarios_flota for insert to authenticated
  with check ((select public.es_admin_flota()));
create policy flota_update on public.usuarios_flota for update to authenticated
  using ((select public.es_admin_flota())) with check ((select public.es_admin_flota()));
create policy flota_delete on public.usuarios_flota for delete to authenticated
  using ((select public.es_admin_flota()));

-- nunca quedarse sin administradores
create or replace function public.mantener_un_admin()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.usuarios_flota where rol = 'admin') then
    raise exception 'Tiene que quedar al menos un administrador';
  end if;
  return null;
end $$;
drop trigger if exists mantener_un_admin on public.usuarios_flota;
create constraint trigger mantener_un_admin after update or delete on public.usuarios_flota
  for each row execute function public.mantener_un_admin();
