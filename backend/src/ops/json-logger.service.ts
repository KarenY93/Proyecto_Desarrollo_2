import { Injectable, LoggerService } from '@nestjs/common';

export type LogLevelName = 'log' | 'error' | 'warn' | 'debug' | 'verbose';

export interface JsonLogEntry {
  timestamp: string;
  level: LogLevelName;
  service: string;
  context?: string;
  message: unknown;
  trace?: string;
}

@Injectable()
export class JsonLoggerService implements LoggerService {
  private readonly service = 'hotel-bahia-backend';

  log(message: unknown, context?: string): void {
    this.emit('log', message, context);
  }

  error(message: unknown, trace?: string, context?: string): void {
    this.emit('error', message, context, trace);
  }

  warn(message: unknown, context?: string): void {
    this.emit('warn', message, context);
  }

  debug(message: unknown, context?: string): void {
    this.emit('debug', message, context);
  }

  verbose(message: unknown, context?: string): void {
    this.emit('verbose', message, context);
  }

  formatEntry(
    level: LogLevelName,
    message: unknown,
    context?: string,
    trace?: string,
  ): JsonLogEntry {
    const entry: JsonLogEntry = {
      timestamp: new Date().toISOString(),
      level,
      service: this.service,
      message,
    };
    if (context) {
      entry.context = context;
    }
    if (trace) {
      entry.trace = trace;
    }
    return entry;
  }

  private emit(
    level: LogLevelName,
    message: unknown,
    context?: string,
    trace?: string,
  ): void {
    const line = `${JSON.stringify(this.formatEntry(level, message, context, trace))}\n`;
    if (level === 'error') {
      process.stderr.write(line);
    } else {
      process.stdout.write(line);
    }
  }
}
