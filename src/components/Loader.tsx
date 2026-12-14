/** Spinner con texto. */
export function Loader({ texto, chico }: { texto: string; chico?: boolean }) {
  return (
    <div class={'loader' + (chico ? ' sm' : '')} role="status" aria-live="polite">
      <span class="spin" aria-hidden="true" />
      <span>{texto}</span>
    </div>
  );
}

/** Tabla «esqueleto» con brillo mientras se leen los datos. */
export function TablaCargando({ columnas, filas = 6, texto }: { columnas: string[]; filas?: number; texto: string }) {
  // anchos fijos (no aleatorios) para que no salte entre renders
  const anchos = [70, 55, 85, 45, 90, 60, 75, 50];
  return (
    <div class="scroll skel-wrap" role="status" aria-live="polite" aria-label={texto}>
      <table aria-hidden="true">
        <thead><tr>{columnas.map((c) => <th>{c}</th>)}</tr></thead>
        <tbody>
          {Array.from({ length: filas }, (_, i) => (
            <tr style={{ cursor: 'default' }}>
              {columnas.map((_, j) => (
                <td><span class="skel" style={{ width: anchos[(i + j * 3) % anchos.length] + '%', animationDelay: i * 80 + 'ms' }} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <Loader texto={texto} chico />
    </div>
  );
}
