// @ts-nocheck
/*
 * Interfaz de la app (código heredado del index.html original, sin cambios de comportamiento).
 * Se va migrando a Preact de a una solapa: la lógica pura ya está en src/lib (tipada y con tests)
 * y la solapa Historial en src/components/Historial.tsx.
 */
import { h, render as preactRender } from 'preact';
import { esc, today, dn, fd, fn, fm, nc, MESES, lastDay } from '../lib/format';
import { calcularImputacion } from '../lib/imputacion';
import { makeDB, makeAssets, rutaFoto } from '../lib/db';
import { sb } from '../lib/supabase';
import { ACCION, cargarRegistro, hDetalle, hFecha, hUsr } from '../lib/historial';
import { Historial } from '../components/Historial';
import { Ajustes } from '../components/Ajustes';
import { Inicio } from '../components/Inicio';
import { indicadores, ordenarAvisos } from '../lib/inicio';
import { ROLES } from '../lib/ajustes';
import { paginadorHTML, paginar } from '../lib/paginado';
import { loaderHTML } from '../lib/loader';
import { aplicarTema, iniciales, leerTema, nombreDeEmail } from '../lib/perfil';
import { montarCotizador } from '../lib/cotizadorForm';
import { planillaViajesMes, nombreMes } from '../lib/viajesMes';
import { planillaConEstilo } from '../lib/planillaEstilo';

const TABS=[['inicio','Inicio'],['entregar','Entregar vehículo'],['vehiculos','Vehículos'],['personas','Personas'],['entregas','Entregas'],['desvios','Desvíos'],['viajes','Viajes de camión'],['imputaciones','Imputaciones'],['service','Service'],['infracciones','Infracciones'],['siniestros','Siniestros'],['historial','Historial'],['ajustes','Ajustes']];
const COLS=['vehiculos','personas','entregas','desvios','viajes','service','infracciones','siniestros'];
const TIPOS=['Camioneta','Camión','Auto','Utilitario','Acoplado / Semi'];
const CL_LIV=['B1','B2','C1','C2','C3','D1','D2','D3','D4','E1','E2','E3'],CL_CAM=['C1','C2','C3','E1','E2','E3'];
const TINF=['Exceso de velocidad','Mal estacionamiento','Uso del celular','Maniobra imprudente','Alcoholemia','Luces reglamentarias','Cinturón de seguridad','Semáforo en rojo','Ingreso a zona prohibida','Otra'];
const F={
vehiculos:[{k:'movil',l:'Móvil N°',t:'num'},{k:'patente',l:'Patente',r:1},{k:'modelo',l:'Modelo',r:1},{k:'tipo',l:'Tipo',t:'sel',o:TIPOS,r:1},{k:'motor',l:'Motor'},{k:'traccion',l:'Tracción',t:'sel',o:['4x2','4x4','—']},{k:'anio',l:'Año',t:'num'},{k:'km',l:'Km actual',t:'num'},{k:'carroceria',l:'Estado de carrocería',t:'sel',o:['Sin golpes','Pocos golpes','Varios golpes']},{k:'estado',l:'Estado',t:'sel',o:['Activo','En taller','Fuera de servicio','Baja'],r:1},{k:'clases',l:'Clases de licencia que la habilitan',t:'tags',w:1},{k:'valorUSD',l:'Valor mensual de mercado (US$) para imputación',t:'num'},{k:'intervalo',l:'Intervalo de service (km)',t:'num'},{k:'vtv',l:'Vencimiento VTV',t:'date'},{k:'seguro',l:'Vencimiento seguro',t:'date'},{k:'poliza',l:'Aseguradora / póliza'},{k:'matafuego',l:'Vencimiento matafuego',t:'date'},{k:'ruta',l:'Tarjeta RUTA'},{k:'peaje',l:'Pase de peaje'},{k:'obs',l:'Observaciones',t:'area'}],
personas:[{k:'nombre',l:'Apellido y nombre',r:1},{k:'dni',l:'DNI'},{k:'rol',l:'Rol',t:'sel',o:['Camionero','Conductor de camioneta','Otro'],r:1},{k:'clases',l:'Licencia de conducir: clases',t:'tags',r:1},{k:'licVto',l:'Vencimiento de licencia',t:'date',r:1}],
entregas:[{k:'fecha',l:'Fecha de entrega',t:'date',r:1},{k:'vehiculo',l:'Vehículo',t:'veh',r:1},{k:'persona',l:'Conductor',t:'per',r:1},{k:'cc',l:'Centro de costo (CC)',t:'cc'},{k:'obra',l:'Obra'},{k:'responsable',l:'Responsable de obra'},{k:'kmEntrega',l:'Km al entregar',t:'num'},{k:'fri91',l:'FRI-91 de entrega completo',t:'bool'},{k:'fechaDev',l:'Fecha de devolución',t:'date'},{k:'kmDev',l:'Km al devolver',t:'num'},{k:'fri19',l:'FRI-91 de devolución completo',t:'bool'},{k:'fotos',l:'5 fotos (frente, trasera, laterales, tablero)',t:'bool'},{k:'mail',l:'Mail enviado a obra y responsable',t:'bool'},{k:'obs',l:'Daños / observaciones',t:'area'},{k:'excepcion',l:'Excepción autorizada (motivo)',t:'area'}],
desvios:[{k:'fecha',l:'Fecha de detección',t:'date',r:1},{k:'vehiculo',l:'Vehículo',t:'veh',r:1},{k:'persona',l:'Conductor que tenía la unidad',t:'per'},{k:'origen',l:'Origen',t:'sel',o:['FRI-91 de devolución','FRI-91 de entrega','Otro'],r:1},{k:'estado',l:'Estado',t:'sel',o:['Abierto','En seguimiento','Cerrado'],r:1},{k:'detalle',l:'Qué se detectó',t:'area',r:1},{k:'accion',l:'Acción a tomar',t:'sel',o:['Reparar','Reponer elemento','Descontar al usuario','Reclamar al seguro','Sin acción']},{k:'responsable',l:'Responsable del seguimiento'},{k:'compromiso',l:'Fecha comprometida',t:'date'},{k:'costo',l:'Costo ($)',t:'num'},{k:'imputado',l:'Costo imputado a',t:'sel',o:['Obra','Usuario','Seguro','Empresa']},{k:'cierre',l:'Fecha de cierre',t:'date'},{k:'resultado',l:'Resultado / cierre',t:'area'}],
viajes:[{k:'fecha',l:'Fecha del viaje',t:'date',r:1},{k:'vehiculo',l:'Camión',t:'cam',r:1},{k:'detalle',l:'Configuración (ej.: 7 m, c/semirremolque 14 m + hidro)'},{k:'persona',l:'Chofer',t:'per'},{k:'solicitante',l:'Solicitante'},{k:'cc',l:'Centro de costo (CC)',t:'cc',r:1},{k:'obra',l:'Obra / destino'},{k:'km',l:'Kilómetros del recorrido',t:'num'},{k:'valor',l:'Valor a imputar ($)',t:'num',r:1},{k:'obs',l:'Observaciones',t:'area'}],
service:[{k:'fecha',l:'Fecha',t:'date',r:1},{k:'vehiculo',l:'Vehículo',t:'veh',r:1},{k:'tipo',l:'Tipo',t:'sel',o:['Service preventivo','Reparación correctiva','Neumáticos','Otro'],r:1},{k:'km',l:'Km',t:'num'},{k:'taller',l:'Taller'},{k:'costo',l:'Costo ($)',t:'num'},{k:'ot',l:'N° OT / factura'},{k:'fri91',l:'Asentado en el FRI-91',t:'bool'},{k:'detalle',l:'Detalle del trabajo',t:'area'}],
infracciones:[{k:'fecha',l:'Fecha',t:'date',r:1},{k:'vehiculo',l:'Vehículo',t:'veh',r:1},{k:'persona',l:'Conductor (se completa según entregas)',t:'per'},{k:'tipo',l:'Tipo de infracción',t:'sel',o:TINF,r:1},{k:'origen',l:'Origen',t:'sel',o:['Acta / multa','Supervisión','Otro']},{k:'sancion',l:'Sanción aplicada',t:'sel',o:['','Apercibimiento','Suspensión','Desvinculación','Sin sanción']},{k:'suspHasta',l:'Suspendido hasta',t:'date'},{k:'monto',l:'Monto multa ($)',t:'num'},{k:'descontar',l:'Costo a descontar ($)',t:'num'},{k:'rrhh',l:'Informado a RRHH',t:'bool'},{k:'obs',l:'Observaciones',t:'area'}],
siniestros:[{k:'fecha',l:'Fecha del siniestro',t:'date',r:1},{k:'vehiculo',l:'Vehículo',t:'veh',r:1},{k:'persona',l:'Conductor (se completa según entregas)',t:'per'},{k:'obra',l:'Obra'},{k:'estado',l:'Estado',t:'sel',o:['Abierto','En reparación','Cerrado'],r:1},{k:'fechaDen',l:'Fecha de denuncia',t:'date'},{k:'notificado',l:'Notificado a obra y logística',t:'bool'},{k:'lugar',l:'Lugar'},{k:'nro',l:'N° siniestro aseguradora'},{k:'costo',l:'Costo de reparación ($)',t:'num'},{k:'malUso',l:'Mal uso confirmado',t:'sel',o:['En evaluación','Sí','No']},{k:'imputado',l:'Costo imputado a',t:'sel',o:['Obra','Usuario','Seguro']},{k:'descripcion',l:'Descripción',t:'area'},{k:'obs',l:'Observaciones',t:'area'}]};
const NAMES={desvios:'desvío',viajes:'viaje de camión',vehiculos:'vehículo',personas:'persona',entregas:'entrega',service:'service',infracciones:'infracción',siniestros:'siniestro'};

const S={desvios:[],viajes:[],vehiculos:[],personas:[],entregas:[],service:[],infracciones:[],siniestros:[]};let ASSETS=null,entUpd=null;let CFG={},DOL={},CECOS=[],IMP={},DB=null,canWrite=false,canDel=false,ROL='',loaded=0;const Q={};
let SB=null,USER=null,AUTHMODE='',SBERR='';
/* descargas: archivo directo desde el navegador */
const DL={async save({filename,data}){const u=URL.createObjectURL(data);const a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000)}};
const photoSrc=x=>/^https?:/.test(x||'')?x:'/_blob/'+encodeURIComponent(x||''),
/* atributo src/href de una foto: las del bucket privado se completan después con un link temporal (ver firmarFotos) */
fotoAttr=(a,x)=>ASSETS&&rutaFoto(x||'')?`data-foto-${a}="${esc(x)}"`:`${a}="${esc(photoSrc(x))}"`;
const $=s=>document.querySelector(s);
const B=(lvl,t)=>`<span class="b ${lvl}">${esc(t)}</span>`;
const veh=id=>S.vehiculos.find(v=>v.id===id),per=id=>S.personas.find(p=>p.id===id);
const vName=v=>v?(v.movil?'Móvil N° '+v.movil+' · ':'')+v.patente:'—';
const vLong=v=>v?vName(v)+' — '+(v.modelo||''):'—';
const pName=id=>per(id)?.nombre||'';
const ccName=c=>{const x=CECOS.find(k=>String(k[0])===String(c));return x?x[0]+' - '+x[1]:(c!==''&&c!=null?String(c):'')};
const ccList=()=>`<datalist id="ccdl">${CECOS.map(k=>`<option value="${esc(k[0])}">${esc(k[0]+' - '+k[1])}</option>`).join('')}</datalist>`;
const toast=m=>{const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>t.style.display='none',2600)};

/* ---------- reglas ---------- */
function dchk(label,s,ref){if(!s)return null;const d=dn(s)-dn(ref||today());if(d<0)return{l:'bad',m:label[0].toUpperCase()+label.slice(1)+' vencido el '+fd(s)};if(d<=30)return{l:'warn',m:label[0].toUpperCase()+label.slice(1)+' vence el '+fd(s)};return null}
function lastPrev(vid){let m=null;for(const s of S.service)if(s.vehiculo===vid&&s.tipo==='Service preventivo'&&s.km!=null&&(m==null||s.km>m))m=s.km;return m}
function svcRest(v){const l=lastPrev(v.id);return v.intervalo&&l!=null&&v.km!=null?l+v.intervalo-v.km:null}
const desAb=vid=>S.desvios.filter(d=>d.vehiculo===vid&&d.estado!=='Cerrado');
const desVenc=d=>d.estado!=='Cerrado'&&d.compromiso&&d.compromiso<today();
function vehAlerts(v,ref){if(v.estado==='Baja')return[];const a=[dchk('VTV',v.vtv,ref),dchk('seguro',v.seguro,ref),dchk('matafuego',v.matafuego,ref)].filter(Boolean);const miss=[['VTV',v.vtv],['seguro',v.seguro],['matafuego',v.matafuego]].filter(x=>!x[1]).map(x=>x[0]);if(miss.length)a.push({l:'warn',m:'Faltan fechas: '+miss.join(', ')});const da=desAb(v.id);if(da.length)a.push({l:da.some(desVenc)?'bad':'warn',m:da.length+' desvío'+(da.length>1?'s':'')+' abierto'+(da.length>1?'s':'')+(da.some(desVenc)?' (vencido)':'')});const r=svcRest(v);if(r!=null){if(r<=0)a.push({l:'bad',m:'Service vencido ('+fn(-r)+' km)'});else if(r<=1000)a.push({l:'warn',m:'Service en '+fn(r)+' km'})}return a}
const openEnt=vid=>S.entregas.filter(e=>e.vehiculo===vid&&!e.fechaDev).sort((a,b)=>b.fecha.localeCompare(a.fecha));
const whoHad=(vid,f)=>S.entregas.filter(e=>e.vehiculo===vid&&e.fecha<=f&&(!e.fechaDev||e.fechaDev>=f)).sort((a,b)=>b.fecha.localeCompare(a.fecha))[0]?.persona||'';
const inf12=(pid,f)=>{const lim=dn(f||today())-365;return S.infracciones.filter(i=>i.persona===pid&&dn(i.fecha)>lim&&i.fecha<=(f||today())).length};
const susp=(pid,f)=>S.infracciones.find(i=>i.persona===pid&&i.sancion==='Suspensión'&&i.suspHasta&&i.suspHasta>=(f||today())&&i.fecha<=(f||today()));
function perCheck(p,v,f){f=f||today();const bad=[],warn=[];
  if(!p.licVto)bad.push('Sin fecha de vencimiento de licencia cargada');else{const d=dn(p.licVto)-dn(f);if(d<0)bad.push('Licencia vencida el '+fd(p.licVto));else if(d<=30)warn.push('Licencia vence el '+fd(p.licVto))}
 const pc=new Set((p.clases||[]).map(nc));
 if(!pc.size)bad.push('Sin clases de licencia cargadas');else if(v){const vc=(v.clases&&v.clases.length?v.clases:(v.tipo==='Camión'||v.tipo==='Acoplado / Semi'?CL_CAM:CL_LIV));if(!vc.some(c=>pc.has(nc(c))))bad.push('Su licencia ('+p.clases.join(', ')+') no habilita esta unidad (acepta '+vc.join(', ')+')')}
 if(CFG.svoVto&&CFG.svoVto<f)bad.push('Póliza de Seguro de Vida Obligatorio vencida ('+fd(CFG.svoVto)+')');
 if(CFG.artVto&&CFG.artVto<f)bad.push('Contrato de ART vencido ('+fd(CFG.artVto)+')');
 const s=susp(p.id,f);if(s)bad.push('Suspendido hasta el '+fd(s.suspHasta));
 const n=inf12(p.id,f);if(n>=3)warn.push('Reincidencia: '+n+' infracciones en 12 meses');else if(n===2)warn.push('2 infracciones en 12 meses');
 return{ok:!bad.length,bad,warn}}
function vehCheck(v,f){const bad=[],warn=[];if(v.estado!=='Activo')bad.push('Unidad '+(v.estado||'sin estado').toLowerCase());
 for(const a of vehAlerts(v,f))if(!/desvío/.test(a.m))(a.l==='bad'&&!a.m.startsWith('Service')?bad:warn).push(a.m);for(const d of desAb(v.id))warn.push('Desvío pendiente del '+fd(d.fecha)+': '+String(d.detalle||'').replace(/\n/g,' · ').slice(0,140));
 const o=openEnt(v.id)[0];if(o)bad.push('Ya está entregada a '+(pName(o.persona)||'otra persona')+' desde el '+fd(o.fecha)+': registrá primero la devolución');
 return{ok:!bad.length,bad,warn}}
function entEstado(e){if(e.origen==='planilla')return e.fechaDev?['ok','Cargada de planilla']:['info','En uso'];if(!e.fri91)return['bad','Falta FRI-91 de entrega'];if(!e.fechaDev&&S.entregas.some(o=>o.vehiculo===e.vehiculo&&o.fecha>e.fecha))return['bad','Sin devolución (ya reentregada)'];if(S.entregas.some(o=>o.id!==e.id&&o.vehiculo===e.vehiculo&&o.fecha<e.fecha&&(!o.fechaDev||o.fechaDev>e.fecha)))return['bad','Entregada sin cerrar la anterior'];if(!e.fechaDev)return['info','En uso'];return e.fri19&&e.fotos&&e.mail?['ok','Cerrada']:['warn','Devolución incompleta']}
function sugerida(i){if(!i.persona)return['bad','Identificar conductor'];if(i.tipo==='Alcoholemia')return['bad','Evaluar desvinculación'];const n=inf12(i.persona,i.fecha);return n<=1?['warn','Apercibimiento']:n===2?['warn','Suspensión']:['bad','Evaluar desvinculación']}
function plazo(s){if(!s.fechaDen)return dn(today())-dn(s.fecha)>2?['bad','Vencido sin denuncia']:['warn','Pendiente'];return dn(s.fechaDen)-dn(s.fecha)<=2?['ok','En plazo']:['bad','Fuera de plazo']}

/* ---------- vistas ---------- */
/* navegación: barra lateral por grupos (propuesta L) o la franja de solapas de arriba (la de antes).
   Se elige en el menú del perfil y queda guardada en este navegador. */
const NAV_GRUPOS=[['Operación',['inicio','entregas','viajes']],['Flota',['vehiculos','personas']],['Control',['desvios','infracciones','siniestros']],['Gestión',['service','imputaciones','historial','ajustes']]];
const NAV_IC={inicio:'<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',entregar:'<path d="M14 7a4 4 0 1 1-3.5 6H8v2H6v2H3v-3l6.5-6.5A4 4 0 0 1 14 7z"/><circle cx="15" cy="9" r="1"/>',entregas:'<path d="M4 8h13l-3-3"/><path d="M20 16H7l3 3"/>',viajes:'<path d="M2 6h12v10H2z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',vehiculos:'<path d="M5 16v-5l2-5h10l2 5v5"/><path d="M3 16h18v3H3z"/><path d="M5 11h14"/>',personas:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',service:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',desvios:'<path d="M12 3l10 18H2z"/><path d="M12 10v4"/><path d="M12 17v.5"/>',infracciones:'<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6"/><path d="M9 12h4"/>',siniestros:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6"/><path d="M12 16v.5"/>',imputaciones:'<path d="M12 2v20"/><path d="M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',historial:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',ajustes:'<path d="M4 6h9"/><path d="M17 6h3"/><circle cx="15" cy="6" r="2"/><path d="M4 12h3"/><path d="M11 12h9"/><circle cx="9" cy="12" r="2"/><path d="M4 18h11"/><path d="M19 18h1"/><circle cx="17" cy="18" r="2"/>'};
const navModo=()=>{try{return localStorage.getItem('flota-nav')==='arriba'?'arriba':'lateral'}catch(e){return 'lateral'}};
function cerrarSide(){document.body.classList.remove('side-abierta');$('#menuBtn')?.setAttribute('aria-expanded','false');const f=$('#sideFondo');if(f)f.hidden=true}
function aplicarNav(m){try{localStorage.setItem('flota-nav',m)}catch(e){}document.body.classList.toggle('nav-lat',m==='lateral');cerrarSide()}
document.body.classList.toggle('nav-lat',navModo()==='lateral');
/* «entregar» (el circuito guiado) es parte de Entregas: no tiene ítem propio y marca Entregas como sección actual */
function nav(){const cur=view()==='entregar'?'entregas':view();$('#nav').innerHTML=TABS.filter(([k])=>k!=='entregar').map(([k,l])=>`<a href="#${k}" class="${k===cur?'on':''}">${l}</a>`).join('')+(USER?`<button type="button" class="nav-perfil" id="navPerfil" popovertarget="perfil" aria-haspopup="dialog" aria-expanded="${!!$('#perfil')?.matches(':popover-open')}"><span class="avatar" aria-hidden="true"><span class="av-ini">${iniciales(USER.email||'')}</span></span>Perfil</button>`:'');
 const lbl=Object.fromEntries(TABS),cnt={entregas:S.entregas.filter(e=>!e.fechaDev).length,desvios:S.desvios.filter(d=>d.estado!=='Cerrado').length};
 const em=USER?.email||'';
 $('#side').innerHTML=`<a class="side-brand" href="#inicio"><img src="/logo-cimsa-oscuro.png" alt="CIMSA" width="226" height="109"><span><small>Logística</small><b>Gestión de flota</b></span></a>
 <nav aria-label="Secciones">${NAV_GRUPOS.map(([g,ks])=>`<h2>${g}</h2><ul>${ks.filter(k=>lbl[k]).map(k=>`<li><a href="#${k}"${k===cur?' class="on" aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${NAV_IC[k]||''}</svg><span>${lbl[k]}</span>${cnt[k]?`<span class="cnt" title="${cnt[k]} abiertos">${cnt[k]}</span>`:''}</a></li>`).join('')}</ul>`).join('')}</nav>
 ${em?`<button type="button" class="side-usr" id="sideUsr" popovertarget="perfil" aria-haspopup="dialog" aria-expanded="${!!$('#perfil')?.matches(':popover-open')}" aria-label="Perfil, tema y menú"><span class="avatar" aria-hidden="true">${esc(iniciales(em))}</span><span class="side-usr-t"><b>${esc(nombreDeEmail(em)||em)}</b><small>${esc(ROLES[ROL]?ROLES[ROL][0]:'')}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14l5-5 5 5"/></svg></button>`:''}`}
function refresh(){if(dlg.open)return;if(view()==='entregar'&&$('#eV')&&entUpd){entUpd();return}render()}
const view=()=>{const h=location.hash.slice(1);return TABS.some(t=>t[0]===h)?h:'inicio'};
function render(){entUpd=null;nav();soltarPreact(SBERR||AUTHMODE||!DB?'':view());const v=view();const m=$('#main');
 if(SBERR){m.innerHTML=`<p class="empty">${esc(SBERR)}</p>`;return}
 document.body.classList.toggle('sin-sesion',!!AUTHMODE);
 if(AUTHMODE){vLogin(m);return}
 if(!DB){m.innerHTML='<p class="empty">Conectando con la base de datos…</p>';return}
 if(loaded<COLS.length){m.innerHTML=loaderHTML('Cargando datos…');return}
 ({inicio:vInicio,entregar:vEntregar,ajustes:vAjustes,historial:vHistorial,imputaciones:vImput}[v]||vLista)(m,v)}

/* La solapa Inicio ya está en Preact (src/components/Inicio.tsx); acá se juntan los datos que muestra. */
function datosInicio(){const act=S.vehiculos.filter(v=>v.estado!=='Baja');const enUso=act.filter(v=>openEnt(v.id).length);const pers=S.personas;const aptos=pers.filter(p=>perCheck(p).ok);
 const al=[],A=(nivel,titulo,detalle,seccion,id)=>al.push({nivel,titulo,detalle,seccion,id:id||''});
 let sinF=0;for(const v of act)for(const a of vehAlerts(v)){if(a.m.startsWith('Faltan fechas')){sinF++;continue}A(a.l,vName(v),a.m,'vehiculos',v.id)}
 if(sinF)A('warn',sinF+' unidades','sin fechas de VTV, seguro o matafuego cargadas','vehiculos','');
 for(const p of pers){const c=perCheck(p);c.bad.forEach(x=>A('bad',p.nombre,x,'personas',p.id));c.warn.filter(x=>/Licencia|Reincid/.test(x)).forEach(x=>A('warn',p.nombre,x,'personas',p.id))}
 for(const e of S.entregas){const[l,t]=entEstado(e);if(l==='bad'||l==='warn')A(l,vName(veh(e.vehiculo)),t+' · '+(pName(e.persona)||'')+' · '+fd(e.fecha),'entregas',e.id)}
 for(const d of S.desvios)if(d.estado!=='Cerrado')A(desVenc(d)?'bad':'warn',vName(veh(d.vehiculo)),'Desvío '+(d.estado||'').toLowerCase()+' del '+fd(d.fecha)+(d.compromiso?' · comprometido para el '+fd(d.compromiso):' · sin fecha comprometida')+(d.responsable?' · '+d.responsable:''),'desvios',d.id);
 for(const i of S.infracciones){const[l,t]=sugerida(i);if(!i.persona)A('bad',vName(veh(i.vehiculo)),'Infracción del '+fd(i.fecha)+' sin conductor identificado','infracciones',i.id);else if(!i.sancion)A('warn',pName(i.persona),'Infracción del '+fd(i.fecha)+' sin sanción aplicada (sugerida: '+t+')','infracciones',i.id)}
 for(const s of S.siniestros){const[l,t]=plazo(s);if(l==='bad')A('bad',vName(veh(s.vehiculo)),'Siniestro del '+fd(s.fecha)+': '+t.toLowerCase(),'siniestros',s.id);if(s.estado!=='Cerrado'&&l!=='bad')A('info',vName(veh(s.vehiculo)),'Siniestro del '+fd(s.fecha)+' '+(s.estado||'').toLowerCase(),'siniestros',s.id)}
 if(CFG.artVto&&dn(CFG.artVto)-dn(today())<=30)A('bad','ART','Contrato vence el '+fd(CFG.artVto),'ajustes','');
 if(CFG.svoVto&&dn(CFG.svoVto)-dn(today())<=30)A('bad','Seguro de vida','Póliza vence el '+fd(CFG.svoVto),'ajustes','');
 const avisos=ordenarAvisos(al);
 const taller=act.filter(v=>v.estado==='En taller');
 const afuera=enUso.map(v=>{const e=openEnt(v.id)[0];return{entrega:e.id,unidad:vName(v),conductor:pName(e.persona)||'',cc:e.cc||'',obra:e.obra||'',desde:fd(e.fecha),dias:dn(today())-dn(e.fecha)}});
 return{avisos,afuera,enFlota:act.length,indicadores:indicadores({activas:act.filter(v=>v.estado==='Activo').length,enFlota:act.length,afuera:enUso.length,
  disponibles:act.filter(v=>v.estado==='Activo'&&!openEnt(v.id).length).length,enTaller:taller.map(v=>vName(v).split(' · ')[0]),aptas:aptos.length,personas:pers.length,
  criticas:avisos.filter(a=>a.nivel==='bad').length,avisos:avisos.filter(a=>a.nivel==='warn').length,puedeEditar:!!canWrite})}}
function vInicio(m){let root=m.querySelector(':scope > [data-preact="inicio"]');if(!root){m.innerHTML='<div data-preact="inicio"></div>';root=m.firstChild}
 preactRender(h(Inicio,{...datosInicio(),nombre:(nombreDeEmail(USER?.email||'')||'').split(' ')[0],puedeEditar:!!canWrite,
  abrir:(c,id)=>{if(c==='ajustes'||!id){location.hash=c;return}const d=S[c]?.find(x=>x.id===id);if(d)openForm(c,d)},
  nuevoViaje:()=>setTimeout(()=>$('#nuevo')?.click(),80)}),root)}

function opts(list,sel,lab,empty){return(empty!=null?`<option value="">${esc(empty)}</option>`:'')+list.map(x=>`<option value="${esc(x.id)}" ${x.id===sel?'selected':''}>${esc(lab(x))}</option>`).join('')}
const vehSorted=()=>[...S.vehiculos].sort((a,b)=>(a.movil||999)-(b.movil||999)||String(a.patente).localeCompare(b.patente));
const perSorted=()=>[...S.personas].sort((a,b)=>String(a.nombre).localeCompare(b.nombre));

function vEntregar(m){let F91=null;m.innerHTML=`<a class="volver" href="#entregas"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>Entregas</a><div class="two"><section><h2>Entregar un vehículo</h2>
 <p class="status" style="margin-top:-6px">Elegí la unidad y el conductor: la app controla si está en condiciones antes de registrar la entrega.</p>
 <div class="grid">
 <label class="f wide">Vehículo<select id="eV" class="sel-ic sel-veh">${opts(vehSorted().filter(v=>v.estado!=='Baja'),'',vLong,'Elegir vehículo…')}</select></label>
 <label class="f wide">Conductor<select id="eP" class="sel-ic sel-per">${opts(perSorted(),'',p=>p.nombre+' · '+(p.rol||''),'Elegir conductor…')}</select></label>
 <label class="f">Fecha<input type="date" id="eF" value="${today()}"></label>
 <label class="f">Km al entregar<input type="number" id="eK" inputmode="numeric"></label>
 <label class="f">Centro de costo (CC)<input id="eC" list="ccdl" inputmode="numeric" placeholder="Ej.: 8522">${ccList()}<span class="hint" id="eCh"></span></label>
 <label class="f">Obra<input id="eO"></label>
 <label class="f">Responsable de obra<input id="eR"></label>
 <div class="wide f91st" id="e91box"></div>
 <label class="f wide">Observaciones<textarea id="eN"></textarea></label></div></section>
 <section><div id="eChk"></div></section></div>`;
 const upd=()=>{const v=veh($('#eV').value),p=per($('#eP').value),f=$('#eF').value||today();if(v&&!$('#eK').dataset.touched)$('#eK').value=v.km??'';
  const box=$('#eChk');if(!v&&!p){box.innerHTML='<div class="check"><div class="verdict" style="color:var(--mute)">Control de entrega</div><p>Elegí un vehículo y un conductor para ver si está en condiciones.</p></div>';return}
  const pc=p?perCheck(p,v,f):{ok:true,bad:[],warn:[]},vc=v?vehCheck(v,f):{ok:true,bad:[],warn:[]};if(F91){const fi=f91Issues(F91);vc.bad.push(...fi.bad);vc.warn.push(...fi.warn);vc.ok=!vc.bad.length}
  $('#e91box').innerHTML=F91?`${B('ok','FRI-91 de entrega completo')}<span class="status">Km ${fn(F91.km)} · combustible ${esc(F91.comb)} · ${Object.values(F91.items).filter(x=>x==='Mal'||x==='Falta').length} ítems con observación</span><button type="button" class="sec sm" id="e91b">Editar FRI-91</button>`:`${B('warn','FRI-91 de entrega pendiente')}<span class="status">Control de estado, documentación y elementos de seguridad, con firmas.</span><button type="button" class="sm" id="e91b" ${v&&p?'':'disabled'}>Completar FRI-91</button>`;
  $('#e91b').onclick=()=>open91({v,p,fecha:f,km:$('#eK').value,destino:$('#eO').value,init:F91},d=>{F91=d;$('#eK').value=d.km;$('#eK').dataset.touched=1;if(d.destino&&!$('#eO').value)$('#eO').value=d.destino;upd()});const ok=pc.ok&&vc.ok&&v&&p;
  const sec=(t,c)=>c.bad.length||c.warn.length?`<h3 style="margin-top:12px">${t}</h3><ul>${c.bad.map(x=>`<li>${B('bad','No')} ${esc(x)}</li>`).join('')}${c.warn.map(x=>`<li>${B('warn','Ojo')} ${esc(x)}</li>`).join('')}</ul>`:`<h3 style="margin-top:12px">${t}</h3><p>${B('ok','OK')} Sin observaciones</p>`;
  box.innerHTML=`<div class="check ${!v||!p?'':ok?'ok':'bad'}"><div class="verdict">${!v||!p?'Falta elegir '+(!v?'vehículo':'conductor'):ok?'APTO para entregar':'NO APTO'}</div>
  ${p?sec('Conductor: '+esc(p.nombre),pc):''}${v?sec('Vehículo: '+esc(vLong(v)),vc):''}
  ${v&&p&&!ok?`<label class="f chk" style="margin-top:14px"><input type="checkbox" id="eX"> Excepción autorizada por Gerencia</label><label class="f" id="eXm" hidden>Motivo y quién autoriza<textarea id="eXt"></textarea></label>`:''}
  <div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap"><button type="button" id="eGo" ${!v||!p||!canWrite?'disabled':''}>Registrar entrega</button></div></div>`;
  const x=$('#eX');if(x)x.onchange=()=>{$('#eXm').hidden=!x.checked;gate()};const xt=$('#eXt');if(xt)xt.oninput=gate;
  function gate(){$('#eGo').disabled=!canWrite||!(ok||(x&&x.checked&&$('#eXt').value.trim().length>3))}gate();
  $('#eGo').onclick=async()=>{if(!F91){toast('Completá el FRI-91 antes de entregar');return}
   if(!$('#eC').value.trim()){toast('Cargá el centro de costo (CC) para la imputación');return}
   const d={fecha:f,vehiculo:v.id,persona:p.id,cc:$('#eC').value.trim(),obra:$('#eO').value.trim(),responsable:$('#eR').value.trim(),kmEntrega:$('#eK').value===''?null:+$('#eK').value,fri91:true,fri91d:F91,fechaDev:'',kmDev:null,fri19:false,fotos:false,mail:false,obs:$('#eN').value.trim(),excepcion:ok?'':$('#eXt').value.trim()};
   try{$('#eGo').disabled=true;await DB.collection('entregas').add(d);if(d.kmEntrega!=null&&(v.km==null||d.kmEntrega>v.km))await DB.doc('vehiculos/'+v.id).update({km:d.kmEntrega});toast('Entrega registrada');location.hash='entregas'}catch(e){toast('No se pudo guardar: '+(e.message||e.code));$('#eGo').disabled=false}}};
 entUpd=upd;['eV','eP','eF'].forEach(i=>$('#'+i).onchange=upd);$('#eV').addEventListener('change',()=>{if(F91){F91=null;toast('Cambiaste la unidad: completá de nuevo el FRI-91');upd()}});$('#eC').oninput=()=>{const v=$('#eC').value.trim();$('#eCh').textContent=ccName(v);const x=CECOS.find(k=>String(k[0])===v);if(x)$('#eO').value=x[0]+' - '+x[1]};$('#eK').oninput=()=>$('#eK').dataset.touched=1;upd()}

/* la obra se completa sola con el texto del CC: no repetirla en la tabla si es lo mismo */
const mismaObra=x=>{const n=t=>String(t||'').toLowerCase().replace(/\s+/g,' ').trim();const o=n(x.obra);return o===n(ccName(x.cc))||o===n(x.cc)};
const LIST={
vehiculos:{t:'Vehículos',s:v=>[v.movil,v.patente,v.modelo,v.tipo,v.estado].join(' '),o:vehSorted,h:['Móvil','Patente','Modelo','Tipo','Estado','Asignado a','Km','Alertas'],r:v=>{const e=openEnt(v.id)[0],a=vehAlerts(v);return[`<td class="n">${esc(v.movil??'')}</td>`,`<td class="nw"><b>${esc(v.patente)}</b></td>`,`<td>${esc(v.modelo)}</td>`,`<td>${esc(v.tipo)}</td>`,`<td>${B(v.estado==='Activo'?'ok':v.estado==='Baja'?'info':'warn',v.estado||'—')}</td>`,`<td>${e?esc(pName(e.persona))+'<br><small class="status">'+esc(e.obra||'')+'</small>':'<span class="status">Disponible</span>'}</td>`,`<td class="n">${fn(v.km)}</td>`,`<td>${a.length?a.map(x=>B(x.l,x.m)).join(''):B('ok','OK')}</td>`]}},
personas:{t:'Personas que manejan',s:p=>[p.nombre,p.dni,p.rol,(p.clases||[]).join(' ')].join(' '),o:perSorted,h:['Apellido y nombre','DNI','Rol','Licencia: clases','Vencimiento de licencia','Habilitación'],r:p=>{const c=perCheck(p);return[`<td><b>${esc(p.nombre)}</b></td>`,`<td class="nw">${esc(p.dni||'—')}</td>`,`<td>${esc(p.rol)}</td>`,`<td class="nw">${esc((p.clases||[]).join(', ')||'—')}</td>`,`<td class="nw">${fd(p.licVto)}</td>`,`<td>${c.ok?B('ok','Habilitado')+(c.warn.length?'<br><small class="status">'+esc(c.warn.join(' · '))+'</small>':''):B('bad','No habilitado')+'<br><small class="status">'+esc(c.bad.join(' · '))+'</small>'}</td>`]}},
entregas:{t:'Entregas y devoluciones',s:e=>[vName(veh(e.vehiculo)),pName(e.persona),e.obra,e.cc].join(' '),o:()=>[...S.entregas].sort((a,b)=>b.fecha.localeCompare(a.fecha)),h:['Entrega','Vehículo','Conductor','CC / Obra','Estado','Devolución','Km recorridos',''],r:e=>{const[l,t]=entEstado(e);return[`<td class="nw">${fd(e.fecha)}${e.fri91d?'<br><small class="status">FRI-91 entrega ✓</small>':''}</td>`,`<td class="nw">${esc(vName(veh(e.vehiculo)))}</td>`,`<td>${esc(pName(e.persona))}${e.excepcion?'<br>'+B('warn','Con excepción'):''}</td>`,`<td>${e.cc?esc(ccName(e.cc)):B('warn','Sin CC')}${e.obra&&!String(e.obra).startsWith(String(e.cc)+' -')?'<br><small class="status">'+esc(e.obra)+'</small>':''}</td>`,`<td>${B(l,t)}</td>`,`<td class="nw">${fd(e.fechaDev)}${e.fri19d?'<br><small class="status">FRI-91 devolución ✓</small>':''}</td>`,`<td class="n">${e.kmDev!=null&&e.kmEntrega!=null?fn(e.kmDev-e.kmEntrega):'—'}</td>`,`<td class="nw">${!e.fechaDev&&canWrite?`<button class="sm" data-dev="${esc(e.id)}">Devolución</button> `:''}${e.fri91d||e.fri19d?`<button class="sec sm" data-fri="${esc(e.id)}">Ver FRI-91</button>`:''}</td>`]}},
desvios:{t:'Desvíos y seguimiento',s:d=>[vName(veh(d.vehiculo)),pName(d.persona),d.detalle,d.responsable,d.estado,d.accion].join(' '),o:()=>[...S.desvios].sort((a,b)=>(a.estado==='Cerrado')-(b.estado==='Cerrado')||b.fecha.localeCompare(a.fecha)),h:['Detectado','Vehículo','Conductor','Qué se detectó','Acción / responsable','Comprometido','Estado'],r:d=>[`<td class="nw">${fd(d.fecha)}<br><small class="status">${esc(d.origen||'')}</small></td>`,`<td class="nw">${esc(vName(veh(d.vehiculo)))}</td>`,`<td>${esc(pName(d.persona)||'—')}</td>`,`<td style="white-space:pre-line">${esc(d.detalle)}${(d.seg||[]).length?'<br><small class="status">'+d.seg.length+' nota'+(d.seg.length>1?'s':'')+' de seguimiento · última '+fd(d.seg[d.seg.length-1].fecha)+'</small>':''}</td>`,`<td>${esc(d.accion||'—')}<br><small class="status">${esc(d.responsable||'Sin responsable')}</small></td>`,`<td class="nw">${fd(d.compromiso)}${desVenc(d)?'<br>'+B('bad','Vencido'):''}</td>`,`<td>${B(d.estado==='Cerrado'?'ok':d.estado==='En seguimiento'?'info':'warn',d.estado||'—')}${d.estado==='Cerrado'&&d.cierre?'<br><small class="status">'+fd(d.cierre)+'</small>':''}</td>`]},
viajes:{t:'Viajes de camión',s:x=>[vName(veh(x.vehiculo)),x.detalle,pName(x.persona),x.solicitante,x.obra,x.cc].join(' '),o:()=>[...S.viajes].sort((a,b)=>b.fecha.localeCompare(a.fecha)),h:['Fecha','Camión','Chofer','Solicitante','CC / Obra','Km','Valor'],r:x=>[`<td class="nw">${fd(x.fecha)}</td>`,`<td>${veh(x.vehiculo)?`<b class="nw">${esc(vName(veh(x.vehiculo)))}</b>${x.detalle?'<br><small class="status">'+esc(x.detalle)+'</small>':''}`:`<b>${esc(x.detalle||'—')}</b>`}</td>`,`<td>${esc(pName(x.persona)||'—')}</td>`,`<td>${esc(x.solicitante||'—')}</td>`,`<td>${x.cc?esc(ccName(x.cc)):B('bad','Sin CC')}${x.obra&&!mismaObra(x)?'<br><small class="status">'+esc(x.obra)+'</small>':''}</td>`,`<td class="n">${fn(x.km)}</td>`,`<td class="n">${fm(x.valor)}${x.cot?'<br><small class="status">cotizador</small>':''}</td>`]},
service:{t:'Service y mantenimiento',s:x=>[vName(veh(x.vehiculo)),x.tipo,x.taller,x.detalle].join(' '),o:()=>[...S.service].sort((a,b)=>b.fecha.localeCompare(a.fecha)),h:['Fecha','Vehículo','Tipo','Km','Taller','Detalle','Costo'],r:x=>[`<td class="nw">${fd(x.fecha)}</td>`,`<td class="nw">${esc(vName(veh(x.vehiculo)))}</td>`,`<td>${esc(x.tipo)}</td>`,`<td class="n">${fn(x.km)}</td>`,`<td>${esc(x.taller)}</td>`,`<td>${esc(x.detalle)}</td>`,`<td class="n">${fm(x.costo)}</td>`]},
infracciones:{t:'Infracciones',s:i=>[vName(veh(i.vehiculo)),pName(i.persona),i.tipo].join(' '),o:()=>[...S.infracciones].sort((a,b)=>b.fecha.localeCompare(a.fecha)),h:['Fecha','Vehículo','Conductor','Tipo','N° en 12 m','Sugerida','Aplicada','RRHH'],r:i=>{const[l,t]=sugerida(i);return[`<td class="nw">${fd(i.fecha)}</td>`,`<td class="nw">${esc(vName(veh(i.vehiculo)))}</td>`,`<td>${i.persona?esc(pName(i.persona)):B('bad','Sin identificar')}</td>`,`<td>${esc(i.tipo)}</td>`,`<td class="n">${i.persona?inf12(i.persona,i.fecha):'—'}</td>`,`<td>${B(l,t)}</td>`,`<td>${esc(i.sancion||'—')}${i.suspHasta?'<br><small class="status">hasta '+fd(i.suspHasta)+'</small>':''}</td>`,`<td>${i.rrhh?B('ok','Sí'):B('warn','No')}</td>`]}},
siniestros:{t:'Siniestros',s:x=>[vName(veh(x.vehiculo)),pName(x.persona),x.lugar,x.descripcion].join(' '),o:()=>[...S.siniestros].sort((a,b)=>b.fecha.localeCompare(a.fecha)),h:['Fecha','Vehículo','Conductor','Estado','Denuncia 48 h','Costo','Imputado a'],r:x=>{const[l,t]=plazo(x);return[`<td class="nw">${fd(x.fecha)}</td>`,`<td class="nw">${esc(vName(veh(x.vehiculo)))}</td>`,`<td>${x.persona?esc(pName(x.persona)):B('bad','Sin identificar')}</td>`,`<td>${B(x.estado==='Cerrado'?'ok':'warn',x.estado||'—')}</td>`,`<td>${B(l,t)}</td>`,`<td class="n">${fm(x.costo)}</td>`,`<td>${esc(x.imputado||'—')}</td>`]}}};

/* viajes de camión: se ven por mes (vacío = todos) y se descarga la planilla del mes */
let vjYM=today().slice(0,7);
function vLista(m,c){const L=LIST[c];const q=(Q[c]||'').toLowerCase();const vj=c==='viajes';const rows=L.o().filter(x=>(!vj||!vjYM||(x.fecha||'').startsWith(vjYM))&&(!q||L.s(x).toLowerCase().includes(q)));
 const total=vj?0:L.o().length;
 m.innerHTML=`<div class="bar bar2"><h2>${L.t}</h2><div class="bar-filtros">${vj?`${selMes('vjM',vjYM,'Todos los meses')}${vjYM?`<button type="button" class="sec" id="vjT" title="Mostrar los viajes de todos los meses">Ver todos</button>`:''}`:`<span class="bar-cnt">${q?`${rows.length} de ${total} registro${total===1?'':'s'}`:`${total} registro${total===1?'':'s'}`}</span>`}</div><input class="search" type="search" id="q" placeholder="Buscar…" value="${esc(Q[c]||'')}" aria-label="Buscar"><div class="bar-acc">${!DL?'':vj?`${menuDesc([['vjX','Excel del mes',vjYM?'Planilla de imputación de '+esc(nombreMes(vjYM)):'Elegí un mes para descargarla',!vjYM],['xl','Excel de todos los viajes','Con el formato de CIMSA'],['csv','CSV','Todos los viajes, para otros programas']])}`:`${menuDesc([['xl','Excel','La lista completa, con el formato de CIMSA'],['csv','CSV','Para otros programas']])}`}<button id="nuevo" ${canWrite?'':'disabled'}></button></div></div>
 ${c==='entregas'?afueraHTML():''}
 ${c==='personas'?'<p class="note">Base de todas las personas que manejan vehículos de CIMSA. "Habilitado" controla la licencia vigente, las coberturas de la empresa y las suspensiones; la clase de licencia se controla al entregar cada unidad.</p>':''}
 ${rows.length?`<div class="scroll"><table class="stack"><thead><tr>${L.h.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(x=>`<tr data-id="${esc(x.id)}">${L.r(x).join('')}</tr>`).join('')}</tbody></table></div>`:`<p class="empty">${q?'Sin resultados para la búsqueda.':'Todavía no hay registros.'}</p>`}
 ${vj?`<p class="status" style="margin-top:10px">${vjYM?esc(nombreMes(vjYM))+': ':'Todos los meses: '}${rows.length} viaje${rows.length===1?'':'s'} · total ${fm(rows.reduce((t,x)=>t+(+x.valor||0),0))}${q?' (con la búsqueda aplicada)':''}</p>`:''}`;
 const nb=$('#nuevo');if(c==='entregas')nb.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 7a4 4 0 1 1-3.5 6H8v2H6v2H3v-3l6.5-6.5A4 4 0 0 1 14 7z"/><circle cx="15" cy="9" r="1"/></svg>Entregar vehículo';else nb.textContent='Agregar '+NAMES[c];nb.onclick=()=>c==='entregas'?location.hash='entregar':openForm(c,null);
 $('#q').oninput=e=>{Q[c]=e.target.value;const p=e.target.selectionStart;render();const i=$('#q');i.focus();i.setSelectionRange(p,p)};
 m.querySelectorAll('.afuera [data-dev]').forEach(b=>b.onclick=()=>{const d=S.entregas.find(x=>x.id===b.dataset.dev);if(d)openDev(d)});
 m.querySelectorAll('.afuera [data-ver]').forEach(b=>b.onclick=()=>{const d=S.entregas.find(x=>x.id===b.dataset.ver);if(d)openForm('entregas',d)});
 m.querySelectorAll('tbody tr').forEach(tr=>tr.onclick=ev=>{const b=ev.target.closest('[data-dev]'),bf=ev.target.closest('[data-fri]');const d=S[c].find(x=>x.id===tr.dataset.id);if(b){ev.stopPropagation();openDev(d);return}if(bf){ev.stopPropagation();viewFri(d);return}openForm(c,d)});
 const cb=$('#csv');if(cb)cb.onclick=()=>{cb.closest('details')?.removeAttribute('open');csv(c)};const xb=$('#xl');if(xb)xb.onclick=()=>excelLista(c,xb);
 if(vj){$('#vjM').onchange=e=>{vjYM=e.target.value||'';render()};const vt=$('#vjT');if(vt)vt.onclick=()=>{vjYM='';render()};
  const vx=$('#vjX');if(vx)vx.onclick=async()=>{const b=vx,sm=b.querySelector('small'),txt=sm.textContent;b.disabled=true;sm.textContent='Preparando…';
   try{const{blob,archivo}=await planillaViajesMes(S.viajes,vjYM,v=>v.cot?.tarifaNombre||v.detalle||(veh(v.vehiculo)?vName(veh(v.vehiculo)):''));await DL.save({filename:archivo,data:blob});toast('Excel descargado')}
   catch(e){toast(e&&e.code?'Descarga cancelada':'No se pudo generar el Excel')}finally{b.disabled=false;sm.textContent=txt;b.closest('details')?.removeAttribute('open')}}}}
/* Entregas: tarjetas de las unidades que están afuera ahora, con la devolución a mano */
function afueraHTML(){const ab=S.entregas.filter(e=>!e.fechaDev).sort((a,b)=>a.fecha.localeCompare(b.fecha));
 if(!ab.length)return'';// sin unidades afuera: la barra y la tabla directo, sin títulos de más
 const hace=f=>{const d=dn(today())-dn(f);return d<=0?'desde hoy':d===1?'hace 1 día':'hace '+d+' días'};
 return`<section class="afuera" aria-labelledby="afueraT"><div class="afuera-h"><h3 id="afueraT">Afuera ahora</h3><span class="status">${ab.length?(ab.length===1?'1 unidad':ab.length+' unidades')+' sin devolver':'Todas las unidades están en base'}</span></div>
 ${ab.length?`<ul class="afuera-l">${ab.map(e=>{const[l,t]=entEstado(e);return`<li><div class="afuera-t"><b>${esc(vName(veh(e.vehiculo)))}</b><span>${esc(pName(e.persona)||'Sin conductor')}${e.cc?' · CC '+esc(e.cc):''}</span><small>Desde el ${fd(e.fecha)} · ${hace(e.fecha)}${l==='bad'||l==='warn'?' · '+B(l,t):''}</small></div><div class="afuera-a"><button type="button" class="sec sm" data-ver="${esc(e.id)}">Ver</button>${canWrite?`<button type="button" class="sm" data-dev="${esc(e.id)}">Registrar devolución</button>`:''}</div></li>`}).join('')}</ul>`:''}</section>
 <h3 class="afuera-hist">Historial de entregas y devoluciones</h3>`}
/* menús desplegables (<details class="menu">): se cierran al tocar afuera o con Escape */
/* menú «Descargar»: items = [[id, título, aclaración, deshabilitado]] */
const menuDesc=items=>`<details class="menu"><summary class="sec-btn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>Descargar<svg class="car" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg></summary><div class="menu-list">${items.map(([id,t,sub,dis])=>`<button type="button" id="${id}" ${dis?'disabled':''}><b>${t}</b><small>${sub}</small></button>`).join('')}</div></details>`;
/* selector de mes: flechas para el mes anterior/siguiente y el calendario del navegador al tocar el nombre.
   El <input type="month"> sigue siendo el que guarda el valor y dispara 'change'. */
const selMes=(id,ym,vacio='Elegir mes')=>`<div class="mes-sel"><button type="button" class="mes-nav" data-mes="${id}" data-d="-1" aria-label="Mes anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button><label class="mes-lbl"><span>${ym?MESES[+ym.slice(5,7)-1]+' '+ym.slice(0,4):vacio}</span><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg><input type="month" id="${id}" value="${ym}" aria-label="Elegir mes"></label><button type="button" class="mes-nav" data-mes="${id}" data-d="1" aria-label="Mes siguiente"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div>`;
document.addEventListener('click',e=>{const b=e.target.closest?.('.mes-nav');
 if(b){const i=document.getElementById(b.dataset.mes);if(!i)return;const[y,m]=(i.value||today().slice(0,7)).split('-').map(Number);const d=new Date(y,m-1+(+b.dataset.d),1);
  i.value=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');i.dispatchEvent(new Event('change',{bubbles:true}));
  const id=b.dataset.mes,dir=b.dataset.d;setTimeout(()=>document.querySelector(`.mes-nav[data-mes="${id}"][data-d="${dir}"]`)?.focus(),60);return}
 const i=e.target.closest?.('.mes-lbl')?.querySelector('input');if(i&&i.showPicker){e.preventDefault();try{i.showPicker()}catch(_){}}});
document.addEventListener('click',e=>document.querySelectorAll('details.menu[open]').forEach(d=>{if(!d.contains(e.target))d.removeAttribute('open')}));
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('details.menu[open]').forEach(d=>{d.removeAttribute('open');d.querySelector('summary').focus()})});

/* ---------- imputaciones ---------- */
let impYM=(()=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')})();
function calcImp(ym){return calcularImputacion({ym,hoy:today(),entregas:S.entregas,viajes:S.viajes,vehiculos:S.vehiculos,dolarMes:(IMP[ym]||{}).dolar,dolarVenta:DOL.venta,cfg:CFG,nombre:vName})}
function vImput(m){const R=calcImp(impYM);const[y,mm]=impYM.split('-');const cur=impYM>=today().slice(0,7);const mes=MESES[+mm-1]+' '+y;
 const dolTxt=DOL.venta?`$${fn(DOL.venta)} · Banco Nación, dólar billete venta, ${fd(DOL.fecha)}${DOL.hora?' '+esc(DOL.hora):''}`:'Sin cotización cargada';
 const mon=x=>fm(Math.round(x));const usd=x=>R.rate?'US$ '+(x/R.rate).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
 m.innerHTML=`<div class="bar"><h2>Imputación de vehículos · ${mes}</h2><div class="bar-acc">${selMes('iM',impYM)}${menuDesc([['iX','Excel del mes','Resumen por CC, camionetas y camiones de '+esc(mes),!DL]])}</div></div>
 ${(()=>{const pc=x=>R.total?Math.round(x/R.total*100):0;
 const IC={tot:'<path d="M4 7h16v10H4z"/><circle cx="12" cy="12" r="2.5"/><path d="M7 10v4M17 10v4"/>',auto:'<path d="M5 16V11l2-4h10l2 4v5"/><path d="M3 16h18v2H3z"/><circle cx="7.5" cy="13" r="1"/><circle cx="16.5" cy="13" r="1"/>',cam:'<path d="M2 15V6h11v9M13 9h4l3 3v3h-7"/><circle cx="6" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',usd:'<path d="M12 3v18M16 7.5c0-1.7-1.8-3-4-3s-4 1.3-4 3 1.8 2.6 4 3 4 1.3 4 3-1.8 3-4 3-4-1.3-4-3"/>'};
 const T=(k,cls,lbl,val,pie,extra='')=>`<div class="imp-k ${cls}"><div class="imp-k-h"><span class="imp-ic"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg></span><span>${lbl}</span>${extra}</div><b>${val}</b><small>${pie}</small></div>`;
 return `<div class="imp-kpis">${T('tot','k-tot','Total a imputar',mon(R.total),usd(R.total))}${T('auto','k-auto','Camionetas y autos',mon(R.tCam),`${R.rows.length} entregas · ${pc(R.tCam)}% del total`)}${T('cam','k-cam','Camiones',mon(R.tVia),`${R.trips.length} viajes · ${pc(R.tVia)}% del total`)}${T('usd','k-usd','Dólar usado','$'+fn(R.rate),R.fixed?'Fijado para '+MESES[+mm-1].toLowerCase():'Cotización del día',R.fixed?'<span class="chip chip-ok">Fijado</span>':'')}</div>
 <div class="imp-cot"><div class="imp-cot-t"><b>Cotización Banco Nación hoy: ${DOL.venta?'$'+fn(DOL.venta):'sin cargar'}</b><small>${DOL.venta?`Dólar billete venta, ${fd(DOL.fecha)}${DOL.hora?' '+esc(DOL.hora):''} · `:''}<a href="https://www.bna.com.ar/Personas" target="_blank" rel="noopener">ver en bna.com.ar</a> · se actualiza en Ajustes</small></div><label class="imp-cot-in">Dólar del mes<input type="number" id="iD" value="${esc(R.rate||'')}"></label><button class="sec" id="iFix" ${canWrite?'':'disabled'}>Fijar cotización</button></div>
 <details class="imp-calc"><summary>¿Cómo se calcula?</summary><p>Camionetas y autos: US$ mensual × dólar × ${fn(R.fac*100)}% = alquiler interno mensual; ÷ ${R.base} = valor diario; × días de uso, con tope en el mensual. Camiones: valor de cada viaje. Parámetros en Ajustes.</p></details>`})()}
 ${R.rows.some(r=>!r.cc)||R.trips.some(t=>!t.cc)?`<p class="note" style="background:var(--badbg)">${B('bad','Falta CC')} Hay entregas o viajes sin centro de costo: se suman en "Sin CC".</p>`:''}
 ${R.sinUSD.length?`<p class="status">Entregas que no se imputan por día (unidad sin valor US$): ${esc(R.sinUSD.join(', '))}. Los camiones se imputan por viaje.</p>`:''}
 ${cur?`<p class="status">Mes en curso: las unidades sin devolución se cuentan hasta hoy.</p>`:''}
 <h2 style="margin-top:20px">Resumen por centro de costo</h2>${R.res.length?`<div class="scroll"><table><thead><tr><th>Centro de costo</th><th style="text-align:right">Camionetas y autos</th><th style="text-align:right">Camiones</th><th style="text-align:right">Total $</th><th style="text-align:right">Total US$</th><th style="text-align:right">Valor mensual mercado</th><th style="text-align:right">Alq. mensual interno</th><th style="text-align:right">Obras mayores a 1 año</th><th style="text-align:right">Valor diario</th></tr></thead><tbody>${R.res.map(r=>`<tr><td>${r.cc==='—'?B('bad','Sin CC'):esc(ccName(r.cc))}</td><td class="n">${r.cam?mon(r.cam):'—'}</td><td class="n">${r.via?mon(r.via):'—'}</td><td class="n"><b>${mon(r.imp)}</b></td><td class="n">${usd(r.imp)}</td>${['mer','int','anual','dia'].map(k=>`<td class="n">${typeof r[k]==='number'?fm(Math.round(r[k])):r[k]||'—'}</td>`).join('')}</tr>`).join('')}<tr class="tot"><td><b>Total</b></td><td class="n"><b>${mon(R.tCam)}</b></td><td class="n"><b>${mon(R.tVia)}</b></td><td class="n"><b>${mon(R.total)}</b></td><td class="n"><b>${usd(R.total)}</b></td><td></td><td></td><td></td><td></td></tr></tbody></table></div>`:'<p class="empty">No hay entregas ni viajes en este mes.</p>'}
 <div class="cols" style="margin-top:28px"><section><h2>Camionetas y autos</h2>${R.rows.length?`<div class="scroll"><table class="stack"><thead><tr><th>Móvil</th><th>Conductor</th><th>CC</th><th>Desde</th><th>Hasta</th><th>Días</th><th>Importe</th></tr></thead><tbody>${R.rows.map(r=>`<tr data-c="entregas" data-id="${esc(r.e.id)}"><td class="nw"><b>${esc(vName(r.v))}</b><br><small class="status">${esc(r.v.modelo||'')}</small></td><td>${esc(pName(r.e.persona))}</td><td>${r.cc?esc(r.cc):B('bad','Sin CC')}</td><td class="nw">${fd(r.a)}</td><td class="nw">${fd(r.b)}${r.curso?'<br>'+B('info','En curso'):''}</td><td class="n">${r.dias}</td><td class="n">${mon(r.imp)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">Sin entregas en el mes.</p>'}</section>
 <section><h2>Camiones</h2>${R.trips.length?`<div class="scroll"><table class="stack"><thead><tr><th>Fecha</th><th>Camión</th><th>Solicitante</th><th>CC</th><th>Km</th><th>Valor</th></tr></thead><tbody>${R.trips.map(t=>`<tr data-c="viajes" data-id="${esc(t.id)}"><td class="nw">${fd(t.fecha)}</td><td>${veh(t.vehiculo)?`<b class="nw">${esc(vName(veh(t.vehiculo)))}</b>${t.detalle?'<br><small class="status">'+esc(t.detalle)+'</small>':''}`:`<b>${esc(t.detalle||'—')}</b>`}</td><td>${esc(t.solicitante||'—')}</td><td>${t.cc?esc(t.cc):B('bad','Sin CC')}</td><td class="n">${fn(t.km)}</td><td class="n">${fm(t.valor)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">Sin viajes en el mes.</p>'}</section></div>`;
 $('#iM').onchange=e=>{if(e.target.value){impYM=e.target.value;render()}};
 $('#iFix').onclick=async()=>{const v=+$('#iD').value;if(!(v>0)){toast('Ingresá una cotización válida');return}try{await DB.doc('imputaciones/'+impYM).set({dolar:v,fecha:today(),fuente:+DOL.venta===v?'Banco Nación billete venta del '+fd(DOL.fecha):'Cargada a mano'});toast('Cotización fijada')}catch(e){toast('No se pudo guardar')}};
 m.querySelectorAll('tbody tr[data-id]').forEach(tr=>tr.onclick=()=>{const c=tr.dataset.c,d=S[c].find(x=>x.id===tr.dataset.id);if(d)openForm(c,d)});
 $('#iX').onclick=()=>excel(R,mes)}
/* el Excel sale con el estilo de la planilla de camiones (src/lib/planillaEstilo.ts) */
async function excel(R,mes){const b=$('#iX'),sm=b.querySelector('small'),txt=sm.textContent;b.disabled=true;sm.textContent='Preparando…';
 try{const r2=x=>Math.round(x*100)/100;const u=x=>R.rate?r2(x/R.rate):'';const nccv=c=>c===''||c==null?'':(isNaN(+c)?String(c):+c);const fuente=R.fixed?'fijada para el mes':'cotización del día';
  const vv=x=>typeof x==='number'?r2(x):(x||'');const T=(h,w,t)=>({h,w,t});
  const hojas=[
   {name:'Resumen por CC',titulo:`Imputación de vehículos — ${mes}`,
    cols:[T('Centro de costo',50,'txt'),T('Camionetas y autos ($)',20,'pesos'),T('Camiones ($)',16,'pesos'),T('Total ($)',18,'pesos'),T('Total (US$)',16,'usd'),T('Valor mensual $ (mercado)',20,'pesos'),T(`Alq. mensual interno ${fn(R.fac*100)}%`,20,'pesos'),T(`Valor alq. mensual obras mayores a 1 año (${fn(R.facA*100)}%)`,24,'pesos'),T(`Valor diario (mensual / ${R.base})`,18,'pesos')],
    rows:R.res.map(r=>[r.cc==='—'?'Sin CC':ccName(r.cc),r2(r.cam),r2(r.via),r2(r.imp),u(r.imp),vv(r.mer),vv(r.int),vv(r.anual),vv(r.dia)]),
    total:['TOTAL',r2(R.tCam),r2(R.tVia),r2(R.total),u(R.total),'','','',''],
    notas:[`Dólar Banco Nación (billete venta): $${fn(R.rate)} (${fuente}).`,`Camionetas y autos: US$ mensual × dólar × ${fn(R.fac*100)}% ÷ ${R.base} días × días de uso (tope mensual). Camiones: valor por viaje.`]},
   {name:'Camionetas',titulo:`Camionetas y autos — ${mes}`,
    cols:[T('Obra',42,'txt'),T('CC',8,'centro'),T('Importe a imputar ($)',17,'pesos'),T('Fecha de entrega',13,'fecha'),T('Fecha devolución',13,'fecha'),T('Días de uso',9,'num'),T('Tipo',12,'centro'),T('Móvil N°',9,'centro'),T('Dominio',11,'centro'),T('Modelo',22,'txt'),T('Conductor',24,'txt'),T('Valor mensual US$ (mercado)',16,'usd'),T('Valor mensual en $Ar. (mercado)',18,'pesos'),T(`Alq. mensual interno ${fn(R.fac*100)}% de valor mercado`,20,'pesos'),T(`Valor alq. mensual p/ obras mayores a 1 año (${fn(R.facA*100)}%)`,22,'pesos'),T(`Valor diario (mensual dividido ${R.base})`,18,'pesos')],
    rows:R.rows.map(r=>[ccName(r.cc),nccv(r.cc),r2(r.imp),r.a,r.b,r.dias,r.v.tipo||'',r.v.movil??'',r.v.patente,r.v.modelo||'',pName(r.e.persona),r.usd,r2(r.mer),r2(r.int),r2(r.anual),r2(r.dia)]),
    total:['TOTAL','',r2(R.tCam)]},
   {name:'Camiones',titulo:`Camiones — ${mes}`,
    cols:[T('Fecha de viaje',13,'fecha'),T('Solicitante',22,'txt'),T('Chofer',22,'txt'),T('Camión',24,'txt'),T('Configuración',28,'txt'),T('Obra / destino',26,'txt'),T('Kilómetros del recorrido',12,'num'),T('Centro de costos',10,'centro'),T('Obra (CC)',42,'txt'),T('Valor ($)',16,'pesos')],
    rows:R.trips.map(t=>[t.fecha,t.solicitante||'',pName(t.persona),veh(t.vehiculo)?vName(veh(t.vehiculo)):(t.detalle||''),veh(t.vehiculo)?(t.detalle||''):'',t.obra||'',t.km??'',nccv(t.cc),ccName(t.cc),+t.valor||0]),
    total:['','','','','','','','','TOTAL',r2(R.tVia)]}];
  const blob=await planillaConEstilo(hojas);
  await DL.save({filename:`Imputacion vehiculos ${impYM}.xlsx`,data:blob});toast('Excel descargado')}
 catch(e){toast(e&&e.code?'Descarga cancelada':'No se pudo generar el Excel')}
 finally{b.disabled=false;sm.textContent=txt;b.closest('details')?.removeAttribute('open')}}

/* La solapa Ajustes está en Preact (src/components/Ajustes.tsx). */
function vAjustes(m){let root=m.querySelector(':scope > [data-preact="ajustes"]');if(!root){m.innerHTML='<div data-preact="ajustes"></div>';root=m.firstChild}
 preactRender(h(Ajustes,{cfg:CFG,dol:DOL,cecos:CECOS,rol:ROL,email:USER?.email||'',sb:SB,guardar:(p,d)=>DB.doc(p).set(d),toast}),root)}

/* ---------- usuarios y roles (tabla usuarios_flota; las reglas las aplica la base, acá solo se muestran) ---------- */
const showRol=()=>{const e=$('#whoRol');if(e)e.textContent=ROLES[ROL]?ROLES[ROL][0]:''};

/* ---------- historial de cambios (tabla auditoria: la completa la base de datos, desde la app solo se lee) ---------- */
/* ---------- historial de cambios (tabla auditoria: la completa la base de datos, desde la app solo se lee) ---------- */
/* La solapa Historial ya está en Preact (src/components/Historial.tsx). */
const histCtx=()=>({campos:F,registros:S,vehiculo:veh,vName,pName,ccName});
function vHistorial(m){let root=m.querySelector(':scope > [data-preact="historial"]');if(!root){m.innerHTML='<div id="hroot" data-preact="historial"></div>';root=m.firstChild}
 preactRender(h(Historial,{sb:SB,ctx:histCtx()}),root)}
/** desmonta las vistas Preact que no son la actual, antes de que otra vista reemplace el contenido */
function soltarPreact(v){document.querySelectorAll('#main > [data-preact]').forEach(r=>{if(r.dataset.preact!==v)preactRender(null,r)})}
const hAcc=a=>B(ACCION[a].nivel,ACCION[a].texto);
const hDetalleHTML=hh=>{const{lineas,mas}=hDetalle(histCtx(),hh);if(lineas.length&&lineas[0].valor===undefined)return lineas.map(l=>`<b>${esc(l.campo)}:</b> ${esc(l.antes)} → ${esc(l.despues)}`).join('<br>');return lineas.map(l=>`${esc(l.campo)}: ${esc(l.valor)}`).join(' · ')+(mas?' …':'')};
/* detalle de un movimiento como lista campo / valor (o antes → después) */
const hDetalleLista=hh=>{const{lineas,mas}=hDetalle(histCtx(),hh);if(!lineas.length)return'';
 const mod=lineas[0].valor===undefined;
 return `<dl class="hreg-d">${lineas.map(l=>`<dt>${esc(l.campo)}</dt><dd>${mod?`<s>${esc(l.antes)}</s><span class="hreg-fl" aria-label="pasó a">→</span><b>${esc(l.despues)}</b>`:esc(l.valor)}</dd>`).join('')}</dl>${mas?'<p class="hreg-mas">Y otros datos más…</p>':''}`};
/* historial de un registro, dentro de su formulario */
const hBloque=()=>`<details class="hist"><summary>Historial de cambios</summary><div class="hist-box">${loaderHTML('Cargando historial…',true)}</div></details>`;
function hRegistro(el,tabla,col,id){if(!el)return;el.ontoggle=async()=>{if(!el.open||el.dataset.ok)return;el.dataset.ok=1;const box=el.querySelector('div');
 try{const data=await cargarRegistro(SB,tabla,col,id);
  box.innerHTML=data.length?`<ol class="hreg">${data.map(hh=>`<li class="hreg-${ACCION[hh.accion].nivel}"><div class="hreg-h">${hAcc(hh.accion)}<b title="${esc(hUsr(hh))}">${esc(hh.usuario?nombreDeEmail(hh.usuario)||hh.usuario:hUsr(hh))}</b><time>${hFecha(hh.fecha)}</time></div>${hDetalleLista(hh)}</li>`).join('')}</ol>`:'<p class="status">Todavía no hay cambios registrados para este registro. El historial empezó a guardarse el 10/12/2026.</p>'}
 catch(e){box.innerHTML='<p class="status">No se pudo leer el historial: '+esc(e.message||e)+'</p>';delete el.dataset.ok}}}

/* ---------- formularios ---------- */
const dlg=$('#dlg');$('#dclose').onclick=()=>dlg.close();
/* el formulario de alta/edición usa el diálogo como panel lateral; al cerrarse vuelve a ser la ventana común (FRI-91, devolución) */
function dlgComun(){dlg.classList.remove('panel');$('#dmeta').innerHTML='';$('#dacc').innerHTML='';const t=$('#dtabs');t.hidden=true;t.innerHTML='';const x=$('#dclose');x.textContent='Cerrar';x.removeAttribute('aria-label');const fm=$('#dform');fm.oninput=null;fm.onchange=null}
dlg.addEventListener('close',()=>{if(!dlg.open)dlgComun();setTimeout(refresh,0)});
const req=f=>f.r?' <span class="req" aria-hidden="true">*</span>':'';
function field(f,val){const id='f_'+f.k;const w=f.w||f.t==='area'?' wide':'';
 /* estado: botones en lugar de lista (el valor queda en un campo oculto con el mismo id) */
 if(f.t==='sel'&&f.k==='estado'&&f.o.length<=4)return`<div class="f wide"><span id="lb_${f.k}">${esc(f.l)}${req(f)}</span><input type="hidden" id="${id}" value="${esc(val||'')}"><span class="seg seg-f" role="radiogroup" aria-labelledby="lb_${f.k}">${f.o.map(o=>`<label><input type="radio" name="segf_${f.k}" value="${esc(o)}" ${o===val?'checked':''}><span>${esc(o)}</span></label>`).join('')}</span></div>`;
 /* clases de licencia: etiquetas que se agregan y se quitan */
 if(f.t==='tags')return`<div class="f${w}"><span id="lb_${f.k}">${esc(f.l)}${req(f)}</span><input type="hidden" id="${id}" value="${esc((val||[]).join(', '))}"><div class="tags" data-for="${id}"><input class="tag-in" aria-labelledby="lb_${f.k}" placeholder="+ Agregar clase" autocapitalize="characters"></div></div>`;
 if(f.t==='bool')return`<label class="f chk${w}"><input type="checkbox" id="${id}" ${val?'checked':''}> ${esc(f.l)}</label>`;
 let inp;if(f.t==='sel')inp=`<select id="${id}">${(f.r?'':'<option value=""></option>')+f.o.filter(o=>o!=='').map(o=>`<option ${o===val?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
 else if(f.t==='veh')inp=`<select id="${id}">${opts(vehSorted(),val,vLong,'Elegir…')}</select>`;
 else if(f.t==='cam')inp=`<select id="${id}">${opts(vehSorted().filter(v=>v.tipo==='Camión'||v.tipo==='Acoplado / Semi'||v.id===val),val,vLong,'Elegir camión…')}</select>`;
 else if(f.t==='per')inp=`<select id="${id}">${opts(perSorted(),val,p=>p.nombre,'Sin identificar')}</select>`;
 else if(f.t==='cc')inp=`<input id="${id}" list="ccdl" inputmode="numeric" value="${esc(val)}">${ccList()}<span class="hint" id="hint_cc">${esc(ccName(val))}</span>`;
 else if(f.t==='area')inp=`<textarea id="${id}">${esc(val)}</textarea>`;
 else inp=`<input id="${id}" type="${f.t==='num'?'number':f.t==='date'?'date':'text'}" value="${esc(f.t==='tags'?(val||[]).join(', '):val)}">`;
 return`<label class="f${w}"><span>${esc(f.l)}${req(f)}</span>${inp}${f.t==='per'?`<span class="hint" id="hint_${f.k}"></span>`:''}</label>`}
function readForm(c){const o={};for(const f of F[c]){const el=$('#f_'+f.k);if(f.t==='bool')o[f.k]=el.checked;else if(f.t==='num')o[f.k]=el.value===''?null:+el.value;else if(f.t==='tags')o[f.k]=el.value.split(/[,;]/).map(s=>s.trim().toUpperCase()).filter(Boolean);else o[f.k]=el.value.trim()}return o}
/* pestañas de cada formulario; las colecciones que no figuran van en una sola página */
const FTABS={vehiculos:[['Datos',['movil','patente','modelo','tipo','motor','traccion','anio','estado','km','intervalo','carroceria','clases','valorUSD']],['Vencimientos',['vtv','seguro','poliza','matafuego']],['Documentación',['ruta','peaje']],['Notas',['obs']]],
 entregas:[['Entrega',['fecha','vehiculo','persona','cc','obra','responsable','kmEntrega','fri91']],['Devolución',['fechaDev','kmDev','fri19','fotos','mail']],['Notas',['obs','excepcion']]],
 desvios:[['Detección',['fecha','vehiculo','persona','origen','estado','detalle']],['Seguimiento',['accion','responsable','compromiso','costo','imputado','cierre','resultado','+seg']]],
 infracciones:[['Infracción',['fecha','vehiculo','persona','tipo','origen','monto']],['Sanción',['sancion','suspHasta','descontar','rrhh','obs']]],
 siniestros:[['Siniestro',['fecha','vehiculo','persona','obra','estado','lugar','descripcion']],['Gestión',['fechaDen','notificado','nro','costo','malUso','imputado','obs']]]};
const IC_X='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12"/><path d="M18 6L6 18"/></svg>',IC_DEL='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/></svg>';
const nivelEstado=e=>/^(Activo|Cerrado)$/.test(e)?'ok':/^(En taller|En seguimiento|En reparación)$/.test(e)?'warn':/^(Fuera de servicio|Abierto)$/.test(e)?'bad':'info';
/* encabezado del panel: qué registro es y cómo está */
function cabecera(c,d){const nom=NAMES[c][0].toUpperCase()+NAMES[c].slice(1);if(!d)return{k:nom,t:'Agregar '+NAMES[c],s:'',chips:[]};
 const v=veh(d.vehiculo),ch=[];let t=vName(v),sub='',chapa='';
 if(c==='vehiculos'){chapa=d.patente||'';t=d.movil?'Móvil N° '+d.movil:(d.modelo||'Vehículo');sub=[d.modelo,[d.tipo,d.traccion&&d.traccion!=='—'?d.traccion:''].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
  if(d.estado)ch.push([nivelEstado(d.estado),d.estado]);if(d.estado==='Activo')ch.push(['info',openEnt(d.id).length?'Entregada':'Disponible']);const al=vehAlerts(d)[0];if(al)ch.push([al.l,al.m])}
 else if(c==='personas'){t=d.nombre||'Persona';sub=[d.rol,d.dni?'DNI '+d.dni:''].filter(Boolean).join(' · ');const k=perCheck(d);ch.push(k.ok?['ok','Habilitado para manejar']:['bad','No habilitado'])}
 else if(c==='entregas'){sub=(pName(d.persona)||'Sin conductor')+' · desde el '+fd(d.fecha)+(d.fechaDev?' · devuelta el '+fd(d.fechaDev):'');const[l,x]=entEstado(d);ch.push([l,x])}
 else if(c==='desvios'){sub='Detectado el '+fd(d.fecha)+(d.responsable?' · '+d.responsable:'');ch.push([d.estado==='Cerrado'?'ok':desVenc(d)?'bad':'warn',d.estado||'Abierto'])}
 else if(c==='viajes'){sub=fd(d.fecha)+(d.obra?' · '+d.obra:'')}
 else if(c==='service'){sub=[d.tipo,fd(d.fecha),d.taller].filter(Boolean).join(' · ')}
 else if(c==='infracciones'){t=pName(d.persona)||vName(v);sub=[d.tipo,fd(d.fecha),pName(d.persona)?vName(v):''].filter(Boolean).join(' · ');ch.push(d.sancion?['ok','Sanción: '+d.sancion.toLowerCase()]:['warn','Sin sanción aplicada'])}
 else if(c==='siniestros'){sub=[fd(d.fecha),d.lugar].filter(Boolean).join(' · ');if(d.estado)ch.push([nivelEstado(d.estado),d.estado])}
 return{k:'Editar '+NAMES[c],t,s:sub,chapa,chips:ch}}
function openForm(c,d){const fs=F[c];dlgComun();dlg.classList.add('panel');
 const cab=cabecera(c,d);
 $('#dtitle').innerHTML=`<span class="dk">${esc(cab.k)}</span><span class="dtt">${cab.chapa?`<span class="chapa">${esc(cab.chapa)}</span>`:''}<span><b>${esc(cab.t)}</b>${cab.s?`<small>${esc(cab.s)}</small>`:''}</span></span>`;
 $('#dmeta').innerHTML=cab.chips.map(([l,x])=>B(l,x)).join('');
 const x=$('#dclose');x.innerHTML=IC_X;x.setAttribute('aria-label','Cerrar');
 if(d&&canDel)$('#dacc').innerHTML=`<button type="button" class="dh-del" id="dDel" title="Eliminar">${IC_DEL}<span>Eliminar</span></button>`;
 const ini=f=>d?d[f.k]:(f.k==='fecha'?today():f.k==='estado'?f.o[0]:'');
 const segHTML=c==='desvios'?`<h3 style="margin-top:18px">Seguimiento</h3>${(d?.seg||[]).length?`<ul class="list">${d.seg.map(x=>`<li><span class="who">${fd(x.fecha)}</span><span style="white-space:pre-line">${esc(x.nota)}</span></li>`).join('')}</ul>`:'<p class="status">Todavía no hay notas.</p>'}<label class="f" style="margin-top:10px">Agregar nota de seguimiento (queda con la fecha de hoy)<textarea id="segNew" placeholder="Ej.: se pidió presupuesto al taller; se descuenta en la liquidación de diciembre"></textarea></label>${d?.entrega?`<p style="margin-top:10px"><button type="button" class="sec sm" id="segFri">Ver FRI-91 de esa entrega</button></p>`:''}`:'';
 /* páginas: las de FTABS (lo que no esté listado va a la primera) y, al editar, el historial */
 let pags=FTABS[c]?FTABS[c].map(([n,ks])=>[n,[...ks]]):[[null,fs.map(f=>f.k)]];
 const listados=new Set(pags.flatMap(p=>p[1]));fs.filter(f=>!listados.has(f.k)).forEach(f=>pags[0][1].push(f.k));
 const paneHTML=ks=>{const campos=ks.filter(k=>k!=='+seg').map(k=>fs.find(f=>f.k===k)).filter(Boolean);return`<div class="grid">${campos.map(f=>field(f,ini(f))).join('')}</div>${ks.includes('+seg')?segHTML:''}`};
 const conTabs=!!FTABS[c];
 if(conTabs&&d)pags.push(['Historial',[]]);
 $('#dbody').innerHTML=pags.map(([n,ks],i)=>`<div class="dpane" id="dp${i}"${conTabs?` role="tabpanel" aria-labelledby="dt${i}"${i?' hidden':''}`:''}>${n==='Historial'?'':paneHTML(ks)}${!conTabs&&c==='desvios'?segHTML:''}</div>`).join('')+(c==='personas'&&d?`<div id="pchk" style="margin-top:14px"></div>`:'');
 /* vencimientos que piden atención, para el número de la pestaña */
 const nVto=c==='vehiculos'&&d?['vtv','seguro','matafuego'].filter(k=>dchk(k,d[k])).length:0;
 const tabs=$('#dtabs');
 const irTab=i=>{tabs.querySelectorAll('[role=tab]').forEach((b,j)=>{b.setAttribute('aria-selected',String(i===j));b.tabIndex=i===j?0:-1});$('#dbody').querySelectorAll('.dpane').forEach((p,j)=>p.hidden=i!==j);$('#dbody').scrollTop=0;
  const ph=$('#dp'+i);if(pags[i][0]==='Historial'&&!ph.dataset.ok){ph.dataset.ok=1;ph.innerHTML=hBloque();const det=ph.querySelector('details');hRegistro(det,'flota_docs',c,d.id);det.open=true}};
 if(conTabs){tabs.hidden=false;tabs.innerHTML=pags.map(([n],i)=>`<button type="button" role="tab" id="dt${i}" aria-controls="dp${i}" aria-selected="${i===0}" tabindex="${i?-1:0}">${esc(n)}${n==='Vencimientos'&&nVto?`<span class="cnt" title="${nVto} para revisar">${nVto}</span>`:''}</button>`).join('');
  tabs.querySelectorAll('[role=tab]').forEach((b,i)=>{b.onclick=()=>irTab(i);b.onkeydown=e=>{const n=pags.length;let j=null;if(e.key==='ArrowRight')j=(i+1)%n;else if(e.key==='ArrowLeft')j=(i-1+n)%n;else if(e.key==='Home')j=0;else if(e.key==='End')j=n-1;if(j!=null){e.preventDefault();irTab(j);$('#dt'+j).focus()}}})}
 /* viajes de camión: cálculo opcional con las tarifas del cotizador (src/lib/cotizadorForm.ts) */
 const COT=c==='viajes'?montarCotizador({sb:SB,root:$('#dbody'),guardado:d?.cot,fecha:$('#f_fecha'),km:$('#f_km'),valor:$('#f_valor'),detalle:$('#f_detalle'),soloLectura:!canWrite}):null;
 if(d&&!conTabs){$('#dbody').insertAdjacentHTML('beforeend',hBloque());hRegistro($('#dbody .hist'),'flota_docs',c,d.id)}
 $('#dfoot').innerHTML=`<span class="dcambios" id="dCamb" aria-live="polite"></span><button type="button" class="sec" id="dCan">Cancelar</button><button type="button" id="dOk" ${canWrite?'':'disabled'}>Guardar</button>`;
 /* estado con botones: copia la elección al campo oculto y avisa como si fuera la lista */
 $('#dbody').querySelectorAll('.seg-f input').forEach(r=>r.onchange=()=>{const hdn=$('#f_'+r.name.slice(5));hdn.value=r.value;hdn.dispatchEvent(new Event('change'))});
 /* etiquetas de licencia */
 $('#dbody').querySelectorAll('.tags').forEach(box=>{const hdn=$('#'+box.dataset.for),inp=box.querySelector('.tag-in');
  const lista=()=>hdn.value.split(/[,;]/).map(t=>t.trim().toUpperCase()).filter(Boolean);
  const pinta=()=>{box.querySelectorAll('.tag').forEach(t=>t.remove());inp.insertAdjacentHTML('beforebegin',lista().map(t=>`<span class="tag">${esc(t)}<button type="button" aria-label="Quitar ${esc(t)}" data-t="${esc(t)}">×</button></span>`).join(''))};
  const fijar=l=>{hdn.value=[...new Set(l)].join(', ');pinta();$('#dform').dispatchEvent(new Event('input'))};
  const agrega=()=>{const n=inp.value.split(/[,;\s]+/).map(t=>t.trim().toUpperCase()).filter(Boolean);if(n.length)fijar([...lista(),...n]);inp.value=''};
  inp.onkeydown=e=>{if(e.key==='Enter'||e.key===','){e.preventDefault();agrega()}else if(e.key==='Backspace'&&!inp.value){const l=lista();l.pop();fijar(l)}};inp.onblur=agrega;
  box.onclick=e=>{const b=e.target.closest('[data-t]');if(b){fijar(lista().filter(t=>t!==b.dataset.t));inp.focus()}else if(e.target===box)inp.focus()};pinta()});
 if(c==='personas'&&d){const k=perCheck(d);$('#pchk').innerHTML=`<div class="check ${k.ok?'ok':'bad'}" style="margin:0"><div class="verdict" style="font-size:22px">${k.ok?'Habilitado para manejar':'No habilitado'}</div><ul>${k.bad.map(x=>`<li>${B('bad','No')} ${esc(x)}</li>`).join('')}${k.warn.map(x=>`<li>${B('warn','Ojo')} ${esc(x)}</li>`).join('')}</ul></div>`}
 if(c==='viajes'){const ph=()=>{const p=per($('#f_persona').value),v=veh($('#f_vehiculo').value);if(!p){$('#hint_persona').textContent='';return}const k=perCheck(p,v,$('#f_fecha').value||today());$('#hint_persona').textContent=k.ok?'Chofer habilitado'+(k.warn.length?' · '+k.warn.join(' · '):''):'NO habilitado: '+k.bad.join(' · ')};['f_persona','f_vehiculo','f_fecha'].forEach(i=>$('#'+i).addEventListener('change',ph));ph()}
 if(c==='desvios'){const st=$('#f_estado');st.addEventListener('change',()=>{if(st.value==='Cerrado'&&!$('#f_cierre').value)$('#f_cierre').value=today()});const bf=$('#segFri');if(bf)bf.onclick=()=>{const e=S.entregas.find(x=>x.id===d.entrega);if(e){dlg.close();setTimeout(()=>viewFri(e),50)}}}
 if(c==='entregas'||c==='viajes'){const cc=$('#f_cc');cc.oninput=()=>{$('#hint_cc').textContent=ccName(cc.value.trim());const x=CECOS.find(k=>String(k[0])===cc.value.trim());if(x&&!$('#f_obra').value)$('#f_obra').value=x[0]+' - '+x[1]}}
 if(c==='infracciones'||c==='siniestros'){const auto=()=>{const v=$('#f_vehiculo').value,f=$('#f_fecha').value;const w=v&&f?whoHad(v,f):'';$('#hint_persona').textContent=v&&f?(w?'Según entregas: '+pName(w):'No hay entrega registrada para esa unidad en esa fecha'):'';if(w&&(!$('#f_persona').value||$('#f_persona').dataset.auto)){$('#f_persona').value=w;$('#f_persona').dataset.auto=1}};$('#f_vehiculo').onchange=auto;$('#f_fecha').onchange=auto;$('#f_persona').onchange=()=>delete $('#f_persona').dataset.auto;if(!d)$('#f_persona').dataset.auto=1;auto()}
 $('#dCan').onclick=()=>dlg.close();
 const del=$('#dDel');if(del)del.onclick=async()=>{if(del.dataset.s){try{await DB.doc(c+'/'+d.id).delete();dlg.close();toast('Eliminado')}catch(e){toast('No se pudo eliminar')}}else{del.dataset.s=1;del.querySelector('span').textContent='Confirmar: eliminar';del.classList.add('conf')}};
 /* cambios sin guardar: compara con lo que había al abrir */
 const base=readForm(c),camb=$('#dCamb');
 const cuenta=()=>{const o=readForm(c);let n=Object.keys(o).filter(k=>JSON.stringify(o[k]??'')!==JSON.stringify(base[k]??'')).length;if($('#segNew')?.value.trim())n++;camb.textContent=n?(n===1?'1 cambio sin guardar':n+' cambios sin guardar'):''};
 $('#dform').oninput=cuenta;$('#dform').onchange=cuenta;
 $('#dOk').onclick=async()=>{const o=readForm(c);if(COT){const q=COT.leer();if(!q.ok){toast(q.error);return}o.cot=q.cot;if(q.cot)o.valor=q.cot.total}const miss=fs.filter(f=>f.r&&(o[f.k]===''||o[f.k]==null||(Array.isArray(o[f.k])&&!o[f.k].length&&c==='personas')));
  if(miss.length){toast('Falta: '+miss.map(f=>f.l).join(', '));const i=pags.findIndex(p=>p[1].includes(miss[0].k));if(conTabs&&i>=0)irTab(i);return}
  if(c==='desvios'){if(o.estado==='Cerrado'&&!o.cierre)o.cierre=today();o.entrega=d?.entrega||'';const n=$('#segNew').value.trim();o.seg=[...(d?.seg||[]),...(n?[{fecha:today(),nota:n}]:[])];if(d&&d.estado!==o.estado)o.seg.push({fecha:today(),nota:'Estado: '+(d.estado||'—')+' → '+o.estado})}
  if(c==='vehiculos'){o.patente=o.patente.toUpperCase().replace(/\s/g,'');if(!o.clases.length)o.clases=o.tipo==='Camión'||o.tipo==='Acoplado / Semi'?CL_CAM:CL_LIV}
  try{$('#dOk').disabled=true;if(d){const keep={...d};delete keep.id;await DB.doc(c+'/'+d.id).set({...keep,...o})}else await DB.collection(c).add(o);
   if(c==='entregas'&&o.kmDev!=null){const v=veh(o.vehiculo);if(v&&(v.km==null||o.kmDev>v.km))await DB.doc('vehiculos/'+v.id).update({km:o.kmDev})}
   if(c==='service'&&o.km!=null){const v=veh(o.vehiculo);if(v&&(v.km==null||o.km>v.km))await DB.doc('vehiculos/'+v.id).update({km:o.km})}
   dlg.close();toast('Guardado')}catch(e){$('#dOk').disabled=false;toast('No se pudo guardar: '+(e.message||e.code))}};
 dlg.showModal()}
/* ---------- control de vehículo (entrega / devolución) ---------- */
const CHK=[['Exterior','est',['Espejo lateral derecho','Espejo lateral izquierdo','Espejo retrovisor','Limpiaparabrisas','Antena','Baliza delantera','Bocina','Luz baja delantera','Luz posición delantera','Giro derecho delantero','Giro izquierdo delantero','Baliza trasera','Luz marcha atrás','Luz stop trasera','Luz posición trasera','Giro izquierdo trasero','Giro derecho trasero','Manijas portón lateral/trasero','Tapón tanque de combustible','Patente delantera','Patente trasera']],
 ['Interior','est',['Encendedor','Fundas','Parasoles','Radio','Luz cabina','Luz guantera','Vidrios eléctricos','Seguro puertas','Manija de puertas','Tapizado','Control de luces','Tecla baliza','Autorización / poder','YPF RUTA']],
 ['Documentación','est',['Manual del vehículo','Formulario de service','VTV','Cédula verde','Seguro del vehículo']],
 ['Seguridad','est',['Extintor','Llanta de auxilio','Balizas portátiles','Chaleco vial','Llave cruz / criquet','Botiquín','Alarma marcha atrás','Cuarta de remolque']],
 ['Líquidos','liq',['Líquido limpiaparabrisas','Aceite','Agua del motor','Líquido de freno']],
 ['Higiene','hig',['Limpieza interior','Limpieza exterior']]];
const OPT={est:['OK','Mal','Falta','N/A'],liq:['OK','Bajo','N/A'],hig:['Bien','Regular','Mal']};const COMB=['Reserva','1/4','1/2','3/4','Lleno'];
const RANK={OK:0,Bien:0,'N/A':0,Regular:1,Bajo:1,Mal:2,Falta:3};
const ikey=(s,i)=>s.slice(0,3).toLowerCase()+i;
const PHOTOS=[['frontal','Frontal'],['trasera','Trasera'],['latIzq','Lateral izquierdo'],['latDer','Lateral derecho'],['tablero','Tablero en marcha']];
function f91Issues(d){const bad=[],warn=[];if(!d)return{bad,warn};for(const[sec,,its]of CHK)its.forEach((n,i)=>{const v=d.items?.[ikey(sec,i)];if(v==='Mal'||v==='Falta'){((sec==='Seguridad'&&n!=='Alarma marcha atrás'&&n!=='Cuarta de remolque')||(sec==='Documentación'&&/VTV|Cédula|Seguro/.test(n))?bad:warn).push(n+': '+v.toLowerCase()+' (FRI-91 de entrega)')}else if(v==='Bajo')warn.push(n+' bajo (FRI-91 de entrega)')});return{bad,warn}}
function chkHTML(vals,ref,pre){vals=vals||{};return CHK.map(([sec,t,its])=>`<fieldset class="sec"><legend>${sec} <button type="button" class="sec sm" data-all="${sec}" style="margin-left:8px">Marcar todo ${OPT[t][0]}</button></legend>${its.map((n,i)=>{const k=ikey(sec,i),v=vals[k]??'',r=ref&&ref[k];const w=r&&v&&RANK[v]>RANK[r];return`<div class="ck${w?' worse':''}" data-k="${k}"><span>${esc(n)}</span><span class="seg">${OPT[t].map(o=>`<label><input type="radio" name="${pre}${k}" value="${o}" ${v===o?'checked':''}><span>${o}</span></label>`).join('')}</span>${w?`<span class="ref">Al entregar: ${esc(r)}</span>`:''}</div>`}).join('')}</fieldset>`).join('')}
function sigPad(cv,init){const ctx=cv.getContext('2d');let dirty=!!init;const fit=()=>{const r=cv.getBoundingClientRect();cv.width=Math.max(300,r.width);cv.height=130;ctx.lineWidth=2;ctx.lineCap='round';ctx.strokeStyle='#121212';if(init){const im=new Image();im.onload=()=>ctx.drawImage(im,0,0,cv.width,cv.height);im.src=init}};fit();let on=false;
 const pt=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
 cv.onpointerdown=e=>{on=true;dirty=true;cv.setPointerCapture(e.pointerId);const[x,y]=pt(e);ctx.beginPath();ctx.moveTo(x,y)};cv.onpointermove=e=>{if(!on)return;const[x,y]=pt(e);ctx.lineTo(x,y);ctx.stroke()};cv.onpointerup=cv.onpointercancel=()=>on=false;
 return{clear(){ctx.clearRect(0,0,cv.width,cv.height);dirty=false;init=null},get(){return dirty?cv.toDataURL('image/png'):''}}}
function wireChk(root,pre){root.querySelectorAll('[data-all]').forEach(b=>b.onclick=()=>{const sec=CHK.find(c=>c[0]===b.dataset.all);sec[2].forEach((n,i)=>{const el=root.querySelector(`input[name="${pre}${ikey(sec[0],i)}"][value="${OPT[sec[1]][0]}"]`);if(el)el.checked=true})})}
function readChk(root,pre){const o={};let miss=0;for(const[sec,,its]of CHK)its.forEach((n,i)=>{const k=ikey(sec,i),el=root.querySelector(`input[name="${pre}${k}"]:checked`);if(el)o[k]=el.value;else miss++});return{items:o,miss}}
function sigsHTML(a,b,la,lb){return`<div class="two" style="margin-top:14px"><div><div class="bar" style="margin:0 0 4px"><b style="margin-right:auto">${la}</b><button type="button" class="sec sm" data-clr="sA">Borrar</button></div><canvas class="sig" id="sA"></canvas></div><div><div class="bar" style="margin:0 0 4px"><b style="margin-right:auto">${lb}</b><button type="button" class="sec sm" data-clr="sB">Borrar</button></div><canvas class="sig" id="sB"></canvas></div></div>`}
function open91(o,cb){const v=o.v,d=o.init||{};$('#dtitle').textContent='FRI-91 Control de vehículo · Entrega · '+vName(v);
 $('#dbody').innerHTML=`<p class="status" style="margin-top:0">${esc(v.modelo||'')} · Dominio ${esc(v.patente)} · Conductor autorizado: <b>${esc(o.p?.nombre||'—')}</b></p><div class="grid">
 <label class="f">Autorizante (nombre y apellido)<input id="q_aut" value="${esc(d.autorizante||'')}"></label><label class="f">Lugar / zona destino<input id="q_dest" value="${esc(d.destino??o.destino??'')}"></label>
 <label class="f">Kilometraje<input type="number" id="q_km" value="${esc(d.km??o.km??'')}"></label><label class="f">Nivel de combustible<select id="q_comb"><option value=""></option>${COMB.map(c=>`<option ${d.comb===c?'selected':''}>${c}</option>`).join('')}</select></label>
 <label class="f">Estado de ploteo<select id="q_plo">${['','Bien','Regular','Mal','No tiene'].map(c=>`<option ${d.ploter===c?'selected':''}>${c}</option>`).join('')}</select></label><label class="f">Cartelería<select id="q_car">${['','Bien','Regular','Mal','No tiene'].map(c=>`<option ${d.carteleria===c?'selected':''}>${c}</option>`).join('')}</select></label></div>
 ${chkHTML(d.items,null,'q_')}
 <div class="grid" style="margin-top:14px"><label class="f wide">Observaciones<textarea id="q_obs">${esc(d.obs||'')}</textarea></label><label class="f wide">Recomendaciones<textarea id="q_rec">${esc(d.recom||'')}</textarea></label></div>
 ${sigsHTML(d.firmaResp,d.firmaUser,'Firma del responsable vehicular','Firma del usuario del vehículo')}`;
 $('#dfoot').innerHTML='<button type="button" class="sec" id="dCan">Cancelar</button><button type="button" id="dOk">Guardar FRI-91</button>';
 dlg.showModal();wireChk($('#dbody'),'q_');const sA=sigPad($('#sA'),d.firmaResp),sB=sigPad($('#sB'),d.firmaUser);$('#dbody').querySelectorAll('[data-clr]').forEach(b=>b.onclick=()=>(b.dataset.clr==='sA'?sA:sB).clear());
 $('#dCan').onclick=()=>dlg.close();
 $('#dOk').onclick=()=>{const c=readChk($('#dbody'),'q_');if(c.miss){toast('Faltan '+c.miss+' ítems por marcar');return}const km=$('#q_km').value;if(km===''){toast('Cargá el kilometraje');return}if(!$('#q_comb').value){toast('Cargá el nivel de combustible');return}
  const fA=sA.get(),fB=sB.get();if(!fA||!fB){toast('Faltan las firmas');return}
  cb({fecha:o.fecha||today(),autorizante:$('#q_aut').value.trim(),destino:$('#q_dest').value.trim(),km:+km,comb:$('#q_comb').value,ploter:$('#q_plo').value,carteleria:$('#q_car').value,items:c.items,obs:$('#q_obs').value.trim(),recom:$('#q_rec').value.trim(),firmaResp:fA,firmaUser:fB});dlg.close()}}
function viewFri(e){const v=veh(e.vehiculo),a=e.fri91d,b=e.fri19d;$('#dtitle').textContent='FRI-91 Control de vehículo · '+vName(v)+' · '+pName(e.persona);
 const col=(d,ref)=>d?CHK.map(([sec,,its])=>`<fieldset class="sec"><legend>${sec}</legend>${its.map((n,i)=>{const k=ikey(sec,i),x=d.items?.[k]||'—',r=ref?.items?.[k];const w=r&&RANK[x]>RANK[r];return`<div class="ck${w?' worse':''}"><span>${esc(n)}</span><b>${esc(x)}</b>${w?`<span class="ref">Al entregar: ${esc(r)}</span>`:''}</div>`}).join('')}</fieldset>`).join(''):'<p class="empty">No se completó en la app.</p>';
 const hd=(d,t)=>d?`<p><b>${t}</b> · ${fd(d.fecha)} · Km ${fn(d.km)} · Combustible ${esc(d.comb||'—')}${d.autorizante?' · Autorizante '+esc(d.autorizante):''}${d.destino?' · Destino '+esc(d.destino):''}${d.ploter?' · Ploteo '+esc(d.ploter):''}${d.carteleria?' · Cartelería '+esc(d.carteleria):''}</p>${d.obs?'<p><b>Observaciones:</b> '+esc(d.obs)+'</p>':''}${d.recom?'<p><b>Recomendaciones:</b> '+esc(d.recom)+'</p>':''}${d.dif?'<p style="color:var(--bad)"><b>Diferencias:</b> '+esc(d.dif)+'</p>':''}`:'';
 const sg=d=>d&&(d.firmaResp||d.firmaUser)?`<div class="two">${[d.firmaResp,d.firmaUser].map((f,i)=>`<div><small class="status">${i?'Usuario del vehículo':'Responsable vehicular / logística'}</small>${f&&f.startsWith('data:image/png')?`<img src="${f}" alt="Firma" style="width:100%;max-height:130px;object-fit:contain;background:#fff;border:1px solid var(--rule)">`:''}</div>`).join('')}</div>`:'';
 const ph=e.fotosIds?`<h3 style="margin-top:16px">Fotos de la devolución</h3><div class="photos">${PHOTOS.map(([k,l])=>`<div class="ph">${l}${e.fotosIds[k]?`<a ${fotoAttr('href',e.fotosIds[k])} target="_blank" rel="noopener"><img ${fotoAttr('src',e.fotosIds[k])} alt="${l}"></a>`:'<p class="status">Sin foto</p>'}</div>`).join('')}</div>`:'';
 $('#dbody').innerHTML=`<div class="two" style="position:sticky;top:69px;z-index:1;background:var(--bg);padding:8px 0;border-bottom:2px solid var(--ink);margin-bottom:6px"><b>${B('info','ENTREGA')} ${fd(e.fecha)}</b><b>${B(e.fechaDev?'ok':'warn','DEVOLUCIÓN')} ${e.fechaDev?fd(e.fechaDev):'pendiente'}</b></div><div class="two"><section><h3>FRI-91 · Entrega</h3>${hd(a,'Entrega')}${sg(a)}${col(a)}</section><section><h3>FRI-91 · Devolución</h3>${(()=>{const x=S.desvios.find(z=>z.entrega===e.id);return x?`<p>${B(x.estado==='Cerrado'?'ok':'warn','Desvío '+(x.estado||'').toLowerCase())} ${esc(x.responsable||'')}</p>`:''})()}${b?hd(b,'Devolución')+sg(b)+col(b,a):'<p class="empty">'+(e.fechaDev?'No se completó en la app.':'Todavía no se devolvió.')+'</p>'}</section></div>${ph}`;
 $('#dfoot').innerHTML='<button type="button" id="dCan">Cerrar</button>';$('#dCan').onclick=()=>dlg.close();dlg.showModal()}
async function shrink(file){try{const bmp=await createImageBitmap(file);const sc=Math.min(1,1600/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.round(bmp.width*sc);c.height=Math.round(bmp.height*sc);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(b=>r(b||file),'image/jpeg',.82))}catch(e){return file}}

function openDev(e){const v=veh(e.vehiculo),ref=e.fri91d,ini=e.fri19d||{};const ids={...(e.fotosIds||{})};$('#dtitle').textContent='FRI-91 Control de vehículo · Devolución · '+vName(v)+' · '+pName(e.persona);
 $('#dbody').innerHTML=`<p class="status" style="margin-top:0">Entregada el ${fd(e.fecha)}${e.kmEntrega!=null?' con '+fn(e.kmEntrega)+' km':''}.${ref?' Los ítems vienen marcados como se entregó; cambiá los que estén distintos y se resaltan en rojo.':''}</p><div class="grid">
 <label class="f">Fecha de devolución<input type="date" id="dF" value="${esc(e.fechaDev||today())}"></label><label class="f">Km al devolver<input type="number" id="dK" value="${esc(e.kmDev??v?.km??'')}"></label>
 <label class="f">Nivel de combustible<select id="dC"><option value=""></option>${COMB.map(c=>`<option ${ini.comb===c?'selected':''}>${c}</option>`).join('')}</select>${ref?.comb?`<span class="hint">Al entregar: ${esc(ref.comb)}</span>`:''}</label></div>
 ${chkHTML(ini.items||ref?.items,ref?.items,'r_')}
 <h3 style="margin-top:18px">5 fotos</h3><p class="status" style="margin-top:2px">Frontal, trasera, ambos laterales y tablero con el vehículo en marcha.</p>
 ${ASSETS?`<div class="photos">${PHOTOS.map(([k,l])=>`<label class="ph" style="cursor:pointer">${l}<input type="file" accept="image/*" capture="environment" data-ph="${k}" style="display:block;margin-top:6px;font-size:13px;min-height:0;padding:4px"><img id="im_${k}" alt="" ${ids[k]?fotoAttr('src',ids[k]):'hidden'}></label>`).join('')}</div>`:'<p class="note">En esta vista no se pueden subir fotos. Marcá abajo si se tomaron las 5.</p><label class="f chk"><input type="checkbox" id="dFo" '+(e.fotos?'checked':'')+'> Se tomaron las 5 fotos</label>'}
 <p class="note" style="margin-top:12px">Si algo empeoró respecto de la entrega o quedó en Mal o Falta, al guardar se abre un <b>desvío</b> para hacerle seguimiento en la solapa Desvíos.</p>
 <label class="f chk wide" style="margin-top:10px"><input type="checkbox" id="dMa" ${e.mail?'checked':''}> Mail enviado al responsable de obra y de vehículos</label>
 <label class="f wide">Observaciones / daños<textarea id="dOb">${esc(ini.obs||'')}</textarea></label>
 ${sigsHTML(ini.firmaResp,ini.firmaUser,'Firma del responsable de logística','Firma del usuario del vehículo')}`;
 $('#dfoot').innerHTML='<button type="button" class="sec" id="dCan">Cancelar</button><button type="button" id="dOk">Registrar devolución</button>';dlg.showModal();
 const body=$('#dbody');wireChk(body,'r_');const sA=sigPad($('#sA'),ini.firmaResp),sB=sigPad($('#sB'),ini.firmaUser);body.querySelectorAll('[data-clr]').forEach(b=>b.onclick=()=>(b.dataset.clr==='sA'?sA:sB).clear());
 body.addEventListener('change',ev=>{const t=ev.target;if(t.type==='radio'&&ref){const row=t.closest('.ck'),r=ref.items?.[row.dataset.k];const w=r&&RANK[t.value]>RANK[r];row.classList.toggle('worse',!!w);let sp=row.querySelector('.ref');if(w&&!sp){sp=document.createElement('span');sp.className='ref';row.appendChild(sp)}if(sp){if(w)sp.textContent='Al entregar: '+r;else sp.remove()}}});
 body.querySelectorAll('[data-ph]').forEach(inp=>inp.onchange=async()=>{const f=inp.files[0];if(!f)return;const k=inp.dataset.ph,im=$('#im_'+k);im.hidden=false;im.src=URL.createObjectURL(f);$('#dOk').disabled=true;try{const r=await ASSETS.upload(await shrink(f));ids[k]=r.id;toast('Foto cargada')}catch(er){toast('No se pudo subir la foto');im.hidden=true}finally{$('#dOk').disabled=false}});
 $('#dCan').onclick=()=>dlg.close();
 $('#dOk').onclick=async()=>{const fdv=$('#dF').value;if(!fdv||fdv<e.fecha){toast('La fecha de devolución no puede ser anterior a la entrega');return}const km=$('#dK').value===''?null:+$('#dK').value;if(km==null){toast('Cargá el kilometraje');return}if(e.kmEntrega!=null&&km<e.kmEntrega){toast('El km de devolución es menor al de entrega');return}
  const c=readChk(body,'r_');if(c.miss){toast('Faltan '+c.miss+' ítems por marcar');return}if(!$('#dC').value){toast('Cargá el nivel de combustible');return}
  const fA=sA.get(),fB=sB.get();if(!fA||!fB){toast('Faltan las firmas');return}
  const dif=[];if(ref)for(const[sec,,its]of CHK)its.forEach((n,i)=>{const k=ikey(sec,i),a=ref.items?.[k],b=c.items[k];if(a&&b&&RANK[b]>RANK[a])dif.push(n+': '+a+' → '+b)});
  const nF=ASSETS?PHOTOS.filter(([k])=>ids[k]).length:($('#dFo').checked?5:0);
  const d={fecha:fdv,km,comb:$('#dC').value,items:c.items,obs:$('#dOb').value.trim(),dif:dif.join('; '),firmaResp:fA,firmaUser:fB};
  const pers=[];for(const[sec,,its]of CHK)its.forEach((n,i)=>{const k=ikey(sec,i),b=c.items[k],a=ref?.items?.[k];if((b==='Mal'||b==='Falta')&&!(a&&RANK[b]>RANK[a]))pers.push(n+': '+b)});
  const comb=ref?.comb&&COMB.indexOf($('#dC').value)<COMB.indexOf(ref.comb)?'Combustible: '+ref.comb+' → '+$('#dC').value:'';
  try{$('#dOk').disabled=true;await DB.doc('entregas/'+e.id).update({fechaDev:fdv,kmDev:km,fri19:true,fri19d:d,fotos:nF>=5,fotosIds:ids,mail:$('#dMa').checked});if(v&&(v.km==null||km>v.km))await DB.doc('vehiculos/'+v.id).update({km});
   let abierto=false;const yaHay=S.desvios.some(x=>x.entrega===e.id);
   if((dif.length||pers.length||comb)&&!yaHay){const det=[dif.length?'Empeoró respecto de la entrega: '+dif.join('; '):'',pers.length?'Sigue con problema (ya estaba así en la entrega): '+pers.join('; '):'',comb,d.obs?'Observaciones: '+d.obs:''].filter(Boolean).join('\n');
    await DB.collection('desvios').add({fecha:fdv,vehiculo:e.vehiculo,persona:e.persona,entrega:e.id,origen:'FRI-91 de devolución',estado:'Abierto',detalle:det,accion:'',responsable:'',compromiso:'',costo:null,imputado:'',cierre:'',resultado:'',seg:[{fecha:today(),nota:'Desvío abierto automáticamente al registrar la devolución.'}]});abierto=true}
   dlg.close();toast(abierto?'Devolución registrada · se abrió un desvío para seguimiento':'Devolución registrada')}catch(er){$('#dOk').disabled=false;toast('No se pudo guardar')}}}
/* Excel de una lista (mismos campos que el CSV), con el estilo de la planilla de camiones */
async function excelLista(c,b){const sm=b.querySelector('small'),txt=sm.textContent;b.disabled=true;sm.textContent='Preparando…';
 try{const fs=F[c].filter(f=>f.t!=='area'||f.k==='obs'||f.k==='detalle');
  const val=(f,x)=>{const v=x[f.k];if(f.t==='veh'||f.t==='cam')return vName(veh(v))||'';if(f.t==='per')return pName(v)||'';if(f.t==='cc')return v?ccName(v):'';if(f.t==='tags')return(v||[]).join(', ');if(f.t==='bool')return v?'Sí':'No';if(f.t==='num')return v===''||v==null||isNaN(+v)?'':+v;return v??''};
  const tipo=f=>f.t==='date'?'fecha':/US\$/.test(f.l)?'usd':f.k==='valor'||/\(\$\)/.test(f.l)?'pesos':f.t==='num'?'num':f.t==='bool'||f.t==='sel'?'centro':'txt';
  const lista=LIST[c]?.o?LIST[c].o():S[c];const rows=lista.map(x=>fs.map(f=>val(f,x)));
  const ancho=(f,i)=>Math.max(10,...f.l.split(/\s+/).map(w=>w.length+3),Math.min(45,Math.max(f.l.length*0.6,...rows.slice(0,300).map(r=>String(r[i]??'').length))+2));
  const cols=fs.map((f,i)=>({h:f.l,w:tipo(f)==='fecha'?13:tipo(f)==='pesos'?17:ancho(f,i),t:tipo(f)}));
  const ip=cols.findIndex(x=>x.t==='pesos');let total;
  if(ip>0){total=cols.map(()=>'');total[ip-1]='TOTAL';total[ip]=Math.round(rows.reduce((a,r)=>a+(+r[ip]||0),0)*100)/100}
  const nom=(LIST[c]?.t||c);
  const blob=await planillaConEstilo([{name:nom.slice(0,31),titulo:`${nom} — al ${fd(today())}`,cols,rows,total,notas:[`${rows.length} registros.`]}]);
  await DL.save({filename:`${nom} ${today()}.xlsx`,data:blob});toast('Excel descargado')}
 catch(e){toast(e&&e.code?'Descarga cancelada':'No se pudo generar el Excel')}
 finally{b.disabled=false;sm.textContent=txt;b.closest('details')?.removeAttribute('open')}}

async function csv(c){const fs=F[c];const val=(f,x)=>{const v=x[f.k];if(f.t==='veh')return vName(veh(v));if(f.t==='per')return pName(v);if(f.t==='cam')return vName(veh(v));if(f.t==='cc')return ccName(v);if(f.t==='tags')return(v||[]).join(' ');if(f.t==='bool')return v?'Sí':'No';return v??''};
 const q=s=>'"'+String(s).replace(/"/g,'""')+'"';const txt='﻿'+[fs.map(f=>q(f.l)).join(';'),...S[c].map(x=>fs.map(f=>q(val(f,x))).join(';'))].join('\r\n');
 try{await DL.save({filename:'flota-'+c+'-'+today()+'.csv',data:new Blob([txt],{type:'text/csv'})})}catch(e){toast('Descarga cancelada')}}

/* fotos privadas: cada vez que aparece en pantalla una foto marcada con data-foto-src/href, se le pide un link temporal */
async function firmarFotos(){const els=[...document.querySelectorAll('[data-foto-src],[data-foto-href]')];if(!els.length||!ASSETS)return;
 const ids=[...new Set(els.map(el=>el.dataset.fotoSrc||el.dataset.fotoHref))];const u=await ASSETS.urls(ids);
 els.forEach(el=>{for(const a of['src','href']){const id=el.dataset['foto'+a[0].toUpperCase()+a.slice(1)];if(id&&u[id]){el.setAttribute(a,u[id]);el.removeAttribute('data-foto-'+a)}}})}
new MutationObserver(()=>{clearTimeout(firmarFotos.t);firmarFotos.t=setTimeout(firmarFotos,30)}).observe(document.body,{childList:true,subtree:true});

/* ---------- Supabase: el adaptador (collection/doc/onSnapshot) está en src/lib/db.ts ---------- */

/* ---------- login ---------- */
const authErr=e=>/invalid login/i.test(e?.message||'')?'Email o contraseña incorrectos':/not confirmed/i.test(e?.message||'')?'Tenés que confirmar el email primero':/rate limit|security purposes/i.test(e?.message||'')?'Demasiados intentos: esperá un minuto':(e?.message||'Error');
function vLogin(m){const rec=AUTHMODE==='recovery';
 m.innerHTML=`<div class="login"><form id="lf" class="login-card" novalidate>
 <div class="login-logo"><img class="logo logo-l" src="/logo-cimsa.png" alt="CIMSA, Empresa de Obras y Servicios" width="226" height="109"><img class="logo logo-d" src="/logo-cimsa-oscuro.png" alt="CIMSA, Empresa de Obras y Servicios" width="226" height="109"></div>
 <div class="login-head"><span class="brand-area">Logística · Gestión de flota</span><h2>${rec?'Elegí una contraseña nueva':'Ingresar'}</h2><p>${rec?'Para '+esc(USER?.email||'tu usuario')+'. Mínimo 6 caracteres.':'Usá tu usuario de la flota CIMSA.'}</p></div>
 ${rec?'':'<label class="f">Email<input type="email" id="lE" autocomplete="username" placeholder="nombre@cimsaservicios.com" required></label>'}
 <label class="f">${rec?'Nueva contraseña':'Contraseña'}<span class="login-pass"><input type="password" id="lP" autocomplete="${rec?'new-password':'current-password'}" required minlength="6"><button type="button" class="login-ver" id="lVer" aria-label="Mostrar contraseña" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button></span></label>
 <p class="login-msg" id="lMsg" role="status"></p>
 <button id="lGo" class="login-go">${rec?'Guardar contraseña':'Ingresar'}</button>
 ${rec?'':'<button type="button" class="login-link" id="lRes">Olvidé mi contraseña</button>'}
 </form></div>`;
 $('#lVer').onclick=()=>{const i=$('#lP'),b=$('#lVer'),v=i.type==='password';i.type=v?'text':'password';b.setAttribute('aria-pressed',String(v));b.setAttribute('aria-label',v?'Ocultar contraseña':'Mostrar contraseña')};
 const msg=(t,err)=>{const e=$('#lMsg');e.textContent=t;e.classList.toggle('err',!!err)};
 $('#lf').onsubmit=async ev=>{ev.preventDefault();const b=$('#lGo');b.disabled=true;msg(rec?'Guardando…':'Ingresando…');
  try{if(rec){const{error}=await SB.auth.updateUser({password:$('#lP').value});if(error)throw error;AUTHMODE='';toast('Contraseña actualizada');start();render()}
   else{const{error}=await SB.auth.signInWithPassword({email:$('#lE').value.trim(),password:$('#lP').value});if(error)throw error}}
  catch(e){msg(authErr(e),true);b.disabled=false}};
 const r=$('#lRes');if(r)r.onclick=async()=>{const em=$('#lE').value.trim();if(!em){msg('Escribí tu email arriba y tocá de nuevo',true);$('#lE').focus();return}r.disabled=true;const{error}=await SB.auth.resetPasswordForEmail(em,{redirectTo:location.origin+location.pathname});r.disabled=false;msg(error?authErr(error):'Si el email está registrado, te llega un mail para cambiar la contraseña.')};
 const f=$(rec?'#lP':'#lE');if(f)f.focus()}

/* ---------- arranque ---------- */
let started=false;
const showWho=()=>{const em=USER?.email||'';$('#who').hidden=!USER;const wm=$('#whoMail'),at=em.indexOf('@');wm.replaceChildren(...(at>0?[em.slice(0,at),document.createElement('wbr'),em.slice(at)]:[em]));$('#whoName').textContent=nombreDeEmail(em)||em;
 document.querySelectorAll('.av-ini').forEach(x=>x.textContent=iniciales(em));$('#whoTop').textContent=em;$('#avBtn').title=em};
/* menú del perfil: se ubica debajo del avatar; el tema se guarda en este navegador */
function initPerfil(){const menu=$('#perfil'),btn=$('#avBtn');
 const tema=leerTema();menu.querySelectorAll('input[name=tema]').forEach(r=>{r.checked=r.value===tema;r.onchange=()=>aplicarTema(r.value)});
 const nm=navModo();menu.querySelectorAll('input[name=navmodo]').forEach(r=>{r.checked=r.value===nm;r.onchange=()=>aplicarNav(r.value)});
 $('#menuBtn').onclick=()=>{const ab=!document.body.classList.contains('side-abierta');document.body.classList.toggle('side-abierta',ab);$('#menuBtn').setAttribute('aria-expanded',String(ab));$('#sideFondo').hidden=!ab;if(ab)($('#side nav a.on')||$('#side nav a'))?.focus()};
 $('#sideFondo').onclick=cerrarSide;$('#side').addEventListener('click',e=>{if(e.target.closest('a'))cerrarSide()});
 addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('side-abierta')){cerrarSide();$('#menuBtn').focus()}});
 const desdeSide=()=>document.body.classList.contains('nav-lat')&&(innerWidth>900||document.body.classList.contains('side-abierta'))&&$('#sideUsr');
 menu.addEventListener('beforetoggle',e=>{if(e.newState!=='open')return;const su=desdeSide();menu.classList.toggle('desde-side',!!su);
  if(su){const r=su.getBoundingClientRect();menu.style.top='auto';menu.style.right='auto';menu.style.left=Math.max(8,Math.min(r.left,innerWidth-menu.offsetWidth-8))+'px';menu.style.bottom=(innerHeight-r.top+8)+'px'}
  else{const np=$('#navPerfil'),r=(btn.offsetWidth||!np?btn:np).getBoundingClientRect();menu.style.left='auto';menu.style.bottom='auto';menu.style.top=(r.bottom+8)+'px';menu.style.right=Math.max(8,innerWidth-r.right)+'px'}});
 menu.addEventListener('toggle',e=>{const ab=String(e.newState==='open');btn.setAttribute('aria-expanded',ab);$('#sideUsr')?.setAttribute('aria-expanded',ab);$('#navPerfil')?.setAttribute('aria-expanded',ab)});
 addEventListener('resize',()=>{if(menu.matches(':popover-open'))menu.hidePopover()})}
/* Supabase puede avisar la sesión dos veces casi juntas; mientras el primer arranque espera el rol,
   el segundo no tiene que armar otra conexión en vivo (daba «cannot add postgres_changes callbacks after subscribe()») */
let arrancando=null;
/* Estado global arriba a la derecha: mientras carga o reconecta, solo un spinner naranja (el detalle va en el title).
   Una falla breve de la conexión en vivo al entrar no se muestra: el spinner aparece si dura más de 2 s. */
const EST={datos:false,rt:false,lento:false,txt:''};let estT=0;
function pintarEstado(){const el=$('#status');if(!el)return;const busy=EST.datos||EST.rt;el.classList.toggle('cargando',busy);
 if(busy){const t=EST.rt?'Reconectando con la base de datos…':EST.lento?'La base de datos tarda en responder…':'Cargando datos…';el.innerHTML='<span class="spin" aria-hidden="true"></span><span class="sr">'+t+'</span>';el.title=t}
 else{el.textContent=EST.txt;el.removeAttribute('title')}}
function estado(p){Object.assign(EST,p);pintarEstado()}
function reconectando(on){clearTimeout(estT);if(on)estT=setTimeout(()=>estado({rt:true}),2000);else estado({rt:false})}
function start(){if(started)return Promise.resolve();return arrancando||=iniciar().finally(()=>{arrancando=null})}
async function iniciar(){if(started)return;
 try{const{data:ok,error}=await SB.rpc('es_usuario_flota');if(!error&&ok===false){SBERR='Tu usuario ('+(USER?.email||'')+') no está habilitado para la flota. Pedí que lo agreguen a la tabla usuarios_flota en Supabase.';estado({datos:false,txt:'Usuario no habilitado'});render();return}}catch(e){}
 try{const{data:r,error:er}=await SB.rpc('rol_flota');ROL=!er&&ROLES[r]?r:'consulta'}catch(e){ROL='consulta'}canWrite=ROL!=='consulta';canDel=ROL==='admin';showRol();
 started=true;SBERR='';DB=makeDB(SB,reconectando);ASSETS=makeAssets(SB);estado({datos:true,txt:''});
 const timer=setTimeout(()=>{if(loaded<COLS.length)estado({lento:true})},10000);
 const seen=new Set();
 for(const c of COLS)DB.collection(c).onSnapshot(s=>{S[c]=s.docs.map(d=>({id:d.id,...d.data()}));if(!seen.has(c)){seen.add(c);loaded++}if(loaded>=COLS.length){clearTimeout(timer);estado({datos:false,lento:false,txt:canWrite?'':'Solo lectura'})}refresh()},e=>{estado({datos:false,txt:'Error al cargar los datos'});console.error(e)});
 DB.doc('config/general').onSnapshot(s=>{CFG=s.exists?s.data():{};refresh()},()=>{});
 DB.doc('config/dolar').onSnapshot(s=>{DOL=s.exists?s.data():{};refresh()},()=>{});
 DB.doc('config/cecos').onSnapshot(s=>{CECOS=s.exists?(s.data().list||[]).map(k=>[String(k.cc),k.nombre||'']):[];refresh()},()=>{});
 DB.collection('imputaciones').onSnapshot(s=>{IMP={};s.docs.forEach(d=>IMP[d.id]=d.data());if(view()==='imputaciones')refresh()},()=>{});
 render()}
addEventListener('hashchange',render);
{SB=sb;initPerfil();render();
 $('#logout').onclick=()=>SB.auth.signOut();
 SB.auth.onAuthStateChange((ev,session)=>setTimeout(()=>{
  if(ev==='SIGNED_OUT'){location.hash='';location.reload();return}
  USER=session?.user||null;showWho();
  if(ev==='PASSWORD_RECOVERY'){AUTHMODE='recovery';render();return}
  if(!USER){AUTHMODE='login';estado({datos:false,txt:''});render();return}
  if(AUTHMODE==='recovery')return;
  if(AUTHMODE==='login'){AUTHMODE='';render()}
  start()},0))}
