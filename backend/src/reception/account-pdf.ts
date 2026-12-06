import type { AccountStatement } from './reception.types.js';
import type { PdfLine } from './simple-pdf.js';

const WIDTH = 68;
const RULE = '-'.repeat(WIDTH);

/** Pesos colombianos con punto de miles: 1234567 -> $1.234.567 */
export function formatCop(amount: number): string {
  const digits = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `$${digits}`;
}

function row(left: string, right: string): string {
  const spaces = Math.max(1, WIDTH - left.length - right.length);
  return `${left}${' '.repeat(spaces)}${right}`;
}

export function buildAccountLines(account: AccountStatement): PdfLine[] {
  const nightsLabel = account.nights === 1 ? 'noche' : 'noches';
  const lines: PdfLine[] = [
    { text: 'HOTEL BAHÍA', bold: true },
    { text: 'Cuenta de la estadía', bold: true },
    { text: RULE },
    { text: `Reserva:    ${account.code}` },
    { text: `Huésped:    ${account.guestName} <${account.guestEmail}>` },
    { text: `Habitación: ${account.roomNumber} - ${account.roomTypeName}` },
    { text: `Entrada:    ${account.checkIn}` },
    {
      text: `Salida:     ${account.checkOut} (${account.nights} ${nightsLabel})`,
    },
    { text: `Estado:     ${account.status}` },
    { text: RULE },
    { text: 'HOSPEDAJE', bold: true },
    {
      text: row(
        `${account.nights} x ${formatCop(account.lodging.baseRate)}`,
        formatCop(account.lodging.baseSubtotal),
      ),
    },
  ];

  if (account.lodging.highSeasonSurcharge > 0) {
    lines.push({
      text: row(
        'Recargo temporada alta',
        formatCop(account.lodging.highSeasonSurcharge),
      ),
    });
  }
  lines.push({
    text: row('Subtotal hospedaje', formatCop(account.lodging.total)),
    bold: true,
  });
  lines.push({ text: '' });

  lines.push({ text: 'CONSUMOS', bold: true });
  if (account.consumptions.length === 0) {
    lines.push({ text: 'Sin consumos registrados' });
  }
  for (const item of account.consumptions) {
    lines.push({
      text: row(
        `${item.quantity} x ${item.itemName} (${formatCop(item.unitPrice)})`,
        formatCop(item.total),
      ),
    });
  }
  lines.push({
    text: row('Subtotal consumos', formatCop(account.consumptionsTotal)),
    bold: true,
  });

  lines.push({ text: RULE });
  lines.push({
    text: row('TOTAL A PAGAR', formatCop(account.total)),
    bold: true,
  });
  lines.push({ text: '' });
  lines.push({ text: `Emitida: ${account.issuedAt}` });
  return lines;
}
