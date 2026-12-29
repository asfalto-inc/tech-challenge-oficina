import { beforeEach, describe, expect, it } from 'vitest';
import { QueueDeliveryFailedError } from '@/shared/frameworks-drivers/queue/errors/queue-delivery-failed.error.js';
import { InMemoryQueueAdapter } from '@/shared/frameworks-drivers/queue/in-memory-queue.adapter.js';

type ServiceEstimateApproved = {
  eventId: string;
  workOrderId: string;
  workOrderVersion: number;
  supplies: { supplyId: string; quantity: number }[];
};

type TestMessages = {
  'work-orders.service-estimate-approved': ServiceEstimateApproved;
  'work-orders.service-estimate-approved.v2': { eventId: string };
  'customers.customer-registered': { customerId: string };
  'customers.customer-updated': { customerId: string; phone: string | null };
};

const APPROVED = 'work-orders.service-estimate-approved';

let sut: InMemoryQueueAdapter<TestMessages>;

beforeEach(() => {
  sut = new InMemoryQueueAdapter<TestMessages>();
});

function serviceEstimateApproved(): ServiceEstimateApproved {
  return {
    eventId: '6f1f0c3b-2a11-4d43-9a3e-0d4c5a528f43',
    workOrderId: '0d4c5a52-8f43-4d43-9a3e-6f1f0c3b2a11',
    workOrderVersion: 4,
    supplies: [{ supplyId: 'brake-pad', quantity: 2 }],
  };
}

function settle(): Promise<void> {
  return new Promise((resolve) => {
    setImmediate(resolve);
  });
}

describe('InMemoryQueueAdapter', () => {
  it('should deliver the message to every queue of the exchange, waiting for each one, in the order they started consuming', async () => {
    const calls: string[] = [];
    await sut.consume(`${APPROVED}:stock`, async ({ workOrderVersion }) => {
      await settle();
      calls.push(`stock:${workOrderVersion}`);
    });
    await sut.consume(`${APPROVED}:notifications`, ({ workOrderVersion }) => {
      calls.push(`notifications:${workOrderVersion}`);

      return Promise.resolve();
    });

    await sut.publish(APPROVED, serviceEstimateApproved());

    expect(calls).toEqual(['stock:4', 'notifications:4']);
  });

  it('should not deliver to queues of other exchanges, even when one exchange name starts with the other', async () => {
    const calls: string[] = [];
    await sut.consume(`${APPROVED}.v2:stock`, () => {
      calls.push('v2');

      return Promise.resolve();
    });
    await sut.consume('customers.customer-registered:identity', () => {
      calls.push('customer-registered');

      return Promise.resolve();
    });

    await sut.publish(APPROVED, serviceEstimateApproved());

    expect(calls).toEqual([]);
  });

  it('should resolve when the exchange has no queue', async () => {
    const publishing = sut.publish(APPROVED, serviceEstimateApproved());

    await expect(publishing).resolves.toBeUndefined();
  });

  it('should deliver to every queue and reject with QueueDeliveryFailedError listing each failure', async () => {
    const stockFailure = new Error('stock broke');
    const notificationsFailure = new Error('notifications broke');
    const calls: string[] = [];
    await sut.consume(`${APPROVED}:stock`, () => Promise.reject(stockFailure));
    await sut.consume(`${APPROVED}:notifications`, () => {
      throw notificationsFailure;
    });
    await sut.consume(`${APPROVED}:reports`, () => {
      calls.push('reports');

      return Promise.resolve();
    });

    const publishing = sut.publish(APPROVED, serviceEstimateApproved());

    await expect(publishing).rejects.toThrow(QueueDeliveryFailedError);
    await expect(publishing).rejects.toMatchObject({
      exchange: APPROVED,
      errors: [stockFailure, notificationsFailure],
    });
    expect(calls).toEqual(['reports']);
  });

  it('should not let a consumer change the message the next consumers receive', async () => {
    const received: unknown[] = [];
    await sut.consume(`${APPROVED}:stock`, (message) => {
      const writable = message as { supplies: { quantity: number }[] };
      writable.supplies[0]!.quantity = 99;

      return Promise.resolve();
    });
    await sut.consume(`${APPROVED}:reports`, (message) => {
      received.push(message);

      return Promise.resolve();
    });

    await expect(
      sut.publish(APPROVED, serviceEstimateApproved()),
    ).rejects.toMatchObject({ errors: [expect.any(TypeError)] });

    expect(received).toEqual([serviceEstimateApproved()]);
  });

  it('should deliver a message that has null fields', async () => {
    const received: unknown[] = [];
    await sut.consume('customers.customer-updated:notifications', (message) => {
      received.push(message);

      return Promise.resolve();
    });

    await sut.publish('customers.customer-updated', {
      customerId: 'customer-1',
      phone: null,
    });

    expect(received).toEqual([{ customerId: 'customer-1', phone: null }]);
  });

  it('should leave the object of whoever published untouched and changeable', async () => {
    const message = serviceEstimateApproved();
    await sut.consume(`${APPROVED}:stock`, () => Promise.resolve());

    await sut.publish(APPROVED, message);

    expect(Object.isFrozen(message)).toBe(false);
    expect(Object.isFrozen(message.supplies[0])).toBe(false);
  });
});
