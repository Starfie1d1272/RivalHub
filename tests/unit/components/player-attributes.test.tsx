import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import example from "@rivalhub/prism/spec/example.json";
import { playerProfiles } from "@/lib/stats/player-attributes";
import { PlayerAttributes } from "@/components/players/PlayerAttributes";

afterEach(cleanup);
it("switches frozen pools without closing the selected axis or inventing archive coverage", async () => {
  const user = userEvent.setup();
  const profile = playerProfiles({ ...example.facts, zip: undefined });
  render(<PlayerAttributes profile={profile} />);
  const title = screen.getByText("Firepower");
  const card = title.closest("details")!;
  await user.click(title);
  expect(card.open).toBe(true);
  expect(within(card).getByText(String(Math.round(profile.NJU.scores.firepower!)))).toBeVisible();
  expect(screen.queryByText("精确枪械 ADR")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "PRO" }));
  expect(card.open).toBe(true);
  expect(within(card).getByText(String(Math.round(profile.PRO.scores.firepower!)))).toBeVisible();
  expect(screen.getByText(/残局 .* 胜 \/ .* 次/)).toBeInTheDocument();
});
