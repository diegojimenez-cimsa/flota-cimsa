/** Datos y reglas de la sección Ajustes (sin interfaz, para poder probarlos). */

export type Rol = 'admin' | 'editor' | 'consulta';

/** nombre y descripción de cada rol; los permisos reales los aplica la base de datos */
export const ROLES: Record<Rol, [string, string]> = {
  admin: ['Administrador', 'Todo: carga, edita, borra, cambia Ajustes y administra usuarios'],
  editor: ['Editor', 'Carga y edita; no borra ni cambia Ajustes'],
  consulta: ['Consulta', 'Solo ve y descarga'],
};

/** mensaje claro para los errores al guardar usuarios */
export const errUsr = (e: { message?: string; code?: string } | null | undefined): string =>
  /administrador/i.test(e?.message || '')
    ? 'Tiene que quedar al menos un administrador'
    : e?.code === '23505'
      ? 'Ese email ya está habilitado'
      : 'No se pudo guardar: ' + (e?.message || 'error');

export type Cecos = [string, string][];

/** centros de costo como texto, uno por línea: "CC - Nombre" */
export const cecosTexto = (c: Cecos): string => c.map((k) => k[0] + ' - ' + k[1]).join('\n');

/** lee el texto de centros de costo; las líneas sin " - " quedan como CC sin nombre */
export const parsearCecos = (txt: string): Cecos =>
  txt
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const k = l.match(/^(\S+?)\s*-\s*(.+)$/);
      return k ? [k[1], k[2].trim()] : [l, ''];
    });

/** número de un campo; vacío, cero o inválido usa el valor por defecto */
export const numOr = (v: string, def: number): number => +v || def;
