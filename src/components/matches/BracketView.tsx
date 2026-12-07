"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import type { ParticipantImage, ViewerData } from "brackets-viewer";
import type { Match, MatchGame, Participant, Stage } from "brackets-model";
import { captureTelemetryNavigation, recordContentReady } from "@/lib/telemetry/client";
import type { BracketData, BracketMatch } from "@/lib/bracket";
import "./bracket-viewer.css";

interface BracketViewProps {
  reportScheduleReady?: boolean;
  data: BracketData;
  themeColor?: string | null;
  matchNodeMap?: Map<string, string>;
  participantImages?: readonly ParticipantImage[];
  seasonSlug?: string;
}

function bracketAccentStyle(themeColor?: string | null): React.CSSProperties | undefined {
  if (!themeColor) return undefined;
  return { "--bracket-accent-color": themeColor } as React.CSSProperties;
}

function toViewerData(data: BracketData): ViewerData {
  const stages: Stage[] = data.stage.map((stage, index) => ({
    id: stage.id,
    tournament_id: stage.tournament_id ?? 0,
    name: stage.name,
    type: stage.type,
    number: stage.number ?? index + 1,
    settings: (stage.settings ?? {}) as Stage["settings"],
  }));
  const matches: Match[] = data.match.map((match) => ({
    id: match.id,
    number: match.number,
    stage_id: match.stage_id,
    group_id: match.group_id,
    round_id: match.round_id,
    status: match.status,
    child_count: match.child_count,
    opponent1: match.opponent1,
    opponent2: match.opponent2,
  }));
  const participants: Participant[] = data.participant.map((participant) => ({
    id: participant.id,
    tournament_id: 0,
    name: participant.name,
  }));
  const matchGames: MatchGame[] = data.match_game.map((game, index) => ({
    id: game.id,
    parent_id: game.parent_id,
    stage_id: game.stage_id ?? stages[0]?.id ?? 0,
    number: game.number ?? index + 1,
    status: game.status ?? 0,
    opponent1: game.opponent1 ?? null,
    opponent2: game.opponent2 ?? null,
  }));
  return { stages, matches, participants, matchGames };
}

/**
 * Infer the feeder label for an unresolved slot in an elimination bracket.
 * Uses English full source wording ("Winner of A vs B" / "Loser of A vs B")
 * and branches explicitly on stage.type so single-elimination consolation finals
 * (group 2) resolve from semifinal losers instead of double-elimination LB.
 */
export function computeSlotLabel(
  match: BracketMatch,
  slotIdx: 0 | 1,
  data: BracketData,
  participantById: Map<number, string>,
): string {
  const stage = data.stage.find((s) => s.id === match.stage_id);
  const group = data.group.find((g) => g.id === match.group_id);
  const round = data.round.find((r) => r.id === match.round_id);
  if (!group || !round) return "TBD";

  const matchesInRound = (groupId: number, roundNumber: number): BracketMatch[] => {
    const r = data.round.find((rr) => rr.group_id === groupId && rr.number === roundNumber);
    if (!r) return [];
    return data.match.filter((m) => m.round_id === r.id).sort((a, b) => a.number - b.number);
  };

  const teamsOf = (m: BracketMatch): [string | null, string | null] => [
    m.opponent1?.id != null ? (participantById.get(m.opponent1.id) ?? null) : null,
    m.opponent2?.id != null ? (participantById.get(m.opponent2.id) ?? null) : null,
  ];

  const winnerLabel = (m: BracketMatch | undefined): string => {
    if (!m) return "TBD";
    if (m.opponent1?.result === "win" && m.opponent1.id != null) {
      return participantById.get(m.opponent1.id) ?? "TBD";
    }
    if (m.opponent2?.result === "win" && m.opponent2.id != null) {
      return participantById.get(m.opponent2.id) ?? "TBD";
    }
    const [a, b] = teamsOf(m);
    return a && b ? `Winner of ${a} vs ${b}` : "TBD";
  };

  const loserLabel = (m: BracketMatch | undefined): string => {
    if (!m) return "TBD";
    if (m.opponent1?.result === "loss" && m.opponent1.id != null) {
      return participantById.get(m.opponent1.id) ?? "TBD";
    }
    if (m.opponent2?.result === "loss" && m.opponent2.id != null) {
      return participantById.get(m.opponent2.id) ?? "TBD";
    }
    const [a, b] = teamsOf(m);
    return a && b ? `Loser of ${a} vs ${b}` : "TBD";
  };

  const groupNum = group.number;
  const roundNum = round.number;
  const matchNum = match.number;

  // Single elimination: group 1 = main bracket, group 2 = consolation final (3rd place)
  if (stage?.type === "single_elimination") {
    if (groupNum === 1) {
      if (roundNum === 1) return "TBD";
      const prev = matchesInRound(group.id, roundNum - 1);
      const source = prev[2 * matchNum - 2 + slotIdx];
      return winnerLabel(source);
    }

    if (groupNum === 2) {
      const mainGroup = data.group.find((g) => g.stage_id === group.stage_id && g.number === 1);
      if (!mainGroup) return "TBD";
      const mainRounds = data.round
        .filter((r) => r.group_id === mainGroup.id)
        .sort((a, b) => a.number - b.number);
      const semifinalRound = mainRounds.at(-2);
      if (!semifinalRound) return "TBD";
      const sfMatches = matchesInRound(mainGroup.id, semifinalRound.number);
      return loserLabel(sfMatches[slotIdx]);
    }

    return "TBD";
  }

  // Double elimination: 1=UB, 2=LB, 3=GF
  if (groupNum === 1) {
    if (roundNum === 1) return "TBD";
    const prev = matchesInRound(group.id, roundNum - 1);
    const source = prev[2 * matchNum - 2 + slotIdx];
    return winnerLabel(source);
  }

  if (groupNum === 2) {
    const ubGroup = data.group.find((g) => g.stage_id === group.stage_id && g.number === 1);
    const ubGroupId = ubGroup?.id ?? -1;

    if (roundNum === 1) {
      const ubR1 = matchesInRound(ubGroupId, 1);
      const source = ubR1[2 * matchNum - 2 + slotIdx];
      return loserLabel(source);
    }

    const isMinor = roundNum % 2 === 0;
    if (isMinor) {
      const prevLb = matchesInRound(group.id, roundNum - 1);
      const ubRoundIdx = roundNum / 2 + 1;
      const ubRound = matchesInRound(ubGroupId, ubRoundIdx);
      if (slotIdx === 0) {
        const source = ubRound[ubRound.length - matchNum];
        return loserLabel(source);
      }
      const source = prevLb[matchNum - 1];
      return winnerLabel(source);
    }

    const prevLb = matchesInRound(group.id, roundNum - 1);
    const source = prevLb[2 * matchNum - 2 + slotIdx];
    return winnerLabel(source);
  }

  if (groupNum === 3) {
    const ubGroup = data.group.find((g) => g.stage_id === group.stage_id && g.number === 1);
    const lbGroup = data.group.find((g) => g.stage_id === group.stage_id && g.number === 2);
    if (matchNum === 1) {
      if (slotIdx === 0 && ubGroup) {
        const ubRounds = data.round
          .filter((r) => r.group_id === ubGroup.id)
          .sort((a, b) => b.number - a.number);
        const last = ubRounds[0];
        if (last) {
          const ubFinal = data.match.find((m) => m.round_id === last.id);
          return winnerLabel(ubFinal);
        }
      }
      if (slotIdx === 1 && lbGroup) {
        const lbRounds = data.round
          .filter((r) => r.group_id === lbGroup.id)
          .sort((a, b) => b.number - a.number);
        const last = lbRounds[0];
        if (last) {
          const lbFinal = data.match.find((m) => m.round_id === last.id);
          return winnerLabel(lbFinal);
        }
      }
    }
    if (matchNum === 2) {
      const gfRound = data.round.find((r) => r.group_id === group.id && r.number === 1);
      if (gfRound) {
        const gf1 = data.match.find((m) => m.round_id === gfRound.id && m.number === 1);
        return slotIdx === 0 ? winnerLabel(gf1) : loserLabel(gf1);
      }
    }
    return "TBD";
  }

  return "TBD";
}

function getMatchAccessibleLabel(
  match: BracketMatch | undefined,
  bracketId: string,
  data: BracketData,
  participantById: Map<number, string>,
): string {
  if (!match) return `查看比赛详情：比赛 ${bracketId}`;

  const getSlotName = (slotIdx: 0 | 1) => {
    const opponent = slotIdx === 0 ? match.opponent1 : match.opponent2;
    if (opponent?.id != null) return participantById.get(opponent.id) ?? "TBD";
    return computeSlotLabel(match, slotIdx, data, participantById);
  };

  return `查看比赛详情：${getSlotName(0)} 对 ${getSlotName(1)}`;
}

export function BracketView({
  data,
  themeColor,
  matchNodeMap,
  participantImages,
  seasonSlug,
  reportScheduleReady = false,
}: BracketViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rawId = useId();
  const containerId = `bracket-${rawId.replaceAll(":", "")}`;
  const [scriptReady, setScriptReady] = useState(false);
  const [renderError, setRenderError] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const viewer = window.bracketsViewer;
    if (!scriptReady || !viewer || data.stage.length === 0 || data.match.length === 0) return;

    const navigation = reportScheduleReady ? captureTelemetryNavigation() : null;
    let disposed = false;
    let cleanupInteractions: (() => void) | undefined;

    void (async () => {
      if (typeof viewer.setParticipantImages === "function") {
        const validImages = (participantImages ?? []).filter((image) =>
          Boolean(image.imageUrl?.trim()),
        );
        viewer.setParticipantImages(validImages);
      }

      await viewer.render(toViewerData(data), { selector: `#${containerId}`, clear: true });

      if (disposed || !containerRef.current) return;
      setRenderError(false);
      const container = containerRef.current;

      const participantById = new Map<number, string>(data.participant.map((p) => [p.id, p.name]));
      const matchById = new Map<number, BracketMatch>(data.match.map((m) => [m.id, m]));

      // Populate English full feeder labels only for unresolved slots ({ id: null }),
      // leaving true BYEs (opponent === null) untouched.
      container.querySelectorAll<HTMLElement>("[data-match-id]").forEach((el) => {
        const bracketId = el.getAttribute("data-match-id");
        if (!bracketId) return;
        const match = matchById.get(parseInt(bracketId, 10));
        if (!match) return;

        const participants = el.querySelectorAll<HTMLElement>(".participant");
        [0, 1].forEach((idx) => {
          const slot = participants[idx];
          if (!slot) return;
          const nameEl = slot.querySelector<HTMLElement>(".name");
          if (!nameEl) return;
          const opponent = idx === 0 ? match.opponent1 : match.opponent2;
          if (!opponent || opponent.id != null) return;
          const label = computeSlotLabel(match, idx as 0 | 1, data, participantById);
          nameEl.innerText = label;
          nameEl.title = label;
          nameEl.classList.add("hint");
        });
      });

      // Native <a> link wrapper for persisted matches; CSS handles cursor & hover styling
      if (matchNodeMap && seasonSlug) {
        container.querySelectorAll<HTMLElement>("[data-match-id]").forEach((el) => {
          const bracketId = el.getAttribute("data-match-id");
          if (!bracketId) return;
          const matchId = matchNodeMap.get(bracketId);
          if (!matchId) {
            delete el.dataset.clickable;
            return;
          }

          el.dataset.clickable = "true";
          el.title = "点击查看比赛详情";

          const match = matchById.get(parseInt(bracketId, 10));
          const link = document.createElement("a");
          link.className = "bracket-match-link";
          link.href = `/${seasonSlug}/matches/${matchId}`;
          link.setAttribute(
            "aria-label",
            getMatchAccessibleLabel(match, bracketId, data, participantById),
          );
          while (el.firstChild) link.append(el.firstChild);
          el.append(link);
        });

        const handleClick = (e: MouseEvent) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          const target =
            e.target instanceof Element ? e.target.closest<HTMLElement>("[data-match-id]") : null;
          if (!target || !container.contains(target)) return;
          const bracketId = target.getAttribute("data-match-id");
          if (!bracketId) return;
          const matchId = matchNodeMap.get(bracketId);
          if (!matchId) return;
          e.preventDefault();
          e.stopPropagation();
          router.push(`/${seasonSlug}/matches/${matchId}`);
        };
        container.addEventListener("click", handleClick);
        cleanupInteractions = () => {
          container.removeEventListener("click", handleClick);
        };
      }

      if (navigation) recordContentReady(navigation, "schedule", "primary");
    })().catch(() => {
      if (disposed) return;
      setRenderError(true);
      console.warn("[RivalHub] bracket rendering unavailable; showing fallback.");
    });

    return () => {
      disposed = true;
      cleanupInteractions?.();
    };
  }, [
    scriptReady,
    data,
    matchNodeMap,
    participantImages,
    seasonSlug,
    router,
    reportScheduleReady,
    containerId,
  ]);

  if (data.stage.length === 0) {
    return (
      <div className="flex items-center justify-center py-16 text-[var(--color-fg-mid)]">
        赛程尚未生成
      </div>
    );
  }

  return (
    <>
      <link
        rel="stylesheet"
        href="/vendor/brackets-viewer/brackets-viewer.min.css"
        precedence="vendor"
      />
      <Script
        src="/vendor/brackets-viewer/brackets-viewer.min.js"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
      />
      <div className="overflow-x-auto">
        {renderError ? (
          <p className="py-16 text-center text-[var(--color-fg-mid)]" role="status">
            赛程暂时无法加载，请稍后重试
          </p>
        ) : null}
        <div
          id={containerId}
          className="brackets-viewer rivalhub-bracket-viewer"
          ref={containerRef}
          style={bracketAccentStyle(themeColor)}
        />
      </div>
    </>
  );
}
