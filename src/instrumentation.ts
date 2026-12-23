import type { Instrumentation } from "next";
import { isErrorReportingOn, scrubEvent } from "@/lib/observability";

/** Server error reporting (Sentry), only with SENTRY_DSN set and never in demo mode. See lib/observability.ts. */
export async function register() {
  if (!isErrorReportingOn(process.env)) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    tracesSampleRate: 0, // errors only, no performance tracing
    beforeSend: (event) => scrubEvent(event),
  });
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!isErrorReportingOn(process.env)) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(...args);
};
