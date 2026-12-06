import { describe, expect, it } from 'vitest';
import { buildAccountLines, formatCop } from './account-pdf.js';
import type { AccountStatement } from './reception.types.js';

function statement(
  overrides: Partial<AccountStatement> = {},
): AccountStatement {
  return {
    reservationId: 'res-1',
    code: 'HB-2026-ABC123',
    status: 'FINALIZADA',
    guestName: 'Ana Gómez',
    guestEmail: 'ana@test.com',
    roomNumber: '201',
    roomTypeName: 'Doble Superior',
    checkIn: '2026-12-10',
    checkOut: '2026-12-12',
    nights: 2,
    lodging: {
      baseRate: 280000,
      baseSubtotal: 560000,
      highSeasonSurcharge: 140000,
      total: 700000,
    },
    consumptions: [
      {
        id: 'c1',
        reservationId: 'res-1',
        roomId: 'room-201',
        itemId: 'item-agua',
        itemName: 'Agua 600 ml',
        quantity: 2,
        unitPrice: 4000,
        total: 8000,
        createdAt: '2026-12-10T18:00:00.000Z',
      },
    ],
    consumptionsTotal: 8000,
    total: 708000,
    issuedAt: '2026-12-12T10:00:00.000Z',
    ...overrides,
  };
}

const texts = (account: AccountStatement) =>
  buildAccountLines(account).map((line) => line.text);

describe('account-pdf', () => {
  it('formatea pesos con punto de miles', () => {
    expect(formatCop(0)).toBe('$0');
    expect(formatCop(560000)).toBe('$560.000');
    expect(formatCop(1234567)).toBe('$1.234.567');
  });

  it('arma la cuenta con hospedaje, recargo, consumos y total', () => {
    const lines = texts(statement());
    expect(lines).toContain('Reserva:    HB-2026-ABC123');
    expect(lines.some((l) => l.startsWith('Recargo temporada alta'))).toBe(
      true,
    );
    expect(lines).toContain('Salida:     2026-12-12 (2 noches)');
    expect(lines.some((l) => l.startsWith('2 x Agua 600 ml ($4.000)'))).toBe(
      true,
    );
    const total = lines.find((l) => l.startsWith('TOTAL A PAGAR')) as string;
    expect(total.endsWith('$708.000')).toBe(true);
    expect(total).toHaveLength(68);
  });

  it('omite el recargo si no hay y avisa cuando no hay consumos', () => {
    const lines = texts(
      statement({
        nights: 1,
        consumptions: [],
        consumptionsTotal: 0,
        total: 700000,
        lodging: {
          baseRate: 280000,
          baseSubtotal: 280000,
          highSeasonSurcharge: 0,
          total: 280000,
        },
      }),
    );
    expect(lines.some((l) => l.startsWith('Recargo'))).toBe(false);
    expect(lines).toContain('Sin consumos registrados');
    expect(lines).toContain('Salida:     2026-12-12 (1 noche)');
  });
});
