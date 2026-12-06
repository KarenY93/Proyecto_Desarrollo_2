export interface PdfLine {
  text: string;
  bold?: boolean;
}

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN_LEFT = 50;
const START_Y = 790;
const LEADING = 14;
const FONT_SIZE = 10;
export const LINES_PER_PAGE = 50;

/** La codificación WinAnsi cubre Latin-1 (tildes y ñ); lo demás se reemplaza por "?". */
function toLatin1(text: string): string {
  return text.replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
}

function escapeText(text: string): string {
  return toLatin1(text).replace(/[\\()]/g, '\\$&');
}

export function paginate(lines: PdfLine[]): PdfLine[][] {
  const pages: PdfLine[][] = [];
  for (let i = 0; i < lines.length; i += LINES_PER_PAGE) {
    pages.push(lines.slice(i, i + LINES_PER_PAGE));
  }
  return pages.length > 0 ? pages : [[]];
}

/**
 * Genera un PDF de texto (Courier, hoja A4) sin dependencias externas.
 * Objetos: 1 catálogo, 2 páginas, 3 fuente normal, 4 fuente negrita y, por
 * cada página, un objeto de página seguido de su contenido.
 */
export function buildPdf(lines: PdfLine[]): Buffer {
  const pages = paginate(lines);
  const pageNumbers = pages.map((_, index) => 5 + index * 2);
  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pageNumbers.map((n) => `${n} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>',
  ];

  pages.forEach((pageLines, index) => {
    const contentNumber = 6 + index * 2;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentNumber} 0 R >>`,
    );
    const body = [
      'BT',
      `${LEADING} TL`,
      `${MARGIN_LEFT} ${START_Y} Td`,
      ...pageLines.map(
        (line) =>
          `/${line.bold ? 'F2' : 'F1'} ${FONT_SIZE} Tf (${escapeText(line.text)}) Tj T*`,
      ),
      'ET',
    ].join('\n');
    objects.push(
      `<< /Length ${Buffer.byteLength(body, 'latin1')} >>\nstream\n${body}\nendstream`,
    );
  });

  let output = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((content, index) => {
    offsets.push(Buffer.byteLength(output, 'latin1'));
    output += `${index + 1} 0 obj\n${content}\nendobj\n`;
  });

  const xrefOffset = Buffer.byteLength(output, 'latin1');
  const xref = [
    'xref',
    `0 ${objects.length + 1}`,
    '0000000000 65535 f ',
    ...offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n `),
  ].join('\n');
  output += `${xref}\ntrailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  output += `startxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(output, 'latin1');
}
