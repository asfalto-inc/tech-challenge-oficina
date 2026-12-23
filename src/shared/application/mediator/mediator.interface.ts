export type EventHandler<T> = (payload: T) => void | Promise<void>;

/**
 * Mapa "nome do evento → payload" de toda a aplicação.
 *
 * Fica vazio aqui de propósito: cada módulo acrescenta os próprios eventos por
 * declaration merging, no arquivo da sua pasta `integration-events/`. Assim o
 * shared não conhece nenhum módulo e o compilador continua checando o nome e o
 * payload de cada evento.
 *
 * @example
 * declare module '@/shared/application/mediator/mediator.interface.js' {
 *   interface MediatorEvents {
 *     'work-orders.service-estimate-approved': { workOrderId: string };
 *   }
 * }
 */
export interface MediatorEvents {}

export interface Mediator<Events extends object = MediatorEvents> {
  registerHandler: <E extends keyof Events & string>(
    eventName: E,
    handler: EventHandler<Events[E]>,
  ) => void;
  notifyAll: <E extends keyof Events & string>(
    eventName: E,
    payload: Events[E],
  ) => void;
}

export const MEDIATOR = Symbol('MEDIATOR');
