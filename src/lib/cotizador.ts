/**
 * Cotizador de viajes de camión: la misma cuenta que la planilla
 * «600 - COTIZADOR SERVICIOS DE LOGISTICA.xlsx» (hojas COTIZADOR e INFORMACIÓN SOPORTE),
 * con los valores guardados en las tablas `parametros` y `vehiculos` de la base.
 * Sin acceso a la base ni al DOM: todo se puede probar con tests.
 */

/** Parámetros del modelo (tabla `parametros`: clave → valor). */
export type Parametros = Record<string, number>;

/** Vehículo / configuración tarifada (tabla `vehiculos` del cotizador). */
export interface VehTarifa {
  id: number;
  nombre: string;
  orden?: number;
  activo?: boolean;
  tipo: 'km' | 'solo_chofer';
  hidro: boolean;
  /** usa el $ por km de otro vehículo (ej.: Semi + hidro-grúa usa el del Semi) */
  costos_de?: number | null;
  km_dia?: number | null;
  litros_100km?: number | null;
  combustible_ref?: 'gasoil' | 'valor_dolar';
  valor_moneda?: 'ARS' | 'USD';
  valor_monto?: number | null;
  tc_tipo?: 'bna' | 'fijo';
  tc_fijo?: number | null;
  patente?: number | null;
  seguro?: number | null;
}

export type TipoDia = 'normal' | 'sabado' | 'domingo';
export const TIPOS_DIA: [TipoDia, string][] = [['normal', 'Normal'], ['sabado', 'Sábado'], ['domingo', 'Domingo o feriado']];

/** Datos del viaje que pide la planilla. */
export interface EntradaViaje {
  /** km del tramo (una vía) */
  km: number;
  cliente: 'interno' | 'externo';
  /** jornada del día 1 (ida con carga) */
  dia: TipoDia;
  /** jornada del día 2 (vuelta), solo con estadía */
  dia2: TipoDia;
  estadia: boolean;
  regresoConCarga: boolean;
  ayudante: boolean;
  horasHidro: number;
  /** solo para «Solo chofer» */
  diasChofer: number;
  peajesExtra: number;
}

/** [concepto, importe, cómo se calculó] */
export type ItemCotizacion = [string, number, string];

export interface Cotizacion {
  items: ItemCotizacion[];
  total: number;
  /** $ por km del vehículo (0 en «Solo chofer») */
  precioKm: number;
  kmFacturables: number;
  dias: number;
}

const p0 = (p: Parametros, k: string, def = 0) => (Number.isFinite(+p[k]) ? +p[k] : def);
const rd = Math.round;
const pesos = (n: number, dec = 0) => '$' + n.toLocaleString('es-AR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const fac = (n: number) => String(n).replace('.', ',');

/** Jornal del chofer: hora × cargas sociales × horas por jornal. */
export const jornal = (p: Parametros) => p0(p, 'hora_chofer') * p0(p, 'factor_cargas', 1) * p0(p, 'horas_jornal', 9);

/** Detalle del costo por km de un vehículo (hoja INFORMACIÓN SOPORTE). */
export function costoKm(v: VehTarifa, vehs: VehTarifa[], p: Parametros) {
  if (v.tipo === 'solo_chofer') return { sueldo: 0, combustible: 0, amortizacion: 0, patente: 0, seguro: 0, mantenimiento: 0, utilidad: 0, total: 0 };
  const base = v.costos_de ? vehs.find((x) => x.id === v.costos_de) : undefined;
  if (base && base.id !== v.id) return costoKm(base, vehs, p);
  const kmDia = +(v.km_dia || 0);
  if (!kmDia) throw new Error(`«${v.nombre}» no tiene km por día cargados`);
  const diasMes = p0(p, 'dias_mes', 22);
  const litro = v.combustible_ref === 'valor_dolar' ? p0(p, 'valor_dolar') : p0(p, 'gasoil');
  const tc = v.tc_tipo === 'fijo' ? +(v.tc_fijo || 0) : p0(p, 'tc_bna');
  const valorArs = +(v.valor_monto || 0) * (v.valor_moneda === 'USD' ? tc : 1);
  const sueldo = jornal(p) / kmDia;
  const combustible = (litro * +(v.litros_100km || 0)) / 100;
  // la planilla divide el valor por (km por día para amortizar × días del mes) y después por los km por día del vehículo
  const amortizacion = valorArs / (p0(p, 'km_dia_amortizacion', 100) * diasMes) / kmDia;
  const patente = +(v.patente || 0) / (kmDia * diasMes);
  const seguro = +(v.seguro || 0) / (kmDia * diasMes);
  const mantenimiento = combustible * p0(p, 'mantenimiento_pct');
  const sub = sueldo + combustible + amortizacion + patente + seguro + mantenimiento;
  const utilidad = sub * p0(p, 'utilidad_pct');
  return { sueldo, combustible, amortizacion, patente, seguro, mantenimiento, utilidad, total: sub + utilidad };
}

export const precioKm = (v: VehTarifa, vehs: VehTarifa[], p: Parametros) => costoKm(v, vehs, p).total;

/** Tipo de jornada según la fecha: sábado, domingo o feriado (tabla `feriados`). */
export function tipoDia(fecha: string, feriados: string[] = []): TipoDia {
  if (!/^\d{4}-\d\d-\d\d$/.test(fecha || '')) return 'normal';
  if (feriados.includes(fecha)) return 'domingo';
  const [y, m, d] = fecha.split('-').map(Number);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return w === 0 ? 'domingo' : w === 6 ? 'sabado' : 'normal';
}

const recargo = (p: Parametros, d: TipoDia) => (d === 'sabado' ? p0(p, 'recargo_sabado') : d === 'domingo' ? p0(p, 'recargo_domingo') : 0);
const NOMBRE_DIA: Record<TipoDia, string> = { normal: 'normal', sabado: 'sábado', domingo: 'domingo o feriado' };

/** Precio del viaje (hoja COTIZADOR, celda H17) con su desglose. */
export function cotizarViaje(e: EntradaViaje, v: VehTarifa, vehs: VehTarifa[], p: Parametros): Cotizacion {
  const solo = v.tipo === 'solo_chofer';
  const externo = e.cliente === 'externo';
  const fCliente = externo ? p0(p, 'markup_externo', 1) : 1;
  const kmFact = Math.max(+e.km || 0, p0(p, 'km_minimo'));
  const pk = solo ? 0 : precioKm(v, vehs, p);
  const jor = jornal(p);
  const r1 = recargo(p, e.dia);
  const r2 = recargo(p, e.dia2);
  const dias = solo ? Math.max(1, rd(+e.diasChofer || 0)) : e.estadia ? 2 : 1;
  const fIdaVuelta = e.regresoConCarga ? p0(p, 'factor_con_carga', 1) : p0(p, 'factor_sin_carga', 1);
  const tramos = p0(p, 'tramos_peaje', 2);
  const peajeKm = p0(p, 'peaje_km');
  const extCli = externo ? ` × ${fac(fCliente)} (externo)` : '';
  const items: ItemCotizacion[] = [];

  if (solo) {
    items.push(['Chofer', rd(dias * jor * (1 + p0(p, 'utilidad_chofer')) * fCliente),
      `${dias} ${dias === 1 ? 'día' : 'días'} × jornal ${pesos(jor)} + ${rd(p0(p, 'utilidad_chofer') * 100)}% utilidad${extCli}`]);
    items.push([`Recargo jornada (${NOMBRE_DIA[e.dia]})`, rd(dias * jor * r1), r1 ? `jornal × ${fac(r1)} × ${dias}` : 'sin recargo']);
  } else {
    items.push(['Transporte', rd(kmFact * pk * fIdaVuelta * fCliente),
      `${kmFact} km × ${pesos(pk, 2)}/km × ${fac(fIdaVuelta)}${e.regresoConCarga ? ' (vuelve con carga)' : ' (vuelve vacío)'}${extCli}`]);
    items.push(['Peajes incluidos', rd(kmFact * peajeKm * tramos * fCliente), `${kmFact} km × ${pesos(peajeKm)} × ${tramos}${extCli}`]);
    items.push([`Recargo día 1 (${NOMBRE_DIA[e.dia]})`, rd(jor * r1), r1 ? `jornal × ${fac(r1)}` : 'sin recargo']);
    if (e.estadia) items.push([`Día 2 por estadía (${NOMBRE_DIA[e.dia2]})`, rd(jor * (1 + r2)), `jornal × ${fac(1 + r2)}`]);
  }
  if (e.ayudante) items.push(['Ayudante', p0(p, 'ayudante_dia') * dias, `${dias} ${dias === 1 ? 'día' : 'días'} × ${pesos(p0(p, 'ayudante_dia'))}`]);
  if (v.hidro) {
    const normal = e.dia === 'normal';
    const tarifa = normal
      ? externo ? p0(p, 'hidro_hora_ext') : p0(p, 'hidro_hora_int')
      : (e.dia === 'sabado' ? p0(p, 'hidro_hora_sab') : p0(p, 'hidro_hora_dom')) * (externo ? p0(p, 'hidro_factor_ext_finde', 1) : 1);
    const min = normal ? (externo ? p0(p, 'hidro_min_ext') : p0(p, 'hidro_min_int')) : p0(p, 'hidro_min_finde');
    const horas = Math.max(+e.horasHidro || 0, min);
    items.push(['Hidro-grúa', rd(horas * tarifa), `${fac(horas)} h (mín. ${min}) × ${pesos(tarifa)}`]);
  }
  if (+e.peajesExtra) items.push(['Peajes extra', rd(+e.peajesExtra), '']);
  const total = items.reduce((t, x) => t + x[1], 0);
  return { items, total, precioKm: pk, kmFacturables: solo ? 0 : kmFact, dias };
}
