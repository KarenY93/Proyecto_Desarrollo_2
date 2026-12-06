import { InjectionToken } from '@angular/core';

/** Configuración de ejecución, leída de config.json antes de arrancar la app. */
export interface AppConfig {
  /** Origen del backend, sin barra final (ej. https://hotel-bahia-api.onrender.com). */
  apiUrl: string;
  /** Versión del frontend desplegado (SemVer). */
  version: string;
  /** Commit del frontend desplegado. */
  commit: string;
}

export const DEFAULT_APP_CONFIG: AppConfig = {
  apiUrl: 'http://localhost:3000',
  version: '0.0.0-dev',
  commit: 'dev',
};

export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG');

/**
 * Lee config.json (que el pipeline de despliegue sobrescribe con la URL de la
 * API, la versión y el commit). Si falta o es inválido, usa los valores por defecto.
 */
export async function loadAppConfig(
  fetchFn: typeof fetch = fetch,
): Promise<AppConfig> {
  try {
    const response = await fetchFn('config.json', { cache: 'no-store' });
    if (!response.ok) {
      return DEFAULT_APP_CONFIG;
    }
    const raw = (await response.json()) as Partial<AppConfig>;
    return {
      apiUrl: (raw.apiUrl ?? DEFAULT_APP_CONFIG.apiUrl).replace(/\/+$/, ''),
      version: raw.version ?? DEFAULT_APP_CONFIG.version,
      commit: raw.commit ?? DEFAULT_APP_CONFIG.commit,
    };
  } catch {
    return DEFAULT_APP_CONFIG;
  }
}
