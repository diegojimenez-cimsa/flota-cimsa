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

/** fila del editor de centros de costo (id solo para la interfaz) */
export interface FilaCC { id: number; cc: string; nombre: string }

/** Revisa las filas del editor: códigos repetidos o faltantes. Las filas vacías se ignoran.
 *  Devuelve los errores por id de fila y la lista limpia para guardar. */
export function validarCecos(filas: FilaCC[]): { errores: Record<number, string>; lista: Cecos } {
  const errores: Record<number, string> = {};
  const vistos = new Map<string, number>();
  const lista: Cecos = [];
  for (const f of filas) {
    const cc = f.cc.trim(), nombre = f.nombre.trim().replace(/\s+/g, ' ');
    if (!cc && !nombre) continue;
    if (!cc) { errores[f.id] = 'Falta el código'; continue; }
    if (/\s/.test(cc)) { errores[f.id] = 'El código no puede tener espacios'; continue; }
    const k = cc.toLowerCase();
    if (vistos.has(k)) { errores[f.id] = `El código ${cc} está repetido`; errores[vistos.get(k)!] ||= `El código ${cc} está repetido`; continue; }
    vistos.set(k, f.id);
    lista.push([cc, nombre]);
  }
  return { errores, lista };
}

/** Suma una lista pegada (texto «CC - Nombre») a la actual: agrega los códigos nuevos y actualiza el nombre de los que ya estaban. */
export function fusionarCecos(actual: Cecos, pegado: string): { lista: Cecos; nuevos: number; actualizados: number } {
  const lista: Cecos = actual.map(([c, n]) => [c, n]);
  let nuevos = 0, actualizados = 0;
  for (const [cc, nombre] of parsearCecos(pegado)) {
    const i = lista.findIndex(([c]) => c.toLowerCase() === cc.toLowerCase());
    if (i < 0) { lista.push([cc, nombre]); nuevos++; }
    else if (nombre && lista[i][1] !== nombre) { lista[i] = [lista[i][0], nombre]; actualizados++; }
  }
  return { lista, nuevos, actualizados };
}

/** orden natural por código (587 antes que 8730) */
export const ordenarCecos = (c: Cecos): Cecos =>
  [...c].sort((a, b) => a[0].localeCompare(b[0], 'es', { numeric: true }));

/** número de un campo; vacío, cero o inválido usa el valor por defecto */
export const numOr = (v: string, def: number): number => +v || def;
