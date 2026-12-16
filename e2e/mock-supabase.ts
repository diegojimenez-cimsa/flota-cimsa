// @ts-nocheck
/*
 * Supabase simulado para probar la app en el navegador sin tocar la base real.
 * Se usa con `npm run build -- --mode e2e` (vite.config.ts reemplaza @supabase/supabase-js por este archivo).
 * Datos de prueba: e2e/datos.json (noviembre 2026 + algunos movimientos de historial).
 */
import datos from './datos.json';

const FOTOS = new Map<string, string>();
export function createClient() {
  const T = JSON.parse(JSON.stringify(datos));
  // localStorage 'e2e-extra' = JSON con más filas de flota_docs (para probar casos que los datos de base no tienen)
  try { T.flota_docs.push(...JSON.parse(localStorage.getItem('e2e-extra') || '[]')); } catch { /* sin extras */ }
  T.usuarios_flota ||= [
    { email: 'diego.jimenez@cimsaservicios.com', nombre: 'Diego Jimenez', rol: 'admin' },
    { email: 'logistica@cimsaservicios.com', nombre: null, rol: 'editor' },
    { email: 'gerencia@cimsaservicios.com', nombre: 'Gerencia', rol: 'consulta' },
  ];
  // historial de ejemplo (la tabla auditoria la llena un trigger en la base real)
  {
    const veh = T.flota_docs.filter((x) => x.coleccion === 'vehiculos').slice(0, 8);
    const ests = ['Activo', 'En taller', 'Fuera de servicio'];
    T.auditoria ||= [];
    for (let i = 0; i < 26; i++) {
      const v = veh[i % veh.length], acc = i % 9 === 4 ? 'alta' : i % 13 === 7 ? 'baja' : 'modificación';
      T.auditoria.push({
        id: 1000 + i, fecha: new Date(Date.now() - i * 5.5 * 3600000).toISOString(),
        usuario: i % 3 ? 'logistica@cimsaservicios.com' : 'diego.jimenez@cimsaservicios.com',
        tabla: 'flota_docs', coleccion: 'vehiculos', registro: v.id, accion: acc,
        cambios: acc === 'modificación'
          ? (i % 2 ? { estado: { antes: ests[i % 3], despues: ests[(i + 1) % 3] } }
            : { km: { antes: 1000 * i, despues: 1000 * i + 350 }, modelo: { antes: 'x', despues: 'Hilux 2.8' }, obs: { antes: '', despues: 'Cambio de cubiertas' }, motor: { antes: '', despues: '2.8 TDI' } })
          : null,
        datos: acc === 'modificación' ? null : { ...v.data },
      });
    }
  }
  (window as any).DATOS = T;
  (window as any).LOG = [];
  const LOG = (window as any).LOG;
  let nid = 100;
  const qb = (t: string) => {
    const f = [];
    let one = false, op = 'select', payload = null, ret = false;
    const run = () => {
      const rows = T[t] || [];
      const m = rows.filter((r) => f.every((fn) => fn(r)));
      if (op === 'insert') {
        const arr = (Array.isArray(payload) ? payload : [payload]).map((x) => ({ id: x.id ?? nid++, ...x }));
        (T[t] ||= []).push(...arr); LOG.push([t, 'insert', arr]); return ret ? arr : null;
      }
      if (op === 'update') { m.forEach((r) => Object.assign(r, payload)); LOG.push([t, 'update', payload]); return null; }
      if (op === 'delete') { T[t] = rows.filter((r) => !m.includes(r)); LOG.push([t, 'delete']); return null; }
      if (op === 'upsert') {
        const i = T.flota_docs.findIndex((x) => x.coleccion === payload.coleccion && x.id === payload.id);
        if (i >= 0) T.flota_docs[i] = payload; else T.flota_docs.push(payload);
        LOG.push([t, 'upsert', payload]); return null;
      }
      const out = m.map((x) => JSON.parse(JSON.stringify(x)));
      return one ? out[0] || null : out;
    };
    const o = {
      select() { if (op !== 'select') ret = true; return o; },
      eq(k, v) { f.push((r) => r[k] == v); return o; },
      gte(k, v) { f.push((r) => (k === 'fecha' ? new Date(r[k]) >= new Date(v) : r[k] >= v)); return o; },
      lt(k, v) { f.push((r) => r[k] < v); return o; },
      order() { return o; }, range() { return o; }, limit() { return o; },
      maybeSingle() { one = true; return o; },
      insert(p) { op = 'insert'; payload = p; return o; },
      update(p) { op = 'update'; payload = p; return o; },
      delete() { op = 'delete'; return o; },
      upsert(p) { op = 'upsert'; payload = p; return o; },
      then(res, rej) {
        const ir = () => { try { res({ data: run(), error: null }); } catch (e) { rej?.(e); } };
        // window.__mockDelay = ms simula una base lenta (para ver los indicadores de carga)
        const ms = (globalThis as { __mockDelay?: number }).__mockDelay;
        if (ms) setTimeout(ir, ms); else ir();
      },
    };
    return o;
  };
  return {
    from: qb,
    async rpc(n, a) {
      // como la base real, las consultas tardan un poco (deja ver carreras al arrancar)
      await new Promise((r) => setTimeout(r, 40));
      if (n === 'es_usuario_flota') return { data: true, error: null };
      if (n === 'ultimos_ingresos') {
        if ((localStorage.getItem('e2e-rol') || 'admin') !== 'admin') return { data: [], error: null };
        const h = (d: number, hh = 0) => new Date(Date.now() - d * 86400000 - hh * 3600000).toISOString();
        const ej: Record<string, [string | null, boolean]> = { 'diego.jimenez@cimsaservicios.com': [h(0, 1), true], 'logistica@cimsaservicios.com': [h(42), true] };
        return { data: T.usuarios_flota.map((u) => ({ email: u.email, ultimo_ingreso: ej[u.email]?.[0] ?? null, tiene_cuenta: ej[u.email]?.[1] ?? false })), error: null };
      }
      if (n === 'rol_flota') return { data: localStorage.getItem('e2e-rol') || 'admin', error: null };
      if (n === 'flota_merge') {
        const r = T.flota_docs.find((x) => x.coleccion === a.p_coleccion && x.id === a.p_id);
        if (!r) return { data: null, error: null };
        r.data = { ...r.data, ...a.p_patch }; LOG.push(['flota_docs', 'merge', a]);
        return { data: JSON.parse(JSON.stringify(r.data)), error: null };
      }
      return { data: null, error: null };
    },
    auth: {
      // localStorage 'e2e-sin-sesion' = '1' muestra la pantalla de ingreso; 'rec' la de nueva contraseña
      onAuthStateChange(cb) { const m = localStorage.getItem('e2e-sin-sesion'); setTimeout(() => m === 'rec' ? cb('PASSWORD_RECOVERY', { user: { email: 'diego.jimenez@cimsaservicios.com' } }) : cb('INITIAL_SESSION', m ? null : { user: { email: 'diego.jimenez@cimsaservicios.com' } }), 0);
        // como Supabase real: con sesión, enseguida llega otro aviso (SIGNED_IN) mientras la app todavía arranca
        if (!m) setTimeout(() => cb('SIGNED_IN', { user: { email: 'diego.jimenez@cimsaservicios.com' } }), 1); },
      async signInWithPassword() { return { error: { message: 'Invalid login credentials' } }; },
      async resetPasswordForEmail() { return { error: null }; },
      signOut() {},
    },
    // como realtime-js: el mismo nombre devuelve el mismo canal, y no se le pueden sumar callbacks después de subscribe()
    channel(n: string) {
      const k = 'realtime:' + n;
      const C = ((window as any).__canales ||= {});
      if (C[k]) return C[k];
      let sus = false;
      const c = { on() { if (sus) throw new Error(`cannot add \`postgres_changes\` callbacks for ${k} after \`subscribe()\`.`); return c; }, subscribe(cb) {
        sus = true;
        // localStorage 'e2e-rt' = 'breve' (falla y conecta a los 0,5 s) o 'larga' (conecta a los 5 s)
        const rt = localStorage.getItem('e2e-rt');
        if (rt) { cb('CHANNEL_ERROR'); setTimeout(() => cb('SUBSCRIBED'), rt === 'larga' ? 5000 : 500); } else cb('SUBSCRIBED');
        return c;
      } };
      return (C[k] = c);
    },
    // fotos en memoria; los links "temporales" son object URLs
    storage: { from() { return {
      async upload(path: string, blob: Blob) { FOTOS.set(path, URL.createObjectURL(blob)); return { error: null }; },
      async createSignedUrls(paths: string[]) { return { data: paths.map((p) => ({ path: p, signedUrl: FOTOS.get(p) || null, error: FOTOS.has(p) ? null : 'Object not found' })), error: null }; },
    }; } },
  };
}
