import { observeAction } from "@/lib/telemetry/client";
import { logoutUser } from "@/actions/auth";

/** Both public and admin exits invalidate the same tab's display/receiver proof. */
export async function logoutAndClearPreviousViews() {
  const result = await observeAction("auth.logoutUser", logoutUser)();
  return result;
}
