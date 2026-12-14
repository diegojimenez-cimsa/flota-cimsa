import { rango, type Pagina } from '../lib/paginado';

/** Botonera Anterior / Siguiente. No se muestra si hay una sola página. */
export function Paginador({ p, ir, id }: { p: Pagina<unknown>; ir: (pag: number) => void; id?: string }) {
  if (p.paginas <= 1) return null;
  return (
    <nav class="pager" id={id} aria-label="Páginas">
      <button type="button" class="sec sm" disabled={p.pag === 0} aria-label="Página anterior" onClick={() => ir(p.pag - 1)}>‹ Anterior</button>
      <span class="status">Página {p.pag + 1} de {p.paginas} · {rango(p)}</span>
      <button type="button" class="sec sm" disabled={p.pag >= p.paginas - 1} aria-label="Página siguiente" onClick={() => ir(p.pag + 1)}>Siguiente ›</button>
    </nav>
  );
}
