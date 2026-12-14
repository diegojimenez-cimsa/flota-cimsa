import { createClient } from '@supabase/supabase-js';

/*
 * Proyecto Supabase "Flota CIMSA". La clave publicable es pública por diseño:
 * los datos los protegen las políticas RLS (solo usuarios de la tabla usuarios_flota).
 * Se puede cambiar con VITE_SUPABASE_URL / VITE_SUPABASE_KEY en un archivo .env.
 * Nunca poner acá una clave secreta (service_role).
 */
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL || 'https://ieubqteokwguuhhdmncd.supabase.co';
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_7Oq09ppyY5lscD5BHunRgg_GTqfb2vk';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
