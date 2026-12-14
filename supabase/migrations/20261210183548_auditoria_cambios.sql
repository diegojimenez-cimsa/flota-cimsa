-- Trazabilidad: quién agregó, modificó o borró qué, y cuándo.
create table public.auditoria (
  id        bigint generated always as identity primary key,
  fecha     timestamptz not null default now(),
  usuario   text,
  tabla     text not null,
  coleccion text not null,
  registro  text not null,
  accion    text not null check (accion in ('alta','modificación','baja')),
  cambios   jsonb,
  datos     jsonb
);
comment on table public.auditoria is 'Historial de cambios de la app de flota. Lo completan triggers; desde la app solo se puede leer.';
create index auditoria_registro_idx on public.auditoria (tabla, coleccion, registro, fecha desc);
create index auditoria_fecha_idx on public.auditoria (fecha desc);

alter table public.auditoria enable row level security;
create policy flota_select on public.auditoria for select to authenticated using ((select public.es_usuario_flota()));

create or replace function public.auditoria_limpiar(j jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case when j is null then null else
    ((((((j #- '{fri91d,firmaResp}'::text[]) #- '{fri91d,firmaUser}'::text[]) #- '{fri19d,firmaResp}'::text[]) #- '{fri19d,firmaUser}'::text[])
      - 'updated_at'::text) - 'updated_by'::text) end
$$;

create or replace function public.auditar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_old jsonb; v_new jsonb; v_col text; v_id text; v_cambios jsonb;
begin
  if tg_op <> 'INSERT' then v_old := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_new := to_jsonb(new); end if;
  if tg_table_name = 'flota_docs' then
    v_col := coalesce(v_new->>'coleccion', v_old->>'coleccion');
    v_id  := coalesce(v_new->>'id', v_old->>'id');
    v_old := v_old->'data'; v_new := v_new->'data';
  else
    v_col := tg_table_name;
    v_id  := coalesce(v_new->>'id', v_old->>'id', v_new->>'clave', v_old->>'clave', v_new->>'codigo', v_old->>'codigo',
                      v_new->>'mes', v_old->>'mes', v_new->>'email', v_old->>'email', v_new->>'fecha', v_old->>'fecha');
  end if;
  v_old := public.auditoria_limpiar(v_old);
  v_new := public.auditoria_limpiar(v_new);
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(k, jsonb_build_object('antes', v_old->k, 'despues', v_new->k))
      into v_cambios
      from jsonb_object_keys(coalesce(v_old,'{}'::jsonb) || coalesce(v_new,'{}'::jsonb)) as k
     where (v_old->k) is distinct from (v_new->k);
    if v_cambios is null then return null; end if;
  end if;
  insert into public.auditoria (usuario, tabla, coleccion, registro, accion, cambios, datos)
  values ((select auth.jwt() ->> 'email'), tg_table_name, v_col, coalesce(v_id,'?'),
          case tg_op when 'INSERT' then 'alta' when 'UPDATE' then 'modificación' else 'baja' end,
          v_cambios,
          case tg_op when 'INSERT' then v_new when 'DELETE' then v_old end);
  return null;
end $$;
revoke execute on function public.auditar() from public, anon, authenticated;

create trigger auditar after insert or update or delete on public.flota_docs     for each row execute function public.auditar();
create trigger auditar after insert or update or delete on public.viajes         for each row execute function public.auditar();
create trigger auditar after insert or update or delete on public.vehiculos      for each row execute function public.auditar();
create trigger auditar after insert or update or delete on public.parametros     for each row execute function public.auditar();
create trigger auditar after insert or update or delete on public.centros_costo  for each row execute function public.auditar();
create trigger auditar after insert or update or delete on public.obras          for each row execute function public.auditar();
create trigger auditar after insert or update or delete on public.solicitantes   for each row execute function public.auditar();
create trigger auditar after insert or update or delete on public.feriados       for each row execute function public.auditar();
create trigger auditar after insert or update or delete on public.cierres        for each row execute function public.auditar();
create trigger auditar after insert or update or delete on public.usuarios_flota for each row execute function public.auditar();
