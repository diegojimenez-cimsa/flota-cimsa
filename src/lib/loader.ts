/** Indicador de carga en HTML (para las vistas que todavía arman HTML a mano). Estilos: .loader en styles.css. */
export const loaderHTML = (texto: string, chico = false) =>
  `<div class="loader${chico ? ' sm' : ''}" role="status" aria-live="polite"><span class="spin" aria-hidden="true"></span><span>${texto}</span></div>`;
