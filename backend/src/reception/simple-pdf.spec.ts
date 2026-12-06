import { describe, expect, it } from 'vitest';
import { LINES_PER_PAGE, buildPdf, paginate } from './simple-pdf.js';

function parseXrefOffsets(pdf: string): number[] {
  const match = /startxref\n(\d+)\n%%EOF/.exec(pdf);
  const section = pdf.slice(Number(match?.[1])).split('\n');
  const count = Number(section[1].split(' ')[1]);
  return section.slice(3, count + 2).map((entry) => Number(entry.slice(0, 10)));
}

describe('simple-pdf', () => {
  it('genera un PDF con tabla de referencias correcta', () => {
    const pdf = buildPdf([
      { text: 'Hola' },
      { text: 'Negrita', bold: true },
    ]).toString('latin1');

    expect(pdf.startsWith('%PDF-1.4\n')).toBe(true);
    expect(pdf.endsWith('%%EOF\n')).toBe(true);

    const offsets = parseXrefOffsets(pdf);
    expect(offsets).toHaveLength(6);
    offsets.forEach((offset, index) => {
      expect(pdf.slice(offset).startsWith(`${index + 1} 0 obj`)).toBe(true);
    });
    expect(pdf).toContain('/F1 10 Tf (Hola) Tj T*');
    expect(pdf).toContain('/F2 10 Tf (Negrita) Tj T*');
  });

  it('declara en /Length el tamaño real del contenido', () => {
    const pdf = buildPdf([{ text: 'Habitación ñandú' }]).toString('latin1');
    const match = /\/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/.exec(pdf);
    expect(Number(match?.[1])).toBe(
      Buffer.byteLength(match?.[2] ?? '', 'latin1'),
    );
  });

  it('conserva tildes y reemplaza caracteres fuera de Latin-1', () => {
    const pdf = buildPdf([
      { text: 'Habitación ñandú' },
      { text: 'Total €' },
    ]).toString('latin1');
    expect(pdf).toContain('Habitaci\u00f3n \u00f1and\u00fa');
    expect(pdf).toContain('(Total ?)');
  });

  it('escapa paréntesis y barras invertidas', () => {
    const pdf = buildPdf([{ text: 'a (b) \\ c' }]).toString('latin1');
    expect(pdf).toContain('(a \\(b\\) \\\\ c)');
  });

  it('reparte las líneas en varias páginas', () => {
    const lines = Array.from({ length: LINES_PER_PAGE * 2 + 1 }, (_, i) => ({
      text: `linea ${i}`,
    }));
    expect(paginate(lines).map((page) => page.length)).toEqual([
      LINES_PER_PAGE,
      LINES_PER_PAGE,
      1,
    ]);
    expect(buildPdf(lines).toString('latin1')).toContain('/Count 3');
  });

  it('genera una página vacía si no hay líneas', () => {
    expect(paginate([])).toEqual([[]]);
    expect(buildPdf([]).toString('latin1')).toContain('/Count 1');
  });
});
