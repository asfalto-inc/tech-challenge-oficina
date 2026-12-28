import type {
  PasswordSetter,
  SetPasswordInput,
} from '@/modules/authenticate/application/ports/password-setter.interface.js';

export class FakePasswordSetter implements PasswordSetter {
  calls: SetPasswordInput[] = [];
  failure: Error | undefined = undefined;

  set(input: SetPasswordInput): Promise<void> {
    if (this.failure !== undefined) {
      return Promise.reject(this.failure);
    }

    this.calls.push(input);

    return Promise.resolve();
  }
}
