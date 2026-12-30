import { createTransport, type Transporter } from 'nodemailer';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import { NodemailerEmailSenderAdapter } from '@/shared/frameworks-drivers/email/nodemailer-email-sender.adapter.js';

const EMAIL_FROM = 'Oficina <nao-responda@oficina.com.br>';
const MESSAGE = {
  to: 'cliente@exemplo.com',
  subject: 'Seu código de acesso',
  text: 'Seu código: 123456',
};

let sut: NodemailerEmailSenderAdapter;
let transporter: Transporter;
let sendMailSpy: MockInstance<Transporter['sendMail']>;

beforeEach(() => {
  transporter = createTransport({ jsonTransport: true });
  sendMailSpy = vi.spyOn(transporter, 'sendMail');
  sut = new NodemailerEmailSenderAdapter(transporter, EMAIL_FROM);
});

describe('NodemailerEmailSenderAdapter', () => {
  it('should send one message from the configured address with only the text body', async () => {
    await sut.send(MESSAGE);

    expect(sendMailSpy).toHaveBeenCalledExactlyOnceWith({
      from: EMAIL_FROM,
      to: 'cliente@exemplo.com',
      subject: 'Seu código de acesso',
      text: 'Seu código: 123456',
    });
  });

  it('should add the html body when the message has one', async () => {
    await sut.send({ ...MESSAGE, html: '<p>Seu código: 123456</p>' });

    expect(sendMailSpy).toHaveBeenCalledExactlyOnceWith({
      from: EMAIL_FROM,
      to: 'cliente@exemplo.com',
      subject: 'Seu código de acesso',
      text: 'Seu código: 123456',
      html: '<p>Seu código: 123456</p>',
    });
  });

  it('should propagate a transport failure untranslated', async () => {
    const smtpError = new Error(
      'Invalid login: 535-5.7.8 Username and Password not accepted',
    );
    sendMailSpy.mockRejectedValue(smtpError);

    await expect(sut.send(MESSAGE)).rejects.toBe(smtpError);
  });
});
