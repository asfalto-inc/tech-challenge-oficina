import { describe, expect, it } from 'vitest';
import { QueueDeliveryFailedError } from '@/shared/frameworks-drivers/queue/errors/queue-delivery-failed.error.js';

describe('QueueDeliveryFailedError', () => {
  it('should keep the exchange and every failure and count them in the message', () => {
    const failures = [new Error('stock broke'), new Error('reports broke')];

    const error = new QueueDeliveryFailedError(
      'work-orders.service-estimate-approved',
      failures,
    );

    expect(error).toBeInstanceOf(AggregateError);
    expect({
      name: error.name,
      message: error.message,
      exchange: error.exchange,
      errors: error.errors,
    }).toStrictEqual({
      name: 'QueueDeliveryFailedError',
      message:
        'Falha ao entregar a mensagem de work-orders.service-estimate-approved: 2 consumidor(es) falharam.',
      exchange: 'work-orders.service-estimate-approved',
      errors: failures,
    });
  });
});
