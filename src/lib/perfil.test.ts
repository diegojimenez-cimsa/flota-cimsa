import { describe, expect, it } from 'vitest';
import { iniciales, nombreDeEmail } from './perfil';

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
