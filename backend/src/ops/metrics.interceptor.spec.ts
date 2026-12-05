import { ExecutionContext, HttpException } from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { MetricsInterceptor } from './metrics.interceptor.js';
import { MetricsService } from './metrics.service.js';

function fakeContext(options: {
  type?: string;
  method?: string;
  route?: { path: string };
  statusCode?: number;
}): ExecutionContext {
  const req = { method: options.method ?? 'GET', route: options.route };
  const res = { statusCode: options.statusCode ?? 200 };
  return {
    getType: () => options.type ?? 'http',
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => res,
    }),
  } as unknown as ExecutionContext;
}

describe('MetricsInterceptor', () => {
  let metrics: MetricsService;
  let interceptor: MetricsInterceptor;

  beforeEach(() => {
    metrics = new MetricsService();
    interceptor = new MetricsInterceptor(metrics);
  });

  it('registra una solicitud exitosa con su ruta', async () => {
    const ctx = fakeContext({ route: { path: '/health' } });
    await lastValueFrom(interceptor.intercept(ctx, { handle: () => of('ok') }));
    expect(metrics.render()).toContain(
      'http_requests_total{method="GET",route="/health",status="200"} 1',
    );
  });

  it('usa "unmatched" cuando la solicitud no tiene ruta', async () => {
    const ctx = fakeContext({ statusCode: 404 });
    await lastValueFrom(interceptor.intercept(ctx, { handle: () => of(null) }));
    expect(metrics.render()).toContain('route="unmatched",status="404"');
  });

  it('registra el estado de una HttpException', async () => {
    const ctx = fakeContext({ route: { path: '/x' } });
    const handler = {
      handle: () => throwError(() => new HttpException('no', 409)),
    };
    await expect(
      lastValueFrom(interceptor.intercept(ctx, handler)),
    ).rejects.toThrow();
    expect(metrics.render()).toContain('route="/x",status="409"');
  });

  it('registra 500 ante errores desconocidos', async () => {
    const ctx = fakeContext({ route: { path: '/x' } });
    const handler = { handle: () => throwError(() => new Error('boom')) };
    await expect(
      lastValueFrom(interceptor.intercept(ctx, handler)),
    ).rejects.toThrow();
    expect(metrics.render()).toContain('route="/x",status="500"');
  });

  it('no registra nada si el contexto no es HTTP', async () => {
    const ctx = fakeContext({ type: 'rpc' });
    await lastValueFrom(interceptor.intercept(ctx, { handle: () => of(1) }));
    expect(metrics.render()).not.toContain('http_requests_total{');
  });
});
