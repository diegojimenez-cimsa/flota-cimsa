import { describe, expect, it } from 'vitest';
import { inactivo, iniciales, nombreDeEmail, textoIngreso } from './perfil';

describe('perfil', () => {
  it('arma el nombre desde el email', () => {
    expect(nombreDeEmail('diego.jimenez@cimsaservicios.com')).toBe('Diego Jimenez');
    expect(nombreDeEmail('ana_perez2@x.com')).toBe('Ana Perez2');
    expect(nombreDeEmail('flota.2024@x.com')).toBe('Flota');
  });
  it('calcula iniciales', () => {
    expect(iniciales('diego.jimenez@cimsaservicios.com')).toBe('DJ');
    expect(iniciales('djimenez@x.com')).toBe('DJ');
    expect(iniciales('a@x.com')).toBe('A');
    expect(iniciales('')).toBe('?');
  });
});

describe('último ingreso', () => {
  const ahora = new Date(2026, 11, 14, 18, 0);
  it('dice hoy, ayer, hace N días o la fecha', () => {
    expect(textoIngreso(new Date(2026, 11, 14, 9, 5).toISOString(), true, ahora)).toBe('Hoy, 09:05');
    expect(textoIngreso(new Date(2026, 11, 13, 23, 40).toISOString(), true, ahora)).toBe('Ayer, 23:40');
    expect(textoIngreso(new Date(2026, 11, 10, 12, 0).toISOString(), true, ahora)).toBe('Hace 4 días');
    expect(textoIngreso(new Date(2026, 10, 2, 12, 0).toISOString(), true, ahora)).toBe('02/11/2026');
  });
  it('distingue sin cuenta y nunca entró', () => {
    expect(textoIngreso(null, false, ahora)).toBe('Sin cuenta creada');
    expect(textoIngreso(null, true, ahora)).toBe('Nunca entró');
  });
  it('marca inactivo a los 30 días', () => {
    expect(inactivo(new Date(2026, 10, 13).toISOString(), ahora)).toBe(true);
    expect(inactivo(new Date(2026, 11, 1).toISOString(), ahora)).toBe(false);
    expect(inactivo(null, ahora)).toBe(false);
  });
});
