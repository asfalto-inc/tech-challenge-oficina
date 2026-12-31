import { BASE_ERROR_CODES, type BetterAuthOptions } from 'better-auth';
import {
  APIError,
  createAuthMiddleware,
  dispatchAuthEndpoint,
  freshSessionMiddleware,
  getSession,
  isAPIError,
} from 'better-auth/api';
import { isUUID } from 'class-validator';

type RequestBody = { userId?: unknown; data?: { id?: unknown } } | undefined;

const ISSUE_JWT_PATH = '/token';
const CHANGE_PASSWORD_PATH = '/change-password';
const GET_USER_PATH = '/admin/get-user';
const SET_USER_PASSWORD_PATH = '/admin/set-user-password';
const MANAGER_PATHS_PREFIX = '/admin/';
const MANAGER_PATHS_WITHOUT_FRESH_SESSION = [
  GET_USER_PATH,
  '/admin/list-users',
  '/admin/list-user-sessions',
  '/admin/revoke-user-session',
  '/admin/revoke-user-sessions',
  '/admin/stop-impersonating',
];

export const hooks = {
  before: createAuthMiddleware(async (ctx) => {
    const { path, query, context } = ctx;
    const body = ctx.body as RequestBody;

    if (needsFreshSession(path) && (ctx.request ?? ctx.headers)) {
      context.session = (await dispatchAuthEndpoint(getSession(), {
        context,
        headers: ctx.headers,
      })) as typeof context.session;

      await freshSessionMiddleware(ctx);
    }

    refuseMalformedIds({
      'body.userId': body?.userId,
      'body.data.id': body?.data?.id,
      'query.id': path === GET_USER_PATH ? query?.['id'] : undefined,
    });

    return forcedOptionsOf(path, query, body);
  }),
  after: createAuthMiddleware(async ({ path, body, context }) => {
    if (path === SET_USER_PASSWORD_PATH && !isAPIError(context.returned)) {
      const { userId } = body as { userId: string };

      await context.internalAdapter.deleteUserSessions(userId);
    }
  }),
} satisfies BetterAuthOptions['hooks'];

function needsFreshSession(path: string): boolean {
  return (
    path.startsWith(MANAGER_PATHS_PREFIX) &&
    !MANAGER_PATHS_WITHOUT_FRESH_SESSION.includes(path)
  );
}

function forcedOptionsOf(
  path: string,
  query: Record<string, unknown> | undefined,
  body: RequestBody,
) {
  if (path === ISSUE_JWT_PATH) {
    return { context: { query: { ...query, disableCookieCache: true } } };
  }

  if (path === CHANGE_PASSWORD_PATH) {
    return { context: { body: { ...body, revokeOtherSessions: true } } };
  }

  return undefined;
}

function refuseMalformedIds(ids: Record<string, unknown>): void {
  for (const [field, id] of Object.entries(ids)) {
    if (id !== undefined && !isUUID(id)) {
      throw new APIError('BAD_REQUEST', {
        code: BASE_ERROR_CODES.VALIDATION_ERROR.code,
        message: `[${field}] Invalid UUID`,
      });
    }
  }
}
