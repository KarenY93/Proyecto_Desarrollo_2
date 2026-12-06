import { describe, expect, it } from 'vitest';
import { buildClientConfig } from './database.config.js';

describe('buildClientConfig', () => {
  it('falla sin DATABASE_URL', () => {
    expect(() => buildClientConfig({})).toThrow(/DATABASE_URL/);
  });

  it('sin SSL por defecto', () => {
    const cfg = buildClientConfig({
      DATABASE_URL: 'postgresql://u:p@localhost/db',
    });
    expect(cfg.ssl).toBeUndefined();
  });

  it('activa SSL con sslmode=require o DATABASE_SSL=true', () => {
    expect(
      buildClientConfig({
        DATABASE_URL: 'postgresql://u:p@h/db?sslmode=require',
      }).ssl,
    ).toBeTruthy();
    expect(
      buildClientConfig({
        DATABASE_URL: 'postgresql://u:p@h/db',
        DATABASE_SSL: 'true',
      }).ssl,
    ).toBeTruthy();
  });
});
