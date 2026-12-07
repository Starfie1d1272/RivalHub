import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BracketView, computeSlotLabel } from "./BracketView";
import type { BracketData } from "@/lib/bracket";

const { capture, ready, router } = vi.hoisted(() => ({
  capture: vi.fn(),
  ready: vi.fn(),
  router: { push: vi.fn() },
}));

vi.mock("@/lib/telemetry/client", () => ({
  captureTelemetryNavigation: capture,
  recordContentReady: ready,
}));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("next/script", () => ({
  default: function Script({ onReady }: { onReady: () => void }) {
    useEffect(onReady, [onReady]);
    return null;
  },
}));

afterEach(() => {
  cleanup();
  delete (window as unknown as { bracketsViewer?: unknown }).bracketsViewer;
  vi.clearAllMocks();
});

function makeSingleElimData(): BracketData {
  return {
    stage: [
      {
        id: 0,
        name: "Playoffs",
        type: "single_elimination",
        settings: { size: 8, consolationFinal: true },
      },
    ],
    group: [
      { id: 1, stage_id: 0, number: 1 },
      { id: 2, stage_id: 0, number: 2 },
    ],
    round: [
      { id: 1, stage_id: 0, group_id: 1, number: 1 },
      { id: 2, stage_id: 0, group_id: 1, number: 2 },
      { id: 3, stage_id: 0, group_id: 1, number: 3 },
      { id: 4, stage_id: 0, group_id: 2, number: 1 },
    ],
    participant: [
      { id: 1, name: "Alpha", rivalhubEntryId: "e1" },
      { id: 2, name: "Bravo", rivalhubEntryId: "e2" },
      { id: 3, name: "Charlie", rivalhubEntryId: "e3" },
      { id: 4, name: "Delta", rivalhubEntryId: "e4" },
    ],
    match_game: [],
    match: [
      {
        id: 5,
        stage_id: 0,
        group_id: 1,
        round_id: 2,
        number: 1,
        status: 2,
        child_count: 0,
        opponent1: { id: 1 },
        opponent2: { id: 2 },
      },
      {
        id: 6,
        stage_id: 0,
        group_id: 1,
        round_id: 2,
        number: 2,
        status: 2,
        child_count: 0,
        opponent1: { id: 3 },
        opponent2: { id: 4 },
      },
      {
        id: 7,
        stage_id: 0,
        group_id: 1,
        round_id: 3,
        number: 1,
        status: 0,
        child_count: 0,
        opponent1: { id: null },
        opponent2: { id: null },
      },
      {
        id: 8,
        stage_id: 0,
        group_id: 2,
        round_id: 4,
        number: 1,
        status: 0,
        child_count: 0,
        opponent1: { id: null },
        opponent2: { id: null },
      },
    ],
  };
}

describe("computeSlotLabel", () => {
  it("resolves single-elimination final from SF winners and consolation final from SF losers in English", () => {
    const data = makeSingleElimData();
    const participants = new Map(data.participant.map((p) => [p.id, p.name]));
    const finalMatch = data.match.find((m) => m.id === 7)!;
    const thirdPlace = data.match.find((m) => m.id === 8)!;

    expect(computeSlotLabel(finalMatch, 0, data, participants)).toBe("Winner of Alpha vs Bravo");
    expect(computeSlotLabel(finalMatch, 1, data, participants)).toBe("Winner of Charlie vs Delta");
    expect(computeSlotLabel(thirdPlace, 0, data, participants)).toBe("Loser of Alpha vs Bravo");
    expect(computeSlotLabel(thirdPlace, 1, data, participants)).toBe("Loser of Charlie vs Delta");
  });
});

describe("BracketView", () => {
  it("passes valid participantImages before render and reports readiness only after render resolves", async () => {
    const token = { navigation: "fixture" };
    capture.mockReturnValue(token);
    const callOrder: string[] = [];
    let resolveRender!: () => void;
    const setParticipantImages = vi.fn(() => {
      callOrder.push("setParticipantImages");
    });

    (window as unknown as { bracketsViewer: unknown }).bracketsViewer = {
      setParticipantImages,
      render: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            callOrder.push("render");
            resolveRender = resolve;
          }),
      ),
    };

    render(
      <BracketView
        data={makeSingleElimData()}
        participantImages={[
          { participantId: 1, imageUrl: "https://cdn.example.com/a.png" },
          { participantId: 2, imageUrl: "   " },
        ]}
        reportScheduleReady
      />,
    );

    expect(callOrder).toEqual(["setParticipantImages", "render"]);
    expect(setParticipantImages).toHaveBeenCalledWith([
      { participantId: 1, imageUrl: "https://cdn.example.com/a.png" },
    ]);
    expect(ready).not.toHaveBeenCalled();

    await act(async () => {
      resolveRender();
    });

    expect(ready).toHaveBeenCalledExactlyOnceWith(token, "schedule", "primary");
  });

  it("preserves true BYE slots (opponent: null) while populating unresolved slots ({ id: null })", async () => {
    const data = makeSingleElimData();
    data.match[0]!.opponent2 = null;

    (window as unknown as { bracketsViewer: unknown }).bracketsViewer = {
      setParticipantImages: vi.fn(),
      render: vi.fn((_data: unknown, config?: { selector?: string }) => {
        const host = config?.selector ? document.querySelector(config.selector) : null;
        if (host) {
          host.innerHTML = `
            <div data-match-id="5">
              <div class="participant"><div class="name">Alpha</div></div>
              <div class="participant"><div class="name">BYE</div></div>
            </div>
            <div data-match-id="7">
              <div class="participant"><div class="name"></div></div>
              <div class="participant"><div class="name"></div></div>
            </div>
          `;
        }
        return Promise.resolve();
      }),
    };

    const { container } = render(<BracketView data={data} />);

    await act(async () => {
      await Promise.resolve();
    });

    const byeSlotName = container.querySelectorAll('[data-match-id="5"] .participant .name')[1]!;
    expect(byeSlotName.textContent).toBe("BYE");

    const finalSlot2Name = container.querySelectorAll('[data-match-id="7"] .participant .name')[1]!;
    expect((finalSlot2Name as HTMLElement).innerText).toBe("Winner of Charlie vs Delta");
  });

  it("wraps clickable matches in native links and allows Cmd/Ctrl click to bypass router.push", async () => {
    (window as unknown as { bracketsViewer: unknown }).bracketsViewer = {
      setParticipantImages: vi.fn(),
      render: vi.fn((_data: unknown, config?: { selector?: string }) => {
        const host = config?.selector ? document.querySelector(config.selector) : null;
        if (host) {
          host.innerHTML = `
            <div data-match-id="5"><div class="participant"><div class="name">Alpha</div></div></div>
            <div data-match-id="7"><div class="participant"><div class="name"></div></div><div class="participant"><div class="name"></div></div></div>
          `;
        }
        return Promise.resolve();
      }),
    };

    const { container } = render(
      <BracketView
        data={makeSingleElimData()}
        matchNodeMap={new Map([["5", "match-uuid-5"]])}
        seasonSlug="major-2026"
      />,
    );

    await act(async () => {
      await Promise.resolve();
    });

    const clickable = container.querySelector<HTMLElement>('[data-match-id="5"]')!;
    const pending = container.querySelector<HTMLElement>('[data-match-id="7"]')!;
    expect(clickable.dataset.clickable).toBe("true");
    expect(pending.dataset.clickable).toBeUndefined();

    const link = clickable.querySelector<HTMLAnchorElement>("a.bracket-match-link")!;
    expect(link.getAttribute("href")).toBe("/major-2026/matches/match-uuid-5");

    fireEvent.click(link, { metaKey: true });
    expect(router.push).not.toHaveBeenCalled();

    fireEvent.click(link);
    expect(router.push).toHaveBeenCalledExactlyOnceWith("/major-2026/matches/match-uuid-5");
  });
});
