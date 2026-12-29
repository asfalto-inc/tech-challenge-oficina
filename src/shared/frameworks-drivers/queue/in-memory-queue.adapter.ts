import { Injectable } from '@nestjs/common';
import type {
  MessageHandler,
  Queue,
  QueueMessages,
} from '@/shared/application/queue/queue.interface.js';
import { QueueDeliveryFailedError } from './errors/queue-delivery-failed.error.js';

@Injectable()
export class InMemoryQueueAdapter<
  Messages extends object = QueueMessages,
> implements Queue<Messages> {
  private readonly consumersByExchange = new Map<
    string,
    MessageHandler<never>[]
  >();

  async publish<E extends keyof Messages & string>(
    exchange: E,
    message: Messages[E],
  ): Promise<void> {
    const frozenMessage = freezeCopy(message);
    const errors: unknown[] = [];

    for (const handler of this.consumersOf(exchange)) {
      try {
        await handler(frozenMessage);
      } catch (error) {
        errors.push(error);
      }
    }

    if (errors.length > 0) {
      throw new QueueDeliveryFailedError(exchange, errors);
    }
  }

  consume<E extends keyof Messages & string>(
    queue: `${E}:${string}`,
    handler: MessageHandler<Messages[E]>,
  ): Promise<void> {
    const exchange = queue.slice(0, queue.lastIndexOf(':'));
    const consumers = this.consumersByExchange.get(exchange) ?? [];
    consumers.push(handler);
    this.consumersByExchange.set(exchange, consumers);

    return Promise.resolve();
  }

  private consumersOf<E extends keyof Messages & string>(
    exchange: E,
  ): MessageHandler<Messages[E]>[] {
    return (this.consumersByExchange.get(exchange) ?? []) as MessageHandler<
      Messages[E]
    >[];
  }
}

function freezeCopy<P>(message: P): P {
  return deepFreeze(structuredClone(message));
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const nested of Object.values(value)) {
      deepFreeze(nested);
    }

    Object.freeze(value);
  }

  return value;
}
