import { beforeEach, describe, expect, it } from 'vitest';
import { InProcessMediatorAdapter } from '@/shared/frameworks-drivers/mediator/in-process-mediator.adapter.js';
import { FakeErrorReporter } from '../../../../fakes/shared/fake-error-reporter.js';

type TestEvents = {
  'work-orders.service-estimate-approved': { workOrderId: string };
  'customers.customer-registered': { customerId: string };
};

const APPROVED = 'work-orders.service-estimate-approved';
const WORK_ORDER_ID = '0d4c5a52-8f43-4d43-9a3e-6f1f0c3b2a11';
const SERVICE_ESTIMATE_APPROVED = { workOrderId: WORK_ORDER_ID };

let sut: InProcessMediatorAdapter<TestEvents>;
let errorReporter: FakeErrorReporter;

beforeEach(() => {
  errorReporter = new FakeErrorReporter();
  sut = new InProcessMediatorAdapter<TestEvents>(errorReporter);
});

function settle(): Promise<void> {
  return new Promise((resolve) => {
    setImmediate(resolve);
  });
}

describe('InProcessMediatorAdapter', () => {
  it('should call every handler of the event with the payload, in the order they registered', () => {
    const calls: string[] = [];
    sut.registerHandler(APPROVED, ({ workOrderId }) => {
      calls.push(`first:${workOrderId}`);
    });
    sut.registerHandler(APPROVED, ({ workOrderId }) => {
      calls.push(`second:${workOrderId}`);
    });

    sut.notifyAll(APPROVED, SERVICE_ESTIMATE_APPROVED);

    expect(calls).toEqual([
      `first:${WORK_ORDER_ID}`,
      `second:${WORK_ORDER_ID}`,
    ]);
  });

  it('should not call the handlers of other events', () => {
    const calls: string[] = [];
    sut.registerHandler('customers.customer-registered', () => {
      calls.push('customer-registered');
    });

    sut.notifyAll(APPROVED, SERVICE_ESTIMATE_APPROVED);

    expect(calls).toEqual([]);
  });

  it('should do nothing when the event has no handler', () => {
    expect(() => {
      sut.notifyAll(APPROVED, SERVICE_ESTIMATE_APPROVED);
    }).not.toThrow();
    expect(errorReporter.reported).toEqual([]);
  });

  it('should call the next handler without waiting for an async one to finish', async () => {
    const calls: string[] = [];
    sut.registerHandler(APPROVED, async () => {
      await settle();
      calls.push('slow finished');
    });
    sut.registerHandler(APPROVED, () => {
      calls.push('next');
    });

    sut.notifyAll(APPROVED, SERVICE_ESTIMATE_APPROVED);

    expect(calls).toEqual(['next']);

    await settle();

    expect(calls).toEqual(['next', 'slow finished']);
  });

  it('should report a handler that throws, with the event name, and still call the next ones', () => {
    const failure = new Error('handler broke');
    const calls: string[] = [];
    sut.registerHandler(APPROVED, () => {
      throw failure;
    });
    sut.registerHandler(APPROVED, () => {
      calls.push('second');
    });

    sut.notifyAll(APPROVED, SERVICE_ESTIMATE_APPROVED);

    expect(errorReporter.reported).toEqual([
      { error: failure, context: { eventName: APPROVED } },
    ]);
    expect(calls).toEqual(['second']);
  });

  it('should report an async handler that rejects, with the event name, without leaving the rejection unhandled', async () => {
    const failure = new Error('async handler broke');
    sut.registerHandler(APPROVED, () => Promise.reject(failure));

    sut.notifyAll(APPROVED, SERVICE_ESTIMATE_APPROVED);
    await settle();

    expect(errorReporter.reported).toEqual([
      { error: failure, context: { eventName: APPROVED } },
    ]);
  });
});
