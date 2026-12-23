import { isDemoMode } from "@/lib/env";

/**
 * Error reporting to Sentry, server side only (src/instrumentation.ts). Off without SENTRY_DSN and in demo mode.
 * Nothing runs in the browser, so no consent is needed; reports carry the error and the route, not who hit it.
 */

type RequestLike = { url?: string; cookies?: unknown; headers?: unknown; data?: unknown; query_string?: unknown };
type EventLike = { user?: unknown; request?: RequestLike; breadcrumbs?: unknown };

export function isErrorReportingOn(env: Record<string, string | undefined>): boolean {
  return Boolean(env.SENTRY_DSN) && !isDemoMode(env);
}

/** Drops personal data before a report leaves the server: no user, cookies, headers, form data or query. */
export function scrubEvent<E extends EventLike>(event: E): E {
  delete event.user;
  delete event.breadcrumbs;
  if (event.request) {
    const url = event.request.url?.split("?")[0];
    event.request = url ? { url } : {};
  }
  return event;
}
