-- Tablas del cotizador de camiones, creadas el 09/12/2026 a partir de la planilla
-- «600 - COTIZADOR SERVICIOS DE LOGISTICA.xlsx». No hay otra app que las use:
-- parametros / vehiculos / feriados son las tarifas que lee el cotizador opcional del
-- formulario «Viajes de camión» (src/lib/cotizador.ts). La tabla viajes y cierres quedaron sin uso.
-- Se guarda acá como referencia: está aplicado en Supabase.

create table public.usuarios_flota (
  email text primary key,
  nombre text,
  creado_at timestamptz not null default now()
);

create or replace function public.es_usuario_flota()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.usuarios_flota u
    where lower(u.email) = lower(coalesce((select auth.jwt()) ->> 'email', ''))
  );
$$;
revoke all on function public.es_usuario_flota() from public, anon;
grant execute on function public.es_usuario_flota() to authenticated;

create table public.parametros (
  clave text primary key,
  valor numeric not null,
  descripcion text not null,
  grupo text not null,
  formato text not null default 'numero',
  orden int not null default 0,
  updated_at timestamptz not null default now()
);

create table public.vehiculos (
  id bigint generated always as identity primary key,
  nombre text not null unique,
  orden int not null default 0,
  activo boolean not null default true,
  tipo text not null default 'km' check (tipo in ('km','solo_chofer')),
  hidro boolean not null default false,
  costos_de bigint references public.vehiculos(id),
  km_dia numeric,
  litros_100km numeric,
  combustible_ref text not null default 'gasoil' check (combustible_ref in ('gasoil','valor_dolar')),
  valor_moneda text not null default 'ARS' check (valor_moneda in ('ARS','USD')),
  valor_monto numeric,
  tc_tipo text not null default 'bna' check (tc_tipo in ('bna','fijo')),
  tc_fijo numeric,
  patente numeric,
  seguro numeric,
  costo_fijo_mensual numeric,
  notas text,
  updated_at timestamptz not null default now()
);

create table public.feriados (
  fecha date primary key,
  descripcion text
);

create table public.solicitantes (
  id bigint generated always as identity primary key,
  nombre text not null unique,
  activo boolean not null default true
);

create table public.centros_costo (
  codigo text primary key,
  descripcion text,
  activo boolean not null default true
);

create table public.obras (
  id bigint generated always as identity primary key,
  nombre text not null unique,
  centro_costo text references public.centros_costo(codigo),
  activo boolean not null default true
);

create table public.cierres (
  mes date primary key check (extract(day from mes) = 1),
  cerrado_at timestamptz not null default now(),
  cerrado_por text default (auth.jwt() ->> 'email'),
  total_imputado numeric,
  snapshot jsonb
);

create table public.viajes (
  id bigint generated always as identity primary key,
  fecha date not null,
  estado text not null default 'realizado' check (estado in ('cotizado','realizado','imputado')),
  cliente text not null default 'interno' check (cliente in ('interno','externo')),
  cliente_nombre text,
  solicitante_id bigint references public.solicitantes(id),
  vehiculo_id bigint not null references public.vehiculos(id),
  obra_id bigint references public.obras(id),
  centro_costo text references public.centros_costo(codigo),
  km numeric not null default 0 check (km >= 0),
  regreso_con_carga boolean,
  estadia boolean not null default false,
  ayudante boolean not null default false,
  horas_hidro numeric not null default 0 check (horas_hidro >= 0),
  dias_chofer numeric not null default 0 check (dias_chofer >= 0),
  peajes_extra numeric not null default 0 check (peajes_extra >= 0),
  observaciones text,
  importe numeric,
  desglose jsonb,
  creado_por text default (auth.jwt() ->> 'email'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index viajes_fecha_idx on public.viajes (fecha);
create index viajes_vehiculo_idx on public.viajes (vehiculo_id);
create index viajes_solicitante_idx on public.viajes (solicitante_id);
create index viajes_obra_idx on public.viajes (obra_id);
create index viajes_cc_idx on public.viajes (centro_costo);
create index vehiculos_costos_de_idx on public.vehiculos (costos_de);
create index obras_cc_idx on public.obras (centro_costo);

create or replace function public.bloquear_mes_cerrado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE','DELETE') and exists (
       select 1 from public.cierres c where c.mes = date_trunc('month', old.fecha)::date) then
    raise exception 'El mes % está cerrado: no se pueden modificar sus viajes', to_char(old.fecha, 'MM/YYYY');
  end if;
  if tg_op in ('INSERT','UPDATE') and exists (
       select 1 from public.cierres c where c.mes = date_trunc('month', new.fecha)::date) then
    raise exception 'El mes % está cerrado: no se pueden cargar viajes en ese mes', to_char(new.fecha, 'MM/YYYY');
  end if;
  if tg_op = 'UPDATE' then new.updated_at := now(); end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
create trigger viajes_mes_cerrado
before insert or update or delete on public.viajes
for each row execute function public.bloquear_mes_cerrado();

create or replace function public.cerrar_mes(p_mes date)
returns numeric
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_mes date := date_trunc('month', p_mes)::date;
  v_total numeric;
begin
  if not public.es_usuario_flota() then
    raise exception 'Usuario no habilitado';
  end if;
  if exists (select 1 from public.cierres where mes = v_mes) then
    raise exception 'El mes ya está cerrado';
  end if;
  if exists (select 1 from public.viajes v
             where date_trunc('month', v.fecha) = v_mes and v.cliente = 'interno'
               and v.estado = 'realizado' and v.regreso_con_carga is null
               and v.vehiculo_id not in (select id from public.vehiculos where tipo = 'solo_chofer')) then
    raise exception 'Hay viajes sin «Regreso con carga» completo';
  end if;
  update public.viajes set estado = 'imputado'
   where date_trunc('month', fecha) = v_mes and cliente = 'interno' and estado = 'realizado';
  select coalesce(sum(importe), 0) into v_total from public.viajes
   where date_trunc('month', fecha) = v_mes and cliente = 'interno' and estado = 'imputado';
  insert into public.cierres (mes, total_imputado, snapshot)
  values (v_mes, v_total, jsonb_build_object(
    'parametros', (select jsonb_agg(to_jsonb(p)) from public.parametros p),
    'vehiculos',  (select jsonb_agg(to_jsonb(x)) from public.vehiculos x)));
  return v_total;
end;
$$;
revoke all on function public.cerrar_mes(date) from public, anon;
grant execute on function public.cerrar_mes(date) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['parametros','vehiculos','feriados','solicitantes','centros_costo','obras','cierres','viajes','usuarios_flota'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "flota_select" on public.%I for select to authenticated using ((select public.es_usuario_flota()))', t);
    if t <> 'usuarios_flota' then
      execute format('create policy "flota_insert" on public.%I for insert to authenticated with check ((select public.es_usuario_flota()))', t);
      execute format('create policy "flota_update" on public.%I for update to authenticated using ((select public.es_usuario_flota())) with check ((select public.es_usuario_flota()))', t);
      execute format('create policy "flota_delete" on public.%I for delete to authenticated using ((select public.es_usuario_flota()))', t);
    end if;
  end loop;
end $$;
