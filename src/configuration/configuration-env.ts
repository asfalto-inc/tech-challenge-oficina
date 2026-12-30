export default () => ({
  app: {
    port: _toNumber(process.env.PORT, 3000),
    env: process.env.NODE_ENV,
    trustedProxies: _toList(process.env.TRUSTED_PROXIES),
  },
  database: {
    url: process.env.DATABASE_URL,
    user: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    dbName: process.env.POSTGRES_DB,
    port: _toNumber(process.env.POSTGRES_PORT, 5436),
  },
  auth: {
    secret: process.env.BETTER_AUTH_SECRET,
    url: process.env.BETTER_AUTH_URL,
    passwordPepper: process.env.PASSWORD_PEPPER,
  },
  email: {
    from: process.env.EMAIL_FROM,
    smtp: {
      host: process.env.SMTP_HOST,
      port: _toNumber(process.env.SMTP_PORT, 587),
      user: process.env.SMTP_USER,
      password: process.env.SMTP_PASSWORD,
    },
  },
});

function _toNumber(value: string | undefined, fallback: number): number {
  return value === undefined || value === '' ? fallback : Number(value);
}

function _toList(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
}
