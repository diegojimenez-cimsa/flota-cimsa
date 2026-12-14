/**
 * Lectura y presentación del historial de cambios (tabla auditoria).
 * La tabla la completa un trigger de la base: desde la app solo se lee.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { fd, fn } from './format';
import type { Auditoria } from './types';

export type { Auditoria };

/** Lo que el historial necesita saber de la app para mostrar nombres en vez de ids. */
export interface HistCtx {
  /** definición de campos de cada colección: k = clave, l = etiqueta, t = tipo */
  campos: Record<string, { k: string; l: string; t?: string }[]>;
  /** registros actuales por colección */
  registros: Record<string, { id: string; [k: string]: unknown }[]>;
  vehiculo(id: unknown): Record<string, unknown> | undefined;
  vName(v: Record<string, unknown> | undefined): string;
  pName(id: unknown): string;
  ccName(c: unknown): string;
}

export const SECC: Record<string, string> = {
  vehiculos: 'Vehículos', personas: 'Personas', entregas: 'Entregas', desvios: 'Desvíos', viajes: 'Viajes de camión',
  service: 'Service', infracciones: 'Infracciones', siniestros: 'Siniestros', config: 'Ajustes', imputaciones: 'Imputaciones',
};
/** tablas del cotizador (tarifas cargadas desde la planilla «600 - COTIZADOR…», en la misma base) */
export const SECC_COT: Record<string, string> = {
  viajes: 'Viajes de camión (cotizador)', vehiculos: 'Camiones del cotizador', parametros: 'Tarifas del cotizador',
  centros_costo: 'Centros de costo', obras: 'Obras', solicitantes: 'Solicitantes', feriados: 'Feriados',
  cierres: 'Cierres de mes', usuarios_flota: 'Usuarios habilitados',
};
const CAMPOS_EXTRA: Record<string, string> = {
  fri91d: 'FRI-91 de entrega', fri19d: 'FRI-91 de devolución', fotosIds: 'Fotos', seg: 'Notas de seguimiento',
  entrega: 'Entrega vinculada', artVto: 'ART vigente hasta', artDet: 'ART aseguradora', svoVto: 'Seguro de vida vigente hasta',
  svoDet: 'Seguro de vida aseguradora', factor: '% alquiler interno', factorAnual: '% obras mayores a 1 año',
  diasBase: 'Días para el valor diario', venta: 'Dólar (venta)', compra: 'Dólar (compra)', fuente: 'Fuente',
  list: 'Centros de costo', dolar: 'Dólar del mes',
};

export const hUsr = (h: Auditoria) => h.usuario || 'Carga directa (sistema)';
export const hSec = (h: Auditoria) =>
  h.tabla === 'flota_docs' ? SECC[h.coleccion || ''] || h.coleccion || '' : SECC_COT[h.tabla] || h.tabla;

const campoDef = (ctx: HistCtx, h: Auditoria, k: string) =>
  h.tabla === 'flota_docs' ? (ctx.campos[h.coleccion || ''] || []).find((x) => x.k === k) : undefined;

export function hCampo(ctx: HistCtx, h: Auditoria, k: string): string {
  if (h.tabla === 'flota_docs') {
    // sin la ayuda entre paréntesis de la etiqueta del formulario («Configuración (ej.: 7 m, …)» → «Configuración»)
    const l = (campoDef(ctx, h, k)?.l || CAMPOS_EXTRA[k] || k).replace(/\s*\(ej\.?[^)]*\)/i, '');
    return l[0].toUpperCase() + l.slice(1);
  }
  const s = k.replace(/_/g, ' ');
  return s[0].toUpperCase() + s.slice(1);
}

export function hVal(ctx: HistCtx, h: Auditoria, k: string, v: unknown): string {
  if (v == null || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  const f = campoDef(ctx, h, k);
  if (f) {
    if ((f.t === 'veh' || f.t === 'cam') && ctx.vehiculo(v)) return ctx.vName(ctx.vehiculo(v));
    if (f.t === 'per' && ctx.pName(v)) return ctx.pName(v);
    if (f.t === 'cc') return ctx.ccName(v);
  }
  if (Array.isArray(v)) return k === 'seg' ? v.length + ' nota(s)' : v.map((x) => (typeof x === 'object' ? '…' : x)).join(', ');
  if (typeof v === 'object') return k === 'list' ? (v as unknown[]).length + ' centros de costo' : '(datos del formulario)';
  if (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)) return fd(v);
  if (typeof v === 'number') return fn(v);
  const s = String(v);
  return s.length > 120 ? s.slice(0, 117) + '…' : s;
}

/** Nombre legible del registro afectado. */
export function hNombre(ctx: HistCtx, h: Auditoria): string {
  const d: Record<string, unknown> = { ...(h.datos || {}) };
  for (const k in h.cambios || {}) d[k] = h.cambios![k].despues ?? h.cambios![k].antes;
  if (h.tabla === 'flota_docs') {
    const c = h.coleccion || '';
    const id = h.registro;
    const cur = (ctx.registros[c] || []).find((x) => x.id === id);
    const x: Record<string, unknown> = { ...d, ...(cur || {}) };
    if (c === 'vehiculos') return x.patente ? ctx.vName(x) + (x.modelo ? ' — ' + x.modelo : '') : id;
    if (c === 'personas') return String(x.nombre || id);
    if (c === 'config') return ({ general: 'Coberturas e imputación', dolar: 'Dólar', cecos: 'Centros de costo' } as Record<string, string>)[id] || id;
    if (c === 'imputaciones') return 'Cotización del mes ' + id;
    if (x.fecha)
      return (
        fd(String(x.fecha)) +
        (x.vehiculo && ctx.vehiculo(x.vehiculo) ? ' · ' + ctx.vName(ctx.vehiculo(x.vehiculo)) : '') +
        (x.persona && ctx.pName(x.persona) ? ' · ' + ctx.pName(x.persona) : '')
      );
    return id;
  }
  const n = String(d.nombre || d.descripcion || (h.tabla === 'parametros' ? d.clave : '') || '');
  return (d.fecha ? fd(String(d.fecha)) + (n ? ' · ' : '') : '') + n || h.registro;
}

export interface LineaDetalle { campo: string; antes?: string; despues?: string; valor?: string }

/** Qué cambió (modificación) o los datos principales (alta / baja), como lista. */
export function hDetalle(ctx: HistCtx, h: Auditoria, todo = false): { lineas: LineaDetalle[]; mas: boolean } {
  if (h.accion === 'modificación')
    return {
      lineas: Object.entries(h.cambios || {}).map(([k, c]) => ({
        campo: hCampo(ctx, h, k), antes: hVal(ctx, h, k, c.antes), despues: hVal(ctx, h, k, c.despues),
      })),
      mas: false,
    };
  const d = h.datos || {};
  const ks = Object.keys(d).filter(
    (k) => d[k] !== '' && d[k] != null && d[k] !== false && !(Array.isArray(d[k]) && !(d[k] as unknown[]).length) &&
      !(typeof d[k] === 'object' && !Array.isArray(d[k]) && k !== 'list'),
  );
  const n = todo ? ks.length : 6;
  return { lineas: ks.slice(0, n).map((k) => ({ campo: hCampo(ctx, h, k), valor: hVal(ctx, h, k, d[k]) })), mas: ks.length > n };
}

/** Resumen de una línea para la lista: qué campos cambiaron, o cuántos datos tenía el alta / la baja. */
export function hResumen(ctx: HistCtx, h: Auditoria): string {
  if (h.accion === 'modificación') {
    const cs = Object.keys(h.cambios || {}).map((k) => hCampo(ctx, h, k));
    if (!cs.length) return 'Sin cambios de datos';
    if (cs.length === 1) {
      const [k, c] = Object.entries(h.cambios || {})[0];
      return `${cs[0]}: ${hVal(ctx, h, k, c.antes)} → ${hVal(ctx, h, k, c.despues)}`;
    }
    return cs.length <= 3 ? cs.join(', ') : `${cs.slice(0, 3).join(', ')} y ${cs.length - 3} más`;
  }
  const n = hDetalle(ctx, h, true).lineas.length;
  return (h.accion === 'alta' ? 'Se cargó con ' : 'Tenía ') + (n === 1 ? '1 dato' : n + ' datos');
}

/** Texto plano del detalle, para el buscador. */
export const hDetalleTexto = (ctx: HistCtx, h: Auditoria) =>
  hDetalle(ctx, h, true).lineas.map((l) => `${l.campo}: ${l.valor ?? `${l.antes} → ${l.despues}`}`).join(' · ');

export const hFecha = (t: string) => {
  const d = new Date(t);
  return d.toLocaleDateString('es-AR') + ' ' + d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
};
export const ACCION: Record<Auditoria['accion'], { nivel: string; texto: string }> = {
  alta: { nivel: 'ok', texto: 'Agregó' },
  modificación: { nivel: 'info', texto: 'Modificó' },
  baja: { nivel: 'bad', texto: 'Borró' },
};

export const LIMITE = 1000;

/** Movimientos desde una fecha (hora de Argentina), los más recientes primero. */
export async function cargarHistorial(sb: SupabaseClient, desde: string): Promise<Auditoria[]> {
  const { data, error } = await sb
    .from('auditoria').select('*').gte('fecha', desde + 'T00:00:00-03:00')
    .order('fecha', { ascending: false }).limit(LIMITE);
  if (error) throw error;
  return data as Auditoria[];
}

/** Movimientos de un registro puntual. */
export async function cargarRegistro(sb: SupabaseClient, tabla: string, coleccion: string, id: string): Promise<Auditoria[]> {
  const { data, error } = await sb
    .from('auditoria').select('*').eq('tabla', tabla).eq('coleccion', coleccion).eq('registro', String(id))
    .order('fecha', { ascending: false }).limit(100);
  if (error) throw error;
  return data as Auditoria[];
}
