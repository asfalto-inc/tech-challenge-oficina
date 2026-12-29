import { Inject, Injectable } from '@nestjs/common';
import type {
  EventHandler,
  Mediator,
  MediatorEvents,
} from '@/shared/application/mediator/mediator.interface.js';
import {
  ERROR_REPORTER,
  type ErrorReporter,
} from '@/shared/application/monitoring/error-reporter.interface.js';

@Injectable()
export class InProcessMediatorAdapter<
  Events extends object = MediatorEvents,
> implements Mediator<Events> {
  private readonly handlersByEvent = new Map<
    keyof Events,
    EventHandler<never>[]
  >();

  constructor(
    @Inject(ERROR_REPORTER) private readonly errorReporter: ErrorReporter,
  ) {}

  registerHandler<E extends keyof Events & string>(
    eventName: E,
    handler: EventHandler<Events[E]>,
  ): void {
    const eventHandlers = this.handlersByEvent.get(eventName) ?? [];
    eventHandlers.push(handler);
    this.handlersByEvent.set(eventName, eventHandlers);
  }

  notifyAll<E extends keyof Events & string>(
    eventName: E,
    payload: Events[E],
  ): void {
    const eventHandlers = (this.handlersByEvent.get(eventName) ??
      []) as EventHandler<Events[E]>[];

    for (const handler of eventHandlers) {
      this.notifyHandler(eventName, handler, payload);
    }
  }

  private notifyHandler<P>(
    eventName: string,
    handler: EventHandler<P>,
    payload: P,
  ): void {
    try {
      const result = handler(payload);

      if (result instanceof Promise) {
        result.catch((error: unknown) => {
          this.errorReporter.report(error, { eventName });
        });
      }
    } catch (error) {
      this.errorReporter.report(error, { eventName });
    }
  }
}
