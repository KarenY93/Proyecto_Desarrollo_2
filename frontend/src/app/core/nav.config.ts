import { Role } from './auth/auth.models';

export interface NavItem {
  label: string;
  path: string;
}

/** Barra de navegación según el rol (null = visitante sin sesión), según el diseño. */
export const NAV_BY_ROLE: Record<Role | 'PUBLICO', NavItem[]> = {
  PUBLICO: [
    { label: 'Inicio', path: '/' },
    { label: 'Catálogo', path: '/catalog' },
    { label: 'Ofertas', path: '/offers' },
  ],
  HUESPED: [
    { label: 'Inicio', path: '/' },
    { label: 'Catálogo', path: '/catalog' },
    { label: 'Ofertas', path: '/offers' },
    { label: 'Mis Reservas', path: '/my-reservations' },
  ],
  RECEPCIONISTA: [
    { label: 'Inicio', path: '/' },
    { label: 'Reservas', path: '/reservations' },
    { label: 'Disponibilidad', path: '/availability' },
    { label: 'Nueva reserva', path: '/booking' },
    { label: 'Recepción', path: '/reception' },
    { label: 'Habitaciones', path: '/rooms' },
    { label: 'Inventario', path: '/inventory' },
  ],
  ADMINISTRADOR: [
    { label: 'Inicio', path: '/' },
    { label: 'Reservas', path: '/reservations' },
    { label: 'Habitaciones', path: '/rooms' },
    { label: 'Inventario', path: '/inventory' },
    { label: 'Reportes', path: '/reports' },
    { label: 'Usuarios', path: '/users' },
  ],
};

export function navFor(role: Role | null): NavItem[] {
  return NAV_BY_ROLE[role ?? 'PUBLICO'];
}
