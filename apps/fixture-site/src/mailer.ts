import nodemailer from 'nodemailer';

export interface OutgoingMail {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface Mailer {
  send(mail: OutgoingMail): Promise<void>;
}

const FROM = 'Fixture Co. <no-reply@fixture.test>';

/** Sends through SMTP. Locally that's Mailpit on 127.0.0.1:1025, which never delivers anywhere. */
export function smtpMailer(host: string, port: number): Mailer {
  const transport = nodemailer.createTransport({ host, port, secure: false });
  return {
    async send(mail) {
      await transport.sendMail({ from: FROM, ...mail });
    },
  };
}

/** Collects mail in memory, for unit tests. */
export function memoryMailer(): Mailer & { sent: OutgoingMail[] } {
  const sent: OutgoingMail[] = [];
  return {
    sent,
    async send(mail) {
      sent.push(mail);
    },
  };
}
