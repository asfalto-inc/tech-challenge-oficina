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
    - [Teste de mutação: Stryker](#teste-de-mutação-stryker)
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

API em [NestJS](https://nestjs.com) 12 com TypeScript 6, ESM e pnpm. Por enquanto é a base do projeto: fluxo de qualidade de código, Postgres no Docker, Prisma 8 e Swagger já configurados.

### Pré-requisitos

| Ferramenta                                                       | Para quê                                    | Observação                                                                                                    |
| ---------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| git                                                              | Clonar o repositório                        | —                                                                                                             |
| [mise](https://mise.jdx.dev)                                     | Instalar Node e pnpm nas versões do projeto | Instalação no passo a passo abaixo                                                                            |
| [Docker](https://docs.docker.com/get-docker/) com Docker Compose | Rodar o Postgres e os testes de integração  | No Windows com WSL 2: Docker Desktop com a integração do WSL ativada (Settings → Resources → WSL Integration) |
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

| Comando            | Atalho do mise         | O que faz                                                            |
| ------------------ | ---------------------- | -------------------------------------------------------------------- |
| `pnpm start:dev`   | `mise run start:dev`   | Sobe a API em modo desenvolvimento, reiniciando a cada alteração     |
| `pnpm start:debug` | `mise run start:debug` | Igual ao anterior, com o debugger do Node habilitado                 |
| `pnpm build`       | `mise run build`       | Compila para `build/`                                                |
| `pnpm start:prod`  | `mise run start:prod`  | Roda a versão compilada (`node build/main`). Rode `pnpm build` antes |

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

**Prisma 8** é o ORM. O schema continua em `prisma/schema/`, no formato do Prisma 7, e o Prisma gera dele o **contrato** (`contract.json` e `contract.d.ts`), que substitui o antigo Prisma Client:

| Arquivo                                                    | Quem escreve | Papel                                                                                                                                                                                             |
| ---------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prisma/schema/`                                           | Você         | Schema do banco, um arquivo por módulo: `main.prisma` tem o datasource (com a lista `schemas` do Postgres), e cada módulo tem o seu (`auth.prisma`). O bloco `generator` é ignorado pelo Prisma 8 |
| `prisma.config.ts`                                         | Você         | Configuração da CLI do Prisma: caminho do schema e do contrato, e a `DATABASE_URL` (lida do `.env`)                                                                                               |
| `src/shared/frameworks-drivers/database/prisma.service.ts` | Você         | `PrismaService`: o client como provider do Nest, em `prismaService.db`, conectado na URL de `database.url` (ConfigService)                                                                        |
| `src/shared/shared.module.ts`                              | Você         | `SharedModule`, que exporta o `PrismaService` para os outros módulos                                                                                                                              |
| `src/shared/frameworks-drivers/database/generated/`        | Prisma       | O contrato: `contract.json` é lido pelo client, e `contract.d.ts` tem os tipos. **Não edite, mas versione**: o `pnpm install` não gera de novo                                                    |
| `migrations/app/<data>_<nome>/`                            | Prisma       | Uma migration: `migration.ts` tem as operações para revisar, `ops.json` é o que roda no banco e `migration.json` diz de qual versão do schema ela parte e em qual chega                           |
| `migrations/app/refs/db.json`                              | Prisma       | A versão do schema em que está o banco de desenvolvimento. A próxima migration parte dela                                                                                                         |
| `migrations/snapshots/`                                    | Prisma       | Uma cópia do contrato para cada versão do schema                                                                                                                                                  |

| Comando                                       | mise                  | O que faz                                                                       |
| --------------------------------------------- | --------------------- | ------------------------------------------------------------------------------- |
| `pnpm prisma contract emit`                   |                       | Gera o contrato de novo. Rode sempre que alterar um arquivo de `prisma/schema/` |
| `pnpm prisma migration plan --name <mudança>` |                       | Cria a migration da mudança, sem tocar no banco                                 |
| `pnpm db:migrate`                             | `mise run db:migrate` | Aplica as migrations no banco do `.env` (precisa do Postgres no ar)             |
| `pnpm db:studio`                              | `mise run db:studio`  | Abre o Prisma Studio para navegar pelos dados                                   |

Para mudar o banco, edite o schema e rode os três primeiros comandos, nessa ordem. Versione juntos o schema, o contrato e a pasta `migrations/`.

**Ids e datas.** Todo id é `uuid` (`@db.Uuid`) e toda data com hora é `timestamptz` com milissegundos (`@db.Timestamptz(3)`), como no modelo do banco.

**Banco local criado com o Prisma 7.** Rode uma vez `pnpm prisma db sign`. Ele confere se as tabelas batem com o contrato e registra isso no banco, sem mexer nas tabelas nem nos dados. Se ele recusar, as tabelas são de uma versão antiga do schema ou não existem: o `pnpm prisma db update` ajusta o banco e pergunta antes de apagar qualquer dado. Um banco vazio não precisa de nada disso: o `pnpm db:migrate` cria tudo.

Para usar o banco em um módulo, importe o `SharedModule` e injete o `PrismaService`. Os models ficam em `db.orm.<schema do Postgres>`:

```ts
@Injectable()
export class ClientesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string) {
    return this.clientes.first({ id });
  }

  private get clientes() {
    return this.prisma.db.orm.customers.Cliente; // depois de criar o model Cliente
  }
}
```

O `PrismaService` só abre a conexão na primeira query, então a API sobe mesmo com o Postgres fora do ar. O erro aparece na primeira operação no banco.

### Documentação da API: Swagger

A documentação OpenAPI junta as rotas dos controllers do Nest, geradas pelo `@nestjs/swagger`, e as do Better Auth, montadas em `src/configuration/swagger.ts`:

| Endereço                        | Conteúdo                                                                  |
| ------------------------------- | ------------------------------------------------------------------------- |
| http://localhost:3000/docs      | Interface do Swagger UI, para explorar e testar as rotas                  |
| http://localhost:3000/docs-json | O documento OpenAPI em JSON (para Postman, Insomnia, geradores de client) |

**Rotas do Better Auth no mesmo documento.** As rotas `/api/auth/*` não são controllers do Nest (a `@thallesp/nestjs-better-auth` entrega as requisições direto ao handler do Better Auth), então o `@nestjs/swagger` não as vê. O plugin [`openAPI`](https://www.better-auth.com/docs/plugins/open-api) do Better Auth gera o documento delas, e o `setupSwagger` junta esse documento ao do Nest:

- cada caminho ganha o prefixo `basePath` (`/api/auth`), declarado na configuração do Better Auth;
- as tags viram `better-auth`, `better-auth/email-otp` e `better-auth/admin`;
- o `bearerAuth` que o plugin põe em cada rota dá lugar aos esquemas de autorização do projeto (veja abaixo);
- a página própria do plugin (`/api/auth/reference`) fica desligada (`disableDefaultReference`), e a documentação fica só no `/docs`;
- as rotas desligadas em `disabledPaths` não aparecem (veja "Rotas do Better Auth ligadas").

Os erros dessas rotas seguem o formato do Better Auth (`{ code, message }`), não o `HttpErrorResponseDto`. Como o documento do Better Auth é gerado com `await`, o `setupSwagger` é assíncrono e o `main.ts` espera por ele.

**Como testar uma rota protegida no `/docs`.** Faça o login pelo próprio `/docs`: o navegador guarda os cookies e passa a enviá-los sozinho, sem preencher nada. O botão **Authorize** serve para testar como um app: o `accessToken` recebe o JWT de `GET /api/auth/token`, e o `refreshToken` recebe o header `set-auth-token` da resposta do login. As rotas dos controllers aceitam os cookies ou o `accessToken` (o padrão, com `addSecurityRequirements` no `swagger.ts`). A `POST /account/password` e as do Better Auth aceitam os cookies ou o `refreshToken`.

Ao criar rotas, documente as respostas com `@ApiOkResponse()`, `@ApiCreatedResponse()` ou `@ApiResponse({ status, description })`. DTOs com class-validator precisam de `@ApiProperty()` nos campos.

**Validação da entrada.** O corpo, a query e os parâmetros das rotas são validados por DTOs com [class-validator](https://github.com/typestack/class-validator). O `ValidationPipe` é global, registrado como `APP_PIPE` no `src/app.module.ts` (por isso os testes de integração também o recebem), com `whitelist` e `forbidNonWhitelisted`: um campo que o DTO não declara faz a requisição responder 400. Importe o DTO no controller como valor (`import { SetPasswordDto }`), nunca com `import type`: o pipe usa a classe em tempo de execução.

### Autenticação: Better Auth

A autenticação usa o [Better Auth](https://www.better-auth.com), integrado ao Nest pela [`@thallesp/nestjs-better-auth`](https://github.com/ThallesP/nestjs-better-auth). O módulo é o `src/modules/authenticate/`, dono do schema `auth` do Postgres, com as tabelas `users`, `sessions`, `accounts`, `verifications` e `jwks` (models em `prisma/schema/auth.prisma`, colunas em snake_case com `@map`). Ele chega ao banco pelo [`@prisma/orm-better-auth`](https://www.npmjs.com/package/@prisma/orm-better-auth), o adapter da própria Prisma. Nenhum outro módulo lê essas tabelas: o usuário logado chega pelo `@CurrentUser()`.

**Fluxo.** Todo usuário é cadastrado antes de entrar: o funcionário (atendente, mecânico ou gestor) por um gestor, o cliente pelo atendente (RF01). Qualquer um deles entra com um código enviado por e-mail e, se quiser, define uma senha (`POST /account/password`) e passa a poder entrar também com e-mail e senha.

| Rota                                                                                     | Para que serve                                                                                                                                        |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/auth/email-otp/send-verification-otp`                                         | Envia o código por e-mail (`{ email, type: "sign-in" }`)                                                                                              |
| `POST /api/auth/sign-in/email-otp`                                                       | Entra com o código (`{ email, otp }`). Só para usuário cadastrado                                                                                     |
| `POST /account/password`                                                                 | Define a senha de quem ainda não tem (`{ password }`, logado)                                                                                         |
| `POST /api/auth/sign-in/email`                                                           | Entra com e-mail e senha                                                                                                                              |
| `POST /api/auth/email-otp/request-password-reset` e `/api/auth/email-otp/reset-password` | Redefine a senha com um código por e-mail                                                                                                             |
| `POST /api/auth/change-password`                                                         | Troca a senha pedindo a atual (`{ currentPassword, newPassword }`, logado). Encerra todas as sessões do usuário e já devolve os tokens da sessão nova |
| `GET /api/auth/get-session`                                                              | Devolve a sessão e o usuário logado, com nome, e-mail e papel (`user.role`)                                                                           |
| `GET /api/auth/token`                                                                    | Troca o refresh token de um app por um JWT. A aplicação web não precisa dela                                                                          |
| `POST /api/auth/admin/create-user`                                                       | Gestor cria um usuário (`{ name, email, password?, role }`). Sem senha, ele entra pelo código                                                         |
| `POST /api/auth/admin/set-role`, `/api/auth/admin/set-user-password` e outras `/admin/*` | Gestor troca o papel, redefine a senha, lista e bane usuários                                                                                         |

As rotas `/api/auth/*` são do próprio Better Auth e aparecem no `/docs` com as tags `better-auth` (veja "Documentação da API: Swagger").

**Rotas do Better Auth ligadas.** Ficam ligadas só as rotas que o projeto usa: as da tabela acima, `GET /api/auth/ok`, `POST /api/auth/sign-out` e as do gestor em `/api/auth/admin/*` (criar, consultar, trocar papel e senha, banir, encerrar sessões, remover e entrar como outro usuário). As demais estão em `DISABLED_PATHS` (`frameworks-drivers/better-auth/disabled-paths.ts`), passado ao `disabledPaths`: respondem 404 e não aparecem no `/docs`. Ficam desligadas, entre outras, as que deixariam o usuário mudar a própria conta por fora das regras: trocar o e-mail (`/change-email`, `/email-otp/change-email`; o e-mail é do Customers, ADR 005), o nome (`/update-user`) e apagar a conta (`/delete-user`). O `disabledPaths` só barra a chamada HTTP: o `auth.api.*`, usado pelos guards e pelos adapters, continua funcionando. Ele compara o caminho exato, então rotas com parâmetro (`/callback/:id`, `/reset-password/:token`) só saem do `/docs`; no servidor elas falham sozinhas, porque não há login social nem redefinição por link configurados. Toda rota que algum papel usa (cliente, atendente, mecânico ou gestor) aparece no `/docs`, e o `swagger.spec.ts` confere a lista exata das rotas documentadas, do Nest e do Better Auth: rota nova, ligada ou escondida do Swagger muda essa lista. Para ligar uma rota, tire-a do `DISABLED_PATHS` e acrescente-a à lista esperada no `swagger.spec.ts`.

**JWT e refresh token.** Quem entra recebe dois tokens. A aplicação web os recebe em cookies, e um app (React Native) os recebe e envia em headers:

|                      | JWT (access token)                                                                        | Refresh token                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| **Para que serve**   | Autentica cada requisição. A API confere a assinatura e a validade, sem consultar o banco | Consegue outro JWT quando o atual vence. É a sessão do Better Auth, gravada em `auth.sessions` |
| **Na aplicação web** | Cookie `better-auth.session_data`, vale 5 minutos                                         | Cookie `better-auth.session_token`, vale 7 dias a partir do login                              |
| **No app**           | Corpo de `GET /api/auth/token`, vale 15 minutos                                           | Header `set-auth-token` da resposta do login, vale os mesmos 7 dias                            |

- **Na web, o front-end não mexe em token.** O navegador guarda os cookies e os envia sozinho. Eles são `HttpOnly` (o JavaScript da página não os lê), `SameSite=Lax` e, quando a `BETTER_AUTH_URL` é `https`, `Secure` e com o prefixo `__Secure-` no nome. Quando o JWT vence, o `AuthGuard` lê a sessão pelo refresh token e grava outro JWT no cookie da própria resposta, que sai com `Cache-Control: no-store` para nenhum cache guardar o cookie de alguém. O front-end precisa estar na mesma origem da API (em desenvolvimento, pelo proxy do servidor dele), porque a API não libera CORS. Pela mesma razão, um `POST`, `PATCH`, `PUT` ou `DELETE` que o navegador faz a partir de outra origem responde 403: é o [`app.enableCsrfProtection()`](https://docs.nestjs.com/security/csrf) do Nest, no `main.ts` e no `startApp` dos testes, que confere o `Sec-Fetch-Site` e o `Origin`. O app, o Postman e o `curl` não mandam esses headers e passam.
- **No app, os tokens vão no header `Authorization`:**

  ```ts
  // Login. Guarde o refresh token no armazenamento seguro do aparelho (Keychain ou Keystore).
  const login = await fetch(`${API}/api/auth/sign-in/email`, {
    method: 'POST',
    credentials: 'omit',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const refreshToken = login.headers.get('set-auth-token');

  // Troca o refresh token por um JWT. Repita quando uma rota responder 401.
  const response = await fetch(`${API}/api/auth/token`, {
    credentials: 'omit',
    headers: { authorization: `Bearer ${refreshToken}` },
  });
  const { token } = await response.json();

  // As rotas da API recebem o JWT.
  await fetch(`${API}/work-orders`, {
    credentials: 'omit',
    headers: { authorization: `Bearer ${token}` },
  });
  ```

  O `credentials: 'omit'` é necessário porque o React Native guarda e reenvia cookies sozinho, mas não manda `Origin`, e o Better Auth responde 403 a um `POST` com cookie e sem `Origin`.

- **O refresh token não muda a cada uso, e o uso não estende os 7 dias.** O prazo conta a partir do login. Quando acaba, a API responde 401 e a pessoa entra de novo, então um token copiado não vale para sempre. Antes disso, ele deixa de valer no `POST /api/auth/sign-out`, na troca de senha ou quando um gestor encerra a sessão ou bane o usuário.
- **Encerrar a sessão não cancela o JWT que já saiu.** Ele vale até vencer, no máximo 5 minutos na web e 15 no app, porque a API não consulta o banco. O mesmo atraso vale para a troca de papel. As operações sensíveis não esperam: `/api/auth/admin/*`, `/api/auth/change-password`, `/account/password` e `GET /api/auth/token` sempre conferem a sessão no banco.
- **Onde está configurado** (`frameworks-drivers/better-auth/auth.ts`):
  - `session.cookieCache` com `strategy: 'jwt'` grava o JWT da web no cookie, assinado com o `BETTER_AUTH_SECRET`.
  - [`session.disableSessionRefresh: true`](https://www.better-auth.com/docs/concepts/session-management#disable-session-refresh) conta os 7 dias a partir do login. No padrão do Better Auth, a contagem recomeça quando a sessão é usada depois de 1 dia, e um token copiado valeria enquanto alguém o usasse.
  - O plugin [`jwt`](https://www.better-auth.com/docs/plugins/jwt) emite o JWT do app, só com o id e o papel, porque qualquer um que tenha um JWT consegue ler o conteúdo dele. O par de chaves fica em `auth.jwks`, com a chave privada cifrada pelo `BETTER_AUTH_SECRET`. O `BetterAuthAccessTokenVerifierAdapter` confere a assinatura com o [`jose`](https://github.com/panva/jose) e guarda as chaves públicas em memória. Ele volta ao banco a cada 10 minutos, ou antes, se aparecer uma chave que ele não conhece, mas nunca duas vezes em 30 segundos: assim ninguém força consultas ao banco com tokens falsos.
  - O plugin [`bearer`](https://www.better-auth.com/docs/plugins/bearer) aceita o refresh token no header. Com `requireSignature: true`, o token gravado no banco não serve sozinho: falta a assinatura, que só quem fez login recebe.
  - `advanced.database.generateId: 'uuid'` faz o Better Auth criar os ids como [`uuid`](https://www.better-auth.com/docs/concepts/database#uuids). Assim outro módulo guarda o id do usuário numa coluna `uuid`. O padrão dele é um texto de 32 letras e números.
  - O `hooks.before` (`hooks.ts`, na mesma pasta) faz o `GET /api/auth/token` conferir a sessão no banco. Sem ele, os cookies de uma sessão já encerrada ainda conseguiriam um JWT novo de 15 minutos.

**Regras.**

- **Toda rota exige login.** Dois guards globais (`APP_GUARD`), cada um com uma responsabilidade, registrados nessa ordem no `authenticate.module.ts`: o `AuthGuard` (`src/shared/interface-adapters/auth/auth.guard.ts`) autentica pelo JWT do header `Authorization` ou, sem ele, pelos cookies, põe o usuário na requisição e responde 401 a quem não tem um token válido; o `PermissionsGuard` (`permissions.guard.ts`) autoriza, confere o `@RequirePermissions` da rota e responde 403. A ordem importa: o `PermissionsGuard` usa o usuário que o `AuthGuard` deixou na requisição. O guard global da `@thallesp/nestjs-better-auth` fica desligado (`disableGlobalAuthGuard`). Os controllers usam só os decorators de `src/shared/interface-adapters/auth/`, nunca os da lib:
  - `@Public()`: rota aberta. Se houver um token válido, o usuário ainda chega no `@CurrentUser()`.
  - `@RequireSession()`: a rota confere a sessão no banco em vez de confiar no JWT, e o app envia nela o refresh token. Use nas rotas que repassam os headers ao `auth.api`, que só conhece a sessão (como `/account/password`), e nas que não podem esperar o JWT vencer.
  - `@RequirePermissions({ supply: ['create'] })`, no método ou na classe (o do método vale no lugar do da classe): a rota diz a ação que exige, e quem não tem a permissão recebe 403. Os recursos e as ações vêm de `PERMISSIONS` (`src/shared/application/auth/permissions.ts`), então uma ação que não existe quebra o `pnpm typecheck`. Sem `@RequirePermissions`, qualquer usuário logado passa, inclusive o cliente: toda rota de funcionário precisa dele (RF21).
  - `@CurrentUser() user: AuthenticatedUser`: o usuário logado (`id` e `role`). Para mostrar nome e e-mail, o front-end usa o `GET /api/auth/get-session`.
- **Better Auth só em `frameworks-drivers`.** Os guards usam três portas de `src/shared/application/auth/`: `AccessTokenVerifier` (confere o JWT do header), `SessionReader` (lê os cookies ou a sessão) e `PermissionChecker` (pergunta ao Better Auth com `auth.api.userHasPermission`). O `SetPasswordUseCase` define a senha pela porta `PasswordSetter`. O `SessionReader` e o `PasswordSetter` recebem os headers da requisição, porque o Better Auth identifica o usuário pelo refresh token, no cookie ou no header. Quem conhece o Better Auth são os adapters em `src/modules/authenticate/frameworks-drivers/better-auth/` (`BetterAuthAccessTokenVerifierAdapter`, `BetterAuthSessionReaderAdapter`, `BetterAuthPermissionCheckerAdapter`, `BetterAuthPasswordSetterAdapter`), ligados às portas no `authenticate.module.ts`. Os adapters usam só a API pública da biblioteca (`auth.api.*`), nunca o contexto interno (`auth.$context`, `internalAdapter`), que não faz parte do contrato e muda entre versões. Só o `hooks.ts` usa o `ctx.context.internalAdapter`, que a [documentação dos hooks](https://www.better-auth.com/docs/concepts/hooks#internal-adapter) oferece para isso. Trocar de biblioteca é escrever outros adapters, sem mexer em controller nem em caso de uso.
- **Códigos de erro do Better Auth ficam num arquivo só.** `src/modules/authenticate/frameworks-drivers/better-auth/better-auth-error-codes.ts` exporta `BETTER_AUTH_ERROR_CODES`, separado por categoria (hoje só `password`). Os códigos da biblioteca são checados contra o tipo `auth.$ERROR_CODES` (`satisfies`), então um código que deixar de existir numa versão nova quebra o `pnpm typecheck`. Código de produção não compara string de erro solta; os testes mantêm o texto literal de propósito, porque ele é o contrato da API.
- **Trocar a senha.** É a rota do próprio Better Auth, `POST /api/auth/change-password`. O `hooks.before` (`hooks.ts`) põe sempre `revokeOtherSessions: true` no pedido, ainda que o cliente mande `false`: toda troca de senha encerra todas as sessões do usuário, inclusive a atual, e o Better Auth cria uma sessão nova. Os tokens dela vêm na resposta (`Set-Cookie` para a web, `set-auth-token` para o app), para quem trocou a senha continuar logado. Os erros vêm no formato do Better Auth, com 400: `INVALID_PASSWORD` se a senha atual está errada, `CREDENTIAL_ACCOUNT_NOT_FOUND` para quem ainda não tem senha, `PASSWORD_TOO_SHORT` e `PASSWORD_TOO_LONG`.
- **Definir a senha.** O `SetPasswordController` repassa os headers (`@Headers()`) e a senha ao `SetPasswordUseCase`. O `BetterAuthPasswordSetterAdapter` chama o `auth.api.setPassword`, que exige a sessão nos headers e recusa quem já tem senha. O adapter troca esse erro pelo `PasswordAlreadySetError`, e o `DomainErrorFilter` responde 400. O tamanho da senha (8 a 128) é validado no `SetPasswordDto` e de novo pelo Better Auth. Esta rota é nossa porque o Better Auth só oferece o `setPassword` no servidor, sem rota HTTP.
- **Redefinir a senha encerra as sessões.** Vale para o código por e-mail (`revokeSessionsOnPasswordReset`) e para o gestor que troca a senha de alguém (`/admin/set-user-password`, pelo `hooks.after`). Um JWT já emitido ainda vale até vencer: 5 minutos na web, 15 no app.
- **O que o `hooks.ts` recusa nas rotas do gestor**, com 400, porque o Better Auth deixaria passar:
  - senha com menos de 8 caracteres no `/admin/create-user` (`PASSWORD_TOO_SHORT`). Vale também para o `pnpm auth:create-manager`;
  - mais de um papel no `/admin/create-user`, `/admin/set-role` e `/admin/update-user` (`EXACTLY_ONE_ROLE_REQUIRED`). Cada usuário tem um papel só, o da coluna `users.role`;
  - um id de usuário que não é `uuid`, no corpo ou na query (`VALIDATION_ERROR`). Sem isso, quem recusaria o valor seria o Postgres, e a rota responderia 500.
- **Tudo ou nada.** O `prismaAdapter` usa `transaction: true`: se uma etapa da troca de senha, da redefinição ou da criação de usuário falhar, nenhuma é gravada.
- **Papéis e permissões.** O plugin `admin` do Better Auth guarda o papel na coluna `users.role` (é o grupo de acesso do modelo do banco, sem tabela própria): `customer` (padrão de quem é criado sem papel), `attendant`, `mechanic` e `manager`, os perfis da Linguagem Ubíqua no Confluence (Atendente, Mecânico e Gestor). Os nomes ficam em `src/shared/application/auth/roles.ts` (`ROLES`), e os recursos da oficina com as ações de cada um em `src/shared/application/auth/permissions.ts` (`PERMISSIONS`), para qualquer módulo usar sem importar o `authenticate`. Quem pode o quê fica em `src/modules/authenticate/frameworks-drivers/better-auth/permissions.ts`: o `ac` junta as ações do plugin admin (`defaultStatements.user` e `.session`, as constantes oficiais) e as da oficina, e o objeto `roles` tem um `ac.newRole` por papel (`satisfies Record<Role, …>`, então um papel sem permissões quebra o `pnpm typecheck`). Tudo é escrito chave por chave, sem spread. Cada papel tem só o que os RFs dão a ele: o atendente cadastra cliente e veículo, abre, cancela e entrega a OS e reenvia o orçamento; o mecânico diagnostica, monta e envia o orçamento e finaliza; o cliente lê a OS e aprova ou reprova o orçamento; o gestor cuida de estoque, peças, catálogo de serviços e relatórios, lê as OS e administra usuários (`adminAc.statements`, e é o `adminRoles` do plugin). O gestor não herda o que o atendente faz. Usuários sem papel (criados antes do plugin) contam como `customer`.
- **Funcionário também entra pelo código.** Cliente e funcionário seguem as mesmas regras: entram pelo código ou com senha, e redefinem a senha pelo código. Em troca, a conta de um funcionário fica tão protegida quanto a caixa de e-mail dele, inclusive a do gestor, que administra usuários.
- **Primeiro gestor.** Crie com `pnpm auth:create-manager --name "Nome" --email gestor@oficina.com --password "senha-forte"` (ou `mise run auth:create-manager -- --name ...`, com os mesmos argumentos depois do `--`) (precisa do banco migrado). O script (`scripts/seed/create-manager.ts`) roda direto do TypeScript com o [`tsx`](https://tsx.is), sem build. Um script que sobe a aplicação usa `node --import tsx/esm`, e não o comando `tsx`, que carrega uma segunda cópia do `@nestjs/core` para os pacotes CommonJS e impede o Nest de montar o `ThrottlerGuard`. O `create-manager` sobe a aplicação sem servidor HTTP e chama o `createUser` do Better Auth, com o mesmo hash Argon2 da API. O gestor já nasce com o e-mail verificado (`data: { emailVerified: true }`), porque o Better Auth apaga a senha de uma conta com o e-mail não verificado no primeiro login pelo código. Para os outros usuários essa proteção fica ligada de propósito: a senha que o gestor dá, ao criar ou depois, só vale até o primeiro login pelo código. O caminho é criar sem senha e deixar a pessoa definir a dela (`POST /account/password`), que não é apagada. Scripts de terminal ficam em `scripts/`, fora do `src/`: não entram no build da aplicação nem na cobertura. Os próximos funcionários são criados por esse gestor.
- **Ninguém se cadastra sozinho** (ADR 005). Ficam desligados o cadastro com senha (`emailAndPassword.disableSignUp`) e o cadastro pelo código (`emailOTP.disableSignUp`). O acesso do cliente vai ser criado pelo `authenticate` quando o Customers publicar `CustomerRegistered`; até esse consumidor existir, um gestor cria o cliente pelo `/api/auth/admin/create-user`, com `role: "customer"` e sem senha. Um e-mail sem cadastro que pede o código recebe a mesma resposta 200 de um e-mail cadastrado, mas nenhum código é gerado e nenhum e-mail sai: a rota não revela quem tem conta nem serve para mandar e-mail a qualquer endereço. O e-mail é verificado no primeiro login pelo código.
- **Código:** 6 dígitos, vale 5 minutos, aceita 3 tentativas e é gravado com hash. O envio passa pela porta `EMAIL_SENDER`, implementada pelo `NodemailerEmailSenderAdapter`, que envia por SMTP com o [Nodemailer](https://nodemailer.com) e o remetente `EMAIL_FROM`, inclusive em desenvolvimento. O envio exige TLS (`requireTLS`): se o servidor não oferecer, o e-mail não sai, e nem a senha do SMTP nem o código passam em texto puro. Hoje o SMTP é o do Gmail, com a senha de app da conta da oficina. O Gmail usa a conta autenticada como remetente, por isso o `EMAIL_FROM` é o mesmo endereço do `SMTP_USER`. Trocar de provedor (SES, Resend, Brevo) é só mudar as variáveis `SMTP_*`.
- **Senha:** de 8 a 128 caracteres, com hash Argon2id (64 MiB, 3 passes, paralelismo 4) e o `PASSWORD_PEPPER` como segredo do Argon2. O pepper fica fora do banco: um vazamento só do banco não permite quebrar as senhas. **Trocar ou perder o pepper invalida todas as senhas**, e os usuários precisam redefinir pelo código.
- **Rate limit.** Ligado em `development` e `production`, desligado em `test`. Há dois limites, porque chamadas feitas pelo servidor com `auth.api` não passam pelo do Better Auth:
  - **Rotas do Better Auth** (`/api/auth/*`), por IP e com os padrões dele: login (`/sign-in/*`) e troca de senha (`/change-password`) com 3 tentativas a cada 10 s, as rotas de código por e-mail com 3 a cada 60 s, o resto com 100 a cada 10 s. Ao passar do limite, a resposta é 429 com o header `X-Retry-After` (segundos).
  - **Rota `POST /account/password`**, que chama o `auth.api` por dentro: o [`@nestjs/throttler`](https://github.com/nestjs/throttler), com 3 tentativas a cada 10 s **por usuário** (`accountThrottlerOptions`, em `frameworks-drivers/throttler/`, e `@UseGuards(ThrottlerGuard)` no `SetPasswordController`). Sem ele, uma sessão aberta poderia ocupar o servidor com hashes Argon2 (64 MiB cada um), porque o Better Auth calcula o hash antes de recusar quem já tem senha. Conta pelo usuário, e não pelo IP, porque a rota exige sessão: trocar de IP não burla o limite, e clientes atrás do mesmo IP (Wi-Fi da oficina, CGNAT da operadora) não dividem o contador. Ao passar do limite, a resposta é 429 com o header `Retry-After`. A requisição sem sessão recebe 401 antes e não conta.

  Os dois guardam os contadores em memória: zeram ao reiniciar e não são divididos entre instâncias. Com mais de uma instância, troque para `storage: 'database'` ou `'secondary-storage'` no Better Auth e para um storage do Redis no throttler.

- **IP do cliente.** O IP é calculado num lugar só, o `req.ip` do Express, e vale para o rate limit do Better Auth e para o IP gravado na sessão:
  - O `clientIpMiddleware` grava o `req.ip` no header `x-client-ip`, por cima do que o cliente mandar, e o Better Auth lê só esse header (`ipAddressHeaders`). Ele roda nas rotas do Better Auth. Um controller nosso que crie sessão pelo `auth.api` também vai precisar dele (`consumer.apply(clientIpMiddleware)` no `authenticate.module.ts`). É o padrão que a [documentação do Better Auth](https://www.better-auth.com/docs/concepts/rate-limit#connecting-ip-address) indica quando o próprio servidor define o IP.
  - O `req.ip` segue o `trust proxy` do Express, que o `setupTrustProxy` (`src/configuration/trust-proxy.ts`) liga com a lista `TRUSTED_PROXIES`, no `main.ts` e no `startApp` dos testes.
  - **Sem `TRUSTED_PROXIES`** (local, sem proxy), nenhum proxy é confiável: o `req.ip` é o endereço da conexão, e o `X-Forwarded-For` é ignorado, porque qualquer cliente pode escrevê-lo.
  - **Com proxy no deploy** (load balancer, ingress, CDN), coloque em `TRUSTED_PROXIES` os IPs ou as faixas CIDR de **todos** os proxies do caminho, separados por vírgula. O Express lê o `X-Forwarded-For` da direita para a esquerda, pula os endereços da lista e usa o primeiro de fora, a mesma regra do `trustedProxies` do Better Auth. Um IP que o cliente inventa fica à esquerda e é ignorado. Se a conexão não vem de um proxy da lista, o `X-Forwarded-For` é ignorado inteiro, então chegar direto na aplicação não permite falsificar o IP.
  - **Com auto scaling**, use as faixas das sub-redes do load balancer (por exemplo, as sub-redes do ALB na VPC), não os IPs dos nós, que mudam. Não use uma faixa larga que também inclua clientes, como `10.0.0.0/8` inteira. Sem a lista, atrás de um proxy, o `req.ip` vira o IP do proxy, e todos os clientes dividem o mesmo contador do login.
  - Foi escolhida a lista, e não o número de saltos (`trust proxy: 1`): com saltos, quem chegasse direto na aplicação, sem passar pelo proxy, escolheria o próprio IP. `true` nunca deve ser usado, porque faz o Express confiar no primeiro IP do header, que o cliente escreve.
- **Body parser.** O `main.ts` cria a aplicação com `bodyParser: false`, porque o Better Auth lê o corpo bruto das rotas dele. A lib religa o parser de JSON e de formulário para as outras rotas. Os testes de integração também usam `createNestApplication({ bodyParser: false })` (no `startApp`).

**Ao mudar a configuração do Better Auth** (plugin novo, campo novo no usuário), as chamadas dele falham até o schema ter os campos que ele pede. O CLI oficial lista o que falta. Leve para `prisma/schema/auth.prisma`, com `@map` em snake_case e `@@schema("auth")`, e crie a migration. Importe cada plugin do próprio caminho (`better-auth/plugins/jwt`), como a documentação recomenda: o `better-auth/plugins` carrega todos.

```bash
pnpm dlx auth@<versão do better-auth> check --config <arquivo que exporta a instância>
pnpm prisma contract emit
pnpm prisma migration plan --name <mudança>
pnpm db:migrate
```

**Versões.** O `@prisma/orm-better-auth` aceita o Better Auth de 1.7.22 até antes da 1.8, por isso o `better-auth` está em `~1.7.31`. O `pnpm install` avisa que o `better-auth` pede o `prisma` 5, 6 ou 7. O aviso vem do adapter antigo dele, que o projeto não usa.

### Comunicação entre módulos: Mediator e Queue

Um módulo avisa os outros que algo aconteceu sem chamar nenhum deles diretamente. São duas peças, no mesmo desenho do lusiana-estoque, cada uma com **uma só** instância para a aplicação inteira, exportada pelo `SharedModule`:

- o **Mediator** acorda: o caso de uso avisa que salvou algo, e o relay do outbox do próprio módulo acorda para entregar. Quem consome faz o mesmo com o inbox;
- a **Queue** entrega: o relay publica a mensagem, e cada módulo interessado a grava no próprio inbox.

| Arquivo                                                                                  | Papel                                                                                                                                   |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `src/shared/application/mediator/mediator.interface.ts`                                  | A porta: `Mediator` (`registerHandler`, `notifyAll`), o token `MEDIATOR` e o mapa de avisos `MediatorEvents`                            |
| `src/shared/frameworks-drivers/mediator/in-process-mediator.adapter.ts`                  | `InProcessMediatorAdapter`: a implementação em memória, no mesmo processo                                                               |
| `src/shared/application/queue/queue.interface.ts`                                        | A porta: `Queue` (`publish`, `consume`), o token `QUEUE` e o mapa de mensagens `QueueMessages`                                          |
| `src/shared/frameworks-drivers/queue/in-memory-queue.adapter.ts`                         | `InMemoryQueueAdapter`: a implementação em memória (troque por RabbitMQ ou SQS sem mexer em quem usa a porta)                           |
| `src/shared/frameworks-drivers/queue/errors/queue-delivery-failed.error.ts`              | `QueueDeliveryFailedError`: a rejeição do `publish` quando algum consumidor falha, com a lista dos erros em `errors`                    |
| `src/shared/application/monitoring/error-reporter.interface.ts`                          | A porta `ErrorReporter` e o token `ERROR_REPORTER`                                                                                      |
| `src/shared/frameworks-drivers/monitoring/logger-error-reporter.adapter.ts`              | `LoggerErrorReporterAdapter`: registra o erro no Logger do Nest (troque por Sentry, por exemplo, sem mexer em quem usa a porta)         |
| `src/__test__/fakes/shared/fake-mediator.ts` e `src/__test__/fakes/shared/fake-queue.ts` | `FakeMediator` guarda em `notified` o que foi notificado; `FakeQueue` guarda em `published` o que foi publicado e tem `failNextPublish` |

**Como cada uma se comporta:**

| Método               | Comportamento                                                                                                                                                                              | Quem usa                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `mediator.notifyAll` | **Não espera** os handlers. Um handler que lança erro (ou cuja Promise rejeita) não derruba os outros nem quem notificou: o erro vai para o `ErrorReporter`, com o nome do evento          | O caso de uso, depois do `save`, só para acordar o relay do outbox; o consumidor, para acordar o processador do inbox |
| `queue.publish`      | **Espera** todos os consumidores da exchange. Se algum falhar, entrega aos outros mesmo assim e rejeita com `QueueDeliveryFailedError`. Cada um recebe uma **cópia congelada** da mensagem | Só o relay do outbox, que mantém a linha pendente quando a entrega falha                                              |
| `queue.consume`      | Inscreve um consumidor numa fila `<exchange>:<consumidor>`, por exemplo `work-orders.service-estimate-approved:stock`                                                                      | Os módulos que reagem ao evento                                                                                       |

Nos dois, os handlers são chamados na ordem em que se inscreveram, e um evento sem nenhum inscrito não é erro.

**Como usar.** Eventos entre módulos **sempre** passam pelo outbox do módulo que publica, como decidido no [C4 - Componentes](https://architeturefiap.atlassian.net/wiki/spaces/TC/pages/360449/C4+-+Componentes). O passo a passo completo está no guia [docs/comunicacao-entre-modulos.md](docs/comunicacao-entre-modulos.md): quando usar evento ou interface pública, como declarar o evento, gravar no outbox, o relay, o inbox e o consumidor idempotente com a versão do agregado, os cenários de falha e os testes obrigatórios. Em resumo:

1. Cada módulo declara os próprios eventos no `MediatorEvents` (o aviso) e no `QueueMessages` (a mensagem), na pasta `integration-events/`. O compilador passa a recusar nome de evento e conteúdo errados.
2. O repositório grava o evento no outbox, na mesma transação da mudança. Depois do `save`, o caso de uso chama o `notifyAll` só para acordar o relay.
3. O relay (acordado pelo Mediator ou pelo `@Interval`) lê o outbox, entrega com o `queue.publish` e só marca a linha como processada se todos os consumidores aceitarem.
4. O consumidor só grava a mensagem no inbox do módulo dele, com o `eventId` como chave primária, e avisa pelo Mediator.
5. O processador do inbox chama o caso de uso, que é idempotente: ignora versão do agregado já aplicada e grava com update condicional. Se falhar, só esse módulo tenta de novo.

> [!IMPORTANT]
> Hoje só o Mediator e a Queue existem. O outbox, o relay e o inbox entram junto com o primeiro módulo que publicar um evento. Até lá, não publique na Queue direto de um caso de uso: ela entrega só na memória, e se a aplicação cair o evento some.

### Testes

Os testes rodam no [Vitest](https://vitest.dev), configurado em `vitest.config.ts` com dois projetos:

| Projeto       | Onde ficam os arquivos                  | Comando                 | Para quê                                                                                                            |
| ------------- | --------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `unit`        | `src/__test__/unit/**/*.spec.ts`        | `pnpm test`             | Classes criadas com `new` e fakes no lugar das dependências. Sem I/O, sem container do Nest e sem Docker            |
| `integration` | `src/__test__/integration/**/*.spec.ts` | `pnpm test:integration` | Postgres real e descartável (Testcontainers) e a aplicação real respondendo via HTTP. **Precisa do Docker rodando** |

Outros comandos:

| Comando                     | Atalho do mise                  | O que faz                                                                           |
| --------------------------- | ------------------------------- | ----------------------------------------------------------------------------------- |
| `pnpm test:all`             | `mise run test:all`             | Roda os dois projetos (é o que o pre-commit usa, então o commit precisa do Docker)  |
| `pnpm test:watch`           | `mise run test:watch`           | Testes unitários em modo watch                                                      |
| `pnpm test:cov`             | `mise run test:cov`             | Os dois projetos, com um relatório de cobertura somado em `coverage/`               |
| `pnpm test:debug`           | `mise run test:debug`           | Roda com o inspector do Node, para depurar                                          |
| `pnpm test:mutation`        | `mise run test:mutation`        | Teste de mutação com o Stryker (veja [Teste de mutação](#teste-de-mutação-stryker)) |
| `pnpm test:mutation:report` | `mise run test:mutation:report` | Abre no navegador o último relatório do Stryker                                     |

**Como a integração prepara o ambiente** (`src/__test__/integration/setup/`):

- **`global-setup.ts`**, antes de qualquer spec:
  - sobe um Postgres descartável com o [Testcontainers](https://testcontainers.com), na mesma imagem do `docker/compose.yml`;
  - roda `prisma db migrate` nele;
  - entrega a URL aos specs (`inject('databaseUrl')`).

  O banco de desenvolvimento nunca é usado, e uma migration que não aplica derruba a execução inteira. No fim, o container é parado.

- **`app.ts`**: `startApp(env?)` sobe a aplicação. Ela:
  - define todas as variáveis de ambiente com `vi.stubEnv`, então não depende do `.env`;
  - importa o `AppModule` só depois disso, porque o `ConfigModule` lê o ambiente na importação;
  - troca o `EMAIL_SENDER` pelo `FakeEmailSender`, para nenhum teste mandar e-mail de verdade;
  - escuta na porta 0;
  - devolve o `orm` do Prisma, para o spec ler o banco com `testApp.orm.<schema>.<Model>`.

  `stopApp` fecha a aplicação e desfaz os stubs. Nunca importe o `main.ts`.

- **`auth.ts`**:
  - `postJson`, que manda o `Origin` e o `Sec-Fetch-Site` como um navegador (`BROWSER_HEADERS`);
  - `getWithCookie`, `cookieOf` e `withoutJwt`, que tira o JWT dos cookies, como faz o navegador quando ele vence;
  - `sendFromMobileApp`, que manda o token no header `Authorization`, sem cookies, como o React Native;
  - `refreshTokenOf` e `accessTokenFor`, que pegam os dois tokens de um app;
  - `lastOtpSentTo`, que lê o código no e-mail capturado pelo fake;
  - `signInWithOtp`, para obter a sessão de um cliente;
  - `seedUser`, que cria um usuário de qualquer papel pela API do Better Auth, com o e-mail ainda não verificado; sem senha, ele entra pelo código.
- **`prisma.ts`**: `truncateAll` limpa `auth.users` e `auth.verifications`, e o `CASCADE` alcança sessões e contas. Cada spec chama no `beforeEach`.
- **Um arquivo por vez** (`fileParallelism: false`): os specs dividem o mesmo banco, e o `TRUNCATE` de um apagaria os dados do outro.

**Regras dos testes:**

- **Local.**
  - `unit/` e `integration/` espelham o `src/`: o teste de `src/configuration/env.ts` fica em `src/__test__/unit/configuration/env.spec.ts`. O teste de um script de `scripts/` fica em `src/__test__/integration/scripts/` e roda o comando de verdade.
  - Fakes ficam em `src/__test__/fakes/`, e builders em `src/__test__/utils/`, nas mesmas subpastas (`shared/` ou `modules/<módulo>/`). Exemplos: `makeAuthenticatedUser`, e `makeBetterAuth`/`makeBetterAuthOptionsFactory`, que montam o Better Auth real com fakes e um `PrismaService` que nunca conecta, para os unitários do módulo `authenticate`.
  - Os helpers são importados por caminho relativo. O alias `@/` aponta para `src/` (definido no `paths` do `tsconfig.json`) e funciona nos testes, no `tsc` e no build.
  - Nada de `src/__test__/` entra no build (o `tsconfig.build.json` exclui a pasta) nem na cobertura.
- **Vitest.**
  - Sem globals: importe `describe`, `it`, `expect` e `vi` de `vitest` em cada arquivo.
  - `clearMocks: true` já limpa os mocks antes de cada teste; nunca chame `vi.clearAllMocks()`.
- **Forma.**
  - Arquivos `.spec.ts`; `it` (nunca `test`), com título em inglês começando com `should`.
  - O alvo se chama `sut`. Ele e os dublês são declarados no escopo do módulo e recriados no `beforeEach`.
  - Um `describe` por classe ou função, sem aninhar.
  - Uma função pura é chamada pelo nome, sem `sut`.
  - Preparação, execução e verificação ficam separadas por **linha em branco, nunca por comentário**.
  - Num spec de integração, as leituras que juntam o estado para a verificação (`response.json()`, consultas no `testApp.orm`) fazem parte do bloco de execução.
  - Funções auxiliares do spec não levam `_` no nome.
- **Dublês.** Um dublê não pode substituir aquilo que a asserção quer provar.
  - **Estado** (o que foi enviado, gravado ou lido) usa um fake: uma classe que implementa a porta.
    - Ele devolve `Promise` explicitamente, sem `async`, e rejeita com `Promise.reject`.
    - Expõe o que recebeu em arrays públicos (`sent`, `calls`, `reported`).
    - Simula uma falha pelo campo `failure`.
  - **Comportamento excepcional** que o fake não produz usa `vi.spyOn`, assim como uma classe de terceiros que o teste não controla (`auth.api` do Better Auth, `Transporter.sendMail` do Nodemailer, `Logger`).
  - `as unknown as` só vale para objeto de framework que o teste não consegue montar (`ExecutionContext`, `Request` do Express, contexto de hook do Better Auth), nunca para uma porta.
  - Nunca use um objeto cheio de `vi.fn()` no lugar de uma porta.
- **Dados.** Use builders com `overrides` (`makeAuthenticatedUser({ role: 'attendant' })`) e tabelas com `it.each` de objetos (`'should ... $campo'`).
- **Asserções.**
  - Um teste de erro verifica duas coisas: o erro certo (`rejects.toThrow(ClasseDoErro)`, nunca `toThrow()` sem argumento) **e** que nada foi gravado.
  - Para "propaga sem traduzir", use `rejects.toBe(mesmaInstância)`.
  - Compare o objeto inteiro com `toEqual`/`toStrictEqual`, não campo a campo.
  - Use `not.toBeNull()`, nunca `toBeDefined()`, que aceita `null`.
  - Nunca use `await` na promise antes do `.rejects`.
- **Integração.**
  - Verifique o que só o banco ou o HTTP respondem: a linha gravada e lida de volta, a coluna `role`, o hash do código, os status 401, 403 e 429. As regras de negócio ficam nos unitários.
  - Leia o estado pelo `testApp.orm` (`all`, `firstOrThrow`), nunca pelo SQL enviado.
  - Um spec HTTP é um smoke test: um caminho feliz e uma requisição por tipo de erro. A validação campo a campo fica fora dele.
- Antes de aceitar um teste verde, pergunte qual implementação errada ele rejeitaria. Se a resposta for "nenhuma", o teste está vazio.
- **O que não testar:**
  - arquivo gerado (o contrato do Prisma, as migrations);
  - opção de configuração que o teste só repetiria, como `basePath: '/api/auth'`: a integração prova o efeito dela;
  - comportamento da biblioteca, e não do nosso código;
  - o que outro teste já pega. Na dúvida, tire o teste, quebre o código e veja se outro falha.
- **Cobertura mínima de 90%** em linhas, funções, branches e statements, somando os dois projetos. Não contam:
  - os próprios testes;
  - `*.module.ts`, `*.interface.ts` e `index.ts`;
  - `src/main.ts`.

Testes de integração que existem hoje:

| Arquivo                                                                                                        | O que garante                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/__test__/integration/configuration/swagger.spec.ts`                                                       | A aplicação sobe com a configuração real e serve o Swagger (`/docs` e `/docs-json`); o 401 com o `HttpErrorResponseDto` em todas as rotas dos controllers; a lista exata das rotas documentadas (as do Nest e só as do Better Auth que o projeto usa, em `/api/auth/*`), com as tags `better-auth`; os tokens que cada grupo de rotas aceita; o 400 de `/account/password` com os dois formatos de erro (`oneOf`); a `/api/auth/reference` responde 404                               |
| `src/__test__/integration/configuration/config-module-options.spec.ts`                                         | A `TRUSTED_PROXIES` escrita só no arquivo `.env` chega à configuração como lista                                                                                                                                                                                                                                                                                                                                                                                                      |
| `src/__test__/integration/configuration/csrf-protection.spec.ts`                                               | Um `POST /account/password` que outro site faz com o cookie do usuário responde 403 e não cria a senha, com ou sem o `Sec-Fetch-Site`                                                                                                                                                                                                                                                                                                                                                 |
| `src/__test__/integration/modules/authenticate/frameworks-drivers/better-auth/auth.spec.ts`                    | O código por e-mail guardado só como hash; o e-mail sem cadastro recebe 200 sem código, sem e-mail e sem usuário criado; cliente, atendente, mecânico e gestor cadastrados entram pelo código (e-mail verificado e sessão) e recebem o código de redefinição de senha; o login do funcionário com senha; as rotas desligadas (`/change-email`, `/email-otp/change-email`, `/update-user`) respondem 404 sem mudar o usuário; redefinir a senha pelo código encerra as sessões abertas |
| `src/__test__/integration/modules/authenticate/frameworks-drivers/better-auth/hooks.spec.ts`                   | As rotas do gestor: 400 para senha curta e para dois papéis, sem gravar nada, e para um id que não é `uuid`; a senha que o gestor define encerra as sessões daquele usuário, e só as dele; quem não é gestor recebe 403 e não encerra a sessão de ninguém                                                                                                                                                                                                                             |
| `src/__test__/integration/modules/authenticate/frameworks-drivers/better-auth/browser-cookies.spec.ts`         | Os cookies da aplicação web: `HttpOnly`, `SameSite=Lax`, 5 minutos e 7 dias; o JWT vale sem consultar o banco; quando vence, é renovado pelo refresh token, já com o papel atual; o uso não estende os 7 dias; a sessão encerrada responde 401, limpa os cookies e não consegue outro JWT; o JWT falsificado é ignorado                                                                                                                                                               |
| `src/__test__/integration/modules/authenticate/frameworks-drivers/better-auth/access-token.spec.ts`            | Os tokens de um app: o refresh token do login vira um JWT de 15 minutos, só com o id e o papel; nada além do refresh token assinado consegue um JWT; o `sign-out` encerra o refresh token                                                                                                                                                                                                                                                                                             |
| `src/__test__/integration/configuration/trust-proxy.spec.ts`                                                   | Com `TRUSTED_PROXIES`, a sessão grava o IP do cliente que veio no `X-Forwarded-For`: o endereço mais à direita, ignorando o inventado à esquerda, e pulando os proxies confiáveis da cadeia; a sessão criada pela troca de senha grava o mesmo IP, ainda que o cliente mande o próprio `x-client-ip`                                                                                                                                                                                  |
| `src/__test__/integration/modules/authenticate/frameworks-drivers/better-auth/auth-rate-limit.spec.ts`         | O quarto login ou a quarta troca de senha em 10 segundos responde 429, mesmo trocando o `X-Forwarded-For` (sem `TRUSTED_PROXIES`, o header é ignorado)                                                                                                                                                                                                                                                                                                                                |
| `src/__test__/integration/modules/authenticate/interface-adapters/controllers/account-rate-limit.spec.ts`      | A quarta tentativa do mesmo usuário de definir a senha em 10 segundos responde 429, mesmo vindo de um IP novo a cada vez; as tentativas de outro usuário atrás do mesmo IP não contam                                                                                                                                                                                                                                                                                                 |
| `src/__test__/integration/shared/interface-adapters/auth/guards.spec.ts`                                       | Os guards globais, na ordem certa, com um controller só do teste (`startApp({}, [controller])`): a rota com `@RequirePermissions` responde 401 sem token, com o JWT vencido ou com o refresh token no lugar do JWT; 403 para o mecânico e 200 para o gestor, tanto pelos cookies da web quanto pelo JWT do app                                                                                                                                                                        |
| `src/__test__/integration/modules/authenticate/interface-adapters/controllers/set-password.controller.spec.ts` | `POST /account/password`: 401 sem sessão ou com a sessão já encerrada; do app, aceita o refresh token e recusa o JWT; a senha definida passa a valer no login; a segunda tentativa responde 400 `PASSWORD_ALREADY_SET`                                                                                                                                                                                                                                                                |
| `src/__test__/integration/modules/authenticate/frameworks-drivers/better-auth/change-password.spec.ts`         | `POST /api/auth/change-password`: a troca encerra todas as sessões, mesmo que o cliente peça para manter as outras, e devolve os tokens de uma sessão nova, na web e no app; 401 com a sessão já encerrada; uma falha no meio da troca não muda a senha nem a sessão                                                                                                                                                                                                                  |
| `src/__test__/integration/scripts/seed/create-manager.spec.ts`                                                 | O `pnpm auth:create-manager` cria um gestor que entra com a senha, inclusive depois de um login pelo código                                                                                                                                                                                                                                                                                                                                                                           |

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

#### Teste de mutação: Stryker

Cobertura mostra que uma linha rodou, não que algum teste falharia se ela estivesse errada. O [Stryker](https://stryker-mutator.io) mede isso: ele altera o código de propósito (troca `===` por `!==`, esvazia uma string, apaga um bloco, inverte uma condição) e roda os testes contra cada alteração, chamada de mutante. Se algum teste falha, o mutante morreu; se todos passam, ele sobreviveu, e há um comportamento que nenhum teste verifica.

```bash
pnpm test:mutation           # ou: mise run test:mutation
pnpm test:mutation --force   # ignora o resultado anterior e testa todos os mutantes
pnpm test:mutation --mutate src/configuration/env.ts   # só um arquivo
pnpm test:mutation:report    # abre o relatório no navegador (ou: mise run test:mutation:report)
```

- **Só os testes unitários.** O runner do Vitest não escolhe projeto, então o Stryker usa o `vitest.mutation.config.ts`, que reaproveita o `vitest.config.ts` mantendo só o projeto `unit`. Sem Docker e em cerca de um minuto.
- **O que é mutado** fica em `mutate`, no `stryker.config.mjs`. Ficam de fora os testes, o contrato gerado pelo Prisma, os `*.module.ts`, os `*.interface.ts`, o `main.ts` e o que só a integração confere: `swagger.ts`, `trust-proxy.ts`, `config-module-options.ts`, as opções do Better Auth (`auth.ts` e `disabled-paths.ts`) e os `controllers/docs/` (metadados do Swagger, verificados pelo `swagger.spec.ts`).
- **Relatório** em `reports/mutation/index.html`, aberto pelo `pnpm test:mutation:report` (`scripts/reports/open-mutation-report.ts`, que usa o `open` no macOS, o `explorer.exe` no WSL, o `start` no Windows e o `xdg-open` no Linux). Ele mostra cada mutante na linha do código; os vermelhos sobreviveram, e clicar num deles mostra a alteração e os testes que rodaram.
- **Incremental.** O resultado fica em `reports/mutation/stryker-incremental.json`, e a próxima execução só testa de novo o que mudou. Depois de criar ou apagar um spec, ou de mexer na configuração do Vitest, rode com `--force`: o incremental reaproveita o resultado antigo e mostra uma nota que não é a atual. Depois de tirar um arquivo do `mutate`, apague esse JSON antes de rodar: nem o `--force` tira do relatório o resultado antigo do arquivo.
- **Nota mínima** (`thresholds`): o comando falha abaixo de 90% (`break`). De 95% para cima a nota aparece em verde, entre 90% e 95% em amarelo. Em 30/12/2026 estava em 96%: os mutantes que sobram são equivalentes, textos de erro ou linhas que só a integração confere (o controller, o `PrismaService`, o `@CurrentUser`). A mutação não roda no `validate` nem no pre-commit.
- **Mutante sobrevivente nem sempre é teste faltando.** Alguns são equivalentes: a alteração não muda o comportamento (por exemplo, `Buffer.from(pepper, 'utf8')` virar `Buffer.from(pepper, '')`, porque o Node já usa UTF-8 quando a codificação vem vazia). Esses ficam como estão.
- **Código que só a integração testa** (um repositório Prisma, por exemplo) fica sem cobertura no Stryker e puxa a nota para baixo. Quando um arquivo assim entrar, tire-o do `mutate` em vez de baixar a nota mínima.

### Variáveis de ambiente

A aplicação carrega o `.env` na inicialização, pelo `ConfigModule` do `@nestjs/config`. O `.env` está no `.gitignore`. O `.env.example` é versionado e serve de modelo: ao criar uma variável nova, adicione nos dois.

| Variável                                            | Valor local                                           | Uso                                                                                                                                                                 |
| --------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                          | `development`                                         | Ambiente de execução                                                                                                                                                |
| `PORT`                                              | `3000`                                                | Porta HTTP da API                                                                                                                                                   |
| `TRUSTED_PROXIES`                                   | vazio                                                 | Opcional. IPs ou faixas CIDR dos proxies na frente da API, separados por vírgula (`10.0.1.0/24,10.0.2.0/24`). Vazio: nenhum proxy é confiável. Veja "IP do cliente" |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `oficina`                                             | Credenciais e banco criados pelo container do Postgres. Só o `docker/compose.yml` usa: a API lê a `DATABASE_URL`                                                    |
| `POSTGRES_PORT`                                     | `5436`                                                | Porta do Postgres na sua máquina, também só do `docker/compose.yml`. Não é a 5432 porque as portas 5432 a 5435 já são usadas por outros projetos locais             |
| `DATABASE_URL`                                      | `postgresql://oficina:oficina@localhost:5436/oficina` | Conexão usada pela aplicação e pela CLI do Prisma. Escrita por extenso, sem `${...}`                                                                                |
| `OBSERVE_APP_KEY`, `OBSERVE_APP_SECRET`             | —                                                     | Opcionais. Chaves do [NestJS Observe](https://observe.nestjs.com) (monitoramento), que veio no template. Sem elas, o app roda normalmente e não envia telemetria    |
| `BETTER_AUTH_SECRET`                                | gerado com `openssl rand -base64 32`                  | Assina os cookies e o refresh token e cifra a chave privada do JWT. Trocar derruba todas as sessões e exige apagar as linhas de `auth.jwks`                         |
| `BETTER_AUTH_URL`                                   | `http://localhost:3000`                               | URL pública da API, usada pelo Better Auth para callbacks e checagem de origem                                                                                      |
| `PASSWORD_PEPPER`                                   | gerado com `openssl rand -base64 32`                  | Segredo do Argon2 nas senhas. Trocar invalida todas as senhas. Use um valor diferente do `BETTER_AUTH_SECRET`                                                       |
| `EMAIL_FROM`                                        | —                                                     | Remetente (`Nome <endereço>` ou só o endereço). No Gmail, o mesmo endereço do `SMTP_USER`                                                                           |
| `SMTP_HOST`                                         | —                                                     | Servidor SMTP (`smtp.gmail.com`)                                                                                                                                    |
| `SMTP_PORT`                                         | `587`                                                 | `587` usa STARTTLS; `465` usa TLS direto (`secure`)                                                                                                                 |
| `SMTP_USER`                                         | —                                                     | Usuário do SMTP (no Gmail, o endereço da conta)                                                                                                                     |
| `SMTP_PASSWORD`                                     | —                                                     | Senha do SMTP. No Gmail, a **senha de app** da conta, nunca a senha da conta                                                                                        |

Os valores do `.env.example` são só para desenvolvimento local. Nunca coloque senhas reais nele.

**Validação na inicialização.** As variáveis são validadas com [Zod](https://zod.dev) em `src/configuration/env.ts`, antes de qualquer módulo subir. Se alguma estiver faltando ou com valor inválido, a aplicação **não sobe** e lista todas as variáveis com problema de uma vez:

```
InvalidEnvironmentError: Variáveis de ambiente inválidas:
- NODE_ENV: Invalid option: expected one of "development"|"production"|"test"
- DATABASE_URL: Invalid URL
```

Regras atuais:

- `NODE_ENV` é obrigatória e precisa ser `development`, `production` ou `test`.
- `PORT` e `SMTP_PORT` são números inteiros de 0 a 65535, com padrão `3000` e `587`.
- `DATABASE_URL` é obrigatória e precisa ser uma URL `postgres://` ou `postgresql://`.
- `OBSERVE_APP_KEY` e `OBSERVE_APP_SECRET` são opcionais.
- `BETTER_AUTH_SECRET` e `PASSWORD_PEPPER` são obrigatórias, com pelo menos 32 caracteres.
- `BETTER_AUTH_URL` é obrigatória e precisa ser uma URL `http://` ou `https://`.
- `EMAIL_FROM`, `SMTP_HOST`, `SMTP_USER` e `SMTP_PASSWORD` são obrigatórias.

As `POSTGRES_*` não são validadas, porque a API não as lê: em produção, basta a `DATABASE_URL`.

Valor vazio (`PORT=`) conta como variável ausente.

**Leitura agrupada.** O código não lê `process.env` direto; a exceção são as chaves do Observe, no `app.module.ts`, que monta esse módulo antes de o `ConfigService` existir. O `src/configuration/configuration-env.ts` agrupa as variáveis por assunto, e cada parte da aplicação lê pelo `ConfigService`:

| Chave                                                                                        | Variável                                                             |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `app.port`                                                                                   | `PORT` (número, padrão `3000`)                                       |
| `app.trustedProxies`                                                                         | `TRUSTED_PROXIES` (lista, vazia por padrão)                          |
| `app.env`                                                                                    | `NODE_ENV`                                                           |
| `database.url`                                                                               | `DATABASE_URL`                                                       |
| `auth.secret`, `auth.url`, `auth.passwordPepper`                                             | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PASSWORD_PEPPER`           |
| `email.from`, `email.smtp.host`, `email.smtp.port`, `email.smtp.user`, `email.smtp.password` | `EMAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` |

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
│   │   ├── utils/               # builders compartilhados (ex.: utils/shared/make-authenticated-user.ts)
│   │   ├── unit/                # unitários (ex.: unit/modules/authenticate/domain/)
│   │   └── integration/         # Postgres descartável (Testcontainers) e a API via HTTP
│   │       └── setup/           # global-setup.ts, startApp, helpers de autenticação e do Prisma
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
│       ├── domain/
│       │   └── errors/          # DomainError, a base dos erros de domínio (code e kind)
│       ├── application/         # portas (interfaces e tokens de injeção)
│       │   ├── mediator/        # Mediator, o mapa de avisos MediatorEvents
│       │   ├── queue/           # Queue, o mapa de mensagens QueueMessages
│       │   ├── monitoring/      # ErrorReporter
│       │   ├── email/           # EmailSender
│       │   └── auth/            # papéis (ROLES), recursos e ações (PERMISSIONS) e as portas AccessTokenVerifier, SessionReader e PermissionChecker
│       ├── interface-adapters/
│       │   ├── auth/            # AuthGuard e PermissionsGuard globais e os decorators @Public, @RequireSession, @RequirePermissions, @CurrentUser
│       │   └── http/            # DomainErrorFilter, que traduz DomainError em resposta HTTP,
│       │                        # e os DTOs dos corpos de erro para o Swagger (dtos/)
│       └── frameworks-drivers/  # implementações das portas
│           ├── database/        # PrismaService
│           │   └── generated/   # contract.json e contract.d.ts, gerados pelo Prisma
│           ├── mediator/        # InProcessMediatorAdapter
│           ├── queue/           # InMemoryQueueAdapter
│           │   └── errors/      # QueueDeliveryFailedError
│           ├── monitoring/      # LoggerErrorReporterAdapter
│           └── email/           # NodemailerEmailSenderAdapter (SMTP) e createEmailSender, que monta o transporte SMTP
├── docs/
│   └── comunicacao-entre-modulos.md  # guia: eventos, outbox, inbox e consumidor idempotente
├── prisma/
│   └── schema/                  # schema do banco, um arquivo por módulo
│       ├── main.prisma          # generator, datasource e a lista de schemas do Postgres
│       └── auth.prisma          # schema auth: users, sessions, accounts, verifications, jwks
├── migrations/                  # migrations geradas pelo Prisma
├── docker/
│   └── compose.yml              # Postgres para desenvolvimento
├── scripts/
│   └── seed/
│       └── create-manager.ts    # cria o primeiro gestor (pnpm auth:create-manager)
├── prisma.config.ts             # configuração da CLI do Prisma
├── .env.example                 # modelo das variáveis de ambiente
├── .husky/                      # hooks do git (pre-commit, commit-msg)
├── .vscode/                     # configurações e extensões recomendadas do VS Code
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
│   ├── controllers/        # um controller por caso de uso (<caso-de-uso>.controller.ts), DTOs de HTTP em
│   │                       # controllers/dtos/ (class-validator, @ApiProperty)
│   │                       # e a documentação Swagger de cada rota em controllers/docs/
│   └── presenters/         # transformam a saída do caso de uso na resposta da API
├── frameworks-drivers/
│   ├── database/           # repositórios e DAOs com Prisma
│   ├── outbox/             # relay do outbox do módulo
│   ├── inbox/              # processador do inbox do módulo
│   └── subscribers/        # consumidores da Queue: gravam no inbox os eventos de outros módulos
└── integration-events/     # contratos dos eventos que o módulo publica (MediatorEvents e QueueMessages)

src/__test__/unit/modules/<módulo>/          # domain/ e application/, com fakes
src/__test__/integration/modules/<módulo>/   # frameworks-drivers/ e as rotas via HTTP, com Postgres real
```

As dependências apontam para dentro: `frameworks-drivers` → `interface-adapters` → `application` → `domain`. O `domain` não depende de nada (nem de Nest, nem de Prisma), e o caso de uso conhece só as portas e os DTOs dele. Um módulo nunca importa classes de outro módulo: a comunicação é pela interface pública ou por evento, como explica o guia [docs/comunicacao-entre-modulos.md](docs/comunicacao-entre-modulos.md).

**Buscar dados devolve DTO, sem passar pela entidade.** Os casos de uso ficam todos em `use-cases/`, mas há dois tipos, e o que muda entre eles é a porta que usam:

| Tipo                      | O que o caso de uso faz                                               | Porta que usa                                                                               | Exemplo                                                                      |
| ------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **Escrita** (muda estado) | Carrega a entidade, chama o método dela (onde está a regra) e salva   | **Repositório**: recebe e devolve a **entidade** (`findById`, `save`)                       | `ApproveServiceEstimateUseCase`: `findById` → `workOrder.approve()` → `save` |
| **Leitura** (busca dados) | Busca e repassa o DTO. Não cria entidade, não aplica regra de negócio | **DAO**: devolve o **DTO** pronto, já no formato da resposta (`listByStatus`, `getDetails`) | `ListWorkOrdersUseCase`: `workOrdersDao.listByStatus()` → DTO                |

Na leitura, montar a entidade só para convertê-la de volta em DTO é trabalho à toa: a entidade existe para proteger as regras na hora de mudar o estado, e buscar dados não muda nada. Por isso o DAO pode fazer a consulta do jeito mais barato (um `select` só com os campos da tela, um `join`) e devolver o DTO direto. O repositório nunca é usado para leitura de tela, e o DAO nunca é usado para alterar dados.

**Um controller por caso de uso.** Cada controller chama um só caso de uso, tem uma só rota e leva o nome dele: `set-password.controller.ts` chama o `SetPasswordUseCase`. Uma rota nova é um controller novo, mesmo quando o caminho se repete: um `GET` e um `POST` no mesmo caminho são dois controllers. Os testes seguem a mesma divisão, com um spec por controller.

**Documentação Swagger fora do controller.** As respostas de cada rota (`@ApiNoContentResponse`, `@ApiBadRequestResponse`...) ficam num decorator composto com o `applyDecorators` do Nest, em `controllers/docs/<rota>.docs.ts`, e o método do controller usa só ele (`@ApiSetPassword()`). O `@ApiTags` fica na classe. Os decorators do Swagger nunca vão para o caso de uso: eles descrevem a resposta HTTP, e o caso de uso não conhece HTTP.

**Formato dos erros no Swagger.** A API devolve dois formatos de erro, e cada um tem um DTO em `src/shared/interface-adapters/http/dtos/` para o Swagger:

| DTO                      | Quem responde assim                                                         | Corpo                                                                  |
| ------------------------ | --------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `DomainErrorResponseDto` | `DomainErrorFilter` (erro de domínio)                                       | `{ statusCode, code, message }`                                        |
| `HttpErrorResponseDto`   | o próprio Nest: `ValidationPipe` (400) e exceções HTTP, como o 401 do guard | `{ statusCode, message, error? }`, com `message` em lista na validação |

O 401 é declarado uma vez para todas as rotas no `src/configuration/swagger.ts` (`addGlobalResponse`), porque o `AuthGuard` é global; as rotas não repetem o `@ApiUnauthorizedResponse`. Uma rota `@Public()` também aparece com o 401 no `/docs`. Quando um status pode vir nos dois formatos (o 400 de uma rota com corpo validado e regra de domínio), o decorator da rota usa `oneOf` com `getSchemaPath` e registra os DTOs com `@ApiExtraModels`, como em `set-password.docs.ts`.

**Erros ficam junto do assunto a que pertencem**, numa pasta `errors/`, com um arquivo por erro no formato `<nome>.error.ts`. Por exemplo, `src/configuration/errors/invalid-environment.error.ts`. Nos módulos, os erros de domínio ficam em `src/modules/<módulo>/domain/errors/`.

**Erro de domínio vira HTTP num lugar só.** Todo erro de domínio estende `DomainError` (`src/shared/domain/errors/domain-error.ts`) e declara um `code` (`PASSWORD_ALREADY_SET`) e um `kind`. O `DomainErrorFilter` (`src/shared/interface-adapters/http/domain-error.filter.ts`), registrado como `APP_FILTER` no `app.module.ts`, traduz o `kind` em status e responde `{ statusCode, code, message }`. Por isso controller não tem `try/catch` nem `BadRequestException`: ele chama o caso de uso e deixa o erro subir.

| `kind`          | Status |
| --------------- | ------ |
| `INVALID_INPUT` | 400    |
| `UNAUTHORIZED`  | 401    |
| `FORBIDDEN`     | 403    |
| `NOT_FOUND`     | 404    |
| `CONFLICT`      | 409    |

Os outros erros seguem o tratamento padrão do Nest (o `ValidationPipe` responde 400 e um erro inesperado responde 500).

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
| [Stryker](https://stryker-mutator.io)                                            | Teste de mutação: confere se os testes unitários pegam código alterado          | `stryker.config.mjs`              |
| `pnpm audit`                                                                     | Procura vulnerabilidades conhecidas nas dependências                            | `pnpm-workspace.yaml` (overrides) |
| [Husky](https://typicode.github.io/husky)                                        | Executa as verificações nos hooks do git                                        | `.husky/`                         |
| [lint-staged](https://github.com/lint-staged/lint-staged)                        | Formata só os arquivos que estão no commit                                      | `package.json` → `lint-staged`    |
| [commitlint](https://commitlint.js.org)                                          | Valida a mensagem do commit (Conventional Commits)                              | `.commitlintrc`                   |

O ESLint usa as regras **com checagem de tipos** do typescript-eslint, ou seja, regras que dependem dos tipos do TypeScript (por exemplo, detectar uma condição que é sempre verdadeira). Os tipos vêm do `tsconfig.json`, pelo `projectService`.

### Preparando o ambiente

Nada além do [passo a passo de inicialização](#passo-a-passo): o `pnpm install` já ativa os hooks do git, e as extensões recomendadas do VS Code mostram os erros de lint e formatam ao salvar.

### Comandos

Cada comando existe como script do `package.json` e como task do mise. Os dois fazem exatamente a mesma coisa: use o que preferir.

| pnpm                        | mise                            | O que faz                                                                                                         |
| --------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `pnpm lint`                 | `mise run lint`                 | Roda o ESLint em `src/` e `scripts/`, testes incluídos. Falha com qualquer erro **ou aviso** (`--max-warnings=0`) |
| `pnpm lint:fix`             | `mise run lint:fix`             | Corrige automaticamente o que o ESLint souber corrigir                                                            |
| `pnpm format`               | `mise run format`               | Formata `src/` e `scripts/`, testes incluídos, com o Prettier                                                     |
| `pnpm format:check`         | `mise run format:check`         | Confere a formatação sem alterar arquivos                                                                         |
| `pnpm typecheck`            | `mise run typecheck`            | Checa os tipos (`tsc --noEmit`)                                                                                   |
| `pnpm test`                 | `mise run test`                 | Testes unitários                                                                                                  |
| `pnpm test:integration`     | `mise run test:integration`     | Testes de integração (precisa do Docker)                                                                          |
| `pnpm test:all`             | `mise run test:all`             | Todos os testes                                                                                                   |
| `pnpm test:cov`             | `mise run test:cov`             | Todos os testes com cobertura (mínimo de 90%)                                                                     |
| `pnpm test:mutation`        | `mise run test:mutation`        | Teste de mutação dos testes unitários com o Stryker. Relatório em `reports/mutation/index.html`                   |
| `pnpm test:mutation:report` | `mise run test:mutation:report` | Abre no navegador o último relatório do Stryker                                                                   |
| `pnpm audit:deps`           | `mise run audit:deps`           | Falha se houver vulnerabilidade **alta ou crítica** em qualquer dependência                                       |
| `pnpm validate`             | `mise run validate`             | Roda tudo o que o pre-commit roda: lint → typecheck → todos os testes → auditoria                                 |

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
│        ├─ pnpm test:all         → testes unitários e de integração (precisa do Docker)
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
$ eslint src/ scripts/ --max-warnings=0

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
