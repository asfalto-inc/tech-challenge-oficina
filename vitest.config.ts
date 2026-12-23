import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: false,
    environment: 'node',
    clearMocks: true,
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['test/unit/**/*.spec.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['test/integration/**/*.spec.ts'],
          fileParallelism: false,
          testTimeout: 20_000,
          hookTimeout: 60_000,
        },
      },
      {
        extends: true,
        test: {
          name: 'e2e',
          include: ['test/e2e/**/*.e2e-spec.ts'],
          testTimeout: 20_000,
          // O AppModule valida o ambiente ao ser importado: estas variáveis valem por cima
          // do .env, para o e2e rodar igual em qualquer máquina, até sem .env.
          env: {
            NODE_ENV: 'test',
            DATABASE_URL: 'postgresql://oficina:oficina@localhost:5436/oficina',
            POSTGRES_USER: 'oficina',
            POSTGRES_PASSWORD: 'oficina',
            POSTGRES_DB: 'oficina',
          },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      reportsDirectory: './coverage',
      include: ['src/**/*.ts'],
      exclude: [
        'src/generated/**',
        'src/**/*.module.ts',
        'src/**/*.interface.ts',
        'src/**/index.ts',
        'src/main.ts',
      ],
      thresholds: {
        lines: 90,
        functions: 90,
        branches: 90,
        statements: 90,
      },
    },
  },
});
