import { describe, expect, it } from 'vitest';
import { paginadorHTML, paginar, rango } from './paginado';

const l = Array.from({ length: 23 }, (_, i) => i);

describe('paginar', () => {
  it('corta la página pedida', () => {
    const p = paginar(l, 1, 10);
    expect(p.items).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
    expect(p.paginas).toBe(3);
    expect(rango(p)).toBe('11–20 de 23');
  });
  it('ajusta páginas fuera de rango', () => {
    expect(paginar(l, 9, 10).pag).toBe(2);
    expect(paginar(l, 9, 10).items).toEqual([20, 21, 22]);
    expect(paginar(l, -3, 10).pag).toBe(0);
  });
  it('lista vacía', () => {
    const p = paginar([], 0, 10);
    expect(p).toMatchObject({ pag: 0, paginas: 1, desde: 0, hasta: 0, total: 0 });
    expect(paginadorHTML(p, 'x')).toBe('');
  });
  it('deshabilita los extremos', () => {
    const h = paginadorHTML(paginar(l, 0, 10), 'x');
    expect(h).toMatch(/data-pag="-1" disabled/);
    expect(h).not.toMatch(/data-pag="1" disabled/);
  });
});
