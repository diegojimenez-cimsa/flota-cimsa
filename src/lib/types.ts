/** Tipos de los registros que guarda la app en la tabla flota_docs (campo data). */
import type { ISODate } from './format';

export interface Vehiculo {
  id: string;
  movil?: number | null;
  patente: string;
  modelo?: string;
  tipo?: string;
  estado?: string;
  km?: number | null;
  /** valor de mercado mensual en dólares (base de la imputación por día) */
  valorUSD?: number | null;
  [k: string]: unknown;
}

export interface Persona {
  id: string;
  nombre: string;
  [k: string]: unknown;
}

export interface Entrega {
  id: string;
  fecha: ISODate;
  fechaDev?: ISODate | null;
  vehiculo: string;
  persona?: string;
  cc?: string;
  obra?: string;
  [k: string]: unknown;
}

export interface ViajeCamion {
  id: string;
  fecha: ISODate;
  vehiculo?: string;
  /** configuración / tipo de camión (cuando no hay unidad asignada se muestra esto) */
  detalle?: string;
  cc?: string;
  valor?: number | string | null;
  [k: string]: unknown;
}

/** Documento config/general */
export interface ConfigGeneral {
  factor?: number;
  factorAnual?: number;
  diasBase?: number;
  [k: string]: unknown;
}

/** Fila de la tabla auditoria (la completa un trigger de la base). */
export interface Auditoria {
  id: number;
  fecha: string;
  usuario: string | null;
  tabla: string;
  coleccion: string | null;
  registro: string;
  accion: 'alta' | 'modificación' | 'baja';
  cambios: Record<string, { antes: unknown; despues: unknown }> | null;
  datos: Record<string, unknown> | null;
}
