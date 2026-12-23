import type {
  Mediator,
  MediatorEvents,
} from '@/shared/application/mediator/mediator.interface.js';

type NotifiedEvent<Events extends object> = {
  [E in keyof Events]: { eventName: E; payload: Events[E] };
}[keyof Events];

export class FakeMediator<
  Events extends object = MediatorEvents,
> implements Mediator<Events> {
  notified: NotifiedEvent<Events>[] = [];

  registerHandler(): void {}

  notifyAll<E extends keyof Events & string>(
    eventName: E,
    payload: Events[E],
  ): void {
    this.notified.push({ eventName, payload });
  }
}
