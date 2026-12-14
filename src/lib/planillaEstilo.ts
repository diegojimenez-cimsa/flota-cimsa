/**
 * Planillas .xlsx con el estilo de la «Imputación camiones» de CIMSA:
 * tabla desde B3, encabezado azul oscuro con letra blanca, filas con borde gris,
 * importes "$ #,##0.00", total en celeste y el logo de CIMSA dibujado sobre la hoja.
 */
import { zip, type Celda } from './xlsx';
import { dn } from './format';

export type TipoCol = 'txt' | 'centro' | 'num' | 'fecha' | 'pesos' | 'usd';
export interface ColEstilo { h: string; w: number; t: TipoCol }
export interface HojaEstilo {
  name: string;
  /** título en B1 */
  titulo?: string;
  cols: ColEstilo[];
  rows: Celda[][];
  /** fila de total (mismo largo que cols): el texto va en celda azul, los importes en celeste */
  total?: Celda[];
  /** renglones de aclaración debajo de la tabla */
  notas?: string[];
}

// estilos (índices de cellXfs)
const S = {
  enc: 1, txt: 2, centro: 3, fecha: 4, pesos: 5, usd: 6, num: 7,
  totTxt: 8, totPesos: 9, totUsd: 10, titulo: 11, nota: 12, totNum: 13,
} as const;

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;$&quot; #,##0.00"/><numFmt numFmtId="165" formatCode="&quot;US$&quot; #,##0.00"/></numFmts><fonts count="6"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><sz val="9"/><color rgb="FFFFFFFF"/><name val="Aptos Narrow"/><family val="2"/></font><font><sz val="10"/><color rgb="FF000000"/><name val="Arial"/><family val="2"/></font><font><b/><sz val="9"/><color rgb="FFFFFFFF"/><name val="Aptos Narrow"/><family val="2"/></font><font><b/><sz val="14"/><color rgb="FF0B3041"/><name val="Aptos Narrow"/><family val="2"/></font><font><i/><sz val="9"/><color rgb="FF5B6368"/><name val="Arial"/><family val="2"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B3041"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF46B1E1"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color indexed="64"/></left><right style="thin"><color indexed="64"/></right><top style="thin"><color indexed="64"/></top><bottom style="thin"><color indexed="64"/></bottom><diagonal/></border><border><left style="medium"><color rgb="FFCCCCCC"/></left><right style="medium"><color rgb="FFCCCCCC"/></right><top style="medium"><color rgb="FFCCCCCC"/></top><bottom style="medium"><color rgb="FFCCCCCC"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="14"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="2" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="2" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="14" fontId="2" fillId="0" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="164" fontId="2" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="165" fontId="2" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="2" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="164" fontId="2" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="165" fontId="2" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const esc = (v: unknown) =>
  String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
/** letra de columna (0 = A) */
export const colL = (i: number) => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = (i - m - 1) / 26; } return s; };

const estiloDato: Record<TipoCol, number> = { txt: S.txt, centro: S.centro, num: S.num, fecha: S.fecha, pesos: S.pesos, usd: S.usd };

function celda(ref: string, v: Celda, t: TipoCol, total: boolean): string {
  const vacio = v === '' || v == null;
  if (total) {
    if (vacio) return '';
    if (typeof v === 'number') return `<c r="${ref}" s="${t === 'usd' ? S.totUsd : t === 'pesos' ? S.totPesos : S.totNum}"><v>${v}</v></c>`;
    return `<c r="${ref}" s="${S.totTxt}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  }
  const s = estiloDato[t];
  if (vacio) return `<c r="${ref}" s="${s}"/>`;
  if (t === 'fecha' && typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)) return `<c r="${ref}" s="${s}"><v>${(dn(v) as number) + 25569}</v></c>`;
  if (typeof v === 'number') return `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
  return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
}

/** XML de una hoja. La tabla arranca en B3 (columna 1, fila 3). */
export function hojaXML(h: HojaEstilo): string {
  const C0 = 1, R0 = 3;
  const fila = (r: number, celdas: string, extra = '') => `<row r="${r}"${extra}>${celdas}</row>`;
  const out: string[] = [];
  if (h.titulo) out.push(fila(1, `<c r="B1" s="${S.titulo}" t="inlineStr"><is><t xml:space="preserve">${esc(h.titulo)}</t></is></c>`, ' ht="24" customHeight="1"'));
  // alto del encabezado según cuántos renglones ocupa el texto más largo para el ancho de su columna (letra de 9 pt)
  const renglones = Math.max(...h.cols.map((c) => Math.ceil((c.h.length * 0.95) / Math.max(1, c.w - 1))));
  const alto = Math.max(20, renglones * 12 + 6);
  out.push(fila(R0, h.cols.map((c, i) => `<c r="${colL(C0 + i)}${R0}" s="${S.enc}" t="inlineStr"><is><t xml:space="preserve">${esc(c.h)}</t></is></c>`).join(''), ` ht="${alto}" customHeight="1"`));
  let r = R0 + 1;
  for (const row of h.rows) { out.push(fila(r, h.cols.map((c, i) => celda(colL(C0 + i) + r, row[i], c.t, false)).join(''), ' ht="16" customHeight="1"')); r++; }
  if (h.total) { out.push(fila(r, h.cols.map((c, i) => celda(colL(C0 + i) + r, h.total![i], c.t, true)).join(''), ' ht="17" customHeight="1"')); r++; }
  const ultima = r - 1;
  r++;
  for (const n of h.notas || []) { out.push(fila(r, `<c r="B${r}" s="${S.nota}" t="inlineStr"><is><t xml:space="preserve">${esc(n)}</t></is></c>`)); r++; }
  const cols = `<cols><col min="1" max="1" width="3" customWidth="1"/>${h.cols.map((c, i) => `<col min="${i + 2}" max="${i + 2}" width="${c.w}" customWidth="1"/>`).join('')}</cols>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="B${h.titulo ? 1 : R0}:${colL(C0 + h.cols.length - 1)}${Math.max(ultima, r - 1)}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="${R0}" topLeftCell="A${R0 + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="14.4"/>${cols}<sheetData>${out.join('')}</sheetData><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/><drawing r:id="rId1"/></worksheet>`;
}

/** el logo, del mismo tamaño que en la planilla de camiones, a partir de la 3.ª columna de la tabla */
const dibujo = (col: number) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:oneCellAnchor editAs="oneCell"><xdr:from><xdr:col>${col}</xdr:col><xdr:colOff>22720</xdr:colOff><xdr:row>2</xdr:row><xdr:rowOff>90000</xdr:rowOff></xdr:from><xdr:ext cx="6096000" cy="3552825"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="1" name="Logo CIMSA"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId1" cstate="print"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`;

/** Todas las partes del libro (sin comprimir), para poder probarlas. */
export function partesPlanilla(hojas: HojaEstilo[], logo: Uint8Array): [string, string | Uint8Array][] {
  const n = hojas.length;
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const P: [string, string | Uint8Array][] = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/drawings/drawing${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets>${hojas.map((h, i) => `<sheet name="${esc(h.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLES],
    ['xl/media/image1.png', logo],
  ];
  hojas.forEach((h, i) => {
    P.push([`xl/worksheets/sheet${i + 1}.xml`, hojaXML(h)]);
    P.push([`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/drawing" Target="../drawings/drawing${i + 1}.xml"/></Relationships>`]);
    P.push([`xl/drawings/drawing${i + 1}.xml`, dibujo(Math.min(3, h.cols.length))]);
    P.push([`xl/drawings/_rels/drawing${i + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/image" Target="../media/image1.png"/></Relationships>`]);
  });
  return P;
}

/** Libro listo para descargar (carga el logo de CIMSA aparte, para no engordar la app). */
export async function planillaConEstilo(hojas: HojaEstilo[]): Promise<Blob> {
  const { LOGO_PNG_BASE64 } = await import('./plantillaCamiones');
  const logo = Uint8Array.from(atob(LOGO_PNG_BASE64), (c) => c.charCodeAt(0));
  return zip(partesPlanilla(hojas, logo));
}
