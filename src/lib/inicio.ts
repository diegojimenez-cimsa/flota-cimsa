/** Cálculos de la solapa Inicio que no dependen de la pantalla (textos, orden de avisos e indicadores). */

export type Nivel = 'bad' | 'warn' | 'info';

/** Un renglón de «Requiere atención». `seccion` es la solapa a la que lleva; `id`, el registro a abrir (vacío = solo ir a la solapa). */
export interface Aviso {
  nivel: Nivel;
  titulo: string;
  detalle: string;
  seccion: string;
  id: string;
}

/** Una unidad entregada, para la tabla «Dónde está cada unidad». */
export interface UnidadAfuera {
  entrega: string;
  unidad: string;
  conductor: string;
  cc: string;
  obra: string;
  desde: string;
  /** días desde la entrega (0 = hoy) */
  dias: number;
}

export interface Indicador {
  valor: string | number;
  texto: string;
  href: string;
  estado: '' | 'info' | 'warn' | 'ok' | 'alert';
  pie: string;
}

const ORDEN: Record<Nivel, number> = { bad: 0, warn: 1, info: 2 };

/** Críticos primero, después atención y al final informativos; dentro de cada nivel se respeta el orden original. */
export const ordenarAvisos = (al: Aviso[]) => [...al].sort((a, b) => ORDEN[a.nivel] - ORDEN[b.nivel]);

export const etiquetaNivel = (n: Nivel) => (n === 'bad' ? 'Crítico' : n === 'warn' ? 'Atención' : 'Info');

export const saludo = (hora: number, nombre: string) =>
  (hora < 13 ? 'Buen día' : hora < 20 ? 'Buenas tardes' : 'Buenas noches') + (nombre ? ', ' + nombre : '');

/** «Lunes, 14 de diciembre» */
export function fechaLarga(d: Date) {
  const t = d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  return t[0].toUpperCase() + t.slice(1);
}

const plural = (n: number, uno: string, varios: string) => (n === 1 ? '1 ' + uno : n + ' ' + varios);

/** «2 unidades afuera, 1 alerta para resolver» */
export function resumen(afuera: number, criticas: number, avisos: number) {
  const estado = criticas
    ? plural(criticas, 'alerta para resolver', 'alertas para resolver')
    : avisos
      ? plural(avisos, 'aviso para revisar', 'avisos para revisar')
      : 'nada urgente';
  return plural(afuera, 'unidad afuera', 'unidades afuera') + ', ' + estado;
}

export const hace = (dias: number) => (dias <= 0 ? 'desde hoy' : dias === 1 ? 'hace 1 día' : 'hace ' + dias + ' días');

export interface DatosIndicadores {
  activas: number;
  enFlota: number;
  afuera: number;
  disponibles: number;
  /** nombres cortos de las unidades en taller */
  enTaller: string[];
  aptas: number;
  personas: number;
  criticas: number;
  avisos: number;
  puedeEditar: boolean;
}

/** La franja de números de arriba; cada uno lleva a su sección. */
export function indicadores(d: DatosIndicadores): Indicador[] {
  const nt = d.enTaller.length;
  const faltan = d.personas - d.aptas;
  return [
    { valor: d.activas, texto: 'Unidades activas', href: '#vehiculos', estado: 'info', pie: 'de ' + d.enFlota + ' en la flota' },
    { valor: d.afuera, texto: 'Entregadas ahora', href: '#entregas', estado: '', pie: d.afuera ? 'Ver entregas' : '' },
    { valor: d.disponibles, texto: 'Disponibles', href: '#entregar', estado: '', pie: d.puedeEditar && d.disponibles ? 'Entregar una' : '' },
    { valor: nt, texto: 'En taller', href: '#vehiculos', estado: nt ? 'warn' : '', pie: nt ? d.enTaller.slice(0, 2).join(', ') + (nt > 2 ? '…' : '') : '' },
    { valor: d.aptas + '/' + d.personas, texto: 'Personas habilitadas', href: '#personas', estado: faltan > 0 ? 'warn' : 'ok', pie: faltan > 0 ? faltan + ' sin habilitar' : 'Todas en regla' },
    { valor: d.criticas, texto: 'Alertas críticas', href: '#atencion', estado: d.criticas ? 'alert' : 'ok', pie: d.criticas ? 'Ver cuáles' : d.avisos ? d.avisos + ' para revisar' : 'Todo en orden' },
  ];
}
