export { cn } from "cn";

/** Guards route params before they reach a uuid column, where anything else makes Postgres throw. */
export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}
