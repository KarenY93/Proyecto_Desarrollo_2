import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Inject,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { JsonLoggerService } from './json-logger.service.js';

interface HttpReqLike {
  method?: string;
  originalUrl?: string;
  url?: string;
}

interface HttpResLike {
  statusCode?: number;
}

@Injectable()
export class HttpLoggingInterceptor implements NestInterceptor {
  constructor(
    @Inject(JsonLoggerService) private readonly logger: JsonLoggerService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }
    const startedAt = Date.now();
    const http = context.switchToHttp();
    const req = http.getRequest<HttpReqLike>();
    const res = http.getResponse<HttpResLike>();
    const method = req.method ?? 'UNKNOWN';
    const path = req.originalUrl ?? req.url ?? '/';

    return next.handle().pipe(
      tap({
        next: () => {
          this.logger.log(
            {
              type: 'http_request',
              method,
              path,
              statusCode: res.statusCode ?? 200,
              durationMs: Date.now() - startedAt,
            },
            'HTTP',
          );
        },
        error: (err: unknown) => {
          const statusCode =
            err instanceof HttpException ? err.getStatus() : 500;
          const errMessage = err instanceof Error ? err.message : String(err);
          this.logger.error(
            {
              type: 'http_request',
              method,
              path,
              statusCode,
              durationMs: Date.now() - startedAt,
              error: errMessage,
            },
            undefined,
            'HTTP',
          );
        },
      }),
    );
  }
}
