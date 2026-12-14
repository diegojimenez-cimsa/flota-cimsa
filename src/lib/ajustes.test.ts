import { describe, expect, it } from 'vitest';
import { cecosTexto, errUsr, numOr, parsearCecos } from './ajustes';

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
