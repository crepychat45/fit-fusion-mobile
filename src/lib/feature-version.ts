import { gte, valid } from "semver";
export function meetsMinimumVersion(installed: string, minimum: string | null) {
  if (!minimum) return true;
  const current = valid(installed.replace(/^v/, ""));
  const required = valid(minimum.replace(/^v/, ""));
  return Boolean(current && required && gte(current, required));
}