/**
 * Mapa "exchange → mensagem" de toda a aplicação.
 *
 * Fica vazio aqui de propósito: cada módulo acrescenta as mensagens que
 * publica por declaration merging, no arquivo da sua pasta
 * `integration-events/`.
 *
 * @example
 * declare module '@/shared/application/queue/queue.interface.js' {
 *   interface QueueMessages {
 *     'work-orders.service-estimate-approved': {
 *       eventId: string;
 *       workOrderId: string;
 *       workOrderVersion: number;
 *     };
 *   }
 * }
 */
export interface QueueMessages {}

export type MessageHandler<M> = (message: M) => Promise<void>;

export interface Queue<Messages extends object = QueueMessages> {
  publish: <E extends keyof Messages & string>(
    exchange: E,
    message: Messages[E],
  ) => Promise<void>;
  consume: <E extends keyof Messages & string>(
    queue: `${E}:${string}`,
    handler: MessageHandler<Messages[E]>,
  ) => Promise<void>;
}

export const QUEUE = Symbol('QUEUE');
