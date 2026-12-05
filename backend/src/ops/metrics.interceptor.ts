import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Inject,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { MetricsService } from './metrics.service.js';

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(
    @Inject(MetricsService) private readonly metrics: MetricsService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const start = process.hrtime.bigint();

    const record = (status: number): void => {
      const seconds = Number(process.hrtime.bigint() - start) / 1e9;
      const route =
        (req.route as { path?: string } | undefined)?.path ?? 'unmatched';
      this.metrics.recordRequest(req.method, route, status, seconds);
    };

    return next.handle().pipe(
      tap({
        complete: () => record(res.statusCode),
        error: (err: unknown) =>
          record(err instanceof HttpException ? err.getStatus() : 500),
      }),
    );
  }
}
