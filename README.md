# tech-challenge-oficina

Tech challenge da primeira fase da Postech da FIAP.

## Sumário

- [Como inicializar o projeto](#como-inicializar-o-projeto)
  - [Pré-requisitos](#pré-requisitos)
  - [O mise: versões iguais para todo mundo](#o-mise-versões-iguais-para-todo-mundo)
  - [Passo a passo](#passo-a-passo)
  - [Rodando a aplicação](#rodando-a-aplicação)
  - [Banco de dados: Postgres e Prisma](#banco-de-dados-postgres-e-prisma)
  - [Documentação da API: Swagger](#documentação-da-api-swagger)
  - [Autenticação: Better Auth](#autenticação-better-auth)
  - [Comunicação entre módulos: Mediator e Queue](#comunicação-entre-módulos-mediator-e-queue)
  - [Testes](#testes)
  - [Variáveis de ambiente](#variáveis-de-ambiente)
  - [Estrutura atual](#estrutura-atual)
- [Qualidade de código](#qualidade-de-código)
  - [Ferramentas](#ferramentas)
  - [Preparando o ambiente](#preparando-o-ambiente)
  - [Comandos](#comandos)
  - [Quando cada verificação roda](#quando-cada-verificação-roda)
  - [O que acontece em um commit](#o-que-acontece-em-um-commit)
  - [Mensagens de commit](#mensagens-de-commit)
  - [Regras de lint habilitadas](#regras-de-lint-habilitadas)
  - [Formatação (Prettier)](#formatação-prettier)
  - [Auditoria de dependências](#auditoria-de-dependências)
  - [Boas práticas](#boas-práticas)
  - [Problemas comuns](#problemas-comuns)

---

## Como inicializar o projeto

API em [NestJS](https://nestjs.com) 12 com TypeScript 6, ESM e pnpm. Por enquanto é a base do projeto: fluxo de qualidade de código, Postgres no Docker, Prisma (ainda sem models) e Swagger já configurados.

### Pré-requisitos

| Ferramenta                                                       | Para quê                                    | Observação                                                                                                    |
| ---------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| git                                                              | Clonar o repositório                        | —                                                                                                             |
| [mise](https://mise.jdx.dev)                                     | Instalar Node e pnpm nas versões do projeto | Instalação no passo a passo abaixo                                                                            |
| [Docker](https://docs.docker.com/get-docker/) com Docker Compose | Rodar o Postgres                            | No Windows com WSL 2: Docker Desktop com a integração do WSL ativada (Settings → Resources → WSL Integration) |
| VS Code (recomendado)                                            | Editor com lint e formatação integrados     | O projeto já traz `.vscode/settings.json` e `extensions.json`                                                 |

Você **não** precisa instalar Node nem pnpm antes: o mise instala os dois.

### O mise: versões iguais para todo mundo

O [mise](https://mise.jdx.dev) é um gerenciador de versões de ferramentas (sucessor moderno do asdf, que substitui também nvm, Volta e afins). Ele lê o arquivo `mise.toml` na raiz do projeto e garante que **todo mundo do time roda exatamente as mesmas versões**:

```toml
[tools]
node = "26.15.1"
pnpm = "12.30.1"
```

**Por que usamos:**

- **Fim do "na minha máquina funciona".** Versões diferentes de Node ou pnpm geram `pnpm-lock.yaml` diferente, dependências que não instalam e bugs que só aparecem para uma pessoa.
- **Troca automática.** Ao entrar na pasta do projeto, o terminal passa a usar Node 26.15.1 e pnpm 12.30.1. Em outro projeto, com outras versões, ele troca sozinho. Nada de `nvm use`.
- **Onboarding em um comando.** `mise install` deixa o ambiente pronto.
- **Atualizar é uma linha.** Para subir de versão, altere o `mise.toml` e faça commit. Cada pessoa roda `mise install` depois do `git pull`.
- **Mais seguro que o asdf.** Node e pnpm vêm de fontes oficiais com checksum verificado, sem plugins de terceiros em shell script.
- **Atalhos de tarefas.** O `mise.toml` também tem tasks (`mise run lint`, `mise run validate`...), espelhando os scripts do `package.json`. Veja [Comandos](#comandos).

**`mise trust`:** por segurança, o mise só carrega o `mise.toml` de uma pasta depois que você confirma que confia nela. Isso é feito uma vez por projeto.

> **Sem mise?** Funciona, desde que você instale manualmente **Node 26.15.1** e **pnpm 12.30.1**. Com outras versões, o comportamento não é garantido.

### Passo a passo

```bash
# 1. Instalar o mise (uma vez por máquina)
curl https://mise.run | sh

# 2. Ativar o mise no shell (uma vez por máquina). Use o arquivo do seu shell:
echo 'eval "$(~/.local/bin/mise activate zsh)"' >> ~/.zshrc     # zsh
# echo 'eval "$(~/.local/bin/mise activate bash)"' >> ~/.bashrc # bash
exec $SHELL

# 3. Clonar o projeto e entrar na pasta
git clone <url-do-repositório> tech-challenge-oficina
cd tech-challenge-oficina

# 4. Confiar no mise.toml e instalar Node e pnpm nas versões do projeto
mise trust
mise install

# 5. Conferir as versões
node -v   # v26.15.1
pnpm -v   # 12.30.1

# 6. Criar o .env a partir do modelo (valores de desenvolvimento local)
cp .env.example .env

# 6.1. Preencher BETTER_AUTH_SECRET e PASSWORD_PEPPER no .env, cada um com um valor
#      diferente gerado por este comando (sem eles a aplicação não sobe)
openssl rand -base64 32

# 7. Instalar as dependências. Também ativa os hooks do git ("prepare")
#    e gera o Prisma Client em src/shared/frameworks-drivers/database/generated ("postinstall")
pnpm install

# 8. Subir o Postgres no Docker e conferir se ficou "healthy"
pnpm docker:up
pnpm docker:ps

# 8.1. Criar as tabelas no banco aplicando as migrations
pnpm db:migrate

# 9. Conferir se está tudo certo: lint, tipos, testes e auditoria
pnpm validate

# 10. Subir a API e abrir a documentação em http://localhost:3000/docs
pnpm start:dev
```

Se o `pnpm validate` terminar sem erro e a API subir, o ambiente está pronto.

**VS Code:** ao abrir o projeto, aceite as extensões recomendadas (`.vscode/extensions.json`):

- **ESLint** (`dbaeumer.vscode-eslint`): mostra os erros de lint enquanto você digita, lendo o `eslint.config.mjs`.
- **Prettier** (`esbenp.prettier-vscode`): formata ao salvar, como configurado em `.vscode/settings.json`.

### Rodando a aplicação

| Comando            | O que faz                                                            |
| ------------------ | -------------------------------------------------------------------- |
| `pnpm start:dev`   | Sobe a API em modo desenvolvimento, reiniciando a cada alteração     |
| `pnpm start:debug` | Igual ao anterior, com o debugger do Node habilitado                 |
| `pnpm build`       | Compila para `build/`                                                |
| `pnpm start:prod`  | Roda a versão compilada (`node build/main`). Rode `pnpm build` antes |

A API sobe na porta **3000** (ou na que estiver em `PORT`):

```bash
pnpm start:dev

# em outro terminal: a documentação da API
curl http://localhost:3000/docs-json
# ou abra http://localhost:3000/docs no navegador

# outra porta
PORT=4000 pnpm start:dev
```

### Banco de dados: Postgres e Prisma

**Postgres 19.0** (versão estável mais recente) roda no Docker, configurado em `docker/compose.yml`:

- Imagem `postgres:19.0-alpine3.25`, container `tech-challenge-oficina-db`.
- Usuário, senha, banco e porta vêm do `.env` (`POSTGRES_*`). A porta local é **5436**, para não conflitar com outros Postgres na máquina.
- Os dados ficam no volume `tech-challenge-oficina-db-data` e sobrevivem a `docker:down` e `docker:stop`.
- Healthcheck com `pg_isready`: o `pnpm docker:ps` mostra `healthy` quando o banco está aceitando conexões.

O Postgres não tem versões LTS: cada versão principal recebe correções por 5 anos. A 19 é suportada até 2031.

| Comando                    | mise                           | O que faz                                            |
| -------------------------- | ------------------------------ | ---------------------------------------------------- |
| `pnpm docker:up`           | `mise run docker:up`           | Sobe o Postgres em segundo plano                     |
| `pnpm docker:ps`           | `mise run docker:ps`           | Estado do container e do healthcheck                 |
| `pnpm docker:logs`         | `mise run docker:logs`         | Acompanha os logs do Postgres                        |
| `pnpm docker:db:psql`      | `mise run docker:db:psql`      | Abre o `psql` dentro do container                    |
| `pnpm docker:stop`         | `mise run docker:stop`         | Para o container sem removê-lo                       |
| `pnpm docker:down`         | `mise run docker:down`         | Remove o container (os dados ficam no volume)        |
| `pnpm docker:down:volumes` | `mise run docker:down:volumes` | ⚠️ **Apaga os dados**: remove o container e o volume |
| `pnpm docker:reset`        | `mise run docker:reset`        | ⚠️ **Apaga os dados** e sobe um Postgres vazio       |

**Prisma 7** é o ORM. Por enquanto ele está só instalado e conectado à aplicação, **sem nenhum model**:

| Arquivo                                                    | Papel                                                                                                                                  |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `prisma/schema.prisma`                                     | Schema do banco: generator do client e datasource Postgres. Os models entram aqui                                                      |
| `prisma.config.ts`                                         | Configuração da CLI do Prisma: caminho do schema, das migrations e a `DATABASE_URL` (lida do `.env`)                                   |
| `src/shared/frameworks-drivers/database/generated/`        | Prisma Client gerado. **Não edite e não versione** (está no `.gitignore`)                                                              |
| `src/shared/frameworks-drivers/database/prisma.service.ts` | `PrismaService`: o client como provider do Nest, conectando pelo adapter `@prisma/adapter-pg` na URL de `database.url` (ConfigService) |
| `src/shared/shared.module.ts`                              | `SharedModule`, que exporta o `PrismaService` para os outros módulos                                                                   |

| Comando                | mise                       | O que faz                                                                                           |
| ---------------------- | -------------------------- | --------------------------------------------------------------------------------------------------- |
| `pnpm prisma:generate` | `mise run prisma:generate` | Gera o client de novo. Rode sempre que alterar o `schema.prisma` (o `pnpm install` já roda sozinho) |
| `pnpm db:migrate`      | `mise run db:migrate`      | Cria uma migration a partir do schema e aplica no banco (precisa do Postgres no ar)                 |
| `pnpm db:studio`       | `mise run db:studio`       | Abre o Prisma Studio para navegar pelos dados                                                       |

Para usar o banco em um módulo, importe o `SharedModule` e injete o `PrismaService`:

```ts
@Injectable()
export class ClientesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string) {
    return this.prisma.cliente.findUnique({ where: { id } }); // depois de criar o model Cliente
  }
}
```

O `PrismaService` só abre a conexão na primeira query, então a API sobe mesmo com o Postgres fora do ar. O erro aparece na primeira operação no banco.

### Documentação da API: Swagger

A documentação OpenAPI é gerada a partir dos controllers pelo `@nestjs/swagger`, configurado em `src/configuration/swagger.ts`:

| Endereço                        | Conteúdo                                                                  |
| ------------------------------- | ------------------------------------------------------------------------- |
| http://localhost:3000/docs      | Interface do Swagger UI, para explorar e testar as rotas                  |
| http://localhost:3000/docs-json | O documento OpenAPI em JSON (para Postman, Insomnia, geradores de client) |

Ao criar rotas, documente as respostas com `@ApiOkResponse()`, `@ApiCreatedResponse()` ou `@ApiResponse({ status, description })`. DTOs com class-validator precisam de `@ApiProperty()` nos campos.

**Validação da entrada.** O corpo, a query e os parâmetros das rotas são validados por DTOs com [class-validator](https://github.com/typestack/class-validator). O `ValidationPipe` é global, registrado como `APP_PIPE` no `src/app.module.ts` (por isso os testes e2e também o recebem), com `whitelist` e `forbidNonWhitelisted`: um campo que o DTO não declara faz a requisição responder 400. Importe o DTO no controller como valor (`import { SetPasswordDto }`), nunca com `import type`: o pipe usa a classe em tempo de execução.

### Autenticação: Better Auth

A autenticação usa o [Better Auth](https://www.better-auth.com), integrado ao Nest pela [`@thallesp/nestjs-better-auth`](https://github.com/ThallesP/nestjs-better-auth). O módulo é o `src/modules/authenticate/`, dono das tabelas `user`, `session`, `account` e `verification`. Nenhum outro módulo lê essas tabelas: o usuário logado chega pela sessão da requisição.

**Fluxo.** O cliente entra pela primeira vez com um código enviado por e-mail, que já cria a conta. Depois, se quiser, define uma senha no perfil e passa a poder entrar também com e-mail e senha.

| Rota                                                                                     | Para que serve                                                                |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `POST /api/auth/email-otp/send-verification-otp`                                         | Envia o código por e-mail (`{ email, type: "sign-in" }`)                      |
| `POST /api/auth/sign-in/email-otp`                                                       | Entra com o código (`{ email, otp, name? }`). Cria a conta no primeiro acesso |
| `POST /profile/password`                                                                 | Define a senha de quem ainda não tem (`{ password }`, logado)                 |
| `POST /api/auth/sign-in/email`                                                           | Entra com e-mail e senha                                                      |
| `POST /api/auth/email-otp/request-password-reset` e `/api/auth/email-otp/reset-password` | Redefine a senha com um código por e-mail                                     |
| `POST /api/auth/change-password`                                                         | Troca a senha, pedindo a atual                                                |

As rotas `/api/auth/*` são do próprio Better Auth e não aparecem no Swagger.

**Regras.**

- **Toda rota exige sessão.** A lib registra um guard global. Rotas públicas precisam de `@AllowAnonymous()`, e rotas com sessão opcional de `@OptionalAuth()`. O usuário logado chega com `@Session() session: UserSession`.
- **Conta nova só nasce pelo código.** O cadastro direto com senha está desligado (`disableSignUp`), o que garante que todo e-mail com senha já foi verificado.
- **Código:** 6 dígitos, vale 5 minutos, aceita 3 tentativas e é gravado com hash. O envio passa pela porta `EMAIL_SENDER`, implementada pelo `SesEmailSender`, que envia pelo Amazon SES com o remetente `EMAIL_FROM`, inclusive em desenvolvimento. No sandbox do SES, só destinatários verificados recebem: para clientes de verdade, peça o acesso de produção no console do SES, na mesma região do `AWS_REGION`.
- **Senha:** de 8 a 128 caracteres, com hash Argon2id (64 MiB, 3 passes, paralelismo 4) e o `PASSWORD_PEPPER` como segredo do Argon2. O pepper fica fora do banco: um vazamento só do banco não permite quebrar as senhas. **Trocar ou perder o pepper invalida todas as senhas**, e os usuários precisam redefinir pelo código.
- **Rate limit.** Ligado em `development` e `production`, desligado em `test`. Os limites são os padrões do Better Auth: login (`/sign-in/*`) e troca de senha com 3 tentativas a cada 10 s, as rotas de código por e-mail com 3 a cada 60 s, o resto com 100 a cada 10 s. Ao passar do limite, a resposta é 429 com o header `X-Retry-After` (segundos). Os contadores ficam em memória: zeram ao reiniciar e não são divididos entre instâncias. Com mais de uma instância, troque para `storage: 'database'` ou Redis. Chamadas feitas pelo servidor com `auth.api` não passam pelo limite.
- **IP do cliente.** O Better Auth conta as requisições por IP. O `X-Forwarded-For` não é usado, porque qualquer cliente pode falsificá-lo: o `clientIpMiddleware` grava o `req.ip` do Express no header `x-client-ip`, por cima do que o cliente mandar, e o Better Auth lê só esse header. Sem proxy, o `req.ip` é o endereço da conexão. **Com proxy no deploy** (load balancer, ingress), configure `app.getHttpAdapter().getInstance().set('trust proxy', <número de proxies>)` no `main.ts`. Sem isso, o `req.ip` vira o IP do proxy, e todos os clientes dividem o mesmo contador.
- **Body parser.** O `main.ts` cria a aplicação com `bodyParser: false`, porque o Better Auth lê o corpo bruto das rotas dele. A lib religa o parser de JSON e de formulário para as outras rotas. Testes e2e precisam de `createNestApplication({ bodyParser: false })`.

**Ao mudar a configuração do Better Auth** (plugin novo, campo novo no usuário), gere o schema de novo com o CLI oficial e crie a migration:

```bash
pnpm dlx auth@<versão do better-auth> generate --config <arquivo que exporta a instância> --output prisma/schema.prisma
pnpm db:migrate
```

### Comunicação entre módulos: Mediator e Queue

Um módulo avisa os outros que algo aconteceu sem chamar nenhum deles diretamente. São duas peças, no mesmo desenho do lusiana-estoque, cada uma com **uma só** instância para a aplicação inteira, exportada pelo `SharedModule`:

- o **Mediator** acorda: o caso de uso avisa que salvou algo, e o relay do outbox do próprio módulo acorda para entregar;
- a **Queue** entrega: o relay publica a mensagem, e os módulos interessados a consomem.

| Arquivo                                                                                  | Papel                                                                                                                                   |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `src/shared/application/mediator/mediator.interface.ts`                                  | A porta: `Mediator` (`registerHandler`, `notifyAll`), o token `MEDIATOR` e o mapa de avisos `MediatorEvents`                            |
| `src/shared/frameworks-drivers/mediator/in-process-mediator.adapter.ts`                  | `InProcessMediator`: a implementação em memória, no mesmo processo                                                                      |
| `src/shared/application/queue/queue.interface.ts`                                        | A porta: `Queue` (`publish`, `consume`), o token `QUEUE` e o mapa de mensagens `QueueMessages`                                          |
| `src/shared/frameworks-drivers/queue/in-memory-queue.adapter.ts`                         | `InMemoryQueue`: a implementação em memória (troque por RabbitMQ ou SQS sem mexer em quem usa a porta)                                  |
| `src/shared/frameworks-drivers/queue/errors/queue-delivery-failed.error.ts`              | `QueueDeliveryFailedError`: a rejeição do `publish` quando algum consumidor falha, com a lista dos erros em `errors`                    |
| `src/shared/application/monitoring/error-reporter.interface.ts`                          | A porta `ErrorReporter` e o token `ERROR_REPORTER`                                                                                      |
| `src/shared/frameworks-drivers/monitoring/logger-error-reporter.adapter.ts`              | `LoggerErrorReporter`: registra o erro no Logger do Nest (troque por Sentry, por exemplo, sem mexer em quem usa a porta)                |
| `src/__test__/fakes/shared/fake-mediator.ts` e `src/__test__/fakes/shared/fake-queue.ts` | `FakeMediator` guarda em `notified` o que foi notificado; `FakeQueue` guarda em `published` o que foi publicado e tem `failNextPublish` |

**Como cada uma se comporta:**

| Método               | Comportamento                                                                                                                                                                              | Quem usa                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| `mediator.notifyAll` | **Não espera** os handlers. Um handler que lança erro (ou cuja Promise rejeita) não derruba os outros nem quem notificou: o erro vai para o `ErrorReporter`, com o nome do evento          | O caso de uso, depois do `save`, só para acordar o relay do outbox       |
| `queue.publish`      | **Espera** todos os consumidores da exchange. Se algum falhar, entrega aos outros mesmo assim e rejeita com `QueueDeliveryFailedError`. Cada um recebe uma **cópia congelada** da mensagem | Só o relay do outbox, que mantém a linha pendente quando a entrega falha |
| `queue.consume`      | Inscreve um consumidor numa fila `<exchange>:<consumidor>`, por exemplo `work-orders.service-estimate-approved:stock`                                                                      | Os módulos que reagem ao evento                                          |

Nos dois, os handlers são chamados na ordem em que se inscreveram, e um evento sem nenhum inscrito não é erro.

**Como usar.** Eventos entre módulos **sempre** passam pelo outbox do módulo que publica, como decidido no [C4 - Componentes](https://architeturefiap.atlassian.net/wiki/spaces/TC/pages/360449/C4+-+Componentes). O passo a passo completo está no guia [docs/comunicacao-entre-modulos.md](docs/comunicacao-entre-modulos.md): quando usar evento ou interface pública, como declarar o evento, gravar no outbox, o relay e o consumidor idempotente com a versão do agregado, os cenários de falha e os testes obrigatórios. Em resumo:

1. Cada módulo declara os próprios eventos no `MediatorEvents` (o aviso) e no `QueueMessages` (a mensagem), na pasta `integration-events/`. O compilador passa a recusar nome de evento e conteúdo errados.
2. O repositório grava o evento no outbox, na mesma transação da mudança. Depois do `save`, o caso de uso chama o `notifyAll` só para acordar o relay.
3. O relay (acordado pelo Mediator ou pelo `@Interval`) lê o outbox, entrega com o `queue.publish` e só marca a linha como processada se todos os consumidores aceitarem.
4. O consumidor é idempotente: ignora versão do agregado já aplicada e grava com update condicional.

> [!IMPORTANT]
> Hoje só o Mediator e a Queue existem. A tabela de outbox e o relay entram junto com o primeiro módulo que publicar um evento. Até lá, não publique na Queue direto de um caso de uso: ela entrega só na memória, e se a aplicação cair o evento some.

### Testes

Os testes rodam no [Vitest](https://vitest.dev), configurado em `vitest.config.ts` com três projetos:

| Projeto       | Onde ficam os arquivos                  | Comando                 | Para quê                                                                                               |
| ------------- | --------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------ |
| `unit`        | `src/__test__/unit/**/*.spec.ts`        | `pnpm test`             | Regras de negócio isoladas, com fakes no lugar de banco e serviços externos                            |
| `integration` | `src/__test__/integration/**/*.spec.ts` | `pnpm test:integration` | Integração com infraestrutura real (banco, por exemplo). Roda um arquivo por vez, com timeouts maiores |
| `e2e`         | `src/__test__/e2e/**/*.e2e-spec.ts`     | `pnpm test:e2e`         | A API inteira de ponta a ponta, via HTTP                                                               |

Outros comandos:

| Comando           | O que faz                                                 |
| ----------------- | --------------------------------------------------------- |
| `pnpm test:all`   | Roda os três projetos (é o que o pre-commit usa)          |
| `pnpm test:watch` | Testes unitários em modo watch                            |
| `pnpm test:cov`   | Todos os testes com relatório de cobertura em `coverage/` |
| `pnpm test:debug` | Roda com o inspector do Node, para depurar                |

**Convenções:**

- **Testes em `src/__test__/`**, separados por tipo (`unit/`, `integration/`, `e2e/`). Dentro de cada tipo, o caminho espelha o `src/`: o teste de `src/configuration/env.ts` fica em `src/__test__/unit/configuration/env.spec.ts`. Fakes e builders compartilhados ficam em `src/__test__/fakes/`. Nada dessa pasta entra no build (o `tsconfig.build.json` exclui `src/__test__`) nem na cobertura.
- **Sem globals.** Importe `describe`, `it`, `expect` e `vi` de `vitest` em cada arquivo.
- **Mocks limpos automaticamente.** `clearMocks: true` equivale a um `vi.clearAllMocks()` antes de cada teste.
- **Alias `@/`** aponta para `src/` (definido no `paths` do `tsconfig.json`) e funciona nos testes, no `tsc` e no build.
- **Cobertura mínima de 90%** em linhas, funções, branches e statements, somando os três projetos. Não contam: os próprios testes, `*.module.ts`, `*.interface.ts`, `index.ts` e `src/main.ts`.

- **E2E independente do `.env`.** O projeto `e2e` define no `vitest.config.ts` as variáveis de que a aplicação precisa (`NODE_ENV=test`, `DATABASE_URL`...), por cima do `.env`. Assim ele roda igual em qualquer máquina, até sem `.env`.

Testes que existem hoje:

| Arquivo                                                                                        | O que garante                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/__test__/unit/configuration/env.spec.ts`                                                  | A validação do ambiente com Zod: conversões, padrões, cada variável obrigatória e cada valor inválido                                                                                         |
| `src/__test__/unit/configuration/configuration-env.spec.ts`                                    | O agrupamento das variáveis por assunto (`app`, `database`)                                                                                                                                   |
| `src/__test__/unit/shared/frameworks-drivers/mediator/in-process-mediator.adapter.spec.ts`     | O Mediator: ordem dos handlers, isolamento entre eventos, `notifyAll` sem esperar e reportando o erro (síncrono ou da Promise) com o nome do evento                                           |
| `src/__test__/unit/shared/frameworks-drivers/queue/in-memory-queue.adapter.spec.ts`            | A Queue: entrega a todas as filas da exchange esperando cada uma, isolamento entre exchanges, rejeição com os erros de todos os consumidores, mensagem congelada sem congelar a do publicador |
| `src/__test__/unit/shared/frameworks-drivers/monitoring/logger-error-reporter.adapter.spec.ts` | O registro de erros no Logger: mensagem e stack de um `Error` (ou o valor legível), com o contexto no fim                                                                                     |
| `src/__test__/e2e/app.e2e-spec.ts`                                                             | A aplicação sobe com a configuração real e serve o Swagger (`/docs` e `/docs-json`)                                                                                                           |

Exemplo de teste unitário, em `src/__test__/unit/configuration/configuration-env.spec.ts`:

```ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import configurationEnv from '@/configuration/configuration-env.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('configurationEnv', () => {
  it('should default the app port to 3000 when PORT is empty', () => {
    vi.stubEnv('PORT', '');

    const configuration = configurationEnv();

    expect(configuration.app.port).toBe(3000);
  });
});
```

Convenções dos testes: `it` (nunca `test`), título em inglês começando com `should`, uma linha em branco separando preparação, execução e verificação.

Os decorators do Nest (que dependem de `emitDecoratorMetadata`) funcionam nos testes sem configuração extra: o Vite 8, usado pelo Vitest, já suporta esse recurso. Não é preciso SWC.

### Variáveis de ambiente

A aplicação carrega o `.env` na inicialização, pelo `ConfigModule` do `@nestjs/config`. O `.env` está no `.gitignore`. O `.env.example` é versionado e serve de modelo: ao criar uma variável nova, adicione nos dois.

| Variável                                            | Valor local                                           | Uso                                                                                                                                                              |
| --------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                          | `development`                                         | Ambiente de execução                                                                                                                                             |
| `PORT`                                              | `3000`                                                | Porta HTTP da API                                                                                                                                                |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `oficina`                                             | Credenciais e banco criados pelo container do Postgres                                                                                                           |
| `POSTGRES_PORT`                                     | `5436`                                                | Porta do Postgres na sua máquina                                                                                                                                 |
| `DATABASE_URL`                                      | `postgresql://oficina:oficina@localhost:5436/oficina` | Conexão usada pela aplicação e pela CLI do Prisma. Escrita por extenso, sem `${...}`                                                                             |
| `OBSERVE_APP_KEY`, `OBSERVE_APP_SECRET`             | —                                                     | Opcionais. Chaves do [NestJS Observe](https://observe.nestjs.com) (monitoramento), que veio no template. Sem elas, o app roda normalmente e não envia telemetria |
| `BETTER_AUTH_SECRET`                                | gerado com `openssl rand -base64 32`                  | Assina os cookies e os tokens de sessão. Trocar derruba todas as sessões                                                                                         |
| `BETTER_AUTH_URL`                                   | `http://localhost:3000`                               | URL pública da API, usada pelo Better Auth para callbacks e checagem de origem                                                                                   |
| `PASSWORD_PEPPER`                                   | gerado com `openssl rand -base64 32`                  | Segredo do Argon2 nas senhas. Trocar invalida todas as senhas. Use um valor diferente do `BETTER_AUTH_SECRET`                                                    |
| `EMAIL_FROM`                                        | —                                                     | Remetente verificado no SES (`Nome <endereço>` ou só o endereço)                                                                                                 |
| `AWS_REGION`                                        | `us-east-1`                                           | Região onde o remetente foi verificado                                                                                                                           |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`        | —                                                     | Em desenvolvimento: chave de um usuário IAM com `ses:SendEmail`. O SDK da AWS lê sozinho, sem passar pela validação. Em produção, use a role do IAM              |

Os valores do `.env.example` são só para desenvolvimento local. Nunca coloque senhas reais nele.

**Validação na inicialização.** As variáveis são validadas com [Zod](https://zod.dev) em `src/configuration/env.ts`, antes de qualquer módulo subir. Se alguma estiver faltando ou com valor inválido, a aplicação **não sobe** e lista todas as variáveis com problema de uma vez:

```
InvalidEnvironmentError: Variáveis de ambiente inválidas:
- NODE_ENV: Invalid option: expected one of "development"|"production"|"test"
- DATABASE_URL: Invalid URL
```

Regras atuais:

- `NODE_ENV` é obrigatória e precisa ser `development`, `production` ou `test`.
- `PORT` e `POSTGRES_PORT` são números inteiros de 0 a 65535, com padrão `3000` e `5436`.
- `DATABASE_URL` é obrigatória e precisa ser uma URL `postgres://` ou `postgresql://`.
- `POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB` são obrigatórias.
- `OBSERVE_APP_KEY` e `OBSERVE_APP_SECRET` são opcionais.
- `BETTER_AUTH_SECRET` e `PASSWORD_PEPPER` são obrigatórias, com pelo menos 32 caracteres.
- `BETTER_AUTH_URL` é obrigatória e precisa ser uma URL `http://` ou `https://`.
- `EMAIL_FROM` e `AWS_REGION` são obrigatórias.

Valor vazio (`PORT=`) conta como variável ausente.

**Leitura agrupada.** O código não lê `process.env` direto. O `src/configuration/configuration-env.ts` agrupa as variáveis por assunto, e cada parte da aplicação lê pelo `ConfigService`:

| Chave                                                   | Variável                                                   |
| ------------------------------------------------------- | ---------------------------------------------------------- |
| `app.port`                                              | `PORT` (número, padrão `3000`)                             |
| `app.env`                                               | `NODE_ENV`                                                 |
| `database.url`                                          | `DATABASE_URL`                                             |
| `database.user`, `database.password`, `database.dbName` | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`        |
| `database.port`                                         | `POSTGRES_PORT` (número, padrão `5436`)                    |
| `auth.secret`, `auth.url`, `auth.passwordPepper`        | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PASSWORD_PEPPER` |
| `email.from`, `email.region`                            | `EMAIL_FROM`, `AWS_REGION`                                 |

```ts
const url = configService.get<string>('database.url');
```

As opções do `ConfigModule` (validação, agrupamento, `.env`) ficam em `src/configuration/config-module-options.ts`.

**Ao criar uma variável nova:** adicione no schema de `src/configuration/env.ts`, no agrupamento de `src/configuration/configuration-env.ts`, no `.env.example` e nos testes em `src/__test__/unit/configuration/`.

### Estrutura atual

```
.
├── src/
│   ├── __test__/                # testes (o caminho dentro de cada tipo espelha o src/)
│   │   ├── fakes/               # fakes compartilhados (ex.: fakes/shared/fake-queue.ts)
│   │   ├── unit/                # unitários (ex.: unit/modules/authenticate/domain/)
│   │   ├── integration/         # integração com infraestrutura real
│   │   └── e2e/                 # ponta a ponta, via HTTP
│   ├── main.ts                  # cria a aplicação e sobe o servidor HTTP
│   ├── app.module.ts            # módulo raiz, que importa os demais
│   ├── configuration/           # configuração da aplicação: variáveis de ambiente
│   │   │                        # (env.ts valida, configuration-env.ts agrupa),
│   │   │                        # opções do ConfigModule e Swagger (swagger.ts, /docs)
│   │   └── errors/              # erros do assunto configuração (InvalidEnvironmentError)
│   ├── modules/                 # um módulo por contexto delimitado (ver abaixo)
│   │   └── authenticate/        # autenticação com Better Auth: login por código, senha com Argon2
│   └── shared/                  # código compartilhado entre módulos
│       ├── shared.module.ts     # exporta PrismaService, MEDIATOR, QUEUE, ERROR_REPORTER e EMAIL_SENDER
│       ├── application/         # portas (interfaces e tokens de injeção)
│       │   ├── mediator/        # Mediator, o mapa de avisos MediatorEvents
│       │   ├── queue/           # Queue, o mapa de mensagens QueueMessages
│       │   ├── monitoring/      # ErrorReporter
│       │   └── email/           # EmailSender
│       └── frameworks-drivers/  # implementações das portas
│           ├── database/        # PrismaService
│           │   └── generated/   # Prisma Client gerado (fora do git)
│           ├── mediator/        # InProcessMediator
│           ├── queue/           # InMemoryQueue
│           │   └── errors/      # QueueDeliveryFailedError
│           ├── monitoring/      # LoggerErrorReporter
│           └── email/           # SesEmailSender (Amazon SES) e createEmailSender, que monta o cliente do SES
├── docs/
│   └── comunicacao-entre-modulos.md  # guia: eventos, outbox e consumidor idempotente
├── prisma/
│   └── schema.prisma            # schema do banco (tabelas do Better Auth: user, session, account, verification)
├── docker/
│   └── compose.yml              # Postgres para desenvolvimento
├── prisma.config.ts             # configuração da CLI do Prisma
├── .env.example                 # modelo das variáveis de ambiente
├── .husky/                      # hooks do git (pre-commit, commit-msg)
├── .vscode/                     # configurações e extensões recomendadas do VS Code
├── CLAUDE.md                    # instruções para o Claude Code (aponta para os guias)
├── mise.toml                    # versões de Node e pnpm + atalhos de tarefas
├── package.json                 # dependências e scripts
├── pnpm-workspace.yaml          # configurações do pnpm (overrides de segurança)
├── eslint.config.mjs            # regras de lint
├── .prettierrc                  # regras de formatação
├── .commitlintrc                # regras de mensagem de commit
├── .editorconfig                # padrões de editor
├── tsconfig.json                # configuração do TypeScript (inclui o alias @/)
├── tsconfig.build.json          # o que entra no build (exclui testes)
└── vitest.config.ts             # configuração dos testes
```

O build gera a pasta `build/`, ignorada pelo git.

**Estrutura de um módulo.** Cada contexto delimitado vira uma pasta em `src/modules/` (monólito modular, como no [modular-monolith-with-ddd](https://github.com/kgrzybek/modular-monolith-with-ddd)). Dentro de cada módulo, as camadas seguem a Clean Architecture da referência da FIAP. O `authenticate` foi o primeiro a ganhar código e serve de exemplo:

```
src/modules/<módulo>/
├── <módulo>.module.ts      # módulo do Nest: liga cada porta à sua implementação
├── domain/
│   ├── entities/           # entidades e agregados, com as regras de negócio
│   ├── value-objects/      # CPF, placa, dinheiro...
│   └── errors/             # erros de domínio (<nome>.error.ts)
├── application/
│   ├── ports/              # interfaces: repositórios, DAOs de leitura, serviços externos
│   ├── dtos/               # entrada e saída dos casos de uso (dados simples, sem decorator)
│   └── use-cases/          # um arquivo por caso de uso
├── interface-adapters/
│   ├── controllers/        # rotas do Nest e DTOs de HTTP em controllers/dtos/ (class-validator, @ApiProperty)
│   └── presenters/         # transformam a saída do caso de uso na resposta da API
├── frameworks-drivers/
│   ├── database/           # repositórios e DAOs com Prisma
│   ├── outbox/             # relay do outbox do módulo
│   └── subscribers/        # consumidores da Queue (eventos de outros módulos)
└── integration-events/     # contratos dos eventos que o módulo publica (MediatorEvents e QueueMessages)

src/__test__/unit/modules/<módulo>/          # domain/ e application/, com fakes
src/__test__/integration/modules/<módulo>/   # frameworks-drivers/, com Postgres real
src/__test__/e2e/modules/<módulo>/           # as rotas do módulo via HTTP
```

As dependências apontam para dentro: `frameworks-drivers` → `interface-adapters` → `application` → `domain`. O `domain` não depende de nada (nem de Nest, nem de Prisma), e o caso de uso conhece só as portas e os DTOs dele. Um módulo nunca importa classes de outro módulo: a comunicação é pela interface pública ou por evento, como explica o guia [docs/comunicacao-entre-modulos.md](docs/comunicacao-entre-modulos.md).

**Buscar dados devolve DTO, sem passar pela entidade.** Os casos de uso ficam todos em `use-cases/`, mas há dois tipos, e o que muda entre eles é a porta que usam:

| Tipo                      | O que o caso de uso faz                                               | Porta que usa                                                                               | Exemplo                                                                      |
| ------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **Escrita** (muda estado) | Carrega a entidade, chama o método dela (onde está a regra) e salva   | **Repositório**: recebe e devolve a **entidade** (`findById`, `save`)                       | `ApproveServiceEstimateUseCase`: `findById` → `workOrder.approve()` → `save` |
| **Leitura** (busca dados) | Busca e repassa o DTO. Não cria entidade, não aplica regra de negócio | **DAO**: devolve o **DTO** pronto, já no formato da resposta (`listByStatus`, `getDetails`) | `ListWorkOrdersUseCase`: `workOrdersDao.listByStatus()` → DTO                |

Na leitura, montar a entidade só para convertê-la de volta em DTO é trabalho à toa: a entidade existe para proteger as regras na hora de mudar o estado, e buscar dados não muda nada. Por isso o DAO pode fazer a consulta do jeito mais barato (um `select` só com os campos da tela, um `join`) e devolver o DTO direto. O repositório nunca é usado para leitura de tela, e o DAO nunca é usado para alterar dados.

**Erros ficam junto do assunto a que pertencem**, numa pasta `errors/`, com um arquivo por erro no formato `<nome>.error.ts`. Por exemplo, `src/configuration/errors/invalid-environment.error.ts`. Nos módulos, os erros de domínio ficam em `src/modules/<módulo>/domain/errors/`.

O projeto é **ESM** (`"type": "module"`): imports terminam em `.js` mesmo apontando para um arquivo `.ts`. Prefira o alias `@/` a caminhos relativos longos:

```ts
import { PrismaService } from '@/shared/frameworks-drivers/database/prisma.service.js'; // ✅
import { PrismaService } from '../../shared/frameworks-drivers/database/prisma.service.js'; // evite
```

---

## Qualidade de código

Todo código que entra no repositório passa pelas mesmas verificações, na máquina de cada pessoa, antes de o commit ser criado. A ideia é que nenhum problema de estilo, tipo, teste quebrado ou dependência vulnerável chegue ao histórico do git.

### Ferramentas

| Ferramenta                                                                       | Papel                                                                           | Configuração                      |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------- |
| [mise](https://mise.jdx.dev)                                                     | Fixa as versões de Node (26.15.1) e pnpm (12.30.1) e oferece atalhos de tarefas | `mise.toml`                       |
| [ESLint](https://eslint.org) + [typescript-eslint](https://typescript-eslint.io) | Linter (encontra bugs e más práticas)                                           | `eslint.config.mjs`               |
| [Prettier](https://prettier.io)                                                  | Formatador (aspas, vírgulas, quebras de linha)                                  | `.prettierrc`                     |
| [EditorConfig](https://editorconfig.org)                                         | Indentação, charset e fim de linha em qualquer editor                           | `.editorconfig`                   |
| TypeScript (`tsc`)                                                               | Checagem de tipos sem gerar build                                               | `tsconfig.json`                   |
| [Vitest](https://vitest.dev)                                                     | Testes unitários, de integração e end-to-end                                    | `vitest.config.ts`                |
| `pnpm audit`                                                                     | Procura vulnerabilidades conhecidas nas dependências                            | `pnpm-workspace.yaml` (overrides) |
| [Husky](https://typicode.github.io/husky)                                        | Executa as verificações nos hooks do git                                        | `.husky/`                         |
| [lint-staged](https://github.com/lint-staged/lint-staged)                        | Formata só os arquivos que estão no commit                                      | `package.json` → `lint-staged`    |
| [commitlint](https://commitlint.js.org)                                          | Valida a mensagem do commit (Conventional Commits)                              | `.commitlintrc`                   |

O ESLint usa as regras **com checagem de tipos** do typescript-eslint, ou seja, regras que dependem dos tipos do TypeScript (por exemplo, detectar uma condição que é sempre verdadeira). Os tipos vêm do `tsconfig.json`, pelo `projectService`.

### Preparando o ambiente

Nada além do [passo a passo de inicialização](#passo-a-passo): o `pnpm install` já ativa os hooks do git, e as extensões recomendadas do VS Code mostram os erros de lint e formatam ao salvar.

### Comandos

Cada comando existe como script do `package.json` e como task do mise. Os dois fazem exatamente a mesma coisa: use o que preferir.

| pnpm                    | mise                        | O que faz                                                                                            |
| ----------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------- |
| `pnpm lint`             | `mise run lint`             | Roda o ESLint em `src/`, testes incluídos. Falha com qualquer erro **ou aviso** (`--max-warnings=0`) |
| `pnpm lint:fix`         | `mise run lint:fix`         | Corrige automaticamente o que o ESLint souber corrigir                                               |
| `pnpm format`           | `mise run format`           | Formata `src/`, testes incluídos, com o Prettier                                                     |
| `pnpm format:check`     | `mise run format:check`     | Confere a formatação sem alterar arquivos                                                            |
| `pnpm typecheck`        | `mise run typecheck`        | Checa os tipos (`tsc --noEmit`)                                                                      |
| `pnpm test`             | `mise run test`             | Testes unitários                                                                                     |
| `pnpm test:integration` | `mise run test:integration` | Testes de integração                                                                                 |
| `pnpm test:e2e`         | `mise run test:e2e`         | Testes end-to-end                                                                                    |
| `pnpm test:all`         | `mise run test:all`         | Todos os testes                                                                                      |
| `pnpm test:cov`         | `mise run test:cov`         | Todos os testes com cobertura (mínimo de 90%)                                                        |
| `pnpm audit:deps`       | `mise run audit:deps`       | Falha se houver vulnerabilidade **alta ou crítica** em qualquer dependência                          |
| `pnpm validate`         | `mise run validate`         | Roda tudo o que o pre-commit roda: lint → typecheck → todos os testes → auditoria                    |

Para listar as tasks do mise com descrição: `mise tasks`.

### Quando cada verificação roda

| Momento                                     | O que roda                           | Quem dispara             |
| ------------------------------------------- | ------------------------------------ | ------------------------ |
| Enquanto você digita                        | ESLint (erros sublinhados no editor) | Extensão ESLint          |
| Ao salvar o arquivo                         | Prettier                             | VS Code (`formatOnSave`) |
| Quando você quiser                          | Qualquer comando da tabela acima     | Você                     |
| `git commit`, antes de criar o commit       | lint-staged + `pnpm validate`        | Hook `pre-commit`        |
| `git commit`, depois de escrever a mensagem | commitlint                           | Hook `commit-msg`        |

Se qualquer etapa do commit falhar, **o commit não é criado**. Seus arquivos e o que já estava em stage continuam como estavam: corrija o problema e rode o `git commit` de novo.

### O que acontece em um commit

```
git commit -m "feat: cria cadastro de clientes"
│
├─ pre-commit (.husky/pre-commit)
│   ├─ 1. pnpm exec lint-staged   → Prettier nos .ts em stage de src/
│   │                               (os arquivos formatados voltam ao stage sozinhos)
│   └─ 2. pnpm validate
│        ├─ pnpm lint             → ESLint, zero erros e zero avisos
│        ├─ pnpm typecheck        → tsc --noEmit
│        ├─ pnpm test:all         → testes unitários, de integração e e2e
│        └─ pnpm audit:deps       → nenhuma vulnerabilidade alta ou crítica
│
└─ commit-msg (.husky/commit-msg)
    └─ pnpm exec commitlint       → mensagem no padrão Conventional Commits
```

As etapas do `validate` rodam em sequência e param na primeira falha.

**Exemplo de commit barrado pelo lint:**

```
$ git commit -m "feat: calcula total da ordem de serviço"
✔ Running tasks for staged files...
$ eslint src/ --max-warnings=0

src/ordem/ordem.service.ts
  12:5  error  Unexpected console statement  no-console
  18:7  error  Unexpected number value in conditional. An explicit zero/NaN check is required  @typescript-eslint/strict-boolean-expressions
husky - pre-commit script failed (code 1)
```

**Exemplo de commit barrado pela mensagem:**

```
$ git commit -m "ajustei o cadastro"
⧗   input: ajustei o cadastro
✖   subject may not be empty [subject-empty]
✖   type may not be empty [type-empty]
husky - commit-msg script failed (code 1)
```

### Mensagens de commit

Seguimos o [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/):

```
<tipo>(<escopo opcional>): <descrição no imperativo, em minúsculas>
```

| Tipo       | Quando usar                                    |
| ---------- | ---------------------------------------------- |
| `feat`     | Nova funcionalidade                            |
| `fix`      | Correção de bug                                |
| `refactor` | Mudança de código que não altera comportamento |
| `test`     | Criação ou ajuste de testes                    |
| `docs`     | Documentação                                   |
| `style`    | Formatação, sem mudança de lógica              |
| `perf`     | Melhoria de desempenho                         |
| `build`    | Build ou dependências                          |
| `ci`       | Pipelines de CI                                |
| `chore`    | Tarefas de manutenção (configs, scripts)       |
| `revert`   | Desfaz um commit anterior                      |

**Exemplos aceitos:**

```bash
git commit -m "feat(clientes): cria endpoint de cadastro de cliente"
git commit -m "fix(ordem-servico): corrige cálculo do valor total"
git commit -m "test(veiculos): cobre validação de placa"
git commit -m "chore: configura husky e commitlint"
git commit -m "docs: documenta fluxo de qualidade de código no README"
```

**Exemplos recusados:**

| Mensagem                 | Problema                                                |
| ------------------------ | ------------------------------------------------------- |
| `ajustei o cadastro`     | Sem tipo                                                |
| `Feat: cria cadastro`    | Tipo em maiúscula                                       |
| `feature: cria cadastro` | Tipo fora da lista                                      |
| `feat:`                  | Sem descrição                                           |
| `feat: Cria cadastro.`   | Descrição começando em maiúscula e terminando com ponto |

### Regras de lint habilitadas

A configuração fica em `eslint.config.mjs` e reproduz o padrão já usado em outros projetos do time (o mesmo do lusiana-estoque).

#### Conjuntos base

- **Recomendadas do ESLint**: bugs clássicos de JavaScript, como código inalcançável, chaves duplicadas, `case` sem `break`, `catch` vazio e comparação com `NaN`.
- **Recomendadas do typescript-eslint com checagem de tipos**. Destaques:
  - `no-misused-promises`: impede passar uma função `async` onde se espera uma função comum (por exemplo, em um `if` ou num callback que não espera Promise).
  - `await-thenable`: impede `await` em algo que não é Promise.
  - `require-await`: função `async` sem nenhum `await` dentro.
  - `restrict-template-expressions`: impede interpolar objetos ou `undefined` em template string.
  - `unbound-method`: impede passar um método de classe solto, perdendo o `this`.
  - `only-throw-error`: só é permitido lançar `Error` (ou subclasses), nunca string ou objeto solto.
  - `no-unsafe-return`: impede retornar um valor `any` de uma função tipada.
- Para arquivos `.ts`: `prefer-const`, `no-var`, `prefer-rest-params` e `prefer-spread`.

#### Regras personalizadas

> **Atenção:** como o `pnpm lint` roda com `--max-warnings=0`, regras marcadas como **aviso** também barram o commit. A diferença para **erro** é só como aparecem no editor.

| Regra                                           | Nível     | Por quê                                                                                                                                                                                      |
| ----------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `no-console`                                    | erro      | Logs devem passar pelo `Logger` do Nest, que tem nível, contexto e formato padronizado                                                                                                       |
| `@typescript-eslint/no-explicit-any`            | erro      | `any` desliga o TypeScript. Use `unknown` e faça a checagem do tipo                                                                                                                          |
| `@typescript-eslint/strict-boolean-expressions` | erro      | Condições precisam ser explícitas (detalhes abaixo)                                                                                                                                          |
| `@typescript-eslint/no-unnecessary-condition`   | erro      | Pega condições que sempre dão o mesmo resultado                                                                                                                                              |
| `@typescript-eslint/no-empty-object-type`       | erro      | Interface vazia aceita qualquer valor. Liberada só para `MediatorEvents` e `QueueMessages` (`allowWithName`), que ficam vazias de propósito para cada módulo acrescentar os próprios eventos |
| `no-useless-assignment`                         | erro      | Valor atribuído que nunca é lido                                                                                                                                                             |
| `curly` (`all`)                                 | erro      | Todo `if`, `else`, `for` e `while` com chaves, mesmo de uma linha                                                                                                                            |
| `@stylistic/padding-line-between-statements`    | erro      | Linha em branco antes de todo `return` e depois de todo bloco `if`                                                                                                                           |
| `@typescript-eslint/no-unsafe-argument`         | aviso     | Passar um valor `any` como argumento tipado                                                                                                                                                  |
| `@typescript-eslint/no-unsafe-call`             | aviso     | Chamar como função um valor `any`                                                                                                                                                            |
| `@typescript-eslint/no-unsafe-member-access`    | aviso     | Acessar propriedade de um valor `any`                                                                                                                                                        |
| `@typescript-eslint/no-unused-vars`             | aviso     | Variável ou parâmetro não usado. Prefixe com `_` para ignorar de propósito (`_req`)                                                                                                          |
| `@typescript-eslint/no-floating-promises`       | desligada | Segue o padrão do time. Ainda assim, **sempre use `await`** ou trate a Promise                                                                                                               |
| `@typescript-eslint/no-unsafe-assignment`       | desligada | Gerava ruído demais com tipos de bibliotecas                                                                                                                                                 |

**Exemplos:**

```ts
// no-console
console.log('ordem criada'); // ❌
this.logger.log('ordem criada'); // ✅  private readonly logger = new Logger(OrdemService.name)

// no-explicit-any
function parse(body: any) {} // ❌
function parse(body: unknown) {} // ✅

// strict-boolean-expressions (números não podem ser usados como condição)
if (itens.length) {
} // ❌  0 é falsy, mas a intenção fica escondida
if (itens.length > 0) {
} // ✅
if (nome) {
} // ✅  string é permitida (allowString)
if (cliente) {
} // ✅  objeto que pode ser null/undefined é permitido (allowNullableObject)

// no-unnecessary-condition
const itens: string[] = buscarItens();
if (itens) {
} // ❌  um array é sempre truthy; a condição nunca é falsa
cliente.nome ?? 'sem nome'; // ❌  se `nome` é string (nunca null), o ?? é inútil

// curly
if (!cliente) return null; // ❌
if (!cliente) {
  return null;
} // ✅

// padding-line-between-statements
const total = calcular(itens);
return total; // ❌  falta linha em branco antes do return

const total = calcular(itens);

return total; // ✅
```

**Opções do `strict-boolean-expressions`:**

| Opção                  | Valor   | Significa                                                           |
| ---------------------- | ------- | ------------------------------------------------------------------- |
| `allowString`          | `true`  | `if (texto)` permitido                                              |
| `allowNullableString`  | `true`  | `if (texto)` permitido mesmo se for `string \| null`                |
| `allowNumber`          | `false` | `if (quantidade)` proibido: compare explicitamente (`> 0`, `!== 0`) |
| `allowNullableObject`  | `true`  | `if (cliente)` permitido para `Cliente \| null`                     |
| `allowNullableBoolean` | `true`  | `if (ativo)` permitido para `boolean \| undefined`                  |

**Sobre o Prettier e o `@stylistic`:** o `eslint-config-prettier` desliga as regras do ESLint que brigariam com o Prettier. A `curly` e a `padding-line-between-statements` (do plugin `@stylistic/eslint-plugin`) vêm depois dele, de propósito: com essas opções elas não conflitam com o Prettier.

**Desligando uma regra pontualmente:** evite. Se for realmente necessário, desligue só na linha e explique o motivo:

```ts
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- biblioteca X não exporta os tipos
const payload: any = lib.parse(raw);
```

### Formatação (Prettier)

`.prettierrc`:

| Opção           | Valor    | Efeito                                                                               |
| --------------- | -------- | ------------------------------------------------------------------------------------ |
| `singleQuote`   | `true`   | Aspas simples (`'texto'`)                                                            |
| `trailingComma` | `all`    | Vírgula no último item de objetos, arrays e parâmetros                               |
| `semi`          | `true`   | Ponto e vírgula no fim das instruções                                                |
| `printWidth`    | `80`     | Quebra linhas acima de 80 colunas                                                    |
| `tabWidth`      | `2`      | Indentação de 2 espaços                                                              |
| `arrowParens`   | `always` | Parênteses sempre em arrow functions: `(x) => x`                                     |
| `endOfLine`     | `lf`     | Fim de linha Unix, igual em Linux, macOS e Windows (reforçado pelo `.gitattributes`) |

O Prettier cuida da forma, e o ESLint cuida do conteúdo. As regras de lint escolhidas não conflitam com o Prettier.

### Auditoria de dependências

`pnpm audit:deps` falha se qualquer dependência (de produção ou de desenvolvimento) tiver vulnerabilidade **alta ou crítica**. Vulnerabilidades baixas e moderadas aparecem no relatório, mas não barram o commit.

Quando a vulnerabilidade está numa dependência indireta e o pacote que a usa ainda não lançou correção, forçamos uma versão segura em `pnpm-workspace.yaml`:

```yaml
overrides:
  tmp@<0.2.6: ^0.2.6
  undici@<6.29.1: ^6.29.1 # usado pelo @nestjs/mau, que fixa undici@6.20.1
```

Cada override deve ter um comentário dizendo de onde vem, e deve ser removido quando o pacote original atualizar. Para investigar de onde vem um pacote: `pnpm why <pacote>`.

### Boas práticas

- **Rode `pnpm validate` antes de commitar** algo grande. Você vê todos os problemas de uma vez, em vez de descobrir no meio do commit.
- **Use `pnpm lint:fix` e `pnpm format` primeiro.** Muita coisa se corrige sozinha. Depois revise o diff, porque correção automática também é mudança de código.
- **Commits pequenos e com um único assunto.** O pre-commit fica rápido e a mensagem fica fácil de escrever.
- **Não use `git commit --no-verify`.** Ele pula todos os hooks. Se uma verificação está atrapalhando, o problema é a verificação ou o código: discuta com o time e ajuste a regra.
- **Não desligue regras para "passar".** Se uma regra não faz sentido para o projeto, mude no `eslint.config.mjs` com o time, e não com `eslint-disable` espalhado pelo código.
- **Mantenha a extensão do ESLint ativa.** Corrigir enquanto escreve é mais barato que corrigir no commit.
- **Ao adicionar uma dependência**, rode `pnpm audit:deps` na hora: é mais fácil trocar de biblioteca antes de usá-la no código.

### Problemas comuns

| Sintoma                                                       | Causa e solução                                                                                                                    |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Hooks não rodam no commit                                     | Rode `pnpm install` (o script `prepare` ativa o Husky). Confira com `git config core.hooksPath` → `.husky/_`                       |
| `command not found: pnpm` dentro do hook                      | O mise não está ativo no shell. Confira o passo 2 do [Passo a passo](#passo-a-passo)                                               |
| Lint passa no editor, mas falha no commit                     | Provavelmente um **aviso**: no commit, avisos também barram (`--max-warnings=0`)                                                   |
| `error TS1484: ... must be imported using a type-only import` | Tipos precisam de `import type { X } from '...'` (o TypeScript 6 liga `verbatimModuleSyntax` por padrão)                           |
| `pnpm audit:deps` falhou sem você mexer em dependências       | Saiu um alerta novo para uma dependência existente. Atualize o pacote ou, se não houver correção, adicione um override documentado |
| Prettier alterou arquivos durante o commit                    | Esperado: o lint-staged formata e devolve os arquivos ao stage. O commit sai já formatado                                          |
