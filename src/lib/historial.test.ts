import { describe, expect, it } from 'vitest';
import { hResumen, type HistCtx } from './historial';
import type { Auditoria } from './types';

const ctx: HistCtx = {
  campos: { vehiculos: [{ k: 'estado', l: 'Estado' }, { k: 'km', l: 'Km actual', t: 'number' }, { k: 'modelo', l: 'Modelo' }, { k: 'motor', l: 'Motor' }] },
  registros: {}, vehiculo: () => undefined, vName: () => '', pName: () => '', ccName: () => '',
};
const mov = (accion: Auditoria['accion'], x: Partial<Auditoria>): Auditoria =>
  ({ id: 1, fecha: '2026-12-14T12:00:00Z', usuario: 'a@b.com', tabla: 'flota_docs', coleccion: 'vehiculos', registro: 'v1', accion, cambios: null, datos: null, ...x });

describe('resumen del historial', () => {
  it('un solo cambio muestra antes y después', () => {
    expect(hResumen(ctx, mov('modificación', { cambios: { estado: { antes: 'Activo', despues: 'En taller' } } }))).toBe('Estado: Activo → En taller');
  });
  it('varios cambios listan los datos, con «y N más» desde el cuarto', () => {
    const c = (v: number) => ({ antes: v, despues: v + 1 });
    expect(hResumen(ctx, mov('modificación', { cambios: { estado: c(1), km: c(2) } }))).toBe('Estado, Km actual');
    expect(hResumen(ctx, mov('modificación', { cambios: { estado: c(1), km: c(2), modelo: c(3), motor: c(4) } }))).toBe('Estado, Km actual, Modelo y 1 más');
  });
  it('alta y baja cuentan los datos', () => {
    expect(hResumen(ctx, mov('alta', { datos: { estado: 'Activo', km: 100, modelo: '' } }))).toBe('Se cargó con 2 datos');
    expect(hResumen(ctx, mov('baja', { datos: { estado: 'Baja' } }))).toBe('Tenía 1 dato');
  });
});
