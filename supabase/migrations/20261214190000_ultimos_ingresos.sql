-- Último ingreso de cada usuario habilitado, para la lista de Ajustes → Usuarios y permisos.
-- Lee auth.users (que la app no puede ver), por eso es security definer; solo responde a un administrador
-- y solo devuelve los emails que están en usuarios_flota.

create or replace function public.ultimos_ingresos()
returns table (email text, ultimo_ingreso timestamptz, tiene_cuenta boolean)
language sql stable security definer set search_path = '' as $$
  select u.email, a.last_sign_in_at, a.id is not null
  from public.usuarios_flota u
  left join auth.users a on lower(a.email) = lower(u.email)
  where (select public.es_admin_flota());
$$;

revoke execute on function public.ultimos_ingresos() from anon, public;
grant execute on function public.ultimos_ingresos() to authenticated;
