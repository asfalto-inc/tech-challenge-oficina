# Comunicação entre módulos

Guia de como um módulo conversa com outro neste monólito modular: quando chamar a interface pública, quando publicar um evento e como publicar sem perder nem duplicar efeitos. Siga este guia ao criar ou alterar um evento, um consumidor, um outbox, um inbox ou qualquer chamada entre módulos.

A decisão de arquitetura está na página [C4 - Componentes](https://architeturefiap.atlassian.net/wiki/spaces/TC/pages/360449/C4+-+Componentes) do Confluence: o módulo que publica grava o evento no outbox do próprio schema, na mesma transação da mudança; a entrega é **pelo menos uma vez**; o consumidor é **idempotente**. Quem consome guarda a mensagem no **inbox** do próprio schema antes de processar, como no [modular-monolith-with-ddd](https://github.com/kgrzybek/modular-monolith-with-ddd).

O resto do desenho é o mesmo do lusiana-estoque: o **Mediator** só acorda quem processa o outbox ou o inbox, e a **Queue** é quem entrega a mensagem. A diferença é que lá a Queue é o RabbitMQ (o consumidor é outro serviço), e aqui é uma Queue em memória (os consumidores são módulos do mesmo processo).

> [!NOTE]
> **O que já existe e o que falta.** O Mediator e a Queue em memória estão prontos em `src/shared`. O outbox, o relay e o inbox **ainda não foram implementados**: eles entram com o primeiro módulo que publicar um evento. Os trechos de código das seções 4 a 6 são o padrão a seguir, não código que já existe.

## Sumário

- [1. Evento ou interface pública?](#1-evento-ou-interface-pública)
- [2. As peças](#2-as-peças)
- [3. O fluxo](#3-o-fluxo)
- [4. Publicando um evento](#4-publicando-um-evento)
- [5. O relay do outbox](#5-o-relay-do-outbox)
- [6. Consumindo um evento](#6-consumindo-um-evento)
- [7. Cenários de falha](#7-cenários-de-falha)
- [8. Regras](#8-regras)
- [9. Testes obrigatórios](#9-testes-obrigatórios)
- [10. Trocando a Queue por um broker](#10-trocando-a-queue-por-um-broker)
- [Referências](#referências)

## 1. Evento ou interface pública?

A pergunta é: **quem chama precisa da resposta para continuar?**

| Situação                                                       | Mecanismo                                                     | Exemplo do C4                              |
| -------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------ |
| Precisa de dados de outro módulo para seguir                   | **Interface pública** do módulo, chamada síncrona com `await` | WorkOrders consulta `Customer` e `Service` |
| Precisa saber na hora se a operação de outro módulo deu certo  | **Interface pública**, chamada síncrona                       | WorkOrders reserva `Supply` no Stock       |
| Só avisa que algo aconteceu; outros módulos reagem se quiserem | **Evento**, via outbox                                        | `ServiceEstimateApproved` → Stock dá baixa |

Evento é recado num grupo: quem publica não espera resposta, não sabe quem escuta e pode ter zero ou vários consumidores. Se você precisa ouvir a resposta, é uma chamada pela interface pública.

Nunca leia o schema de outro módulo nem importe repositórios, entidades ou casos de uso dele. Dados de outro módulo chegam pela interface pública ou dentro da mensagem de um evento.

## 2. As peças

| Peça                     | O que faz                                                                                                                                                          | Onde fica                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| **Outbox**               | Tabela no schema do módulo que publica. O evento é gravado nela na mesma transação da mudança: é a garantia de que ele não se perde                                | `prisma/schema/<módulo>.prisma`, schema do módulo                                                            |
| **Mediator**             | `notifyAll`: avisa, depois de gravar, que há linha nova. **Só o relay e o processador do inbox do próprio módulo escutam**, e acordam. Não espera nem garante nada | Porta em `src/shared/application/mediator/`, implementação em `src/shared/frameworks-drivers/mediator/`      |
| **Relay**                | Lê o outbox, entrega pela Queue e só marca a linha como processada depois que todos os consumidores gravaram a mensagem no inbox                                   | `src/modules/<módulo>/frameworks-drivers/outbox/`                                                            |
| **Queue**                | `publish`: entrega a mensagem a todos os consumidores da exchange e **espera cada um**. Se algum falhar, rejeita. `consume`: inscreve um consumidor                | Porta em `src/shared/application/queue/`, implementação em memória em `src/shared/frameworks-drivers/queue/` |
| **Consumidor**           | Inscrito na Queue. Só grava a mensagem no inbox e avisa pelo Mediator                                                                                              | `src/modules/<módulo>/frameworks-drivers/subscribers/`                                                       |
| **Inbox**                | Tabela no schema do módulo que consome. O `eventId` é a chave primária: a mesma mensagem não entra duas vezes                                                      | `prisma/schema/<módulo>.prisma`, schema do módulo                                                            |
| **Processador do inbox** | Lê o inbox, chama o caso de uso idempotente e só marca a linha como processada depois que ele termina. Se falhar, só este módulo tenta de novo                     | `src/modules/<módulo>/frameworks-drivers/inbox/` (processador) e `application/use-cases/` (caso de uso)      |
| **Contratos**            | Nome e conteúdo do aviso (`MediatorEvents`) e da mensagem (`QueueMessages`) de cada evento                                                                         | `src/modules/<módulo>/integration-events/`                                                                   |

Comparando com o lusiana-estoque:

| lusiana-estoque                                                                | Aqui                                                                                                    |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| O repositório grava o `search_index_outbox` na transação                       | O repositório grava o `outbox_messages` do módulo na transação                                          |
| O caso de uso chama `mediator.notifyAll('categoryCreated', { categoryId })`    | O caso de uso chama `mediator.notifyAll('work-orders.service-estimate-approved', { workOrderId })`      |
| O `SearchIndexOutboxScheduler` escuta o Mediator e tem `@Interval`             | O relay escuta o Mediator e tem `@Interval`                                                             |
| O processador faz `await queue.publish('catalogChanged', message)` no RabbitMQ | O relay faz `await queue.publish('work-orders.service-estimate-approved', message)` na Queue em memória |
| Apaga as linhas só depois do `publish`                                         | Marca as linhas como processadas só depois do `publish`                                                 |
| O lusiana-search consome a fila `catalogChanged.search`                        | O Stock consome a fila `work-orders.service-estimate-approved:stock` e grava no inbox dele              |

## 3. O fluxo

Exemplo do C4: o cliente aprova o orçamento no WorkOrders, e o Stock dá baixa nas peças reservadas.

```
[WorkOrders] ApproveServiceEstimateUseCase
   └─ save(): atualiza a WorkOrder (versão 3 → 4) + grava o evento no outbox, numa transação
   └─ mediator.notifyAll('work-orders.service-estimate-approved', { workOrderId })
        └─ quem escuta: só o relay do WorkOrders, que acorda

[WorkOrders] OutboxRelay (acordado pelo Mediator, ou a cada 5 s pelo @Interval)
   └─ lê as linhas pendentes do outbox
   └─ await queue.publish('work-orders.service-estimate-approved', mensagem)
        └─ deu certo: marca a linha como processada | falhou: continua pendente e tenta de novo

[Stock] consumidor da fila 'work-orders.service-estimate-approved:stock'
   └─ grava a mensagem no inbox do Stock (mensagem repetida é ignorada pelo eventId)
   └─ mediator.notifyAll('stock.inbox-message-received', { eventId })
        └─ quem escuta: só o processador do inbox do Stock, que acorda

[Stock] InboxProcessor (acordado pelo Mediator, ou a cada 5 s pelo @Interval)
   └─ lê as linhas pendentes do inbox
   └─ ConfirmReservationUseCase (idempotente)
        └─ versão do evento ≤ última versão aplicada? ignora (repetido ou atrasado)
        └─ reserva não está RESERVED? ignora (já baixada ou liberada)
        └─ senão: dá baixa e guarda a versão aplicada, numa transação
   └─ deu certo: marca a linha como processada | falhou: continua pendente e tenta de novo
```

Cada proteção cuida de uma coisa:

- o **outbox** garante que o evento não se perde em quem publica;
- o **relay que espera o `queue.publish`** garante que ele é reentregue até todos os consumidores gravarem no inbox;
- o **inbox** garante que a mensagem não se perde em quem consome, descarta a repetida e deixa cada módulo tentar de novo sozinho, sem reentregar aos outros;
- a **versão do agregado e o update condicional** garantem que processar de novo não causa efeito duplicado;
- o **Mediator** só adianta a entrega e o processamento. Se o aviso se perder, o `@Interval` faz do mesmo jeito.

## 4. Publicando um evento

### 4.1 Declare os contratos

Cada módulo acrescenta, por declaration merging, o **aviso** (Mediator) e a **mensagem** (Queue) de cada evento que publica. A partir daí, o compilador recusa nome de evento que não existe e conteúdo com campo errado.

```ts
// src/modules/work-orders/integration-events/work-orders.events.ts
declare module '@/shared/application/mediator/mediator.interface.js' {
  interface MediatorEvents {
    // o aviso que acorda o relay: só o id, como no lusiana
    'work-orders.service-estimate-approved': { workOrderId: string };
  }
}

declare module '@/shared/application/queue/queue.interface.js' {
  interface QueueMessages {
    // a mensagem que os outros módulos recebem
    'work-orders.service-estimate-approved': {
      eventId: string; // id da linha do outbox
      occurredOn: string; // ISO 8601
      workOrderId: string;
      workOrderVersion: number; // versão da WorkOrder depois da mudança
      reservationId: string;
    };
  }
}

export {};
```

Convenções:

- **Nome do evento** no formato `<módulo>.<fato-no-passado>`, em kebab-case: `work-orders.service-estimate-approved`. É o mesmo nome no Mediator e na Queue.
- **Nome da fila de um consumidor** no formato `<exchange>:<consumidor>`: `work-orders.service-estimate-approved:stock`. Os dois-pontos separam a exchange do consumidor, porque o nome da exchange já tem ponto.
- **A mensagem da Queue** leva só valores simples (string, number, boolean), porque é gravada em JSON no outbox e no inbox. Sempre com `eventId`, `occurredOn`, o id do agregado e a **versão do agregado**, que é o que permite ao consumidor descartar duplicatas e eventos atrasados. Traga o que o consumidor precisa, já que ele não pode ler o seu schema.
- **O aviso do Mediator** leva só o id do agregado. Ele não é a entrega; só acorda o relay.

### 4.2 Crie a tabela de outbox no schema do módulo

```prisma
model WorkOrdersOutboxMessage {
  id          String    @id @db.Uuid
  type        String
  payload     Json
  occurredOn  DateTime  @map("occurred_on") @db.Timestamptz(3)
  processedAt DateTime? @map("processed_at") @db.Timestamptz(3)
  attempts    Int       @default(0)
  lastError   String?   @map("last_error")

  @@index([processedAt, occurredOn])
  @@map("outbox_messages")
  @@schema("work_orders")
}
```

O nome do model leva o do módulo (`WorkOrdersOutboxMessage`) porque o Prisma não aceita dois models com o mesmo nome, nem em schemas diferentes. A tabela pode se chamar `outbox_messages` em todos.

### 4.3 O agregado incrementa a versão e guarda os eventos pendentes

```ts
// src/modules/work-orders/domain/work-order.entity.ts
export class WorkOrder {
  private pendingEvents: OutboxEvent[] = [];

  approveServiceEstimate(): void {
    if (this.status !== 'AWAITING_APPROVAL') {
      throw new ServiceEstimateNotAwaitingApprovalError(this.id);
    }

    this.status = 'APPROVED';
    this.version += 1;
    this.pendingEvents.push({
      type: 'work-orders.service-estimate-approved',
      payload: {
        workOrderId: this.id,
        workOrderVersion: this.version,
        reservationId: this.reservationId,
      },
    });
  }

  pullPendingEvents(): OutboxEvent[] {
    const events = this.pendingEvents;
    this.pendingEvents = [];

    return events;
  }
}
```

### 4.4 O repositório grava o agregado e o outbox na mesma transação

É aqui que o outbox fecha o buraco da escrita dupla: ou entram as duas coisas, ou nenhuma.

```ts
// src/modules/work-orders/frameworks-drivers/database/prisma-work-order.repository.ts
async save(workOrder: WorkOrder): Promise<void> {
  const events = workOrder.pullPendingEvents();

  await this.prisma.db.transaction(async (tx) => {
    // Trava otimista: só grava se ninguém mudou a OS desde a leitura
    const updated = await tx.orm.work_orders.WorkOrder.where({
      id: workOrder.id,
      version: workOrder.version - 1,
    }).updateAndCount({
      status: workOrder.status,
      version: workOrder.version,
    });

    if (updated === 0) {
      throw new WorkOrderConcurrencyError(workOrder.id);
    }

    await tx.orm.work_orders.WorkOrdersOutboxMessage.createAll(
      events.map((event) => ({
        id: randomUUID(),
        type: event.type,
        payload: event.payload,
        occurredOn: new Date(),
      })),
    );
  });
}
```

### 4.5 O caso de uso salva e avisa pelo Mediator

```ts
// src/modules/work-orders/application/use-cases/approve-service-estimate.use-case.ts
async execute(workOrderId: string): Promise<void> {
  const workOrder = await this.workOrders.findById(workOrderId);

  workOrder.approveServiceEstimate();
  await this.workOrders.save(workOrder);

  this.mediator.notifyAll('work-orders.service-estimate-approved', {
    workOrderId,
  });
}
```

É o mesmo que o `CreateCategoryUseCase` do lusiana faz com `notifyAll('categoryCreated', ...)`. O caso de uso não grava o outbox (é o repositório) nem entrega o evento (é o relay); ele só avisa que aconteceu, para o relay entregar na hora em vez de esperar o próximo ciclo.

- **O aviso vem depois do `save`**, que só retorna depois do commit. Assim o relay acordado já encontra a linha no outbox.
- Se o aviso se perder ou alguém esquecer de chamá-lo, o evento **não se perde**: o `@Interval` do relay pega a linha em até 5 segundos.

## 5. O relay do outbox

Faz o papel do `SearchIndexOutboxScheduler` + `SearchIndexOutboxProcessor` do lusiana.

```ts
// src/modules/work-orders/frameworks-drivers/outbox/outbox-relay.ts
type OutboxMessage = Scalars<Models.work_orders_WorkOrdersOutboxMessage>;

@Injectable()
export class OutboxRelay implements OnApplicationBootstrap {
  private isProcessing = false;
  private runAgain = false;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(MEDIATOR) private readonly mediator: Mediator,
    @Inject(QUEUE) private readonly queue: Queue,
    @Inject(ERROR_REPORTER) private readonly errorReporter: ErrorReporter,
  ) {}

  onApplicationBootstrap(): void {
    // Um registerHandler por evento que o módulo publica
    this.mediator.registerHandler('work-orders.service-estimate-approved', () =>
      this.processPending(),
    );
    this.mediator.registerHandler('work-orders.service-estimate-rejected', () =>
      this.processPending(),
    );
  }

  @Interval('work-orders-outbox', 5_000)
  async processPending(): Promise<void> {
    if (this.isProcessing) {
      this.runAgain = true;

      return;
    }

    this.isProcessing = true;

    try {
      const messages = await this.outbox
        .where({ processedAt: null })
        .where((message) => message.attempts.lt(MAX_ATTEMPTS))
        .orderBy((message) => message.occurredOn.asc())
        .limit(BATCH_SIZE)
        .all();

      for (const message of messages) {
        await this.deliver(message);
      }
    } catch (error) {
      this.errorReporter.report(error, { relay: 'work-orders' });
    } finally {
      this.isProcessing = false;

      if (this.runAgain) {
        this.runAgain = false;
        await this.processPending();
      }
    }
  }

  private get outbox() {
    return this.prisma.db.orm.work_orders.WorkOrdersOutboxMessage;
  }

  private async deliver(message: OutboxMessage): Promise<void> {
    try {
      await this.queue.publish(message.type, {
        ...message.payload,
        eventId: message.id,
        occurredOn: message.occurredOn.toISOString(),
      });

      await this.outbox
        .where({ id: message.id })
        .updateFirst({ processedAt: new Date() });
    } catch (error) {
      // Continua pendente e será entregue de novo. Depois de MAX_ATTEMPTS,
      // para de tentar e fica para análise (faz o papel de uma DLQ).
      await this.outbox
        .where({ id: message.id })
        .updateFirst((row, { fns }) => ({
          attempts: fns.add(row.attempts, 1),
          lastError: error instanceof Error ? error.message : String(error),
        }));
    }
  }
}
```

- O `type` e o `payload` vêm do banco sem tipo. Antes de publicar, valide com o schema Zod da mensagem para chegar ao tipo de `QueueMessages`.
- O `isProcessing` impede duas rodadas ao mesmo tempo na mesma instância; o `runAgain` garante que um aviso que chegou no meio de uma rodada não se perde.
- O tipo `Models` vem do `contract.d.ts` gerado, e o `Scalars`, de `@prisma/orm-postgres/components/runtime`.
- Com mais de uma instância da API, leia dentro de uma transação com `.forUpdate({ skipLocked: true })`, para duas instâncias não pegarem a mesma linha. O inbox continua descartando a repetida, mas evita trabalho à toa. O mesmo vale para o processador do inbox.

## 6. Consumindo um evento

O consumidor não executa a regra na hora: ele grava a mensagem no inbox do módulo, e o processador do inbox chama o caso de uso. Assim, se a regra falhar, só este módulo tenta de novo. O outbox de quem publicou não fica preso, e os outros consumidores não recebem a mensagem outra vez.

### 6.1 Crie a tabela de inbox no schema do módulo

```prisma
model StockInboxMessage {
  id          String    @id @db.Uuid // o eventId da mensagem
  type        String
  payload     Json
  occurredOn  DateTime  @map("occurred_on") @db.Timestamptz(3)
  processedAt DateTime? @map("processed_at") @db.Timestamptz(3)
  attempts    Int       @default(0)
  lastError   String?   @map("last_error")

  @@index([processedAt, occurredOn])
  @@map("inbox_messages")
  @@schema("stock")
}
```

São as mesmas colunas do outbox. O que muda é o `id`: aqui ele é o `eventId` da mensagem, então a mesma mensagem não entra duas vezes.

### 6.2 O consumidor grava no inbox e avisa

```ts
// src/modules/stock/integration-events/stock.events.ts
declare module '@/shared/application/mediator/mediator.interface.js' {
  interface MediatorEvents {
    // o aviso que acorda o processador do inbox
    'stock.inbox-message-received': { eventId: string };
  }
}

export {};
```

```ts
// src/modules/stock/frameworks-drivers/subscribers/stock-events.subscriber.ts
@Injectable()
export class StockEventsSubscriber implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(QUEUE) private readonly queue: Queue,
    @Inject(MEDIATOR) private readonly mediator: Mediator,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.queue.consume(
      'work-orders.service-estimate-approved:stock',
      (message) =>
        this.receive('work-orders.service-estimate-approved', message),
    );
  }

  private async receive(
    type: string,
    message: { eventId: string; occurredOn: string },
  ): Promise<void> {
    await this.prisma.db.orm.stock.StockInboxMessage.createAll(
      [
        {
          id: message.eventId,
          type,
          payload: message,
          occurredOn: new Date(message.occurredOn),
        },
      ],
      // Mensagem repetida não é erro: a linha que já existe é ignorada
      { onConflict: 'skip', conflictOn: ['id'] },
    );

    this.mediator.notifyAll('stock.inbox-message-received', {
      eventId: message.eventId,
    });
  }
}
```

O módulo precisa importar o `SharedModule` para receber a `QUEUE` e o `MEDIATOR`. O Nest cria uma instância só, então todos os módulos usam a mesma Queue. Cada módulo consumidor usa um nome de fila próprio (`:stock`, `:authenticate`), como uma fila por consumidor no RabbitMQ.

### 6.3 O processador do inbox chama o caso de uso

```ts
// src/modules/stock/frameworks-drivers/inbox/inbox-processor.ts
type InboxMessage = Scalars<Models.stock_StockInboxMessage>;

@Injectable()
export class InboxProcessor implements OnApplicationBootstrap {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(MEDIATOR) private readonly mediator: Mediator,
    @Inject(ERROR_REPORTER) private readonly errorReporter: ErrorReporter,
    private readonly confirmReservation: ConfirmReservationUseCase,
    private readonly releaseReservation: ReleaseReservationUseCase,
  ) {}

  onApplicationBootstrap(): void {
    this.mediator.registerHandler('stock.inbox-message-received', () =>
      this.processPending(),
    );
  }

  // processPending: igual ao do OutboxRelay (seção 5), com
  // @Interval('stock-inbox', 5_000) e process(message) no lugar de deliver(message)

  private get inbox() {
    return this.prisma.db.orm.stock.StockInboxMessage;
  }

  private async process(message: InboxMessage): Promise<void> {
    try {
      await this.handle(message);

      await this.inbox
        .where({ id: message.id })
        .updateFirst({ processedAt: new Date() });
    } catch (error) {
      // Continua pendente, e só este módulo tenta de novo. Depois de
      // MAX_ATTEMPTS, para de tentar e fica para análise.
      await this.inbox
        .where({ id: message.id })
        .updateFirst((row, { fns }) => ({
          attempts: fns.add(row.attempts, 1),
          lastError: error instanceof Error ? error.message : String(error),
        }));
    }
  }

  private async handle({ type, payload }: InboxMessage): Promise<void> {
    switch (type) {
      case 'work-orders.service-estimate-approved':
        await this.confirmReservation.execute(payload);
        break;
      case 'work-orders.service-estimate-rejected':
        await this.releaseReservation.execute(payload);
        break;
      default:
        throw new Error(`O inbox do Stock não trata o evento ${type}.`);
    }
  }
}
```

- O `type` e o `payload` vêm do banco sem tipo. Antes de chamar o caso de uso, valide com o schema Zod da mensagem, como no relay.
- **O inbox não dispensa a idempotência.** Ele descarta a mensagem repetida, mas o processador ainda pode rodar a mesma linha duas vezes, se a API cair depois da baixa e antes de marcar a linha. A ordem também não é garantida: uma mensagem que falhou pode ser processada depois de outra mais nova. As seções 6.4 a 6.6 cuidam disso.

### 6.4 O agregado do consumidor guarda a última versão aplicada

Regra do C4: ignora versão do agregado menor ou igual à já aplicada e só dá baixa se a `StockReservation` ainda estiver `RESERVED`.

```ts
// src/modules/stock/domain/stock-reservation.entity.ts
export class StockReservation {
  /** Devolve false quando o evento já foi aplicado ou não vale mais. */
  confirm(workOrderVersion: number): boolean {
    if (workOrderVersion <= this.lastAppliedWorkOrderVersion) {
      return false; // duplicata ou evento atrasado
    }

    if (this.status !== 'RESERVED') {
      return false; // já baixada ou liberada
    }

    this.status = 'CONSUMED';
    this.lastAppliedWorkOrderVersion = workOrderVersion;

    return true;
  }
}
```

### 6.5 O caso de uso trata "já aplicado" como sucesso

```ts
// src/modules/stock/application/use-cases/confirm-reservation.use-case.ts
async execute(message: ServiceEstimateApproved): Promise<void> {
  const reservation = await this.reservations.findById(message.reservationId);

  const applied = reservation.confirm(message.workOrderVersion);

  if (!applied) {
    return; // não é erro: o processador pode marcar a linha como processada
  }

  await this.reservations.saveConsumed(reservation);
}
```

Evento duplicado ou atrasado **não** é erro. Se o caso de uso lançasse, o processador tentaria até `MAX_ATTEMPTS`, e a linha ficaria parada como falha.

### 6.6 O repositório usa update condicional

A checagem em memória não basta quando duas instâncias da API processam a mesma linha ao mesmo tempo: as duas passariam. O update com condição garante que só uma dá baixa.

```ts
// src/modules/stock/frameworks-drivers/database/prisma-stock-reservation.repository.ts
async saveConsumed(reservation: StockReservation): Promise<void> {
  await this.prisma.db.transaction(async (tx) => {
    const updated = await tx.orm.stock.StockReservation.where({
      id: reservation.id,
      status: 'RESERVED',
    })
      .where((row) =>
        row.lastAppliedWorkOrderVersion.lt(
          reservation.lastAppliedWorkOrderVersion,
        ),
      )
      .updateAndCount({
        status: 'CONSUMED',
        lastAppliedWorkOrderVersion: reservation.lastAppliedWorkOrderVersion,
      });

    if (updated === 0) {
      return; // outra instância chegou antes: não dá baixa de novo
    }

    await tx.orm.stock.Supply.where({ id: reservation.supplyId }).updateFirst(
      (supply, { fns }) => ({
        quantity: fns.subtract(supply.quantity, reservation.quantity),
      }),
    );
  });
}
```

O mesmo padrão vale para `work-orders.service-estimate-rejected`, que libera a reserva em vez de dar baixa.

## 7. Cenários de falha

| Cenário                                                          | O que acontece                                                                                                                                | Resultado                |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Caminho feliz                                                    | O relay publica, o Stock grava no inbox e o relay marca a linha do outbox. O processador dá baixa, guarda a versão 4 e marca a linha do inbox | Baixa uma vez            |
| O aviso do Mediator se perde                                     | Ninguém acorda o relay (ou o processador) na hora; o `@Interval` pega a linha em até 5 s                                                      | Só atrasa                |
| A API cai entre o `save` e o relay                               | A linha está no outbox. Na volta, o relay entrega                                                                                             | Nada se perde            |
| A API cai entre gravar no inbox e processar                      | A linha está no inbox. Na volta, o processador executa                                                                                        | Nada se perde            |
| O Stock não consegue gravar no inbox (banco fora)                | O `queue.publish` rejeita; a linha do outbox continua pendente com `attempts + 1`. Na reentrega, quem já gravou ignora                        | Reentregue depois        |
| A regra do Stock falha (erro de código)                          | A linha do inbox continua pendente com `attempts + 1`. Os outros consumidores não recebem de novo                                             | Só o Stock tenta de novo |
| O Stock grava no inbox, mas a API cai antes de marcar o outbox   | Na volta, o relay entrega de novo. O inbox já tem o `eventId` e ignora                                                                        | Sem linha repetida       |
| O Stock dá baixa, mas a API cai antes de marcar a linha do inbox | Na volta, o processador executa de novo com versão 4. O Stock vê 4 ≤ 4 e ignora                                                               | Sem baixa dupla          |
| Duas instâncias processam a mesma linha ao mesmo tempo           | As duas passam na checagem em memória, mas só um update acha a reserva em `RESERVED`                                                          | Sem baixa dupla          |
| Evento antigo é processado depois de um mais novo                | Versão menor ou igual à aplicada: ignorado                                                                                                    | A ordem não importa      |
| O evento falha `MAX_ATTEMPTS` vezes                              | O relay (ou o processador) para de tentar; a linha fica com `attempts` e `lastError` para análise                                             | Investigar e reprocessar |

## 8. Regras

**Fazer:**

- Todo evento entre módulos passa pelo outbox do módulo que publica, gravado na mesma transação da mudança.
- A mensagem da Queue leva `eventId`, `occurredOn`, o id e a versão do agregado.
- O consumidor só grava a mensagem no inbox, com o `eventId` como chave primária, e avisa pelo Mediator.
- Quem chama o caso de uso é o processador do inbox; a regra fica no caso de uso e no agregado.
- Todo caso de uso chamado pelo inbox é idempotente: checa a versão, checa o estado e grava com update condicional.
- Duplicata e evento atrasado retornam sem erro.
- Injete pelas portas: `@Inject(MEDIATOR) private readonly mediator: Mediator` e `@Inject(QUEUE) private readonly queue: Queue`.

**Não fazer:**

- Caso de uso chamar `queue.publish`. Só o relay publica na Queue; o caso de uso só avisa pelo Mediator.
- Outro módulo escutar o Mediator para reagir a um evento. O Mediator só acorda o relay e o processador do inbox do próprio módulo; os outros módulos consomem pela Queue.
- Executar a regra dentro do handler da Queue. Se ela falhar, o relay reentrega a mensagem a todos os consumidores.
- Chamar `notifyAll` dentro de uma transação ou antes do `save`: o relay acordaria antes do commit e não acharia a linha.
- Ler o schema de outro módulo ou importar classes de outro módulo.
- Usar evento quando quem chama precisa da resposta. Para isso existe a interface pública.
- Colocar `Date`, `Decimal` ou instâncias de classe na mensagem: ela vira JSON no outbox e no inbox.

## 9. Testes obrigatórios

Nos testes unitários, use os fakes de `src/__test__/fakes/shared/`:

- `FakeMediator`: guarda em `notified` o que foi notificado. Para o teste do caso de uso.
- `FakeQueue`: guarda em `published` o que foi publicado e em `consumedQueues` as filas inscritas. `failNextPublish(error)` faz o próximo `publish` rejeitar, para o teste do relay. É o mesmo fake do lusiana.

| Peça                    | O que testar                                                                                                                         | Tipo       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| Agregado que publica    | A mudança incrementa a versão e gera o evento com a versão nova                                                                      | Unitário   |
| Repositório que publica | Agregado e linha do outbox são gravados juntos; quando a trava otimista falha, nenhum dos dois é gravado                             | Integração |
| Caso de uso que publica | Depois do `save`, notifica o evento pelo Mediator                                                                                    | Unitário   |
| Relay                   | Marca a linha só quando o `queue.publish` resolve; quando rejeita, mantém pendente com `attempts + 1`; para depois de `MAX_ATTEMPTS` | Unitário   |
| Consumidor da Queue     | Grava a mensagem no inbox e notifica pelo Mediator; a mesma mensagem entregue duas vezes gera uma linha só                           | Integração |
| Processador do inbox    | Marca a linha só quando o caso de uso termina; quando ele falha, mantém pendente com `attempts + 1`; para depois de `MAX_ATTEMPTS`   | Integração |
| Agregado consumidor     | Ignora versão igual, ignora versão menor, ignora estado diferente de `RESERVED`, aplica quando tudo vale                             | Unitário   |
| Repositório consumidor  | O mesmo evento entregue duas vezes dá baixa uma vez só                                                                               | Integração |

## 10. Trocando a Queue por um broker

Os módulos dependem só da porta `Queue`. Para trocar a Queue em memória por RabbitMQ ou SQS, cria-se um adaptador novo (como o `RabbitMQAdapter` do lusiana) e troca-se o provider `QUEUE` no `SharedModule`. Casos de uso, relay, consumidores e inbox não mudam.

| Queue em memória                                 | RabbitMQ                                         | SQS                         |
| ------------------------------------------------ | ------------------------------------------------ | --------------------------- |
| Exchange `work-orders.service-estimate-approved` | Exchange `work-orders.service-estimate-approved` | Tópico SNS                  |
| Fila `...:stock`                                 | Fila `...:stock` ligada à exchange               | Fila SQS inscrita no tópico |

Uma diferença de comportamento a conhecer: na Queue em memória, se um consumidor não consegue gravar no inbox, o `publish` rejeita e o relay reentrega a mensagem **a todos** os consumidores. Num broker, cada consumidor tem a própria fila, e só a dele é reprocessada. O inbox cobre os dois casos: quem já gravou ignora a repetida.

## Referências

- [C4 - Componentes](https://architeturefiap.atlassian.net/wiki/spaces/TC/pages/360449/C4+-+Componentes): a decisão do outbox e do consumidor idempotente.
- [modular-monolith-with-ddd](https://github.com/kgrzybek/modular-monolith-with-ddd): a referência de arquitetura (BuildingBlocks/EventBus, outbox e inbox por módulo).
- lusiana-estoque (repositório privado): o mesmo desenho, com `InProcessMediatorAdapter`, `SearchIndexOutboxScheduler`, `SearchIndexOutboxProcessor` e `RabbitMQAdapter`.
- `README.md`, seção "Comunicação entre módulos: Mediator e Queue": o que cada peça já faz hoje.
