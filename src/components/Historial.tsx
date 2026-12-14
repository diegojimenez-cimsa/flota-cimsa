/**
 * Solapa "Historial": primer componente migrado a Preact.
 * Mantiene el mismo aspecto (mismas clases CSS) que el resto de la app.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  ACCION, LIMITE, cargarHistorial, hDetalle, hDetalleTexto, hFecha, hNombre, hResumen, hSec, hUsr,
  type Auditoria, type HistCtx,
} from '../lib/historial';
import { paginar } from '../lib/paginado';
import { nombreDeEmail } from '../lib/perfil';
import { Paginador } from './Paginador';
import { TablaCargando } from './Loader';

/** Filtros que se conservan al cambiar de solapa y volver. */
const memoria = {
  desde: (() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })(),
  usr: '', sec: '', acc: '', q: '', pag: 0,
  rows: null as Auditoria[] | null, t: 0,
};
const VIGENCIA_MS = 60_000;
/** filas por página */
const POR_PAGINA = 20;
const COLUMNAS = ['Fecha y hora', 'Usuario', 'Acción', 'Sección', 'Registro', 'Qué cambió'];

export const Badge = ({ nivel, texto }: { nivel: string; texto: string }) => <span class={'b ' + nivel}>{texto}</span>;

function Sel({ id, val, set, ops, todos }: { id: string; val: string; set: (v: string) => void; ops: [string, string][]; todos: string }) {
  return (
    <select id={id} value={val} onChange={(e) => set(e.currentTarget.value)}>
      <option value="">{todos}</option>
      {ops.map(([v, l]) => <option value={v}>{l}</option>)}
    </select>
  );
}

/** Panel lateral con el detalle completo de un movimiento; flechas ← → (o los botones) recorren la lista filtrada. */
function PanelMovimiento({ ctx, lista, idx, ir, cerrar }: {
  ctx: HistCtx; lista: Auditoria[]; idx: number; ir: (i: number) => void; cerrar: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const h = lista[idx];
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input,select,textarea')) return;
      if (e.key === 'ArrowLeft' && idx > 0) { e.preventDefault(); ir(idx - 1); }
      if (e.key === 'ArrowRight' && idx < lista.length - 1) { e.preventDefault(); ir(idx + 1); }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [idx, lista]);
  if (!h) return null;
  const { lineas } = hDetalle(ctx, h, true);
  const mod = h.accion === 'modificación';
  return (
    <dialog ref={ref} class="hpanel" aria-labelledby="hpT" onClose={cerrar}
      onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div class="hp-h">
        <div class="hp-t">
          <span class="hp-k"><Badge {...ACCION[h.accion]} />{hSec(h)}</span>
          <h3 id="hpT">{hNombre(ctx, h) || 'Registro'}</h3>
          <small>{hFecha(h.fecha)} · {hUsr(h)}</small>
        </div>
        <button type="button" class="hp-x" aria-label="Cerrar" onClick={() => ref.current?.close()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <div class="hp-b">
        <h4>{mod ? (lineas.length === 1 ? 'Cambió 1 dato' : `Cambiaron ${lineas.length} datos`) : h.accion === 'alta' ? 'Datos con los que se cargó' : 'Datos que tenía al borrarse'}</h4>
        {!lineas.length ? <p class="status">No hay datos para mostrar.</p> : mod ? (
          <table class="hp-tab">
            <thead><tr><th>Dato</th><th>Antes</th><th>Después</th></tr></thead>
            <tbody>
              {lineas.map((l) => (
                <tr><th scope="row">{l.campo}</th><td class="hp-antes">{l.antes}</td><td class="hp-desp">{l.despues}</td></tr>
              ))}
            </tbody>
          </table>
        ) : (
          <dl class="hp-dl">
            {lineas.map((l) => <><dt>{l.campo}</dt><dd>{l.valor}</dd></>)}
          </dl>
        )}
      </div>
      <div class="hp-f">
        <button type="button" class="sec sm" disabled={idx <= 0} onClick={() => ir(idx - 1)} aria-label="Movimiento anterior">‹ Anterior</button>
        <span class="status">{idx + 1} de {lista.length}</span>
        <button type="button" class="sec sm" disabled={idx >= lista.length - 1} onClick={() => ir(idx + 1)} aria-label="Movimiento siguiente">Siguiente ›</button>
      </div>
    </dialog>
  );
}

interface Props {
  sb: SupabaseClient;
  ctx: HistCtx;
}

export function Historial({ sb, ctx }: Props) {
  const [desde, setDesde] = useState(memoria.desde);
  const [usr, setUsr] = useState(memoria.usr);
  const [sec, setSec] = useState(memoria.sec);
  const [acc, setAcc] = useState(memoria.acc);
  const [q, setQ] = useState(memoria.q);
  const [pag, setPag] = useState(memoria.pag);
  const [rows, setRows] = useState<Auditoria[] | null>(memoria.rows);
  const [err, setErr] = useState('');
  /** movimiento abierto en el panel (índice dentro de la lista filtrada) */
  const [abierto, setAbierto] = useState<number | null>(null);
  const pedido = useRef(0);

  Object.assign(memoria, { desde, usr, sec, acc, q, pag });
  /** cambiar un filtro vuelve a la primera página */
  const filtro = (set: (v: string) => void) => (v: string) => { set(v); setPag(0); };

  async function cargar(d = desde) {
    const n = ++pedido.current;
    setErr('');
    try {
      const data = await cargarHistorial(sb, d);
      if (n !== pedido.current) return;
      memoria.rows = data;
      memoria.t = Date.now();
      setRows(data);
    } catch (e) {
      if (n !== pedido.current) return;
      setErr((e as Error)?.message || String(e));
      setRows((r) => r || []);
      memoria.t = Date.now();
    }
  }

  // al abrir la solapa (o si lo cargado tiene más de un minuto) se vuelve a leer
  useEffect(() => {
    if (!memoria.rows || Date.now() - memoria.t > VIGENCIA_MS) cargar();
  }, [ctx]);

  const all = rows || [];
  const usuarios = useMemo(() => [...new Set(all.map(hUsr))].sort(), [rows]);
  const secciones = useMemo(() => [...new Set(all.map(hSec))].sort(), [rows]);
  const ql = q.toLowerCase();
  const vis = all.filter(
    (h) =>
      (!usr || hUsr(h) === usr) &&
      (!sec || hSec(h) === sec) &&
      (!acc || h.accion === acc) &&
      (!ql || `${hNombre(ctx, h)} ${hDetalleTexto(ctx, h)} ${hUsr(h)} ${hSec(h)}`.toLowerCase().includes(ql)),
  );
  const pg = paginar(vis, pag, POR_PAGINA);
  const ir = (n: number) => { setPag(n); document.getElementById('hroot')?.scrollIntoView({ block: 'start' }); };
  /** recorrer desde el panel: si el movimiento cae en otra página, la lista la acompaña */
  const irMov = (i: number) => {
    setAbierto(i);
    const p = Math.floor(i / POR_PAGINA);
    if (p !== pg.pag) setPag(p);
  };

  return (
    <>
      <div class="bar">
        <h2>Historial de cambios</h2>
        <div class="bar-acc">
          <button type="button" class="sec" id="hR" onClick={() => { setPag(0); setRows(null); cargar(); }}>Actualizar</button>
        </div>
      </div>
      <div class="hist-filtros">
        <input class="search" type="search" id="q" placeholder="Buscar…" aria-label="Buscar" value={q} onInput={(e) => { setQ(e.currentTarget.value); setPag(0); }} />
        <label class="hist-desde">
          <span>Desde</span>
          <input type="date" id="hD" value={desde}
            onChange={(e) => {
              const v = e.currentTarget.value;
              if (v) { setDesde(v); setPag(0); setRows(null); cargar(v); }
            }} />
        </label>
        <Sel id="hU" val={usr} set={filtro(setUsr)} ops={usuarios.map((u) => [u, u])} todos="Todos los usuarios" />
        <Sel id="hS" val={sec} set={filtro(setSec)} ops={secciones.map((s) => [s, s])} todos="Todas las secciones" />
        <Sel id="hA" val={acc} set={filtro(setAcc)} ops={[['alta', 'Agregó'], ['modificación', 'Modificó'], ['baja', 'Borró']]} todos="Todas las acciones" />
      </div>
      <p class="note">
        Cada vez que alguien agrega, modifica o borra algo queda registrado automáticamente: quién fue, cuándo y qué cambió.
        Este historial no se puede editar ni borrar desde la app. Empezó a guardarse el 10/12/2026.
      </p>
      {err && (
        <p class="note" style={{ background: 'var(--badbg)' }}>
          <Badge nivel="bad" texto="Error" /> No se pudo leer el historial: {err}
        </p>
      )}
      {rows == null ? (
        <TablaCargando columnas={COLUMNAS} texto="Cargando historial…" />
      ) : vis.length ? (
        <>
        <div class="scroll">
          <table class="stack">
            <thead>
              <tr>{COLUMNAS.map((c) => <th>{c}</th>)}</tr>
            </thead>
            <tbody>
              {pg.items.map((h) => (
                <tr key={h.id} data-k={h.id} class={'hrow' + (abierto != null && vis[abierto]?.id === h.id ? ' on' : '')} tabIndex={0}
                  aria-label={`Ver el detalle: ${ACCION[h.accion].texto} ${hNombre(ctx, h)}`}
                  onClick={() => setAbierto(vis.indexOf(h))}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setAbierto(vis.indexOf(h)); } }}>
                  <td class="nw">{hFecha(h.fecha)}</td>
                  <td class="hcorto" title={hUsr(h)}>{h.usuario ? nombreDeEmail(h.usuario) || h.usuario : hUsr(h)}</td>
                  <td><Badge {...ACCION[h.accion]} /></td>
                  <td class="hcorto">{hSec(h)}</td>
                  <td class="hregc" title={hNombre(ctx, h)}><span>{hNombre(ctx, h)}</span></td>
                  <td class="hres"><span>{hResumen(ctx, h)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Paginador p={pg} ir={ir} id="hP" />
        {abierto != null && vis[abierto] && (
          <PanelMovimiento ctx={ctx} lista={vis} idx={abierto} ir={irMov}
            cerrar={() => { const id = vis[abierto]?.id; setAbierto(null); setTimeout(() => (document.querySelector(`tr.hrow[data-k="${id}"]`) as HTMLElement | null)?.focus(), 0); }} />
        )}
        </>
      ) : (
        <p class="empty">No hay movimientos con esos filtros.</p>
      )}
      {rows != null && (
        <p class="status" style={{ marginTop: '10px' }}>
          {vis.length} movimiento{vis.length === 1 ? '' : 's'}
          {all.length >= LIMITE ? ` · se muestran los ${LIMITE} más recientes: para ver más atrás, cambiá la fecha «Desde» y filtrá` : ''}
        </p>
      )}
    </>
  );
}
