/** Paginado simple de listas que ya están en memoria. */

export interface Pagina<T> {
  items: T[];
  /** página actual (0 = primera), ya ajustada al rango válido */
  pag: number;
  paginas: number;
  desde: number;
  hasta: number;
  total: number;
}

export function paginar<T>(lista: T[], pag: number, tam: number): Pagina<T> {
  const total = lista.length;
  const paginas = Math.max(1, Math.ceil(total / tam));
  const p = Math.min(Math.max(0, Math.floor(pag) || 0), paginas - 1);
  const desde = p * tam;
  const items = lista.slice(desde, desde + tam);
  return { items, pag: p, paginas, desde: total ? desde + 1 : 0, hasta: desde + items.length, total };
}

/** Texto «1–10 de 35». */
export const rango = (p: Pagina<unknown>) => `${p.desde}–${p.hasta} de ${p.total}`;

/** Botonera en HTML (para las vistas que todavía arman HTML a mano). Los botones llevan data-pag con la página destino. */
export function paginadorHTML(p: Pagina<unknown>, id: string): string {
  if (p.paginas <= 1) return '';
  return `<nav class="pager" id="${id}" aria-label="Páginas">`
    + `<button type="button" class="sec sm" data-pag="${p.pag - 1}" ${p.pag === 0 ? 'disabled' : ''} aria-label="Página anterior">‹ Anterior</button>`
    + `<span class="status">Página ${p.pag + 1} de ${p.paginas} · ${rango(p)}</span>`
    + `<button type="button" class="sec sm" data-pag="${p.pag + 1}" ${p.pag >= p.paginas - 1 ? 'disabled' : ''} aria-label="Página siguiente">Siguiente ›</button>`
    + `</nav>`;
}
