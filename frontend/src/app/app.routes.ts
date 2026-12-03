import { Routes } from '@angular/router';
import { AvailabilityPageComponent } from './features/availability/availability-page.component';
import { ReservationsPageComponent } from './features/reservations/reservations-page.component';

export const routes: Routes = [
  { path: '', redirectTo: 'availability', pathMatch: 'full' },
  { path: 'availability', component: AvailabilityPageComponent },
  { path: 'reservations', component: ReservationsPageComponent },
];
