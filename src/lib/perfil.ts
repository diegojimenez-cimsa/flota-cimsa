/** Avatar del usuario y preferencia de tema (claro / oscuro / según el sistema). */

/** «diego.jimenez@…» → «Diego Jimenez». */
export function nombreDeEmail(email: string): string {
  const local = (email || '').split('@')[0];
  return local
    .split(/[._\-+]+/)
    .filter((p) => p && !/^\d+$/.test(p))
    .map((p) => p[0].toUpperCase() + p.slice(1).toLowerCase())
    .join(' ');
}

/** Hasta dos iniciales: «Diego Jimenez» → «DJ», «djimenez» → «DJ» (las dos primeras letras). */
export function iniciales(email: string): string {
  const partes = nombreDeEmail(email).split(' ').filter(Boolean);
  if (partes.length >= 2) return (partes[0][0] + partes[1][0]).toUpperCase();
  const s = (partes[0] || email || '?').replace(/[^a-zA-ZÀ-ÿ]/g, '');
  return (s.slice(0, 2) || '?').toUpperCase();
}

export type Tema = 'auto' | 'light' | 'dark';
const CLAVE = 'flota-tema';

export function leerTema(): Tema {
  try {
    const t = localStorage.getItem(CLAVE);
    return t === 'light' || t === 'dark' ? t : 'auto';
  } catch {
    return 'auto';
  }
}

/** Aplica el tema en <html data-theme> (lo usa styles.css) y lo recuerda en este navegador. */
export function aplicarTema(t: Tema) {
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  try {
    if (t === 'auto') localStorage.removeItem(CLAVE);
    else localStorage.setItem(CLAVE, t);
  } catch {
    /* sin almacenamiento: el tema dura hasta recargar */
  }
}

/** Texto del último ingreso de un usuario para Ajustes: «Hoy, 14:05», «Ayer, 09:30», «Hace 5 días» o la fecha.
 *  Sin cuenta en Supabase todavía no puede entrar; con cuenta y sin fecha, nunca entró. */
export function textoIngreso(ultimo: string | null | undefined, tieneCuenta: boolean, ahora = new Date()): string {
  if (!tieneCuenta) return 'Sin cuenta creada';
  if (!ultimo) return 'Nunca entró';
  const f = new Date(ultimo);
  if (isNaN(f.getTime())) return '—';
  const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((dia(ahora) - dia(f)) / 86400000);
  const hora = f.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
  if (dias <= 0) return 'Hoy, ' + hora;
  if (dias === 1) return 'Ayer, ' + hora;
  if (dias < 7) return 'Hace ' + dias + ' días';
  const dd = String(f.getDate()).padStart(2, '0'), mm = String(f.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${f.getFullYear()}`;
}

/** días sin entrar a partir de los cuales conviene revisar si el usuario sigue haciendo falta */
export const DIAS_INACTIVO = 30;
export function inactivo(ultimo: string | null | undefined, ahora = new Date()): boolean {
  if (!ultimo) return false;
  return (ahora.getTime() - new Date(ultimo).getTime()) / 86400000 >= DIAS_INACTIVO;
}
