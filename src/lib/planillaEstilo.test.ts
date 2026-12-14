import { describe, expect, it } from 'vitest';
import { colL, hojaXML, partesPlanilla, type HojaEstilo } from './planillaEstilo';

const hoja: HojaEstilo = {
  name: 'Camiones', titulo: 'Camiones — Noviembre 2026',
  cols: [{ h: 'Fecha de viaje', w: 13, t: 'fecha' }, { h: 'Obra & destino', w: 26, t: 'txt' }, { h: 'Valor ($)', w: 16, t: 'pesos' }],
  rows: [['2026-11-27', 'YPF <TLM>', 587334], ['2026-11-23', '', 896361]],
  total: ['', 'TOTAL', 1483695],
  notas: ['Dólar $1.630'],
};

describe('planilla con estilo de CIMSA', () => {
  it('letras de columna', () => {
    expect([colL(0), colL(1), colL(25), colL(26)]).toEqual(['A', 'B', 'Z', 'AA']);
  });
  it('tabla desde B3: encabezado, filas, total y notas', () => {
    const x = hojaXML(hoja);
    expect(x).toContain('<c r="B1" s="11" t="inlineStr"><is><t xml:space="preserve">Camiones — Noviembre 2026</t>');
    expect(x).toContain('<c r="B3" s="1" t="inlineStr"><is><t xml:space="preserve">Fecha de viaje</t>');
    expect(x).toContain('<c r="B4" s="4"><v>46353</v></c>'); // 27/11/2026 como fecha de Excel
    expect(x).toContain('YPF &lt;TLM&gt;');
    expect(x).toContain('Obra &amp; destino');
    expect(x).toContain('<c r="C5" s="2"/>'); // celda vacía con borde
    expect(x).toContain('<c r="D4" s="5"><v>587334</v></c>');
    expect(x).toContain('<c r="C6" s="8" t="inlineStr"><is><t xml:space="preserve">TOTAL</t>');
    expect(x).toContain('<c r="D6" s="9"><v>1483695</v></c>');
    expect(x).toContain('<c r="B8" s="12"');
    expect(x).toContain('<dimension ref="B1:D8"/>');
    expect(x).toContain('<drawing r:id="rId1"/>');
  });
  it('cada hoja lleva el logo', () => {
    const P = partesPlanilla([hoja, { ...hoja, name: 'Otra' }], new Uint8Array([1, 2, 3]));
    const n = P.map((p) => p[0]);
    expect(n).toContain('xl/media/image1.png');
    expect(n).toContain('xl/drawings/drawing2.xml');
    expect(n).toContain('xl/worksheets/_rels/sheet2.xml.rels');
    const ct = P.find((p) => p[0] === '[Content_Types].xml')![1] as string;
    expect(ct).toContain('<Default Extension="png" ContentType="image/png"/>');
    expect(ct).toContain('/xl/drawings/drawing2.xml');
  });
});
