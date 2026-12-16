/**
 * Adaptador sobre Supabase con la misma forma que usaba la app original
 * (collection/doc/onSnapshot, estilo Firestore). Todo vive en la tabla flota_docs:
 * (coleccion, id, data jsonb). Los cambios llegan en tiempo real por websocket
 * (postgres_changes) y se aplican sobre una caché por colección.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { today } from './format';

export type Data = Record<string, unknown>;
export interface DocSnap { exists: boolean; data: () => Data | undefined }
export interface ColSnap { docs: { id: string; data: () => Data }[] }
type Ok<S> = (s: S) => void;
type Err = (e: unknown) => void;
interface Listener<S> { ok: Ok<S>; err?: Err }

export interface DocRef {
  set(d: Data): Promise<void>;
  /** combina los campos con los existentes (data || patch) en la base */
  update(p: Data): Promise<void>;
  delete(): Promise<void>;
  onSnapshot(ok: Ok<DocSnap>, err?: Err): () => void;
}
export interface ColRef {
  add(d: Data): Promise<{ id: string }>;
  onSnapshot(ok: Ok<ColSnap>, err?: Err): () => void;
}
export interface DB { doc(path: string): DocRef; collection(c: string): ColRef }

export const uid = (): string =>
  crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12);

const T = 'flota_docs';

/** onStatus avisa si la conexión en vivo se está reconectando (true) o ya está bien (false). */
export function makeDB(sb: SupabaseClient, onStatus: (reconectando: boolean) => void = () => {}): DB {
  const cache: Record<string, Map<string, Data>> = {};
  const loading: Record<string, Promise<void>> = {};
  const colL: Record<string, Listener<ColSnap>[]> = {};
  const docL: Record<string, Listener<DocSnap>[]> = {};
  let first = true;

  const snapCol = (c: string): ColSnap => ({ docs: [...cache[c].entries()].map(([id, d]) => ({ id, data: () => d })) });
  const snapDoc = (c: string, id: string): DocSnap => {
    const d = cache[c].get(id);
    return { exists: d !== undefined, data: () => d };
  };
  const emit = (c: string) => {
    if (!cache[c]) return;
    (colL[c] || []).forEach((l) => l.ok(snapCol(c)));
    for (const k in docL) {
      const i = k.indexOf('/');
      if (k.slice(0, i) === c) docL[k].forEach((l) => l.ok(snapDoc(c, k.slice(i + 1))));
    }
  };
  const fail = (c: string, e: unknown) => {
    (colL[c] || []).forEach((l) => l.err?.(e));
    for (const k in docL) if (k.startsWith(c + '/')) docL[k].forEach((l) => l.err?.(e));
  };
  async function load(c: string) {
    const m = new Map<string, Data>();
    for (let f = 0; ; f += 1000) {
      const { data, error } = await sb.from(T).select('id,data').eq('coleccion', c).order('id').range(f, f + 999);
      if (error) throw error;
      (data as { id: string; data: Data }[]).forEach((r) => m.set(r.id, r.data));
      if (data.length < 1000) break;
    }
    cache[c] = m;
    emit(c);
  }
  const ensure = (c: string) =>
    (loading[c] ||= load(c).catch((e) => {
      delete loading[c];
      fail(c, e);
    }));
  const put = (c: string, id: string, d: Data) => {
    if (cache[c]) {
      cache[c].set(id, d);
      emit(c);
    }
  };
  async function refetchOne(c: string, id: string) {
    const { data } = await sb.from(T).select('data').eq('coleccion', c).eq('id', id).maybeSingle();
    if (!cache[c]) return;
    if (data) cache[c].set(id, (data as { data: Data }).data);
    else cache[c].delete(id);
    emit(c);
  }
  function listen<S>(reg: Record<string, Listener<S>[]>, key: string, c: string, snap: () => S, ok: Ok<S>, err?: Err) {
    const l = { ok, err };
    (reg[key] ||= []).push(l);
    if (cache[c]) setTimeout(() => ok(snap()), 0);
    else ensure(c);
    return () => {
      reg[key] = reg[key].filter((x) => x !== l);
    };
  }

  sb.channel('flota_docs')
    .on('postgres_changes' as never, { event: '*', schema: 'public', table: T }, (p: {
      eventType: string;
      old?: { coleccion?: string; id?: string };
      new?: { coleccion?: string; id?: string; data?: Data };
    }) => {
      if (p.eventType === 'DELETE') {
        const o = p.old || {};
        if (o.coleccion && o.id && cache[o.coleccion]) {
          cache[o.coleccion].delete(o.id);
          emit(o.coleccion);
        }
        return;
      }
      const n = p.new || {};
      if (!n.coleccion || !n.id || !cache[n.coleccion]) return;
      // si el mensaje viene sin data (muy grande), se vuelve a leer el registro
      if (n.data && typeof n.data === 'object') put(n.coleccion, n.id, n.data);
      else refetchOne(n.coleccion, n.id);
    })
    .subscribe((st: string) => {
      if (st === 'SUBSCRIBED') {
        // reconexión: se recargan las colecciones por si hubo cambios mientras tanto
        if (!first) Object.keys(cache).forEach((c) => load(c).catch(() => {}));
        first = false;
        onStatus(false); // siempre se limpia, aunque el primer intento haya fallado
      } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') onStatus(true);
    });

  const clean = (o: Data): Data => JSON.parse(JSON.stringify(o));
  const ref = (path: string): DocRef => {
    const i = path.indexOf('/');
    const c = path.slice(0, i);
    const id = path.slice(i + 1);
    return {
      async set(d) {
        const data = clean(d);
        const { error } = await sb.from(T).upsert({ coleccion: c, id, data });
        if (error) throw error;
        put(c, id, data);
      },
      async update(p) {
        const { data, error } = await sb.rpc('flota_merge', { p_coleccion: c, p_id: id, p_patch: clean(p) });
        if (error) throw error;
        if (data == null) throw new Error('El registro ya no existe');
        put(c, id, data as Data);
      },
      async delete() {
        const { error } = await sb.from(T).delete().eq('coleccion', c).eq('id', id);
        if (error) throw error;
        if (cache[c]) {
          cache[c].delete(id);
          emit(c);
        }
      },
      onSnapshot(ok, err) {
        return listen(docL, c + '/' + id, c, () => snapDoc(c, id), ok, err);
      },
    };
  };
  return {
    doc: ref,
    collection: (c) => ({
      async add(d) {
        const id = uid();
        await ref(c + '/' + id).set(d);
        return { id };
      },
      onSnapshot(ok, err) {
        return listen(colL, c, c, () => snapCol(c), ok, err);
      },
    }),
  };
}

/** ruta dentro del bucket flota-fotos; acepta también los links públicos que se guardaban antes */
export const rutaFoto = (id: string): string | null => {
  const m = /\/storage\/v1\/object\/(?:public|sign)\/flota-fotos\/([^?#]+)/.exec(id);
  if (m) return decodeURIComponent(m[1]);
  return /^devoluciones\//.test(id) ? id : null;
};

/** cuánto dura cada link temporal a una foto */
const VIGENCIA_S = 3600;

/**
 * Fotos de las devoluciones en el bucket privado flota-fotos.
 * Se guarda la ruta del archivo; para mostrarlas se piden links temporales (solo con sesión y usuario habilitado).
 */
export const makeAssets = (sb: SupabaseClient) => {
  const cache = new Map<string, { url: string; vence: number }>();
  return {
    async upload(blob: Blob) {
      const path = `devoluciones/${today().slice(0, 7)}/${uid()}.jpg`;
      const { error } = await sb.storage.from('flota-fotos').upload(path, blob, { contentType: blob.type || 'image/jpeg' });
      if (error) throw error;
      return { id: path };
    },
    /** links temporales para varias fotos (id → url); las que no se pueden firmar no vienen */
    async urls(ids: string[]): Promise<Record<string, string>> {
      const out: Record<string, string> = {};
      const ahora = Date.now();
      const faltan = new Map<string, string[]>();
      for (const id of ids) {
        const c = cache.get(id);
        if (c && c.vence > ahora) { out[id] = c.url; continue; }
        const r = rutaFoto(id);
        if (r) faltan.set(r, [...(faltan.get(r) || []), id]);
      }
      if (faltan.size) {
        const { data, error } = await sb.storage.from('flota-fotos').createSignedUrls([...faltan.keys()], VIGENCIA_S);
        if (!error) for (const d of data || []) {
          if (!d.signedUrl || !d.path) continue;
          for (const id of faltan.get(d.path) || []) { out[id] = d.signedUrl; cache.set(id, { url: d.signedUrl, vence: ahora + (VIGENCIA_S - 300) * 1000 }); }
        }
      }
      return out;
    },
  };
};
