/**
 * Cotización del dólar Banco Nación (billete) desde DolarApi (dolarapi.com, gratuita y sin clave).
 * Solo se consulta cuando alguien toca «Traer cotización» en Ajustes: la app nunca la cambia sola.
 */
export const URL_DOLAR_BNA = 'https://dolarapi.com/v1/dolares/oficial';

export interface CotizacionBNA {
  venta: number;
  compra: number | null;
  /** día de la cotización (AAAA-MM-DD, hora de Argentina) */
  fecha: string;
  /** hora de actualización (HH:MM, hora de Argentina) */
  hora: string;
}

/** Valida y convierte la respuesta de DolarApi; null si no trae una venta válida. */
export function leerCotizacion(j: unknown): CotizacionBNA | null {
  const o = (j || {}) as { venta?: unknown; compra?: unknown; fechaActualizacion?: unknown };
  const venta = Number(o.venta);
  if (!(venta > 0)) return null;
  const compra = Number(o.compra) > 0 ? Number(o.compra) : null;
  const t = new Date(String(o.fechaActualizacion ?? ''));
  if (isNaN(t.getTime())) return { venta, compra, fecha: '', hora: '' };
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(t).map((x) => [x.type, x.value]),
  );
  return { venta, compra, fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}

/** Pide la cotización; tira un error si la API no responde a tiempo o responde algo raro. */
export async function traerDolarBNA(f: typeof fetch = fetch, ms = 8000): Promise<CotizacionBNA> {
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await f(URL_DOLAR_BNA, { signal: ctl.signal, cache: 'no-store' });
    if (!r.ok) throw new Error('respuesta ' + r.status);
    const c = leerCotizacion(await r.json());
    if (!c) throw new Error('respuesta sin cotización');
    return c;
  } finally {
    clearTimeout(to);
  }
}
