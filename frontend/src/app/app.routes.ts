import { Routes } from '@angular/router';
import { roleGuard } from './core/auth/auth.guard';
import { BookingPageComponent } from './features/booking/booking-page.component';
import { CatalogPageComponent } from './features/catalog/catalog-page.component';
import { AvailabilityPageComponent } from './features/availability/availability-page.component';
import { HomePageComponent } from './features/home/home-page.component';
import { InventoryPageComponent } from './features/inventory/inventory-page.component';
import { LoginPageComponent } from './features/auth/login-page.component';
import { RecoverPasswordPageComponent } from './features/auth/recover-password-page.component';
import { RegisterPageComponent } from './features/auth/register-page.component';
import { MyReservationsPageComponent } from './features/my-reservations/my-reservations-page.component';
import { OffersPageComponent } from './features/offers/offers-page.component';
import { ReportsPageComponent } from './features/reports/reports-page.component';
import { ReceptionPageComponent } from './features/reception/reception-page.component';
import { ReservationsPageComponent } from './features/reservations/reservations-page.component';
import { UsersPageComponent } from './features/users/users-page.component';
import { RoomsPageComponent } from './features/rooms/rooms-page.component';

const staff = ['RECEPCIONISTA', 'ADMINISTRADOR'] as const;

export const routes: Routes = [
  { path: '', component: HomePageComponent, title: 'Hotel Bahía' },
  { path: 'login', component: LoginPageComponent, title: 'Iniciar sesión · Hotel Bahía' },
  { path: 'register', component: RegisterPageComponent, title: 'Crear cuenta · Hotel Bahía' },
  {
    path: 'recover-password',
    component: RecoverPasswordPageComponent,
    title: 'Recuperar contraseña · Hotel Bahía',
  },

  // Público
  { path: 'catalog', component: CatalogPageComponent, title: 'Catálogo · Hotel Bahía' },
  { path: 'offers', component: OffersPageComponent, title: 'Ofertas · Hotel Bahía' },

  // Huésped
  {
    path: 'my-reservations',
    component: MyReservationsPageComponent,
    canActivate: [roleGuard('HUESPED')],
    title: 'Mis reservas · Hotel Bahía',
  },

  // Recepción y administración (Nueva reserva también disponible para huésped)
  {
    path: 'availability',
    component: AvailabilityPageComponent,
    canActivate: [roleGuard(...staff)],
    title: 'Disponibilidad · Hotel Bahía',
  },
  {
    path: 'booking',
    component: BookingPageComponent,
    canActivate: [roleGuard('HUESPED', ...staff)],
    title: 'Nueva reserva · Hotel Bahía',
  },
  {
    path: 'reservations',
    component: ReservationsPageComponent,
    canActivate: [roleGuard(...staff)],
    title: 'Reservas · Hotel Bahía',
  },
  {
    path: 'reception',
    component: ReceptionPageComponent,
    canActivate: [roleGuard('RECEPCIONISTA')],
    title: 'Recepción · Hotel Bahía',
  },
  {
    path: 'rooms',
    component: RoomsPageComponent,
    canActivate: [roleGuard(...staff)],
    title: 'Habitaciones · Hotel Bahía',
  },
  {
    path: 'inventory',
    component: InventoryPageComponent,
    canActivate: [roleGuard(...staff)],
    title: 'Inventario y dotación · Hotel Bahía',
  },

  // Solo administración
  {
    path: 'reports',
    component: ReportsPageComponent,
    canActivate: [roleGuard('ADMINISTRADOR')],
    title: 'Reportes · Hotel Bahía',
  },
  {
    path: 'users',
    component: UsersPageComponent,
    canActivate: [roleGuard('ADMINISTRADOR')],
    title: 'Usuarios · Hotel Bahía',
  },

  { path: '**', redirectTo: '' },
];
