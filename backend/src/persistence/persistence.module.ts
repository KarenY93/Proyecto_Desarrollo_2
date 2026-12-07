import { Global, Module } from '@nestjs/common';
import {
  PERSISTENCE_POOL,
  PersistenceService,
  createPoolFromEnv,
} from './persistence.service.js';

@Global()
@Module({
  providers: [
    { provide: PERSISTENCE_POOL, useFactory: () => createPoolFromEnv() },
    PersistenceService,
  ],
  exports: [PersistenceService],
})
export class PersistenceModule {}
