-- Fotos de las devoluciones: el bucket deja de ser público.
-- La app guarda la ruta del archivo y las muestra con links temporales (createSignedUrls),
-- que solo puede pedir un usuario habilitado en usuarios_flota.
update storage.buckets set public = false where id = 'flota-fotos';

drop policy if exists flota_fotos_select on storage.objects;
create policy flota_fotos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'flota-fotos' and (select public.es_usuario_flota()));
