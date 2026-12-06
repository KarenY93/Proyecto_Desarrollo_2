import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { APP_CONFIG } from './app-config';

export interface ApiVersion {
  version: string;
  commit: string;
}

/** Versión y commit en ejecución: los del frontend (config.json) y los del backend (/version). */
@Injectable({ providedIn: 'root' })
export class VersionService {
  private readonly http = inject(HttpClient);
  readonly web = inject(APP_CONFIG);
  /** undefined = cargando, null = el backend no respondió. */
  readonly api = signal<ApiVersion | null | undefined>(undefined);

  load(): void {
    this.http.get<ApiVersion>(`${this.web.apiUrl}/version`).subscribe({
      next: (res) =>
        this.api.set({ version: res.version, commit: res.commit }),
      error: () => this.api.set(null),
    });
  }
}

export function shortCommit(commit: string): string {
  return commit.length > 7 ? commit.slice(0, 7) : commit;
}
