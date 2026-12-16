-- mantener_un_admin() solo la usa el trigger de usuarios_flota.
-- Nadie tiene que poder llamarla por la API: se quita el permiso de ejecución.
-- El trigger sigue funcionando (el permiso se controla al crear el trigger, no al dispararse).
revoke execute on function public.mantener_un_admin() from public, anon, authenticated;
