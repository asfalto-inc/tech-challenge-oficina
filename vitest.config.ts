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
          include: ['src/__test__/unit/**/*.spec.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['src/__test__/integration/**/*.spec.ts'],
          fileParallelism: false,
          testTimeout: 20_000,
          hookTimeout: 60_000,
        },
      },
      {
        extends: true,
        test: {
          name: 'e2e',
          include: ['src/__test__/e2e/**/*.e2e-spec.ts'],
          testTimeout: 20_000,
          env: {
            NODE_ENV: 'test',
            DATABASE_URL: 'postgresql://oficina:oficina@localhost:5436/oficina',
            POSTGRES_USER: 'oficina',
            POSTGRES_PASSWORD: 'oficina',
            POSTGRES_DB: 'oficina',
            BETTER_AUTH_SECRET: 'e2e-better-auth-secret-0123456789',
            BETTER_AUTH_URL: 'http://localhost:3000',
            PASSWORD_PEPPER: 'e2e-password-pepper-0123456789abc',
            EMAIL_FROM: 'Oficina <nao-responda@oficina.com.br>',
            AWS_REGION: 'us-east-1',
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
        'src/__test__/**',
        'src/shared/frameworks-drivers/database/generated/**',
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
