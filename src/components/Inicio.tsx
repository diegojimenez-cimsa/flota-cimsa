import { useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { paginar } from '../lib/paginado';
import { etiquetaNivel, fechaLarga, hace, resumen, saludo, type Aviso, type Indicador, type UnidadAfuera } from '../lib/inicio';
import { Badge } from './Historial';
import { Paginador } from './Paginador';

const POR_PAG = 10;
/** página de «Requiere atención»: se conserva al irse de Inicio y volver */
let pagGuardada = 0;

const PATHS = {
  llave: <><path d="M14 7a4 4 0 1 1-3.5 6H8v2H6v2H3v-3l6.5-6.5A4 4 0 0 1 14 7z" /><circle cx="15" cy="9" r="1" /></>,
  vuelve: <><path d="M9 14l-4-4 4-4" /><path d="M5 10h9a5 5 0 0 1 0 10h-3" /></>,
  cam: <><path d="M2 15V6h11v9M13 9h4l3 3v3h-7" /><circle cx="6" cy="17" r="2" /><circle cx="17" cy="17" r="2" /></>,
  fl: <path d="M9 6l6 6-6 6" />,
};
const Icono = ({ k }: { k: keyof typeof PATHS }) => <svg viewBox="0 0 24 24" aria-hidden="true">{PATHS[k]}</svg>;

const suave = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth') as ScrollBehavior;

export interface InicioProps {
  nombre: string;
  puedeEditar: boolean;
  avisos: Aviso[];
  indicadores: Indicador[];
  afuera: UnidadAfuera[];
  enFlota: number;
  /** abre el registro en su formulario, o va a la solapa si no hay id */
  abrir: (seccion: string, id: string) => void;
  /** va a Viajes y abre el alta */
  nuevoViaje: () => void;
}

function Tarjeta({ k }: { k: Indicador }) {
  const irAtencion = k.href === '#atencion'
    ? (e: Event) => { e.preventDefault(); document.getElementById('atencion-sec')?.scrollIntoView({ behavior: suave(), block: 'start' }); }
    : undefined;
  return (
    <a class={'ks ' + k.estado} href={k.href} onClick={irAtencion}>
      <span>{k.texto}</span><b>{k.valor}</b>
      {k.pie ? <em>{k.pie}</em> : <em class="vacio" />}
    </a>
  );
}

/** fila o renglón que abre un registro con clic, Enter o espacio */
function Abre({ as: Tag, ir, children, ...p }: { as: 'li' | 'tr'; ir: () => void; children: ComponentChildren; [k: string]: unknown }) {
  return (
    <Tag {...p} onClick={ir} onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } }}>
      {children}
    </Tag>
  );
}

export function Inicio({ nombre, puedeEditar, avisos, indicadores, afuera, enFlota, abrir, nuevoViaje }: InicioProps) {
  const [pag, setPag] = useState(pagGuardada);
  const p = paginar(avisos, pag, POR_PAG);
  pagGuardada = p.pag;
  const criticas = avisos.filter(a => a.nivel === 'bad').length;
  const atencion = avisos.filter(a => a.nivel === 'warn').length;
  const ir = (n: number) => {
    setPag(n);
    pagGuardada = n;
    document.getElementById('atencion-sec')?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <>
      <div class="ini-top">
        <div>
          <h1>{saludo(new Date().getHours(), nombre)}</h1>
          <p>{fechaLarga(new Date())} · {resumen(afuera.length, criticas, atencion)}</p>
        </div>
        {puedeEditar && (
          <div class="ini-acc">
            <a class="pri" href="#entregar"><Icono k="llave" />Entregar vehículo</a>
            <a href="#entregas"><Icono k="vuelve" />Registrar devolución</a>
            <a href="#viajes" onClick={nuevoViaje}><Icono k="cam" />Agregar viaje</a>
          </div>
        )}
      </div>

      <div class="kstrip">{indicadores.map(k => <Tarjeta key={k.texto} k={k} />)}</div>

      <div class="cols ini-cols">
        <section id="atencion-sec" class="ini-card">
          <div class="ini-card-h">
            <h2>Requiere atención</h2>
            {criticas > 0 && <span class="ini-tag">{criticas === 1 ? '1 bloquea' : criticas + ' bloquean'}</span>}
          </div>
          {avisos.length ? (
            <ul class="ini-av">
              {p.items.map((a, i) => (
                <Abre as="li" key={p.desde + i} tabIndex={0} ir={() => abrir(a.seccion, a.id)}>
                  <Badge nivel={a.nivel} texto={etiquetaNivel(a.nivel)} />
                  <span class="ini-av-t"><b>{a.titulo}</b><small>{a.detalle}</small></span>
                  <Icono k="fl" />
                </Abre>
              ))}
            </ul>
          ) : <p class="empty">Todo en orden.</p>}
          {p.paginas > 1 && <div class="ini-pag"><Paginador p={p} ir={ir} id="alP" /></div>}
        </section>

        <section class="ini-card">
          <div class="ini-card-h">
            <h2>Dónde está cada unidad</h2>
            <span class="ini-sub">{afuera.length} afuera · {enFlota - afuera.length} en base</span>
          </div>
          {afuera.length ? (
            <div class="scroll">
              <table class="stack">
                <thead><tr><th>Unidad</th><th>Conductor</th><th>CC / Obra</th><th>Desde</th></tr></thead>
                <tbody>
                  {afuera.map(u => (
                    <Abre as="tr" key={u.entrega} ir={() => abrir('entregas', u.entrega)}>
                      <td data-l="Unidad"><b class="nw">{u.unidad}</b></td>
                      <td data-l="Conductor">{u.conductor || '—'}</td>
                      <td data-l="CC / Obra">{u.cc || '—'}{u.obra && <><br /><small class="status">{u.obra}</small></>}</td>
                      <td data-l="Desde" class="nw">{u.desde}<br /><small class="status">{hace(u.dias)}</small></td>
                    </Abre>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p class="empty">No hay unidades entregadas.</p>}
        </section>
      </div>
    </>
  );
}
