import { describe, expect, it } from 'vitest';
import { rutaFoto } from './db';

describe('fotos privadas', () => {
  it('ruta guardada tal cual', () => {
    expect(rutaFoto('devoluciones/2026-12/abc.jpg')).toBe('devoluciones/2026-12/abc.jpg');
  });
  it('links públicos o firmados de antes', () => {
    expect(rutaFoto('https://x.supabase.co/storage/v1/object/public/flota-fotos/devoluciones/2026-12/abc.jpg')).toBe('devoluciones/2026-12/abc.jpg');
    expect(rutaFoto('https://x.supabase.co/storage/v1/object/sign/flota-fotos/devoluciones/a%20b.jpg?token=1')).toBe('devoluciones/a b.jpg');
  });
  it('otras cosas no son fotos del bucket', () => {
    expect(rutaFoto('blob:abc')).toBeNull();
    expect(rutaFoto('local-123')).toBeNull();
    expect(rutaFoto('https://otro.com/foto.jpg')).toBeNull();
  });
});
