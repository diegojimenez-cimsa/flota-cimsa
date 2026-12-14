/**
 * Viajes de camión de un mes y su planilla Excel, con el mismo formato que las planillas
 * «Imputacion <Mes> <Año>.xlsx» de la carpeta 03-IMPUTACIONES CAMIONES.
 */
import { dn, MESES } from './format';
import { zip, type Hoja } from './xlsx';
import type { ViajeCamion } from './types';

export const COLUMNAS_VIAJES = ['Fecha de Viaje', 'Solicitante', 'Camión', 'Obra', 'Kilómetros del recorrido', 'Centro de Costos', 'Valor'];

/** Viajes del mes 'AAAA-MM' ordenados por fecha. */
export const viajesDelMes = <T extends Pick<ViajeCamion, 'fecha'>>(viajes: T[], ym: string): T[] =>
  viajes.filter((v) => (v.fecha || '').startsWith(ym)).sort((a, b) => a.fecha.localeCompare(b.fecha));

/** 'AAAA-MM' → 'Noviembre 2026' */
export function nombreMes(ym: string): string {
  const [y, m] = ym.split('-');
  return `${MESES[+m - 1]} ${y}`;
}

/** El centro de costo va como número cuando lo es (igual que en las planillas). */
const ccCelda = (cc: unknown) => (cc === '' || cc == null ? '' : /^\d+$/.test(String(cc).trim()) ? +String(cc).trim() : String(cc));

export function hojaViajesMes(
  viajes: ViajeCamion[],
  ym: string,
  camion: (v: ViajeCamion) => string,
): { hoja: Hoja; archivo: string; total: number } {
  const lista = viajesDelMes(viajes, ym);
  const total = lista.reduce((t, v) => t + (+(v.valor || 0)), 0);
  const rows: (string | number)[][] = [
    COLUMNAS_VIAJES,
    ...lista.map((v) => [
      v.fecha, String(v.solicitante ?? ''), camion(v), String(v.obra ?? ''),
      v.km === '' || v.km == null ? '' : +v.km, ccCelda(v.cc), +(v.valor || 0),
    ]),
    ['', '', '', '', '', 'TOTAL', total],
  ];
  const mes = nombreMes(ym);
  return {
    hoja: {
      name: mes.split(' ')[0],
      rows: rows as Hoja['rows'],
      widths: [13, 22, 38, 40, 20, 15, 16],
      money: [6],
      dates: [0],
      bold: [0, rows.length - 1],
    },
    archivo: `Imputacion ${mes}.xlsx`,
    total,
  };
}

/* ---------- planilla con el formato de «Imputacion <Mes> <Año>.xlsx» ----------
 * Se arma sobre la plantilla (plantillas/Imputacion camiones (plantilla).xlsx): encabezado en B3,
 * logo de CIMSA Logística de marca de agua, 17 renglones para cargar como mínimo y
 * TOTAL con =SUMA(...) al pie. Si el mes tiene más viajes, la tabla se alarga. */

export const FILAS_MINIMAS = 17;
const COLS = 'BCDEFGH';
/** Estilos de la plantilla: encabezado (H tiene el suyo), renglón y fila del total. */
const S_ENC = [2, 2, 2, 2, 2, 2, 3];
const S_FILA = [5, 6, 6, 7, 7, 7, 8];
const S_TOTAL = [9, 9, 9, 9, 9, 10, 11];

const esc = (v: unknown) =>
  String(v)
    .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

type Plantilla = typeof import('./plantillaCamiones');

/** Archivos del .xlsx de la planilla del mes (sin comprimir). */
export function archivosPlanillaMes(
  P: Plantilla,
  viajes: ViajeCamion[],
  ym: string,
  camion: (v: ViajeCamion) => string,
  ahora = new Date(),
): { archivos: [string, string | Uint8Array][]; archivo: string; total: number } {
  const { hoja, archivo, total } = hojaViajesMes(viajes, ym, camion);
  const datos = hoja.rows.slice(1, -1);
  const textos: string[] = [];
  const idx = new Map<string, number>();
  let usos = 0;
  const txt = (t: string) => {
    usos++;
    if (!idx.has(t)) { idx.set(t, textos.length); textos.push(t); }
    return idx.get(t)!;
  };
  const celda = (ref: string, v: unknown, s: number) => {
    if (v === '' || v == null) return `<c r="${ref}" s="${s}"/>`;
    if (typeof v === 'number') return `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
    return `<c r="${ref}" s="${s}" t="s"><v>${txt(String(v))}</v></c>`;
  };
  const fila = (r: number, celdas: string, alto = true) =>
    `<row r="${r}"${alto ? ' ht="15" customHeight="1"' : ''} spans="2:8" x14ac:dyDescent="0.25">${celdas}</row>`;

  const n = Math.max(FILAS_MINIMAS, datos.length);
  const filas = [fila(3, COLUMNAS_VIAJES.map((t, i) => celda(COLS[i] + 3, t, S_ENC[i])).join(''))];
  for (let i = 0; i < n; i++) {
    const r = i + 4, d = datos[i] || [];
    filas.push(fila(r, [...COLS].map((c, j) => {
      let v: unknown = d[j];
      if (j === 0 && typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)) v = (dn(v) as number) + 25569;
      return celda(c + r, v, S_FILA[j]);
    }).join('')));
  }
  const rt = n + 4;
  filas.push(fila(rt, [...COLS].map((c, j) =>
    j === 6 ? `<c r="H${rt}" s="${S_TOTAL[j]}"><f>SUM(H4:H${rt - 1})</f><v>${total}</v></c>` : celda(c + rt, j === 5 ? 'TOTAL' : '', S_TOTAL[j]),
  ).join(''), false));

  // «Obra» es angosta en la plantilla: se ensancha si algún nombre no entra (así no queda cortado).
  const largoObra = Math.max(0, ...datos.map((d) => String(d[3] ?? '').length));
  const cabecera = P.HOJA_CABECERA
    .replace(/<dimension ref="[^"]*"\/>/, `<dimension ref="B3:H${rt}"/>`)
    .replace(/(<col min="5" max="5" width=")([\d.]+)"/, (m, a, w) => `${a}${Math.max(+w, Math.ceil(largoObra * 1.15) + 2)}"`);
  const hojaXml = cabecera +
    `<sheetData>${filas.join('')}</sheetData>` + P.HOJA_PIE;
  const sst = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${usos}" uniqueCount="${textos.length}">` +
    textos.map((t) => `<si><t xml:space="preserve">${esc(t)}</t></si>`).join('') + '</sst>';
  const mes = esc(hoja.name);
  const iso = ahora.toISOString().replace(/\.\d+Z$/, 'Z');
  const partes: Record<string, string> = {
    ...P.PARTES,
    'xl/workbook.xml': P.PARTES['xl/workbook.xml'].replace(/(<sheet [^>]*name=")[^"]*"/, `$1${mes}"`),
    'docProps/app.xml': P.PARTES['docProps/app.xml'].replace(/(<TitlesOfParts>.*?<vt:lpstr>)[^<]*/, `$1${mes}`),
    'docProps/core.xml': P.PARTES['docProps/core.xml'].replace(/(<dcterms:(created|modified)[^>]*>)[^<]*/g, `$1${iso}`),
  };
  const bin = atob(P.LOGO_PNG_BASE64);
  const logo = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) logo[i] = bin.charCodeAt(i);
  const archivos: [string, string | Uint8Array][] = [
    ['[Content_Types].xml', partes['[Content_Types].xml']],
    ...Object.entries(partes).filter(([k]) => k !== '[Content_Types].xml'),
    ['xl/worksheets/sheet1.xml', hojaXml],
    ['xl/sharedStrings.xml', sst],
    ['xl/media/image1.png', logo],
  ];
  return { archivos, archivo, total };
}

/** La planilla del mes lista para descargar (carga la plantilla recién acá). */
export async function planillaViajesMes(viajes: ViajeCamion[], ym: string, camion: (v: ViajeCamion) => string): Promise<{ blob: Blob; archivo: string; total: number }> {
  const P = await import('./plantillaCamiones');
  const { archivos, archivo, total } = archivosPlanillaMes(P, viajes, ym, camion);
  return { blob: zip(archivos), archivo, total };
}
