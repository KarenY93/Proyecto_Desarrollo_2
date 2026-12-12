import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/app-config';
import type { Role } from '../../core/auth/auth.models';
import type { ManagedUser, RoleInvite, StaffRole } from './users.models';

/** Gestión real de usuarios e invitaciones de personal (/api/auth). */
@Injectable({ providedIn: 'root' })
export class UsersApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).apiUrl}/api/auth`;

  listUsers(): Observable<ManagedUser[]> {
    return this.http.get<ManagedUser[]>(`${this.base}/users`);
  }

  updateUserRole(id: string, role: Role): Observable<ManagedUser> {
    return this.http.patch<ManagedUser>(
      `${this.base}/users/${encodeURIComponent(id)}/role`,
      { role },
    );
  }

  listInvites(): Observable<RoleInvite[]> {
    return this.http.get<RoleInvite[]>(`${this.base}/invites`);
  }

  createInvite(role: StaffRole): Observable<RoleInvite> {
    return this.http.post<RoleInvite>(`${this.base}/invites`, { role });
  }
}
