/**
 * Cotizador opcional dentro del formulario «Viajes de camión».
 * Si se tilda «Calcular el valor con el cotizador», el valor del viaje sale de las tarifas
 * (tablas parametros / vehiculos / feriados) y se guarda con su desglose en `cot`.
 * Si no se tilda, el valor se carga a mano como siempre.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { esc, fd } from './format';
import {
  cotizarViaje, tipoDia, TIPOS_DIA,
  type Cotizacion, type EntradaViaje, type ItemCotizacion, type Parametros, type TipoDia, type VehTarifa,
} from './cotizador';

/** Lo que queda guardado en el viaje (campo `cot`). */
export interface CotGuardado {
  tarifa: number;
  tarifaNombre: string;
  entrada: Omit<EntradaViaje, 'km'>;
  km: number;
  precioKm: number;
  kmFacturables: number;
  items: ItemCotizacion[];
  total: number;
  /** fecha (AAAA-MM-DD) en que se calculó: las tarifas de ese momento quedan fijas en el viaje */
  calculado: string;
}

interface Tarifas { p: Parametros; vehs: VehTarifa[]; feriados: string[] }
let cache: Promise<Tarifas> | null = null;

/** Lee las tarifas una vez por sesión (si falla, se reintenta la próxima). */
function cargarTarifas(sb: SupabaseClient): Promise<Tarifas> {
  cache ||= (async () => {
    const [a, b, c] = await Promise.all([
      sb.from('parametros').select('clave,valor'),
      sb.from('vehiculos').select('*').order('orden'),
      sb.from('feriados').select('fecha'),
    ]);
    const err = a.error || b.error || c.error;
    if (err) throw err;
    const p: Parametros = {};
    for (const r of (a.data || []) as { clave: string; valor: number }[]) p[r.clave] = +r.valor;
    const vehs = ((b.data || []) as VehTarifa[]).sort((x, y) => (x.orden ?? 0) - (y.orden ?? 0));
    return { p, vehs, feriados: ((c.data || []) as { fecha: string }[]).map((x) => x.fecha) };
  })();
  cache.catch(() => { cache = null; });
  return cache;
}
/** Para que «Actualizar tarifas» traiga los valores nuevos. */
export const olvidarTarifas = () => { cache = null; };

const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const pesos = (n: number) => '$' + Math.round(n).toLocaleString('es-AR');
const opsDia = (sel: TipoDia) => TIPOS_DIA.map(([v, l]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${l}</option>`).join('');

export interface OpcionesCotizador {
  sb: SupabaseClient;
  /** contenedor donde se agrega la sección */
  root: HTMLElement;
  guardado?: CotGuardado | null;
  fecha: HTMLInputElement;
  km: HTMLInputElement;
  valor: HTMLInputElement;
  detalle?: HTMLInputElement | null;
  soloLectura?: boolean;
}

export type Lectura = { ok: true; cot: CotGuardado | null } | { ok: false; error: string };

export function montarCotizador(o: OpcionesCotizador): { leer(): Lectura } {
  const g = o.guardado || null;
  const e0 = g?.entrada;
  const sec = document.createElement('section');
  sec.className = 'cz';
  sec.innerHTML = `
    <label class="cz-on"><input type="checkbox" id="cz_on" ${g ? 'checked' : ''} ${o.soloLectura ? 'disabled' : ''}>
      <span><b>Calcular el valor con el cotizador</b><small>Opcional. Si no lo tildás, el valor se carga a mano como siempre.</small></span></label>
    <div id="cz_box" ${g ? '' : 'hidden'}>
      <div class="grid">
        <label class="f">Tarifa (vehículo) *<select id="cz_veh"><option value="">Cargando tarifas…</option></select></label>
        <label class="f">Cliente<select id="cz_cli"><option value="interno">Interno</option><option value="externo" ${e0?.cliente === 'externo' ? 'selected' : ''}>Externo</option></select></label>
        <label class="f">Jornada<select id="cz_dia">${opsDia(e0?.dia || 'normal')}</select><span class="hint" id="cz_dia_h"></span></label>
        <label class="f" id="cz_hid_w" hidden>Horas de hidro-grúa<input type="number" id="cz_hid" min="0" step="0.5" value="${esc(e0?.horasHidro ?? '')}"></label>
        <label class="f" id="cz_dch_w" hidden>Días de chofer<input type="number" id="cz_dch" min="1" step="1" value="${esc(e0?.diasChofer || 1)}"></label>
        <label class="f">Peajes extra ($)<input type="number" id="cz_pex" min="0" value="${esc(e0?.peajesExtra || '')}"></label>
        <label class="f chk" id="cz_reg_w"><input type="checkbox" id="cz_reg" ${e0?.regresoConCarga ? 'checked' : ''}> Vuelve con carga</label>
        <label class="f chk" id="cz_est_w"><input type="checkbox" id="cz_est" ${e0?.estadia ? 'checked' : ''}> Estadía (pernocta, suma el día 2)</label>
        <label class="f" id="cz_dia2_w" hidden>Jornada del día 2<select id="cz_dia2">${opsDia(e0?.dia2 || 'normal')}</select></label>
        <label class="f chk"><input type="checkbox" id="cz_ayu" ${e0?.ayudante ? 'checked' : ''}> Ayudante</label>
      </div>
      <div id="cz_res" class="cz-res" aria-live="polite"></div>
    </div>`;
  o.root.appendChild(sec);
  const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => sec.querySelector('#' + id) as T;
  const on = $('cz_on'), box = $<HTMLDivElement>('cz_box'), selVeh = $<HTMLSelectElement>('cz_veh'), res = $<HTMLDivElement>('cz_res');
  const selDia = $<HTMLSelectElement>('cz_dia'), selDia2 = $<HTMLSelectElement>('cz_dia2');

  let T: Tarifas | null = null;
  let errorCarga = '';
  /** al abrir un viaje ya calculado se muestra lo guardado hasta que se toque algo */
  let congelado = !!g;
  /** el usuario eligió la jornada a mano: no se pisa al cambiar la fecha */
  let diaManual = !!g;
  let ultimo: Cotizacion | null = null;
  let valorAntes = o.valor.value;

  const entrada = (): EntradaViaje => ({
    km: +o.km.value || 0,
    cliente: $<HTMLSelectElement>('cz_cli').value === 'externo' ? 'externo' : 'interno',
    dia: selDia.value as TipoDia,
    dia2: selDia2.value as TipoDia,
    estadia: $('cz_est').checked,
    regresoConCarga: $('cz_reg').checked,
    ayudante: $('cz_ayu').checked,
    horasHidro: +$('cz_hid').value || 0,
    diasChofer: +$('cz_dch').value || 0,
    peajesExtra: +$('cz_pex').value || 0,
  });
  const vehSel = () => T?.vehs.find((v) => String(v.id) === selVeh.value);

  function tabla(items: ItemCotizacion[], total: number, pie: string) {
    return `<table class="cz-tab"><tbody>${items.map(([c, m, d]) =>
      `<tr${m ? '' : ' class="cero"'}><td>${esc(c)}${d ? `<small>${esc(d)}</small>` : ''}</td><td class="n">${pesos(m)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total del viaje</td><td class="n">${pesos(total)}</td></tr></tfoot></table>${pie}`;
  }

  function pintar() {
    const activo = on.checked;
    box.hidden = !activo;
    o.valor.readOnly = activo;
    o.valor.classList.toggle('cz-auto', activo);
    if (!activo) { ultimo = null; return; }
    if (errorCarga) { res.innerHTML = `<p class="note" style="background:var(--badbg)">No se pudieron leer las tarifas: ${esc(errorCarga)}. Podés destildar el cotizador y cargar el valor a mano.</p>`; return; }
    if (!T) { res.innerHTML = '<p class="status">Cargando tarifas…</p>'; return; }
    const v = vehSel();
    $('cz_hid_w').hidden = !v?.hidro;
    const solo = v?.tipo === 'solo_chofer';
    $('cz_dch_w').hidden = !solo;
    $('cz_reg_w').hidden = solo;
    $('cz_est_w').hidden = solo;
    $('cz_dia2_w').hidden = solo || !$('cz_est').checked;
    const auto = tipoDia(o.fecha.value, T.feriados);
    $('cz_dia_h').textContent = selDia.value !== auto ? `Según la fecha: ${TIPOS_DIA.find((x) => x[0] === auto)![1].toLowerCase()}` : '';

    if (congelado && g) {
      ultimo = null;
      o.valor.value = String(g.total);
      let nota = `<p class="status">Calculado el ${fd(g.calculado)} con las tarifas de ese momento.`;
      if (v) {
        try {
          const ahora = cotizarViaje({ ...g.entrada, km: g.km }, v, T.vehs, T.p).total;
          if (ahora !== g.total) nota += ` Con las tarifas actuales daría <b>${pesos(ahora)}</b>. <button type="button" class="sec sm" id="cz_recalc">Recalcular</button>`;
        } catch { /* se avisa al recalcular */ }
      }
      res.innerHTML = tabla(g.items, g.total, nota + '</p>');
      const b = res.querySelector<HTMLButtonElement>('#cz_recalc');
      if (b) b.onclick = () => { congelado = false; pintar(); };
      return;
    }
    if (!v) { ultimo = null; res.innerHTML = '<p class="status">Elegí la tarifa para ver el precio.</p>'; return; }
    try {
      ultimo = cotizarViaje(entrada(), v, T.vehs, T.p);
      o.valor.value = String(ultimo.total);
      const pie = v.tipo === 'solo_chofer' ? '' :
        `<p class="status">Km: ${o.km.value ? `se toma «${esc(o.km.value)} km» como km de ida (una vía)` : 'sin km cargados'}; mínimo facturable ${T.p.km_minimo ?? 0} km.</p>`;
      res.innerHTML = tabla(ultimo.items, ultimo.total, pie);
    } catch (err) {
      ultimo = null;
      res.innerHTML = `<p class="note" style="background:var(--badbg)">${esc((err as Error).message)}</p>`;
    }
  }

  const tocar = () => { congelado = false; pintar(); };
  on.addEventListener('change', () => {
    // al destildar, el valor vuelve a lo que había antes de tildar (y se puede editar a mano)
    if (on.checked) valorAntes = o.valor.value;
    else o.valor.value = valorAntes;
    if (on.checked && T && !selVeh.value && o.detalle?.value) {
      // sugiere la tarifa a partir de la configuración escrita
      const t = o.detalle.value.toLowerCase();
      const v = T.vehs.find((x) => x.activo !== false && (
        /hidro/.test(t) ? x.hidro : /semi/.test(t) ? /semi/i.test(x.nombre) && !x.hidro : /iveco/.test(t) ? /iveco/i.test(x.nombre) : /pick/.test(t) ? /pick/i.test(x.nombre) : /mercedes|benz|7 ?m/.test(t) ? /chasis/i.test(x.nombre) : false));
      if (v) selVeh.value = String(v.id);
    }
    tocar();
  });
  selDia.addEventListener('change', () => { diaManual = true; tocar(); });
  o.fecha.addEventListener('change', () => {
    if (T && !diaManual) selDia.value = tipoDia(o.fecha.value, T.feriados);
    if (on.checked) tocar();
  });
  o.km.addEventListener('input', () => { if (on.checked) tocar(); });
  box.addEventListener('input', tocar);
  box.addEventListener('change', (ev) => { if (ev.target !== selDia) tocar(); });

  cargarTarifas(o.sb).then((t) => {
    T = t;
    selVeh.innerHTML = '<option value="">Elegir…</option>' + t.vehs
      .filter((v) => v.activo !== false || v.id === g?.tarifa)
      .map((v) => `<option value="${v.id}" ${v.id === g?.tarifa ? 'selected' : ''}>${esc(v.nombre)}</option>`).join('');
    if (!g) selDia.value = tipoDia(o.fecha.value, t.feriados);
    pintar();
  }, (err) => { errorCarga = (err as Error)?.message || String(err); pintar(); });
  pintar();

  return {
    leer(): Lectura {
      if (!on.checked) return { ok: true, cot: null };
      if (congelado && g) return { ok: true, cot: g };
      if (errorCarga) return { ok: false, error: 'No se pudieron leer las tarifas del cotizador' };
      if (!T) return { ok: false, error: 'Todavía se están cargando las tarifas' };
      const v = vehSel();
      if (!v) return { ok: false, error: 'Elegí la tarifa del cotizador' };
      if (!ultimo) return { ok: false, error: 'No se pudo calcular el valor' };
      const { km, ...resto } = entrada();
      return {
        ok: true,
        cot: {
          tarifa: v.id, tarifaNombre: v.nombre, entrada: resto, km,
          precioKm: ultimo.precioKm, kmFacturables: ultimo.kmFacturables, items: ultimo.items, total: ultimo.total,
          calculado: hoy(),
        },
      };
    },
  };
}
