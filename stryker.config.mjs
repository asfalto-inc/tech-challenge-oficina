// @ts-check
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
const config = {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: { configFile: 'vitest.mutation.config.ts' },
  ignorePatterns: ['.claude'],
  mutate: [
    'src/**/*.ts',
    '!src/__test__/**',
    '!src/shared/frameworks-drivers/database/generated/**',
    '!src/**/*.module.ts',
    '!src/**/*.interface.ts',
    '!src/main.ts',
    '!src/configuration/swagger.ts',
    '!src/configuration/trust-proxy.ts',
    '!src/configuration/config-module-options.ts',
    '!src/modules/authenticate/frameworks-drivers/better-auth/auth.ts',
    '!src/modules/authenticate/frameworks-drivers/better-auth/options/disabled-paths.ts',
    '!src/**/controllers/docs/**',
  ],
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  incremental: true,
  incrementalFile: 'reports/mutation/stryker-incremental.json',
  thresholds: { high: 95, low: 90, break: 90 },
};

export default config;
