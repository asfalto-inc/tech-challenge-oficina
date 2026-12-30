import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EMAIL_SENDER } from './application/email/email-sender.interface.js';
import { MEDIATOR } from './application/mediator/mediator.interface.js';
import { ERROR_REPORTER } from './application/monitoring/error-reporter.interface.js';
import { QUEUE } from './application/queue/queue.interface.js';
import { PrismaService } from './frameworks-drivers/database/prisma.service.js';
import { createEmailSender } from './frameworks-drivers/email/create-email-sender.js';
import { InProcessMediatorAdapter } from './frameworks-drivers/mediator/in-process-mediator.adapter.js';
import { LoggerErrorReporterAdapter } from './frameworks-drivers/monitoring/logger-error-reporter.adapter.js';
import { InMemoryQueueAdapter } from './frameworks-drivers/queue/in-memory-queue.adapter.js';

@Module({
  providers: [
    PrismaService,
    { provide: ERROR_REPORTER, useClass: LoggerErrorReporterAdapter },
    { provide: MEDIATOR, useClass: InProcessMediatorAdapter },
    { provide: QUEUE, useClass: InMemoryQueueAdapter },
    {
      provide: EMAIL_SENDER,
      inject: [ConfigService],
      useFactory: createEmailSender,
    },
  ],
  exports: [PrismaService, ERROR_REPORTER, MEDIATOR, QUEUE, EMAIL_SENDER],
})
export class SharedModule {}
