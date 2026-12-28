import type {
  MessageHandler,
  Queue,
  QueueMessages,
} from '@/shared/application/queue/queue.interface.js';

type PublishedMessage<Messages extends object> = {
  [E in keyof Messages]: { exchange: E; message: Messages[E] };
}[keyof Messages];

export class FakeQueue<
  Messages extends object = QueueMessages,
> implements Queue<Messages> {
  published: PublishedMessage<Messages>[] = [];
  consumedQueues: string[] = [];
  private failure: Error | null = null;

  failNextPublish(error: Error): void {
    this.failure = error;
  }

  publish<E extends keyof Messages & string>(
    exchange: E,
    message: Messages[E],
  ): Promise<void> {
    if (this.failure) {
      const failure = this.failure;
      this.failure = null;

      return Promise.reject(failure);
    }

    this.published.push({ exchange, message: structuredClone(message) });

    return Promise.resolve();
  }

  consume<E extends keyof Messages & string>(
    queue: `${E}:${string}`,
    _handler: MessageHandler<Messages[E]>,
  ): Promise<void> {
    this.consumedQueues.push(queue);

    return Promise.resolve();
  }
}
