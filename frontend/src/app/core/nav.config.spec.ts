import { navFor } from './nav.config';

const labels = (role: Parameters<typeof navFor>[0]) => navFor(role).map((i) => i.label);

describe('navFor', () => {
  it('visitante: Inicio, Catálogo y Ofertas', () => {
    expect(labels(null)).toEqual(['Inicio', 'Catálogo', 'Ofertas']);
  });

  it('huésped suma Mis Reservas', () => {
    expect(labels('HUESPED')).toContain('Mis Reservas');
  });

  it('recepcionista y administrador tienen su propia barra', () => {
    expect(labels('RECEPCIONISTA')).toEqual(['Inicio', 'Reservas', 'Disponibilidad', 'Nueva reserva', 'Recepción', 'Habitaciones', 'Inventario']);
    expect(labels('ADMINISTRADOR')).toEqual(['Inicio', 'Reservas', 'Habitaciones', 'Inventario', 'Reportes', 'Usuarios']);
  });
});
