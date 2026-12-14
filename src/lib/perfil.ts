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
