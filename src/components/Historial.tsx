/**
 * Solapa "Historial": primer componente migrado a Preact.
 * Mantiene el mismo aspecto (mismas clases CSS) que el resto de la app.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  ACCION, LIMITE, cargarHistorial, hDetalle, hDetalleTexto, hFecha, hNombre, hSec, hUsr,
  type Auditoria, type HistCtx, type LineaDetalle,
} from '../lib/historial';
import { paginar } from '../lib/paginado';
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
const COLUMNAS = ['Fecha y hora', 'Usuario', 'Acción', 'Sección', 'Registro', 'Detalle'];

export const Badge = ({ nivel, texto }: { nivel: string; texto: string }) => <span class={'b ' + nivel}>{texto}</span>;

export function Detalle({ lineas, mas }: { lineas: LineaDetalle[]; mas: boolean }) {
  if (lineas.length && lineas[0].valor === undefined)
    return (
      <>
        {lineas.map((l, i) => (
          <>
            {i > 0 && <br />}
            <b>{l.campo}:</b> {l.antes} → {l.despues}
          </>
        ))}
      </>
    );
  return <>{lineas.map((l) => `${l.campo}: ${l.valor}`).join(' · ') + (mas ? ' …' : '')}</>;
}

function Sel({ id, val, set, ops, todos }: { id: string; val: string; set: (v: string) => void; ops: [string, string][]; todos: string }) {
  return (
    <select id={id} value={val} onChange={(e) => set(e.currentTarget.value)}>
      <option value="">{todos}</option>
      {ops.map(([v, l]) => <option value={v}>{l}</option>)}
    </select>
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

  return (
    <>
      <div class="bar">
        <h2>Historial de cambios</h2>
        <div class="bar-acc">
          <button type="button" class="sec" id="hR" onClick={() => { setPag(0); setRows(null); cargar(); }}>Actualizar</button>
        </div>
      </div>
      <div class="hist-filtros">
        <input class="search" id="q" placeholder="Buscar…" aria-label="Buscar" value={q} onInput={(e) => { setQ(e.currentTarget.value); setPag(0); }} />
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
                <tr key={h.id} style={{ cursor: 'default' }}>
                  <td class="nw">{hFecha(h.fecha)}</td>
                  <td>{hUsr(h)}</td>
                  <td><Badge {...ACCION[h.accion]} /></td>
                  <td>{hSec(h)}</td>
                  <td>{hNombre(ctx, h)}</td>
                  <td><small><Detalle {...hDetalle(ctx, h)} /></small></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Paginador p={pg} ir={ir} id="hP" />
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
