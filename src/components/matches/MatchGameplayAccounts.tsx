"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { addMatchGameplayAlternate, selectMatchGameplaySteam } from "@/actions/matches/roster";
import { retireGameplaySteamIdentity } from "@/actions/demo-integration";
import { InlineConfirm } from "@/components/rivalhub";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AdminGameplayAlias } from "@/lib/admin/matches/types";

interface GameplayAccountPlayer {
  id: string;
  userId: string;
  name: string;
  selected: string | null;
  primary?: string | null;
}

export function MatchGameplayAccounts({
  matchId,
  players,
  aliases,
  observed,
}: {
  observed?: string;
  matchId: string;
  players: GameplayAccountPlayer[];
  aliases: AdminGameplayAlias[];
}) {
  const id = useId();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [memberId, setMemberId] = useState("");
  const [steam64, setSteam64] = useState(observed ?? "");
  const [reason, setReason] = useState("");
  const player = players.find((row) => row.id === memberId);
  if (!players.length) return null;

  function saveAccount(steam64: string | null, target = memberId) {
    startTransition(async () => {
      const result = await selectMatchGameplaySteam({ matchId, memberId: target, steam64 });
      if (!result.success) {
        toast.error(result.error.message);
        return;
      }
      if (result.data.refreshPending) toast.warning("本场账号已保存，请刷新页面核对。");
      else toast.success("本场 Steam 账号已更新。");
      router.refresh();
    });
  }

  if (observed) {
    const alias = aliases.find((row) => row.steam64 === observed);
    const owner = players.find((row) => row.primary === observed || row.userId === alias?.userId);
    if (owner)
      return (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-auto max-w-full whitespace-normal break-all"
          disabled={pending}
          onClick={() => saveAccount(owner.primary === observed ? null : observed, owner.id)}
        >
          {owner.name} · {observed} 切换为本场账号
        </Button>
      );
    if (alias) return null;
  }
  return (
    <details className="space-y-3 rounded border border-[var(--color-border)] p-3 text-sm">
      <summary className="cursor-pointer font-medium">
        {observed ? `绑定替代账号 ${observed}` : "本场 Steam 账号"}
      </summary>
      <fieldset disabled={pending} className="space-y-3">
        <label className="flex flex-wrap items-center gap-2">
          选手
          <select
            className="rounded border bg-[var(--color-bg)] p-2"
            value={player?.id ?? ""}
            onChange={(e) => setMemberId(e.target.value)}
          >
            <option value="">选择本场选手</option>
            {players.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </label>
        {player && (
          <>
            <label className="flex flex-wrap items-center gap-2">
              本场使用
              <select
                className="rounded border bg-[var(--color-bg)] p-2"
                value={player.selected ?? ""}
                onChange={(e) => saveAccount(e.target.value || null)}
              >
                <option value="">主账号</option>
                {player.selected &&
                  !aliases.some(
                    (alias) => alias.userId === player.userId && alias.steam64 === player.selected,
                  ) && (
                    <option value={player.selected} disabled>
                      {player.selected}（请重新核对）
                    </option>
                  )}
                {aliases
                  .filter((alias) => alias.userId === player.userId)
                  .map((alias) => (
                    <option key={alias.id} value={alias.steam64}>
                      {alias.steam64}
                    </option>
                  ))}
              </select>
            </label>
            <form
              className="space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                startTransition(async () => {
                  const result = await addMatchGameplayAlternate({
                    matchId,
                    memberId,
                    steam64,
                    reason,
                  });
                  if (!result.success) {
                    toast.error(result.error.message);
                    return;
                  }
                  if (!observed) setSteam64("");
                  setReason("");
                  toast.success(
                    observed
                      ? "替代账号已确认，请切换为本场账号。"
                      : "替代账号已确认，可在「本场使用」中选择。",
                  );
                  router.refresh();
                });
              }}
            >
              <label htmlFor={id}>新替代账号 Steam64</label>
              <Input
                id={id}
                readOnly={Boolean(observed)}
                value={steam64}
                onChange={(e) => setSteam64(e.target.value)}
                inputMode="numeric"
                maxLength={17}
                autoComplete="off"
                required
              />
              <label htmlFor={`${id}-reason`}>确认原因</label>
              <Input
                id={`${id}-reason`}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={500}
                required
              />
              <Button
                type="submit"
                size="sm"
                variant="outline"
                disabled={!/^\d{17}$/.test(steam64) || reason.trim().length < 2}
              >
                确认替代账号
              </Button>
            </form>
          </>
        )}
      </fieldset>
    </details>
  );
}

export function MatchGameplayIdentityReview({
  aliases,
  players,
}: {
  aliases: AdminGameplayAlias[];
  players: GameplayAccountPlayer[];
}) {
  const router = useRouter();
  const [identityId, setIdentityId] = useState("");
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const available = aliases.filter((alias) => alias.canRetire);
  const identity = available.find((alias) => alias.id === identityId);
  if (!available.length) return null;
  return (
    <details className="space-y-3 rounded border border-[var(--color-border)] p-3 text-sm">
      <summary className="cursor-pointer font-medium">游戏身份审核</summary>
      <fieldset disabled={pending} className="space-y-3">
        <label className="flex flex-wrap items-center gap-2">
          核对替代账号归属
          <select
            className="rounded border bg-[var(--color-bg)] p-2"
            value={identity?.id ?? ""}
            onChange={(e) => {
              setIdentityId(e.target.value);
              setReason("");
              setConfirming(false);
            }}
          >
            <option value="">选择要核对的账号</option>
            {available.map((alias) => (
              <option key={alias.id} value={alias.id}>
                {players.find((player) => player.userId === alias.userId)?.name} · {alias.steam64}
              </option>
            ))}
          </select>
        </label>
        {identity && (
          <>
            <label className="block space-y-1">
              <span>撤销原因</span>
              <Input
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setConfirming(false);
                }}
                maxLength={500}
              />
            </label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={reason.trim().length < 2}
              onClick={() => setConfirming(true)}
            >
              撤销错误归属
            </Button>
            {confirming && (
              <InlineConfirm
                danger
                title={`撤销 Steam64 ${identity.steam64} 的归属？`}
                sub="撤销后，所有依赖此账号的历史 Demo 将进入待重检。"
                confirmLabel="确认撤销"
                onCancel={() => setConfirming(false)}
                onConfirm={() =>
                  startTransition(async () => {
                    const result = await retireGameplaySteamIdentity({
                      identityId: identity.id,
                      reason,
                    });
                    if (!result.success) {
                      toast.error(result.error.message);
                      return;
                    }
                    setIdentityId("");
                    setReason("");
                    setConfirming(false);
                    toast.success("游戏身份已撤销，请核对关联 Demo。");
                    router.refresh();
                  })
                }
              />
            )}
          </>
        )}
      </fieldset>
    </details>
  );
}
