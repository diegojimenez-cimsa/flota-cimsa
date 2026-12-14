import { describe, expect, it } from 'vitest';
import { hojaViajesMes, nombreMes, viajesDelMes } from './viajesMes';
import type { ViajeCamion } from './types';

const V: ViajeCamion[] = [
  { id: 'b', fecha: '2026-11-19', detalle: 'Mercedes C/Semiremolque 14m', solicitante: 'Escobar Gabriel', obra: 'almacen la plata pta 3', km: 57, cc: '8730', valor: 160861 },
  { id: 'a', fecha: '2026-11-05', detalle: 'Mercedes Benz 7 mts', solicitante: 'Alan Escobar', obra: 'Central Dock sud', km: 6, cc: '7073', valor: 160861 },
  { id: 'c', fecha: '2026-12-04', detalle: 'Semi + Hidro', cc: '8644', valor: 587334 },
  { id: 'd', fecha: '2026-11-27', detalle: 'Sin CC', cc: '', valor: '100' },
];

describe('viajes del mes', () => {
  it('filtra y ordena por fecha', () => expect(viajesDelMes(V, '2026-11').map((v) => v.id)).toEqual(['a', 'b', 'd']));
  it('nombre del mes', () => expect(nombreMes('2026-11')).toBe('Noviembre 2026'));
  it('arma la planilla como las de la carpeta de imputaciones', () => {
    const { hoja, archivo, total } = hojaViajesMes(V, '2026-11', (v) => String(v.detalle));
    expect(archivo).toBe('Imputacion Noviembre 2026.xlsx');
    expect(hoja.name).toBe('Noviembre');
    expect(hoja.rows[0]).toEqual(['Fecha de Viaje', 'Solicitante', 'Camión', 'Obra', 'Kilómetros del recorrido', 'Centro de Costos', 'Valor']);
    expect(hoja.rows[1]).toEqual(['2026-11-05', 'Alan Escobar', 'Mercedes Benz 7 mts', 'Central Dock sud', 6, 7073, 160861]);
    expect(hoja.rows[3]).toEqual(['2026-11-27', '', 'Sin CC', '', '', '', 100]);
    expect(hoja.rows.at(-1)).toEqual(['', '', '', '', '', 'TOTAL', 321822]);
    expect(total).toBe(321822);
    expect(hoja.bold).toEqual([0, 4]);
  });
  it('mes sin viajes: solo encabezado y total en cero', () => {
    const { hoja, total } = hojaViajesMes(V, '2026-10', () => '');
    expect(hoja.rows).toHaveLength(2);
    expect(total).toBe(0);
  });
});

describe('planilla sobre la plantilla con el logo', () => {
  it('tabla desde B3, 17 renglones mínimos, TOTAL con fórmula, hoja con el nombre del mes y logo', async () => {
    const P = await import('./plantillaCamiones');
    const { archivosPlanillaMes } = await import('./viajesMes');
    const { archivos } = archivosPlanillaMes(P, V, '2026-11', (v) => String(v.detalle));
    const f = Object.fromEntries(archivos);
    const hoja = f['xl/worksheets/sheet1.xml'] as string;
    expect(hoja).toContain('<dimension ref="B3:H21"/>');
    expect(hoja).toContain('<c r="B4" s="5"><v>46331</v></c>');
    expect(hoja).toContain('<c r="H21" s="11"><f>SUM(H4:H20)</f><v>321822</v></c>');
    expect(hoja).toContain('<drawing r:id="rId1"/>');
    expect(hoja).toContain('<col min="5" max="5" width="28"');
    expect(f['xl/workbook.xml']).toContain('name="Noviembre"');
    expect(f['xl/sharedStrings.xml']).toContain('<t xml:space="preserve">Alan Escobar</t>');
    expect((f['xl/media/image1.png'] as Uint8Array).length).toBe(149331);
  });
  it('si hay más de 17 viajes la tabla se alarga', async () => {
    const P = await import('./plantillaCamiones');
    const { archivosPlanillaMes } = await import('./viajesMes');
    const muchos = Array.from({ length: 20 }, (_, i) => ({ id: 'x' + i, fecha: '2026-11-10', valor: 1 }));
    const hoja = Object.fromEntries(archivosPlanillaMes(P, muchos, '2026-11', () => '').archivos)['xl/worksheets/sheet1.xml'] as string;
    expect(hoja).toContain('<f>SUM(H4:H23)</f><v>20</v>');
    expect(hoja).toContain('<col min="5" max="5" width="10.77734375"');
  });
});
