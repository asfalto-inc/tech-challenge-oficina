export interface EnvironmentIssue {
  variable: string;
  message: string;
}

export class InvalidEnvironmentError extends Error {
  constructor(readonly issues: EnvironmentIssue[]) {
    const lines = issues.map(
      (issue) => `- ${issue.variable}: ${issue.message}`,
    );
    super(`Variáveis de ambiente inválidas:\n${lines.join('\n')}`);
    this.name = 'InvalidEnvironmentError';
  }
}
