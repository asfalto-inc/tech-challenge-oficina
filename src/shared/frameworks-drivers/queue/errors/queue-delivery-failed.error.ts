export class QueueDeliveryFailedError extends AggregateError {
  constructor(
    readonly exchange: string,
    errors: unknown[],
  ) {
    super(
      errors,
      `Falha ao entregar a mensagem de ${exchange}: ${errors.length} consumidor(es) falharam.`,
    );
    this.name = 'QueueDeliveryFailedError';
  }
}
