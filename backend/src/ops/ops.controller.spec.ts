import { describe, expect, it } from 'vitest';
import { MetricsService } from './metrics.service.js';
import { OpsController } from './ops.controller.js';
import { OpsService } from './ops.service.js';

describe('OpsController', () => {
  const metrics = new MetricsService();
  const controller = new OpsController(new OpsService(), metrics);

  it('responde /health', () => {
    expect(controller.health().status).toBe('ok');
  });

  it('responde /version con versión y commit', () => {
    const info = controller.version();
    expect(info).toHaveProperty('version');
    expect(info).toHaveProperty('commit');
  });

  it('responde /metrics en formato Prometheus', () => {
    metrics.recordRequest('GET', '/health', 200, 0.01);
    expect(controller.metrics()).toContain('http_requests_total{');
  });
});
