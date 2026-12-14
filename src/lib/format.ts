/** Formatos y fechas. Las fechas se manejan como texto 'AAAA-MM-DD' (sin hora ni zona). */

export type ISODate = string;

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escapa texto para insertarlo en HTML. */
export const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

const pad = (n: number) => String(n).padStart(2, '0');
/** Fecha local de hoy, 'AAAA-MM-DD'. */
export const today = (): ISODate => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
/** Número de día (días desde 1970-01-01) para restar fechas sin problemas de horario de verano. */
export const dn = (s: ISODate | null | undefined): number | null =>
  s ? Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5 : null;
/** 'AAAA-MM-DD' → 'DD/MM/AAAA'. */
export const fd = (s: ISODate | null | undefined): string => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—');
/** Número con separador de miles argentino. */
export const fn = (n: number | string | null | undefined): string =>
  n == null || n === '' ? '—' : Number(n).toLocaleString('es-AR');
/** Importe en pesos. */
export const fm = (n: number | string | null | undefined): string =>
  n == null || n === '' ? '—' : '$' + Number(n).toLocaleString('es-AR');
/** Normaliza una clase de licencia o patente: mayúsculas, sin espacios ni símbolos. */
export const nc = (s: unknown): string => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');

export const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
/** Último día del mes 'AAAA-MM' → 'AAAA-MM-DD'. */
export const lastDay = (ym: string): ISODate => {
  const [y, m] = ym.split('-').map(Number);
  return `${ym}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;
};
