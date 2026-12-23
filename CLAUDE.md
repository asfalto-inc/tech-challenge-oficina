# tech-challenge-oficina

NestJS 12 modular monolith for the FIAP Postech Tech Challenge (phase 1): a service order manager for a mechanic workshop. Team docs, code comments and user-facing strings are in Portuguese (pt-BR).

## Read before changing

- **Communication between modules** (events, Mediator, Queue, outbox, relay, idempotent consumers, calls through a module's public interface): read `docs/comunicacao-entre-modulos.md` before creating or changing any of these, and follow it. If a change has to deviate from it, update that doc in the same change.
- **Module layout** (folders of a module under `src/modules/<module>/` and where its tests go): `README.md`, section "Estrutura de um módulo". `src/modules/authenticate/` is the empty template.
- **Setup, commands, tests, environment variables and code quality rules**: `README.md`.
- **Architecture decisions** (C4 diagrams, ADRs): Confluence space TC, starting at https://architeturefiap.atlassian.net/wiki/spaces/TC/pages/360449/C4+-+Componentes.

## Ground rules

- A module never reads another module's database schema and never imports another module's classes. Data from another module comes through its public interface or inside an event payload.
- Run `pnpm validate` (lint, typecheck, all tests, audit) before considering a change done; the pre-commit hook runs the same.
