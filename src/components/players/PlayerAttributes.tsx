"use client";

import { PrismReferenceSwitch } from "./PrismReferenceSwitch";
import React from "react";

import { StatsTooltip } from "@/components/stats/StatsTooltip";
import type { Axis, PrismResult, Reference } from "@rivalhub/prism";
import type { PlayerAttributeProfile } from "@/lib/stats/player-attributes";

function number(value: number | null, suffix = "") {
  return value === null ? "—" : value.toFixed(2) + suffix;
}
function percent(value: number | null) {
  return value === null ? "—" : (100 * value).toFixed(1) + "%";
}
type Card = {
  key: Axis;
  label: string;
  description: string;
  formula: string;
  metrics: [string, string][];
  note?: string;
};

function cards({ details, zip }: PrismResult): Card[] {
  const {
    firepower: f,
    entrying: e,
    trading: t,
    opening: o,
    closing: c,
    sniping: s,
    utility: u,
  } = details;
  const result: Card[] = [
    {
      key: "firepower",
      label: "Firepower",
      description: "按阵营与双方经济调整枪械输出。估算枪伤从总伤害扣除手雷与燃烧伤害。",
      formula: "估算枪械 ADR 60% · 枪械 KPR 40%",
      metrics: [
        ["枪械 KPR", number(f.gunKpr)],
        ["估算枪械 ADR", number(f.estimatedGunAdr)],
        ["枪杀回合率", percent(f.killRate)],
        ["枪械多杀回合率", percent(f.multiRate)],
        ["每 24 回合净枪杀", number(f.netKillsPer24)],
        ["枪械三杀及以上回合率", percent(f.tripleRate)],
      ],
    },
    {
      key: "entrying",
      label: "Entrying",
      description: "T 方前线参与和交换成果。按首次击杀或阵亡的队内顺序统计。",
      formula: "前二参与 40% · 首杀或首死被补 40% · 其他被补 20%",
      metrics: [
        ["T 前二参与率", percent(e.earlyRate)],
        ["T 首杀或首死被补回合率", percent(e.openingExchangeRate)],
        ["T 非首死被补回合率", percent(e.otherTradedRate)],
        ["T 首死被补比例", percent(e.tradedFirstDeathRate)],
      ],
    },
    {
      key: "trading",
      label: "Trading",
      description: "队友被击杀后六秒内完成补枪，同一击杀只归属最近一次符合条件的阵亡。",
      formula: "回合均补枪 80% · 补枪占比 20%",
      metrics: [
        ["回合均补枪", number(t.killsPerRound)],
        ["补枪占击杀比例", percent(t.killShare)],
        ["回合均被补", number(t.tradedPerRound)],
        ["被补占死亡比例", percent(t.tradedShare)],
      ],
    },
    {
      key: "opening",
      label: "Opening",
      description: "两侧阵营首杀交锋的参与度与胜率。少量尝试时胜率向 50% 平滑。",
      formula: "交锋率 50% · 平滑胜率 50%",
      metrics: [
        ["首杀交锋率", percent(o.attemptRate)],
        ["交锋胜率", percent(o.successRate)],
        ["每 24 回合首杀", number(o.firstKillsPer24)],
        ["首杀后回合胜率", percent(o.roundWinRate)],
      ],
    },
    {
      key: "closing",
      label: "Closing",
      description: "后期存活与残局兑现。按 1v1 至 1v5 的难度估算预期胜场。",
      formula: "最后存活 20% · 下包存活 15% · 尝试率 10% · 每 24 回合胜场 45% · 平滑超额 10%",
      metrics: [
        ["最后存活率", percent(c.lastAliveRate)],
        ["下包时存活率", percent(c.aliveAtPlantRate)],
        ["每 24 回合残局胜场", number(c.winsPer24)],
        ["超额胜场", number(c.excess)],
      ],
      note: `残局 ${c.wins ?? "—"} 胜 / ${c.attempts ?? "—"} 次 · 尝试率 ${percent(c.attemptRate)} · 预期 ${number(c.expectedWins)} 胜`,
    },
    {
      key: "sniping",
      label: "Sniping",
      description: "衡量狙击产出。零狙杀计零分，不足 100 回合时按 100 回合限制得分上限。",
      formula: "回合均狙杀 50% · 狙击首杀频率 30% · 狙击多杀回合率 20%",
      metrics: [
        ["每 24 回合狙杀", number(s.killsPer24)],
        ["狙杀占击杀比例", percent(s.killShare)],
        ["每 24 回合狙击首杀", number(s.firstKillsPer24)],
        ["狙杀回合率", percent(s.killRate)],
        ["狙击多杀回合率", percent(s.multiRate)],
      ],
    },
    {
      key: "utility",
      label: "Utility",
      description: "道具投入与效果。伤害包括手雷和燃烧伤害。",
      formula: "烟 20% · 闪 10% · 伤害 30% · 敌方致盲时长 30% · 闪助 10%",
      metrics: [
        ["回合均烟", number(u.smokesPerRound)],
        ["回合均闪", number(u.flashesPerRound)],
        ["回合均道具伤害", number(u.damagePerRound)],
        ["回合均致盲敌人", number(u.blindSecondsPerRound, " 秒")],
        ["每百回合闪助", number(u.flashAssistsPer100)],
      ],
    },
  ];
  if (zip) {
    const extra: Record<Axis, [string, string][]> = {
      firepower: [
        ["精确枪械 ADR", number(zip.gunAdr)],
        ["每回合净枪伤", number(zip.netGunAdr)],
      ],
      entrying: [["T 首次枪伤交互前二率", percent(zip.tEarlyContactRate)]],
      trading: [["回合均六秒还击", number(zip.responsesPerRound)]],
      opening: [["平均首次枪伤交互", number(zip.meanContactSeconds, " 秒")]],
      closing: [["后期枪伤回合率", percent(zip.lateDamageRate)]],
      sniping: [["持狙回合率", percent(zip.sniperHeldRate)]],
      utility: [["有效闪比例", percent(zip.effectiveFlashRate)]],
    };
    for (const card of result) card.metrics.push(...extra[card.key]);
  }
  return result;
}
type PlayerAttributeProjection = Card & { score: number | null };
const profileHelp = (
  <p>
    PRISM 2.0
    将指标与固定的高校赛（NJU）或职业赛（PRO）样本比较，加权后再按同一基准换算为百分位。切换基准保留当前比赛范围，预期胜场随基准变化。低于
    100 回合时分数波动较大。
  </p>
);

function scoreWidth(score: number | null) {
  return score == null ? "0%" : `${Math.max(0, Math.min(100, score))}%`;
}

function AttributeHelp({ attribute }: { attribute: PlayerAttributeProjection }) {
  return (
    <StatsTooltip
      label={`${attribute.label} 说明`}
      content={
        <div className="space-y-2">
          <p>{attribute.description}</p>
          <p className="text-[var(--color-fg-mid)]">
            <span className="font-medium text-[var(--color-fg)]">评分公式：</span>
            {attribute.formula}
          </p>
        </div>
      }
    />
  );
}

function AttributeCard({
  attribute,
  wide = false,
}: {
  attribute: PlayerAttributeProjection;
  wide?: boolean;
}) {
  return (
    <details className="group rounded-sm border border-[var(--color-border)] bg-[var(--color-panel)]">
      <summary className="cursor-pointer list-none px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-base font-semibold text-[var(--color-fg)]">
              {attribute.label}
            </span>
            <AttributeHelp attribute={attribute} />
          </div>

          <div className="flex shrink-0 items-baseline gap-1">
            <span className="text-lg font-semibold tabular-nums text-[var(--color-fg)]">
              {attribute.score ?? "—"}
            </span>
            {attribute.score != null && (
              <span className="text-xs text-[var(--color-fg-dim)]">/100</span>
            )}
            <span className="ml-1 text-xs text-[var(--color-fg-dim)] transition-transform group-open:rotate-180">
              ▼
            </span>
          </div>
        </div>

        <div className="mt-2 h-1.5 overflow-hidden bg-[var(--color-border)]">
          <div
            className="h-full bg-[var(--color-accent)] transition-[width]"
            style={{ width: scoreWidth(attribute.score) }}
          />
        </div>
      </summary>

      <div
        className={
          wide
            ? "grid border-t border-[var(--color-border)] px-3.5 pb-0.5 sm:grid-cols-2 sm:gap-x-6"
            : "border-t border-[var(--color-border)] px-3.5 pb-0.5"
        }
      >
        {attribute.metrics.map(([label, value]) => (
          <div
            key={label}
            className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] py-2 text-sm"
          >
            <span className="text-[var(--color-fg-mid)]">{label}</span>
            <span className="font-semibold tabular-nums">{value}</span>
          </div>
        ))}
      </div>
      {attribute.note && (
        <p className="px-3.5 py-2 text-xs text-[var(--color-fg-mid)]">{attribute.note}</p>
      )}
    </details>
  );
}

export function PlayerAttributes({
  profile,
  compact = false,
}: {
  profile: PlayerAttributeProfile;
  compact?: boolean;
}) {
  const [reference, setReference] = React.useState<Reference>("NJU");
  const result = profile[reference];
  const attributes = cards(result).map((card) => {
    const score = result.scores[card.key];
    return { ...card, score: score === null ? null : Math.round(score) };
  });
  const [firepower, ...others] = attributes;
  const controls = (
    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-fg-mid)]">
      <span>
        {result.maps} 图 · {result.rounds} 回合{result.smallSample ? " · 小样本" : ""}
      </span>
      {result.zip && (
        <span>
          ZIP 覆盖 {result.zip.maps} 图 · {result.zip.rounds} 回合
        </span>
      )}
      <PrismReferenceSwitch reference={reference} setReference={setReference} />
    </div>
  );
  if (compact)
    return (
      <section className="space-y-3" aria-label="打法画像摘要">
        <div className="flex items-center gap-1.5">
          <h2 className="text-base font-semibold">打法画像</h2>
          <StatsTooltip label="打法画像评分说明" content={profileHelp} />
        </div>
        {controls}
        <div className="divide-y divide-[var(--color-border)]">
          {attributes.map((attribute) => (
            <div
              key={attribute.key}
              className="grid min-h-11 grid-cols-[7rem_minmax(0,1fr)_2rem] items-center gap-3 py-2"
            >
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
                <span>{attribute.label}</span>
                <AttributeHelp attribute={attribute} />
              </div>
              <div className="h-1 overflow-hidden bg-[var(--color-border)]" aria-hidden="true">
                <div
                  className="h-full bg-[var(--color-accent)]"
                  style={{ width: scoreWidth(attribute.score) }}
                />
              </div>
              <span className="text-right font-mono text-sm tabular-nums">
                {attribute.score ?? "—"}
              </span>
            </div>
          ))}
        </div>
        <p className="text-xs text-[var(--color-fg-mid)]">
          高分表示该特征更突出；打法倾向不等同于实力。
        </p>
      </section>
    );

  return (
    <section className="space-y-3" aria-labelledby="player-attributes-heading">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[11px] uppercase tracking-[var(--tracking-label)] text-[var(--color-fg-dim)]">
            Player Attributes
          </p>
          <div className="mt-0.5 flex items-center gap-1.5">
            <h3 id="player-attributes-heading" className="text-base font-semibold">
              打法画像
            </h3>
            <StatsTooltip label="打法画像评分说明" content={profileHelp} />
          </div>
        </div>
        {controls}
      </div>

      {firepower && <AttributeCard attribute={firepower} wide />}

      <div className="grid gap-3 lg:grid-cols-2">
        {others.map((attribute) => (
          <AttributeCard key={attribute.key} attribute={attribute} />
        ))}
      </div>

      <div className="pt-1">
        <p className="text-[11px] uppercase tracking-[var(--tracking-label)] text-[var(--color-fg-dim)]">
          Detail
        </p>
        <h3 className="mt-0.5 text-base font-semibold">详细数据</h3>
      </div>
    </section>
  );
}
