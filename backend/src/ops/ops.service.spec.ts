import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OpsService } from './ops.service.js';

const ENV_KEYS = [
  'APP_VERSION',
  'GIT_COMMIT',
  'NODE_ENV',
  'npm_package_version',
] as const;

describe('OpsService', () => {
  const saved: Record<string, string | undefined> = {};
  const service = new OpsService();

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
      Reflect.deleteProperty(process.env, key);
    }
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) {
        Reflect.deleteProperty(process.env, key);
      } else {
        process.env[key] = saved[key];
      }
    }
  });

  it('reporta estado ok con uptime y marca de tiempo ISO', () => {
    const health = service.getHealth();
    expect(health.status).toBe('ok');
    expect(health.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(new Date(health.timestamp).toISOString()).toBe(health.timestamp);
  });

  it('usa valores por defecto cuando no hay variables de entorno', () => {
    expect(service.getVersion()).toEqual({
      name: 'hotel-bahia-backend',
      version: '0.0.0-dev',
      commit: 'unknown',
      environment: 'development',
    });
  });

  it('toma versión y commit de las variables de entorno', () => {
    process.env.APP_VERSION = '1.2.3';
    process.env.GIT_COMMIT = 'abc1234';
    process.env.NODE_ENV = 'production';
    expect(service.getVersion()).toMatchObject({
      version: '1.2.3',
      commit: 'abc1234',
      environment: 'production',
    });
  });

  it('usa la versión de npm como respaldo de APP_VERSION', () => {
    process.env.npm_package_version = '0.0.1';
    expect(service.getVersion().version).toBe('0.0.1');
  });
});
