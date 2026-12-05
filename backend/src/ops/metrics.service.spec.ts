import { beforeEach, describe, expect, it } from 'vitest';
import { MetricsService } from './metrics.service.js';

describe('MetricsService', () => {
  let metrics: MetricsService;

  beforeEach(() => {
    metrics = new MetricsService();
  });

  it('expone métricas del proceso aunque no haya solicitudes', () => {
    const out = metrics.render();
    expect(out).toContain('# TYPE process_uptime_seconds gauge');
    expect(out).toContain('process_resident_memory_bytes');
    expect(out).not.toContain('http_requests_total{');
  });

  it('acumula contadores y duración por método, ruta y estado', () => {
    metrics.recordRequest('GET', '/health', 200, 0.5);
    metrics.recordRequest('GET', '/health', 200, 0.25);
    metrics.recordRequest('POST', '/x', 500, 1);
    const out = metrics.render();
    expect(out).toContain(
      'http_requests_total{method="GET",route="/health",status="200"} 2',
    );
    expect(out).toContain(
      'http_request_duration_seconds_sum{method="GET",route="/health",status="200"} 0.75',
    );
    expect(out).toContain(
      'http_request_duration_seconds_count{method="GET",route="/health",status="200"} 2',
    );
    expect(out).toContain(
      'http_requests_total{method="POST",route="/x",status="500"} 1',
    );
  });

  it('escapa caracteres especiales en las etiquetas', () => {
    metrics.recordRequest('GET', '/a"b\\c\nd', 200, 0);
    expect(metrics.render()).toContain('route="/a\\"b\\\\c\\nd"');
  });
});
