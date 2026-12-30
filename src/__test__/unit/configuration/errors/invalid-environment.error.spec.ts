import { describe, expect, it } from 'vitest';
import { InvalidEnvironmentError } from '@/configuration/errors/invalid-environment.error.js';

describe('InvalidEnvironmentError', () => {
  it('should keep the issues and list each one on its own line in the message', () => {
    const issues = [
      { variable: 'NODE_ENV', message: 'Invalid option' },
      { variable: 'PORT', message: 'Invalid input' },
    ];

    const error = new InvalidEnvironmentError(issues);

    expect({
      name: error.name,
      message: error.message,
      issues: error.issues,
    }).toStrictEqual({
      name: 'InvalidEnvironmentError',
      message:
        'Variáveis de ambiente inválidas:\n- NODE_ENV: Invalid option\n- PORT: Invalid input',
      issues,
    });
  });
});
