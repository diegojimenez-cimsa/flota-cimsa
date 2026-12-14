/**
 * Generador mínimo de archivos .xlsx (zip sin compresión), sin dependencias.
 * Estilos: 0 normal · 1 moneda · 2 fecha · 3 negrita · 4 moneda en negrita.
 */
import { dn } from './format';

export type Celda = string | number | null | undefined;
export interface Hoja {
  name: string;
  rows: Celda[][];
  /** ancho de cada columna */
  widths: number[];
  /** índices de columna con formato moneda */
  money: number[];
  /** índices de columna con fechas 'AAAA-MM-DD' */
  dates: number[];
  /** índices de fila en negrita */
  bold: number[];
}

const CRC: Uint32Array =(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
export const crc32=(u:Uint8Array):number=>{let c=~0;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return(~c)>>>0};
export function zip(files:[string,string|Uint8Array][]):Blob{const enc=new TextEncoder(),parts:Uint8Array[]=[],cen:Uint8Array[]=[];let off=0;
 for(const[name,txt]of files){const n=enc.encode(name),d=typeof txt==='string'?enc.encode(txt):txt,c=crc32(d);const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(8,0,true);h.setUint32(14,c,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,n.length,true);parts.push(new Uint8Array(h.buffer),n,d);
  const ch=new DataView(new ArrayBuffer(46));ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint32(16,c,true);ch.setUint32(20,d.length,true);ch.setUint32(24,d.length,true);ch.setUint16(28,n.length,true);ch.setUint32(42,off,true);cen.push(new Uint8Array(ch.buffer),n);off+=30+n.length+d.length}
 const cs=cen.reduce((t,x)=>t+x.length,0);const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
 return new Blob([...parts,...cen,new Uint8Array(e.buffer)] as BlobPart[],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
export function xlsx(sheets:Hoja[]):Blob{const x=(v:unknown)=>String(v).replace(/[&<>"]/g,c=>(({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}) as Record<string,string>)[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');
 const col=(i:number)=>{let s='';i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=(i-m-1)/26}return s};
 const ws=(sh:Hoja)=>`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${sh.widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${sh.rows.map((r,ri)=>`<row r="${ri+1}">${r.map((v,ci)=>{if(v===''||v==null)return'';const ref=col(ci)+(ri+1);const bold=sh.bold.includes(ri);
  if(sh.dates.includes(ci)&&typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v))return`<c r="${ref}" s="2"><v>${(dn(v) as number)+25569}</v></c>`;
  if(typeof v==='number')return`<c r="${ref}" s="${sh.money.includes(ci)?(bold?4:1):(bold?3:0)}"><v>${v}</v></c>`;
  return`<c r="${ref}" t="inlineStr"${bold?' s="3"':''}><is><t xml:space="preserve">${x(v)}</t></is></c>`}).join('')}</row>`).join('')}</sheetData></worksheet>`;
 const files:[string,string][]=[['[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
 ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
 ['xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s,i)=>`<sheet name="${x(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`],
 ['xl/_rels/workbook.xml.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
 ['xl/styles.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf numFmtId="4" applyNumberFormat="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf fontId="1" applyFont="1"/><xf numFmtId="4" fontId="1" applyNumberFormat="1" applyFont="1"/></cellXfs></styleSheet>'],
 ...sheets.map((s,i):[string,string]=>[`xl/worksheets/sheet${i+1}.xml`,ws(s)])];return zip(files)}
