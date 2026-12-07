import { EMPTY_FILTERS, formatCop, validateFilters } from './catalog.models';

describe('validateFilters', () => {
  it('acepta filtros vacíos y rangos válidos', () => {
    expect(validateFilters(EMPTY_FILTERS)).toBeNull();
    expect(
      validateFilters({ ...EMPTY_FILTERS, checkIn: '2027-01-10', checkOut: '2027-01-12', minPrice: 100, maxPrice: 200 }),
    ).toBeNull();
  });

  it('exige ambas fechas o ninguna', () => {
    expect(validateFilters({ ...EMPTY_FILTERS, checkIn: '2027-01-10' })).toContain('fecha de entrada y la de salida');
    expect(validateFilters({ ...EMPTY_FILTERS, checkOut: '2027-01-10' })).toContain('fecha de entrada y la de salida');
  });

  it('rechaza salida igual o anterior a la entrada', () => {
    expect(validateFilters({ ...EMPTY_FILTERS, checkIn: '2027-01-10', checkOut: '2027-01-10' })).toContain('posterior');
    expect(validateFilters({ ...EMPTY_FILTERS, checkIn: '2027-01-10', checkOut: '2027-01-09' })).toContain('posterior');
  });

  it('rechaza precio mínimo mayor que el máximo', () => {
    expect(validateFilters({ ...EMPTY_FILTERS, minPrice: 300, maxPrice: 200 })).toContain('mínimo');
  });
});

describe('formatCop', () => {
  it('formatea en pesos colombianos sin decimales', () => {
    const text = formatCop(280000).replace(/\s/g, ' ');
    expect(text).toContain('280.000');
    expect(text).not.toContain(',');
  });
});
