import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
} from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { HttpLoggingInterceptor } from './http-logging.interceptor.js';
import { JsonLoggerService } from './json-logger.service.js';

function makeHttpContext(
  method = 'GET',
  originalUrl = '/health',
  statusCode = 200,
): ExecutionContext {
  return {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => ({ method, originalUrl }),
      getResponse: () => ({ statusCode }),
    }),
  } as unknown as ExecutionContext;
}

describe('JSON structured logging (Ops)', () => {
  it('writes single-line JSON entries to stdout and stderr', () => {
    const logger = new JsonLoggerService();
    const outSpy = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
    const errSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);

    logger.log('started', 'Bootstrap');
    logger.warn('low stock', 'Supplies');
    logger.debug('dbg');
    logger.verbose('verb');
    logger.error('boom', 'stack-trace', 'Ops');

    expect(outSpy).toHaveBeenCalledTimes(4);
    expect(errSpy).toHaveBeenCalledTimes(1);

    const parsedOut = JSON.parse(String(outSpy.mock.calls[0][0])) as Record<
      string,
      unknown
    >;
    expect(parsedOut['level']).toBe('log');
    expect(parsedOut['service']).toBe('hotel-bahia-backend');
    expect(parsedOut['context']).toBe('Bootstrap');
    expect(parsedOut['message']).toBe('started');

    const parsedErr = JSON.parse(String(errSpy.mock.calls[0][0])) as Record<
      string,
      unknown
    >;
    expect(parsedErr['level']).toBe('error');
    expect(parsedErr['trace']).toBe('stack-trace');

    outSpy.mockRestore();
    errSpy.mockRestore();
  });

  it('logs HTTP requests on success and error', async () => {
    const logger = new JsonLoggerService();
    const logSpy = vi.spyOn(logger, 'log').mockImplementation(() => undefined);
    const errorSpy = vi
      .spyOn(logger, 'error')
      .mockImplementation(() => undefined);
    const interceptor = new HttpLoggingInterceptor(logger);

    const okHandler: CallHandler = { handle: () => of({ ok: true }) };
    await lastValueFrom(
      interceptor.intercept(makeHttpContext('GET', '/health', 200), okHandler),
    );
    expect(logSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'http_request',
        method: 'GET',
        path: '/health',
        statusCode: 200,
      }),
      'HTTP',
    );

    const badHandler: CallHandler = {
      handle: () => throwError(() => new BadRequestException('invalid')),
    };
    await expect(
      lastValueFrom(
        interceptor.intercept(
          makeHttpContext('POST', '/api/reservations', 400),
          badHandler,
        ),
      ),
    ).rejects.toThrow(BadRequestException);
    expect(errorSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'http_request',
        method: 'POST',
        statusCode: 400,
        error: 'invalid',
      }),
      undefined,
      'HTTP',
    );

    const nonHttpContext = {
      getType: () => 'rpc',
    } as unknown as ExecutionContext;
    await lastValueFrom(interceptor.intercept(nonHttpContext, okHandler));
  });
});
