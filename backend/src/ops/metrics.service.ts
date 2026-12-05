import { Injectable } from '@nestjs/common';

interface RequestSample {
  count: number;
  durationSum: number;
}

function escapeLabel(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n');
}

/** Métricas en formato de texto de Prometheus, sin dependencias externas. */
@Injectable()
export class MetricsService {
  private readonly startedAt = Date.now();
  private readonly samples = new Map<string, RequestSample>();

  recordRequest(
    method: string,
    route: string,
    status: number,
    durationSeconds: number,
  ): void {
    const key = `method="${escapeLabel(method)}",route="${escapeLabel(route)}",status="${status}"`;
    const sample = this.samples.get(key) ?? { count: 0, durationSum: 0 };
    sample.count += 1;
    sample.durationSum += durationSeconds;
    this.samples.set(key, sample);
  }

  render(): string {
    const lines: string[] = [];

    lines.push(
      '# HELP http_requests_total Total de solicitudes HTTP atendidas.',
    );
    lines.push('# TYPE http_requests_total counter');
    for (const [labels, sample] of this.samples) {
      lines.push(`http_requests_total{${labels}} ${sample.count}`);
    }

    lines.push(
      '# HELP http_request_duration_seconds Duración de las solicitudes HTTP en segundos.',
    );
    lines.push('# TYPE http_request_duration_seconds summary');
    for (const [labels, sample] of this.samples) {
      lines.push(
        `http_request_duration_seconds_sum{${labels}} ${sample.durationSum}`,
      );
      lines.push(
        `http_request_duration_seconds_count{${labels}} ${sample.count}`,
      );
    }

    lines.push(
      '# HELP process_uptime_seconds Tiempo en ejecución del proceso.',
    );
    lines.push('# TYPE process_uptime_seconds gauge');
    lines.push(
      `process_uptime_seconds ${(Date.now() - this.startedAt) / 1000}`,
    );

    lines.push(
      '# HELP process_resident_memory_bytes Memoria residente del proceso.',
    );
    lines.push('# TYPE process_resident_memory_bytes gauge');
    lines.push(`process_resident_memory_bytes ${process.memoryUsage().rss}`);

    return lines.join('\n') + '\n';
  }
}
