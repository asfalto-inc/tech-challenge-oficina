export default () => ({
  app: {
    port: _toNumber(process.env.PORT, 3000),
    env: process.env.NODE_ENV,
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
    region: process.env.AWS_REGION,
  },
});

function _toNumber(value: string | undefined, fallback: number): number {
  return value === undefined || value === '' ? fallback : Number(value);
}
