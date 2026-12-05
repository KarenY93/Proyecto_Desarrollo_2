import { Injectable } from '@nestjs/common';

export interface HealthStatus {
  status: 'ok';
  uptimeSeconds: number;
  timestamp: string;
}

export interface VersionInfo {
  name: string;
  version: string;
  commit: string;
  environment: string;
}

@Injectable()
export class OpsService {
  getHealth(): HealthStatus {
    return {
      status: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * La versión y el commit llegan por variables de entorno
   * (APP_VERSION y GIT_COMMIT), que fijarán Docker y el pipeline de despliegue.
   */
  getVersion(): VersionInfo {
    return {
      name: 'hotel-bahia-backend',
      version:
        process.env.APP_VERSION ??
        process.env.npm_package_version ??
        '0.0.0-dev',
      commit: process.env.GIT_COMMIT ?? 'unknown',
      environment: process.env.NODE_ENV ?? 'development',
    };
  }
}
