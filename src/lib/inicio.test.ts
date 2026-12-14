import { describe, expect, it } from 'vitest';
import { hace, indicadores, ordenarAvisos, resumen, saludo, type Aviso } from './inicio';

const av = (nivel: Aviso['nivel'], titulo: string): Aviso => ({ nivel, titulo, detalle: '', seccion: 'vehiculos', id: '' });

describe('inicio', () => {
  it('ordena críticos, atención e info, sin mezclar el orden dentro de cada nivel', () => {
    const r = ordenarAvisos([av('info', 'a'), av('warn', 'b'), av('bad', 'c'), av('warn', 'd'), av('bad', 'e')]);
    expect(r.map(x => x.titulo).join('')).toBe('cebda');
  });

  it('saluda según la hora', () => {
    expect(saludo(9, 'Diego')).toBe('Buen día, Diego');
    expect(saludo(15, '')).toBe('Buenas tardes');
    expect(saludo(21, 'Ana')).toBe('Buenas noches, Ana');
  });

  it('arma el resumen con singular y plural', () => {
    expect(resumen(1, 0, 0)).toBe('1 unidad afuera, nada urgente');
    expect(resumen(0, 0, 1)).toBe('0 unidades afuera, 1 aviso para revisar');
    expect(resumen(3, 2, 5)).toBe('3 unidades afuera, 2 alertas para resolver');
  });

  it('dice hace cuánto salió la unidad', () => {
    expect(hace(0)).toBe('desde hoy');
    expect(hace(1)).toBe('hace 1 día');
    expect(hace(12)).toBe('hace 12 días');
  });

  it('arma los indicadores', () => {
    const k = indicadores({ activas: 20, enFlota: 23, afuera: 0, disponibles: 18, enTaller: ['AB1', 'AB2', 'AB3'], aptas: 25, personas: 26, criticas: 0, avisos: 2, puedeEditar: false });
    expect(k[1].pie).toBe('');
    expect(k[2].pie).toBe('');
    expect(k[3]).toMatchObject({ valor: 3, estado: 'warn', pie: 'AB1, AB2…' });
    expect(k[4]).toMatchObject({ valor: '25/26', estado: 'warn', pie: '1 sin habilitar' });
    expect(k[5]).toMatchObject({ estado: 'ok', pie: '2 para revisar' });
  });
});
