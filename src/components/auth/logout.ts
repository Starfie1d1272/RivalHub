import { logoutUser } from "@/actions/auth";

/** Both public and admin exits invalidate the same tab's display/receiver proof. */
export async function logoutAndClearPreviousViews() {
  const result = await logoutUser();
  return result;
}
