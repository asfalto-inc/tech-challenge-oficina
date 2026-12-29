import type { ChangePasswordInput } from '@/modules/authenticate/application/dtos/change-password-input.js';
import type { ChangePasswordOutput } from '@/modules/authenticate/application/dtos/change-password-output.js';
import type { PasswordChanger } from '@/modules/authenticate/application/ports/password-changer.interface.js';

export class FakePasswordChanger implements PasswordChanger {
  calls: ChangePasswordInput[] = [];
  failure: Error | undefined = undefined;
  sessionCookies: string[] = [
    'better-auth.session_token=new-session-token; Path=/; HttpOnly',
  ];

  change(input: ChangePasswordInput): Promise<ChangePasswordOutput> {
    if (this.failure !== undefined) {
      return Promise.reject(this.failure);
    }

    this.calls.push(input);

    return Promise.resolve({ sessionCookies: [...this.sessionCookies] });
  }
}
