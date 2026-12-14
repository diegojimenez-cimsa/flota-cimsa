import { describe, expect, it } from 'vitest';
import { cecosTexto, errUsr, fusionarCecos, numOr, ordenarCecos, parsearCecos, validarCecos } from './ajustes';

describe('ajustes', () => {
  it('centros de costo: texto ida y vuelta', () => {
    const c: [string, string][] = [['8730', 'YPF TDS'], ['587', 'TM Sora - Dock']];
    expect(parsearCecos(cecosTexto(c))).toEqual(c);
  });
  it('líneas vacías, espacios y CC sin nombre', () => {
    expect(parsearCecos('  8730 -  YPF  \n\n9012\n')).toEqual([['8730', 'YPF'], ['9012', '']]);
  });
  it('números con valor por defecto', () => {
    expect([numOr('0.5', 0.67), numOr('', 0.67), numOr('abc', 22), numOr('0', 22)]).toEqual([0.5, 0.67, 22, 22]);
  });
  it('errores de usuarios', () => {
    expect(errUsr({ message: 'Tiene que quedar al menos un administrador' })).toBe('Tiene que quedar al menos un administrador');
    expect(errUsr({ code: '23505', message: 'duplicate' })).toBe('Ese email ya está habilitado');
    expect(errUsr(null)).toBe('No se pudo guardar: error');
  });
});

describe('editor de centros de costo', () => {
  it('ignora filas vacías, limpia espacios y marca códigos repetidos o faltantes', () => {
    const { errores, lista } = validarCecos([
      { id: 1, cc: ' 8730 ', nombre: ' YPF   TDS ' },
      { id: 2, cc: '', nombre: '' },
      { id: 3, cc: '', nombre: 'Sin código' },
      { id: 4, cc: '8730', nombre: 'Otro' },
      { id: 5, cc: '12 3', nombre: 'x' },
    ]);
    expect(lista).toEqual([['8730', 'YPF TDS']]);
    expect(Object.keys(errores).map(Number).sort()).toEqual([1, 3, 4, 5]);
    expect(errores[3]).toBe('Falta el código');
  });
  it('pegar una lista agrega los nuevos y actualiza nombres', () => {
    const r = fusionarCecos([['8730', 'YPF'], ['587', 'TM Sora']], '8730 - YPF TDS\n9012 - Nueva obra\n587');
    expect(r).toEqual({ lista: [['8730', 'YPF TDS'], ['587', 'TM Sora'], ['9012', 'Nueva obra']], nuevos: 1, actualizados: 1 });
  });
  it('ordena por código de forma natural', () => {
    expect(ordenarCecos([['8730', 'a'], ['587', 'b'], ['1100', 'c']]).map((x) => x[0])).toEqual(['587', '1100', '8730']);
  });
});
