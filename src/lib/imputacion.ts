/**
 * Cálculo de la imputación mensual de vehículos (sin acceso a la base ni al DOM).
 *
 * Camionetas y autos: US$ mensual × dólar × factor = alquiler interno mensual;
 * ÷ días base = valor diario; × días de uso (inclusive), con tope en el mensual.
 * Las entregas que cruzan meses se cortan en el mes pedido.
 * Camiones: se imputa el valor cargado en cada viaje.
 */
import { dn, lastDay, type ISODate } from './format';
import type { Entrega, Vehiculo, ViajeCamion, ConfigGeneral } from './types';

export interface FilaCamioneta {
  e: Entrega;
  v: Vehiculo;
  cc: string;
  /** primer y último día imputado dentro del mes */
  a: ISODate;
  b: ISODate;
  /** sin devolución y el mes todavía no terminó */
  curso: boolean;
  dias: number;
  usd: number;
  /** valor mensual de mercado en pesos */
  mer: number;
  /** alquiler interno mensual */
  int: number;
  anual: number;
  /** valor diario */
  dia: number;
  imp: number;
}

export interface ResumenCC {
  cc: string;
  cam: number;
  via: number;
  dias: number;
  nv: number;
  imp: number;
  mer: number | 'varios' | '';
  int: number | 'varios' | '';
  anual: number | 'varios' | '';
  dia: number | 'varios' | '';
}

export interface Imputacion {
  rows: FilaCamioneta[];
  trips: ViajeCamion[];
  res: ResumenCC[];
  rate: number;
  fac: number;
  facA: number;
  base: number;
  /** el dólar está fijado para el mes (imputaciones/AAAA-MM) */
  fixed: boolean;
  sinUSD: string[];
  tCam: number;
  tVia: number;
  total: number;
}

export interface EntradaImputacion {
  /** mes 'AAAA-MM' */
  ym: string;
  /** fecha de hoy, para cortar las entregas abiertas del mes en curso */
  hoy: ISODate;
  entregas: Entrega[];
  viajes: ViajeCamion[];
  vehiculos: Vehiculo[];
  /** dólar fijado para el mes (documento imputaciones/AAAA-MM) */
  dolarMes?: number | null;
  /** dólar general (config/dolar) si el mes no tiene uno fijado */
  dolarVenta?: number | null;
  cfg?: ConfigGeneral;
  /** nombre a mostrar de una unidad sin valor US$ */
  nombre?: (v: Vehiculo) => string;
}

const r2 = (x: number) => Math.round(x * 100) / 100;

export function calcularImputacion(i: EntradaImputacion): Imputacion {
  const { ym, hoy } = i;
  const ini = ym + '-01';
  const fin = lastDay(ym);
  const cfg = i.cfg || {};
  const rate = +(i.dolarMes || i.dolarVenta || 0);
  const fac = +(cfg.factor ?? 0.67);
  const facA = +(cfg.factorAnual ?? 0.67);
  const base = +(cfg.diasBase || 22);
  const nombre = i.nombre || ((v: Vehiculo) => v.patente);
  const vehPorId = new Map(i.vehiculos.map((v) => [v.id, v]));

  const rows: FilaCamioneta[] = [];
  const sinUSD = new Set<string>();
  for (const e of i.entregas) {
    if (e.fecha > fin || (e.fechaDev && e.fechaDev < ini)) continue;
    const v = vehPorId.get(e.vehiculo);
    if (!v) continue;
    const usd = +(v.valorUSD || 0);
    if (!usd) {
      sinUSD.add(nombre(v));
      continue;
    }
    const a = e.fecha > ini ? e.fecha : ini;
    let b = e.fechaDev || (fin < hoy ? fin : hoy);
    if (b > fin) b = fin;
    const curso = !e.fechaDev && fin >= hoy;
    if (b < a) continue;
    const dias = (dn(b) as number) - (dn(a) as number) + 1;
    const mer = usd * rate;
    const int = mer * fac;
    const dia = int / base;
    rows.push({ e, v, cc: e.cc || '', a, b, curso, dias, usd, mer, int, anual: mer * facA, dia, imp: Math.min(dia * dias, int) });
  }
  rows.sort(
    (x, y) => String(x.v.movil).localeCompare(String(y.v.movil), undefined, { numeric: true }) || x.a.localeCompare(y.a),
  );

  const trips = i.viajes.filter((x) => x.fecha >= ini && x.fecha <= fin).sort((a, b) => a.fecha.localeCompare(b.fecha));

  type Acum = { cc: string; cam: number; via: number; dias: number; nv: number; u: Record<'mer' | 'int' | 'anual' | 'dia', Set<number>> };
  const by: Record<string, Acum> = {};
  const g = (k: string) =>
    (by[k] ||= { cc: k, cam: 0, via: 0, dias: 0, nv: 0, u: { mer: new Set(), int: new Set(), anual: new Set(), dia: new Set() } });
  for (const r of rows) {
    const o = g(r.cc || '—');
    o.cam += r.imp;
    o.dias += r.dias;
    for (const k of ['mer', 'int', 'anual', 'dia'] as const) o.u[k].add(r2(r[k]));
  }
  for (const t of trips) {
    const o = g(t.cc || '—');
    o.via += +(t.valor || 0);
    o.nv++;
  }
  const one = (st: Set<number>) => (st.size === 1 ? [...st][0] : st.size ? ('varios' as const) : ('' as const));
  const res: ResumenCC[] = Object.values(by)
    .map(({ u, ...o }) => ({ ...o, imp: o.cam + o.via, mer: one(u.mer), int: one(u.int), anual: one(u.anual), dia: one(u.dia) }))
    .sort((a, b) => (+a.cc || 1e9) - (+b.cc || 1e9));

  const tCam = rows.reduce((t, r) => t + r.imp, 0);
  const tVia = trips.reduce((t, x) => t + (+(x.valor || 0)), 0);
  return { rows, trips, res, rate, fac, facA, base, fixed: !!i.dolarMes, sinUSD: [...sinUSD], tCam, tVia, total: tCam + tVia };
}
