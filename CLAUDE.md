# tech-challenge-oficina

NestJS 12 modular monolith for the FIAP Postech Tech Challenge (phase 1): a service order manager for a mechanic workshop. Team docs, code comments and user-facing strings are in Portuguese (pt-BR).

## Read before changing

- **Communication between modules** (events, Mediator, Queue, outbox, relay, inbox, idempotent consumers, calls through a module's public interface): read `docs/comunicacao-entre-modulos.md` before creating or changing any of these, and follow it. If a change has to deviate from it, update that doc in the same change.
- **Module layout** (folders of a module under `src/modules/<module>/` and where its tests go): `README.md`, section "Estrutura de um módulo". `src/modules/customers/` is the empty template, with every folder. `src/modules/authenticate/` has no `domain/`, `interface-adapters/` or `outbox/`: its users, sessions and routes belong to Better Auth, and it publishes no events. Its empty folders wait for the Customers events and for the staff names WorkOrders will ask for.
- **Setup, commands, tests, environment variables and code quality rules**: `README.md`.
- **Architecture decisions** (C4 diagrams, ADRs): Confluence space TC, starting at https://architeturefiap.atlassian.net/wiki/spaces/TC/pages/360449/C4+-+Componentes.

## Ground rules

- A module never reads another module's database schema and never imports another module's classes. Data from another module comes through its public interface or inside an event payload.
- One controller per use case: a controller calls a single use case, has a single route and takes its name (`create-customer.controller.ts` calls `CreateCustomerUseCase`). Two verbs on the same path are two controllers.
- Run `pnpm validate` (lint, typecheck, all tests, audit) before considering a change done; the pre-commit hook runs the same. It runs the integration project, which starts a throwaway Postgres with Testcontainers, so Docker must be running.

## Tests

- Before writing, changing or reviewing a test, load the `writing-vitest-tests` skill (`.claude/skills/writing-vitest-tests/`): it holds the general reasoning.
- The repo-specific rules live in `README.md`, section "Testes" ("Regras dos testes" and "Como a integração prepara o ambiente"), because this file and `.claude/` are git-ignored and never reach the team. Follow them as written; when a rule changes, change it there.
- Reference specs: `src/__test__/unit/shared/interface-adapters/auth/auth.guard.spec.ts` (unit, fake + `sut`) and `src/__test__/integration/modules/authenticate/frameworks-drivers/better-auth/hooks.spec.ts` (HTTP through `startApp`, state read through `testApp.orm`). A spec that needs a route of its own registers a test-only controller: `src/__test__/integration/shared/interface-adapters/auth/guards.spec.ts`.
