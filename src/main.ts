import './styles.css';

/* En pantallas chicas las tablas .stack se muestran como tarjetas: cada celda lleva
   la etiqueta de su columna en data-l (la usa el CSS). */
new MutationObserver(() => {
  for (const c of document.querySelectorAll<HTMLTableCellElement>('.stack td:not([data-l])')) {
    let i = 0;
    let p: Element | null = c;
    while ((p = p.previousElementSibling)) i += (p as HTMLTableCellElement).colSpan;
    c.dataset.l = c.closest('table')?.rows[0].cells[i]?.textContent || '';
  }
}).observe(document, { childList: true, subtree: true });

import './legacy/app';
