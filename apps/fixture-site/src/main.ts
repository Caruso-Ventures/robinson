import { createApp } from './app.js';
import { smtpMailer } from './mailer.js';
import { Store } from './store.js';

const port = Number(process.env.FIXTURE_PORT ?? 4100);
const host = process.env.FIXTURE_HOST ?? '127.0.0.1';
const baseUrl = process.env.FIXTURE_BASE_URL ?? `http://${host}:${port}`;
const smtpHost = process.env.SMTP_HOST ?? '127.0.0.1';
const smtpPort = Number(process.env.SMTP_PORT ?? 1025);

const app = createApp({
  store: new Store(),
  mailer: smtpMailer(smtpHost, smtpPort),
  baseUrl,
});

app.listen(port, host, () => {
  console.log(`fixture-site listening on ${baseUrl} (mail → smtp://${smtpHost}:${smtpPort})`);
});
