import {
  defineConfig,
  type TestProjectInlineConfiguration,
} from 'vitest/config';
import config from './vitest.config.js';

function isUnitProject(project: unknown): boolean {
  return (project as TestProjectInlineConfiguration).test?.name === 'unit';
}

export default defineConfig({
  resolve: config.resolve,
  test: {
    globals: config.test?.globals,
    environment: config.test?.environment,
    clearMocks: config.test?.clearMocks,
    projects: config.test?.projects?.filter(isUnitProject),
  },
});
