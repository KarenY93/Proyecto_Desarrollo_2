import { Controller, Get, Header, Inject } from '@nestjs/common';
import { MetricsService } from './metrics.service.js';
import type { HealthStatus, VersionInfo } from './ops.service.js';
import { OpsService } from './ops.service.js';

@Controller()
export class OpsController {
  constructor(
    @Inject(OpsService) private readonly ops: OpsService,
    @Inject(MetricsService) private readonly metricsService: MetricsService,
  ) {}

  @Get('health')
  health(): HealthStatus {
    return this.ops.getHealth();
  }

  @Get('version')
  version(): VersionInfo {
    return this.ops.getVersion();
  }

  @Get('metrics')
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  metrics(): string {
    return this.metricsService.render();
  }
}
