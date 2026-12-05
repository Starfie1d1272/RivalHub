import "server-only";

import { actionError } from "@/lib/action-utils";
import { AppError } from "@/lib/errors";

export function authenticationError(operation: string, error: unknown, phase?: string) {
  // Drizzle errors can include SQL parameters containing password and token hashes.
  return actionError(
    operation,
    error instanceof AppError ? error : new Error("Local authentication operation failed"),
    phase,
  );
}
