/**
 * Solapa "Ajustes" en Preact: coberturas, parámetros de imputación, centros de costo
 * y (solo para administradores) usuarios y permisos. Usa las mismas clases CSS de antes.
 * Lo que se escribe en el formulario no se pierde si llegan cambios de la base mientras tanto.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { fd, today } from '../lib/format';
import { inactivo, nombreDeEmail, textoIngreso } from '../lib/perfil';
import { ROLES, errUsr, fusionarCecos, numOr, ordenarCecos, validarCecos, type Cecos, type FilaCC, type Rol } from '../lib/ajustes';
import { Badge } from './Historial';
import { traerDolarBNA, type CotizacionBNA } from '../lib/dolar';

export interface Config { artVto?: string; artDet?: string; svoVto?: string; svoDet?: string; factor?: number; factorAnual?: number; diasBase?: number }
export interface Dolar { venta?: number | string; compra?: number | null; fecha?: string; hora?: string; fuente?: string }

interface Props {
  cfg: Config;
  dol: Dolar;
  cecos: Cecos;
  rol: string;
  /** email de quien está usando la app */
  email: string;
  sb: SupabaseClient;
  /** guarda un documento de config (config/general, config/cecos, config/dolar) */
  guardar: (path: string, data: Record<string, unknown>) => Promise<void>;
  toast: (m: string) => void;
}

const inicial = (cfg: Config, dol: Dolar, cecos: Cecos) => ({
  artVto: cfg.artVto || '', artDet: cfg.artDet || '', svoVto: cfg.svoVto || '', svoDet: cfg.svoDet || '',
  factor: String(cfg.factor ?? 0.67), factorAnual: String(cfg.factorAnual ?? 0.67), diasBase: String(cfg.diasBase ?? 22),
  dolar: String(dol.venta ?? ''), cecos: aFilas(cecos),
});
let idFila = 0;
const aFilas = (c: Cecos): FilaCC[] => c.map(([cc, nombre]) => ({ id: ++idFila, cc, nombre }));
type Form = ReturnType<typeof inicial>;

export function Ajustes({ cfg, dol, cecos, rol, email, sb, guardar, toast }: Props) {
  const admin = rol === 'admin';
  const [f, setF] = useState<Form>(() => inicial(cfg, dol, cecos));
  const [guardando, setGuardando] = useState(false);
  /** cotización traída con el botón, todavía sin guardar (se guarda con «Guardar cambios») */
  const [traida, setTraida] = useState<CotizacionBNA | null>(null);
  const [trayendo, setTrayendo] = useState(false);
  // mientras no se toque nada, el formulario sigue a la base (la config puede llegar después de abrir la solapa)
  const [sucio, setSucio] = useState(false);
  useEffect(() => { if (!sucio) setF(inicial(cfg, dol, cecos)); }, [cfg, dol, cecos, sucio]);
  const campo = (k: Exclude<keyof Form, 'cecos'>) => ({
    value: f[k],
    onInput: (e: Event) => { const v = (e.currentTarget as HTMLInputElement).value; setSucio(true); setF((x) => ({ ...x, [k]: v })); },
  });

  async function onTraer() {
    setTrayendo(true);
    try {
      const c = await traerDolarBNA();
      setTraida(c);
      setSucio(true);
      setF((x) => ({ ...x, dolar: String(c.venta) }));
      toast(c.venta === +(dol.venta ?? 0) ? 'La cotización no cambió' : 'Cotización traída: tocá «Guardar cambios» para usarla');
    } catch {
      toast('No se pudo traer la cotización: cargala a mano desde bna.com.ar');
    } finally {
      setTrayendo(false);
    }
  }

  async function onGuardar() {
    setGuardando(true);
    try {
      await guardar('config/general', {
        artVto: f.artVto, artDet: f.artDet.trim(), svoVto: f.svoVto, svoDet: f.svoDet.trim(),
        factor: numOr(f.factor, 0.67), factorAnual: numOr(f.factorAnual, 0.67), diasBase: numOr(f.diasBase, 22),
      });
      const { errores, lista: list } = validarCecos(f.cecos);
      if (Object.keys(errores).length) {
        toast('Revisá los centros de costo marcados en rojo');
        document.querySelector('.cc-tabla tr.err input')?.scrollIntoView({ block: 'center' });
        (document.querySelector('.cc-tabla tr.err input') as HTMLInputElement | null)?.focus();
        return;
      }
      if (JSON.stringify(list) !== JSON.stringify(cecos)) await guardar('config/cecos', { list: list.map((k) => ({ cc: k[0], nombre: k[1] })) });
      const dv = +f.dolar;
      // si el valor es el que trajo el botón, se guarda con su fecha y hora; si lo escribieron, queda como cargado a mano
      const deApi = !!traida && traida.venta === dv;
      if (dv > 0 && (dv !== +(dol.venta ?? 0) || (deApi && traida!.fecha !== dol.fecha)))
        await guardar('config/dolar', deApi
          ? { venta: dv, compra: traida!.compra, fecha: traida!.fecha || today(), hora: traida!.hora, fuente: 'Banco Nación (vía DolarApi)' }
          : { venta: dv, compra: null, fecha: today(), hora: '', fuente: 'Cargada a mano' });
      setTraida(null);
      toast('Guardado');
    } catch {
      toast('No se pudo guardar');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      <div class="ajustes">
        <h2>Coberturas de la empresa</h2>
        <p class="status">Se usan para controlar si una persona está en condiciones de manejar.</p>
        <div class="aj-cob">
          <div class="aj-fila">
            <h3>ART</h3>
            <label class="f">Vigente hasta<input type="date" id="aV" {...campo('artVto')} /></label>
            <label class="f">Aseguradora y n.º de contrato<input id="aD" {...campo('artDet')} /></label>
          </div>
          <div class="aj-fila">
            <h3>Seguro de Vida Obligatorio</h3>
            <label class="f">Vigente hasta<input type="date" id="sV" {...campo('svoVto')} /></label>
            <label class="f">Aseguradora y n.º de póliza<input id="sD" {...campo('svoDet')} /></label>
          </div>
        </div>

        <h2 class="aj-t">Imputación de vehículos</h2>
        <div class="aj-grid">
          <label class="f">Alquiler interno<input type="number" step="0.01" id="aF" {...campo('factor')} />
            <span class="hint">Proporción del valor de mercado (0,67 = 67 %)</span></label>
          <label class="f">Alquiler para obras de más de 1 año<input type="number" step="0.01" id="aFA" {...campo('factorAnual')} />
            <span class="hint">Proporción del valor de mercado (0,67 = 67 %)</span></label>
          <label class="f">Días para el valor diario<input type="number" id="aB" {...campo('diasBase')} />
            <span class="hint">El valor mensual se divide por esta cantidad de días</span></label>
          <div class="f">
            <label for="aDv">Dólar Banco Nación (billete, venta)</label>
            <div class="aj-dol">
              <input type="number" id="aDv" {...campo('dolar')} />
              <button type="button" class="sec" id="aDt" disabled={!admin || trayendo} onClick={onTraer}
                title="Consulta la cotización actual del Banco Nación; se guarda recién al tocar «Guardar cambios»">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" /></svg>
                {trayendo ? 'Consultando…' : 'Traer cotización'}
              </button>
            </div>
            <span class="hint">
              {traida && +f.dolar === traida.venta
                ? <><b>Sin guardar:</b> Banco Nación{traida.fecha ? `, ${fd(traida.fecha)}${traida.hora ? ' ' + traida.hora : ''}` : ''}{traida.compra ? ` · compra $${traida.compra}` : ''}</>
                : <>
                  {dol.fecha ? `Actualizado el ${fd(dol.fecha)}${dol.hora ? ' ' + dol.hora : ''}${dol.fuente ? ' · ' + dol.fuente : ''} · ` : ''}
                  o consultalo en <a href="https://www.bna.com.ar/Personas" target="_blank" rel="noopener">bna.com.ar</a> (Billetes, venta)
                </>}
            </span>
          </div>
        </div>
        <CentrosCosto filas={f.cecos} guardados={cecos} editable={admin}
          cambiar={(fn) => { setSucio(true); setF((x) => ({ ...x, cecos: fn(x.cecos) })); }} toast={toast} />
        <p class="aj-guardar">
          <button id="aG" disabled={!admin || guardando} onClick={onGuardar}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
          {!admin && <span class="status">Solo un administrador puede cambiar los ajustes.</span>}
        </p>
        {admin && (
          <>
            <h2 class="aj-t" id="usuarios">Usuarios y permisos</h2>
            <Usuarios sb={sb} email={email} toast={toast} />
          </>
        )}
      </div>

      <h2 style={{ marginTop: '36px' }}>Cómo se controla la habilitación</h2>
      <ul class="list">
        <li><Badge nivel="bad" texto="Bloquea" /><span>Licencia vencida o sin cargar, clase de licencia que no habilita la unidad, ART o póliza de Seguro de Vida Obligatorio vencidas, suspensión vigente.</span></li>
        <li><Badge nivel="bad" texto="Bloquea" /><span>Unidad que no está activa, con VTV, seguro o matafuego vencidos, o con una entrega abierta sin devolución.</span></li>
        <li><Badge nivel="warn" texto="Avisa" /><span>Licencia que vence en 30 días o menos, 2 o más infracciones en 12 meses, service vencido o próximo.</span></li>
        <li><Badge nivel="info" texto="Excepción" /><span>Si Gerencia autoriza, la entrega se puede registrar igual dejando el motivo; queda marcada "Con excepción".</span></li>
      </ul>
    </>
  );
}

/** Editor de centros de costo: tabla con búsqueda, alta, baja, orden y pegado masivo. Se guarda con «Guardar cambios». */
function CentrosCosto({ filas, guardados, editable, cambiar, toast }: {
  filas: FilaCC[]; guardados: Cecos; editable: boolean;
  cambiar: (fn: (f: FilaCC[]) => FilaCC[]) => void; toast: (m: string) => void;
}) {
  const [q, setQ] = useState('');
  const [pegar, setPegar] = useState(false);
  const [texto, setTexto] = useState('');
  const nuevo = useRef<number | null>(null);
  const { errores, lista } = useMemo(() => validarCecos(filas), [filas]);
  const cambios = useMemo(() => {
    const g = new Map(guardados.map(([c, n]) => [c, n]));
    const l = new Map(lista.map(([c, n]) => [c, n]));
    let n = 0;
    l.forEach((v, k) => { if (g.get(k) !== v) n++; });
    g.forEach((_, k) => { if (!l.has(k)) n++; });
    return n;
  }, [lista, guardados]);
  const ql = q.trim().toLowerCase();
  const vis = filas.filter((x) => !ql || nuevo.current === x.id || `${x.cc} ${x.nombre}`.toLowerCase().includes(ql));

  useEffect(() => {
    if (nuevo.current == null) return;
    const el = document.querySelector(`.cc-tabla tr[data-id="${nuevo.current}"] input`) as HTMLInputElement | null;
    el?.scrollIntoView({ block: 'nearest' });
    el?.focus();
    nuevo.current = null;
  }, [filas.length]);

  const editar = (id: number, k: 'cc' | 'nombre', v: string) => cambiar((fs) => fs.map((x) => (x.id === id ? { ...x, [k]: v } : x)));
  const agregar = () => { const id = Date.now(); nuevo.current = id; cambiar((fs) => [...fs, { id, cc: '', nombre: '' }]); };
  const quitar = (x: FilaCC) => cambiar((fs) => fs.filter((y) => y.id !== x.id));
  const ordenar = () => cambiar((fs) => {
    const vacias = fs.filter((x) => !x.cc.trim());
    const orden = ordenarCecos(fs.filter((x) => x.cc.trim()).map((x) => [x.cc, String(x.id)])).map(([, id]) => fs.find((x) => String(x.id) === id)!);
    return [...orden, ...vacias];
  });
  const aplicarPegado = () => {
    const r = fusionarCecos(lista, texto);
    if (!r.nuevos && !r.actualizados) { toast('No había centros de costo nuevos ni nombres distintos'); return; }
    cambiar(() => aFilas(r.lista));
    setTexto(''); setPegar(false);
    toast(`${r.nuevos} nuevo${r.nuevos === 1 ? '' : 's'} y ${r.actualizados} actualizado${r.actualizados === 1 ? '' : 's'}: tocá «Guardar cambios» para guardarlos`);
  };
  const nErr = Object.keys(errores).length;

  return (
    <section class="cc" aria-labelledby="ccT">
      <div class="cc-h">
        <div>
          <h2 class="aj-t" id="ccT">Centros de costo</h2>
          <p class="status">
            {lista.length} centro{lista.length === 1 ? '' : 's'} de costo · se usan al entregar vehículos, en los viajes y en la imputación.
            {cambios > 0 && <> <span class="cc-camb">{cambios} cambio{cambios === 1 ? '' : 's'} sin guardar</span></>}
          </p>
        </div>
      </div>
      <div class="cc-bar">
        <input class="search" type="search" placeholder="Buscar por código u obra…" aria-label="Buscar centro de costo" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
        {editable && <>
          <button type="button" class="sec" onClick={ordenar} title="Ordenar la lista por código">Ordenar por código</button>
          <button type="button" class="sec" aria-expanded={pegar} onClick={() => setPegar(!pegar)}>Pegar lista</button>
          <button type="button" id="ccAdd" onClick={agregar}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>Agregar
          </button>
        </>}
      </div>
      {pegar && (
        <div class="cc-pegar">
          <label class="f">Pegá una lista, un centro de costo por línea con el formato «CC - Nombre» (se puede copiar de Excel)
            <textarea id="ccTxt" rows={6} value={texto} onInput={(e) => setTexto(e.currentTarget.value)} placeholder={'8730 - YPF TDS\n587 - TM Sora - Dock'} />
          </label>
          <p class="status">Los códigos nuevos se agregan y los que ya están toman el nombre pegado. No se borra nada.</p>
          <div class="cc-pegar-acc">
            <button type="button" class="sec" onClick={() => { setPegar(false); setTexto(''); }}>Cancelar</button>
            <button type="button" disabled={!texto.trim()} onClick={aplicarPegado}>Agregar a la lista</button>
          </div>
        </div>
      )}
      {nErr > 0 && <p class="cc-aviso" role="alert"><Badge nivel="bad" texto={String(nErr)} /> Hay centros de costo con errores: corregilos para poder guardar.</p>}
      {filas.length ? (
        <div class="cc-scroll">
          <table class="cc-tabla">
            <thead><tr><th class="cc-c">Código</th><th>Obra / nombre</th>{editable && <th class="cc-x"><span class="vh">Quitar</span></th>}</tr></thead>
            <tbody>
              {vis.map((x) => (
                <tr key={x.id} data-id={x.id} class={errores[x.id] ? 'err' : ''}>
                  <td class="cc-c">
                    <input value={x.cc} disabled={!editable} inputMode="numeric" aria-label="Código" aria-invalid={!!errores[x.id]}
                      onInput={(e) => editar(x.id, 'cc', e.currentTarget.value)} />
                  </td>
                  <td>
                    <input value={x.nombre} disabled={!editable} aria-label={'Nombre del centro de costo ' + x.cc}
                      onInput={(e) => editar(x.id, 'nombre', e.currentTarget.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregar(); } }} />
                    {errores[x.id] && <small class="cc-err">{errores[x.id]}</small>}
                  </td>
                  {editable && (
                    <td class="cc-x">
                      <button type="button" class="cc-del" title={'Quitar ' + (x.cc || 'fila')} aria-label={'Quitar ' + (x.cc || 'fila vacía')} onClick={() => quitar(x)}>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></svg>
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {!vis.length && <tr><td colSpan={3} class="cc-vacio">Ningún centro de costo coincide con «{q}».</td></tr>}
            </tbody>
          </table>
        </div>
      ) : (
        <p class="empty">Todavía no hay centros de costo cargados.{editable && ' Tocá «Agregar» o «Pegar lista».'}</p>
      )}
    </section>
  );
}

interface Usuario { email: string; nombre: string | null; rol: Rol }

const OpcionesRol = () => <>{(Object.keys(ROLES) as Rol[]).map((k) => <option value={k}>{ROLES[k][0]}</option>)}</>;

function IngresoCelda({ i }: { i?: { ultimo: string | null; cuenta: boolean } }) {
  const cuenta = i?.cuenta ?? false;
  const txt = textoIngreso(i?.ultimo, cuenta);
  const titulo = i?.ultimo ? new Date(i.ultimo).toLocaleString('es-AR') : undefined;
  return (
    <td data-l="Último ingreso" class="nw">
      {!cuenta ? <Badge nivel="warn" texto={txt} />
        : !i?.ultimo ? <span class="status">{txt}</span>
        : <span title={titulo}>{txt}{inactivo(i.ultimo) && <><br /><small class="status">Más de un mes sin entrar</small></>}</span>}
    </td>
  );
}

/** usuarios habilitados (tabla usuarios_flota); las reglas las aplica la base, acá solo se muestran */
function Usuarios({ sb, email, toast }: { sb: SupabaseClient; email: string; toast: (m: string) => void }) {
  const me = email.toLowerCase();
  const [lista, setLista] = useState<Usuario[] | null | 'error'>(null);
  const [ocupado, setOcupado] = useState('');
  const [nuevo, setNuevo] = useState({ email: '', nombre: '', rol: 'editor' as Rol });
  // último ingreso por email (función ultimos_ingresos de la base, solo para administradores); null = no disponible
  const [ingresos, setIngresos] = useState<Record<string, { ultimo: string | null; cuenta: boolean }> | null>(null);

  async function cargar() {
    const { data, error } = await sb.from('usuarios_flota').select('email,nombre,rol').order('email');
    setLista(error ? 'error' : ((data || []) as Usuario[]));
    setOcupado('');
    const r = await sb.rpc('ultimos_ingresos');
    if (r.error || !Array.isArray(r.data)) { setIngresos(null); return; }
    setIngresos(Object.fromEntries((r.data as { email: string; ultimo_ingreso: string | null; tiene_cuenta: boolean }[])
      .map((x) => [x.email.toLowerCase(), { ultimo: x.ultimo_ingreso, cuenta: x.tiene_cuenta }])));
  }
  useEffect(() => { cargar(); }, []);

  async function cambiarRol(u: Usuario, rol: Rol, sel: HTMLSelectElement) {
    const yo = u.email.toLowerCase() === me;
    if (yo && rol !== 'admin' && !confirm('Vas a dejar de ser administrador y no vas a poder volver atrás vos mismo. ¿Seguir?')) {
      sel.value = u.rol;
      return;
    }
    setOcupado(u.email);
    const { error } = await sb.from('usuarios_flota').update({ rol }).eq('email', u.email);
    if (error) { toast(errUsr(error)); sel.value = u.rol; cargar(); return; }
    toast('Rol actualizado');
    if (yo) location.reload();
    else cargar();
  }

  async function quitar(u: Usuario) {
    if (!confirm('¿Quitarle el acceso a ' + u.email + '?')) return;
    setOcupado(u.email);
    const { error } = await sb.from('usuarios_flota').delete().eq('email', u.email);
    toast(error ? errUsr(error) : 'Acceso quitado');
    cargar();
  }

  async function agregar(ev: Event) {
    ev.preventDefault();
    const em = nuevo.email.trim().toLowerCase();
    if (!em) return;
    setOcupado('+');
    const { error } = await sb.from('usuarios_flota').insert({ email: em, nombre: nuevo.nombre.trim() || null, rol: nuevo.rol });
    if (error) { toast(errUsr(error)); setOcupado(''); return; }
    toast('Usuario agregado');
    setNuevo({ email: '', nombre: '', rol: 'editor' });
    cargar();
  }

  if (lista === null) return <div class="usr" id="usr"><p class="status">Cargando usuarios…</p></div>;
  if (lista === 'error') return <div class="usr" id="usr"><p class="status">No se pudieron cargar los usuarios.</p></div>;
  return (
    <div class="usr" id="usr">
      <ul class="usr-roles">
        {(Object.keys(ROLES) as Rol[]).map((k) => <li><b>{ROLES[k][0]}</b><span>{ROLES[k][1]}</span></li>)}
      </ul>
      <div class="scroll">
        <table class="stack">
          <thead><tr><th style={{ width: ingresos ? '40%' : '55%' }}>Usuario</th>{ingresos && <th>Último ingreso</th>}<th>Rol</th><th></th></tr></thead>
          <tbody>
            {lista.map((u) => {
              const yo = u.email.toLowerCase() === me;
              return (
                <tr key={u.email}>
                  <td data-l="Usuario"><b>{u.nombre || nombreDeEmail(u.email) || u.email}</b><br /><small class="status">{u.email}</small></td>
                  {ingresos && <IngresoCelda i={ingresos[u.email.toLowerCase()]} />}
                  <td data-l="Rol">
                    <select data-rol={u.email} aria-label={'Rol de ' + u.email} value={u.rol} disabled={ocupado === u.email}
                      onChange={(e) => cambiarRol(u, e.currentTarget.value as Rol, e.currentTarget)}>
                      <OpcionesRol />
                    </select>
                  </td>
                  <td class="n">
                    {yo ? <small class="status">Sos vos</small>
                      : <button type="button" class="sec sm" data-quitar={u.email} disabled={ocupado === u.email} onClick={() => quitar(u)}>Quitar acceso</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <form class="usr-add" id="usrAdd" onSubmit={agregar}>
        <label class="f">Email<input type="email" id="uE" required placeholder="nombre@cimsaservicios.com" autocomplete="off"
          value={nuevo.email} onInput={(e) => { const v = e.currentTarget.value; setNuevo((x) => ({ ...x, email: v })); }} /></label>
        <label class="f">Nombre<input id="uN" placeholder="Opcional" value={nuevo.nombre} onInput={(e) => { const v = e.currentTarget.value; setNuevo((x) => ({ ...x, nombre: v })); }} /></label>
        <label class="f">Rol<select id="uR" value={nuevo.rol} onChange={(e) => { const v = e.currentTarget.value as Rol; setNuevo((x) => ({ ...x, rol: v })); }}><OpcionesRol /></select></label>
        <button id="uGo" disabled={ocupado === '+'}>Agregar usuario</button>
      </form>
      <p class="status">Para entrar, la persona además necesita una cuenta con ese email en Supabase (Authentication → Users → Invite user); con la invitación elige su contraseña.</p>
    </div>
  );
}
