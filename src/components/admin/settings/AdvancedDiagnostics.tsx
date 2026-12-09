import { getDatabasePoolSnapshot } from "@/db/client";
import { Panel } from "@/components/rivalhub";
import { SchedulerHealthPanel } from "@/components/admin/SchedulerHealthPanel";
import { ServiceHealthPanel } from "@/components/admin/ServiceHealthPanel";
import { getRuntimeHealthSnapshot } from "@/lib/observability/server";
import type { HealthItem } from "@/lib/service-health/contract";
import type { SchedulerHealthView } from "@/lib/scheduler/admin";

function RuntimeHealthPanel() {
  const runtime = getRuntimeHealthSnapshot();
  const pool = getDatabasePoolSnapshot();
  const memoryLabel = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MiB`;
  const runtimeRows = runtime
    ? [
        ["Node.js", runtime.nodeVersion],
        ["连续运行", `${Math.floor(runtime.uptimeSeconds / 60).toLocaleString("zh-CN")} 分钟`],
        ["进程驻留内存", memoryLabel(runtime.rssBytes)],
        [
          "堆已用 / 当前容量",
          `${memoryLabel(runtime.heapUsedBytes)} / ${memoryLabel(runtime.heapTotalBytes)}`,
        ],
        ["V8 堆上限", memoryLabel(runtime.heapLimitBytes)],
        [
          "环境内存约束",
          runtime.constrainedMemoryBytes === null
            ? "未限制"
            : memoryLabel(runtime.constrainedMemoryBytes),
        ],
        ["事件循环忙碌比例（自启动）", `${(runtime.eventLoopUtilization * 100).toFixed(1)}%`],
      ]
    : [];

  return (
    <section aria-labelledby="runtime-health-title" className="space-y-4">
      <div className="space-y-1">
        <h2 id="runtime-health-title" className="text-base font-semibold text-[var(--color-fg)]">
          服务进程
        </h2>
        <p className="text-xs text-[var(--color-fg-mid)]">
          打开或刷新本页时读取当前进程；事件循环比例为自启动累计值。
        </p>
      </div>
      <Panel contentClassName="space-y-4 p-4">
        {runtime ? (
          <>
            <p className="text-xs text-[var(--color-fg-mid)]">
              采样时间：
              {new Date(runtime.sampledAt).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}
            </p>
            <dl className="grid gap-4 sm:grid-cols-2">
              {runtimeRows.map(([label, value]) => (
                <div key={label} className="space-y-1">
                  <dt className="text-xs text-[var(--color-fg-mid)]">{label}</dt>
                  <dd className="text-sm font-mono text-[var(--color-fg)]">{value}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p className="text-sm text-[var(--color-fg-mid)]">暂时无法读取进程状态。</p>
        )}
        <div className="border-t border-[var(--color-border)] pt-4 text-sm text-[var(--color-fg-mid)]">
          {pool ? (
            <p>
              数据库连接 {pool.total} / {pool.max ?? "—"}；闲置 {pool.idle}；等待连接 {pool.waiting}
              。
            </p>
          ) : (
            <p>当前进程尚未创建数据库连接池。</p>
          )}
        </div>
      </Panel>
    </section>
  );
}

/** Everything the previous single-page settings view exposed, kept intact. */
export function AdvancedDiagnostics({
  healthItems,
  schedulerHealth,
}: {
  healthItems: HealthItem[];
  schedulerHealth: SchedulerHealthView[] | null;
}) {
  return (
    <div className="space-y-10">
      <ServiceHealthPanel items={healthItems} />

      <RuntimeHealthPanel />

      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[var(--color-fg)]">定时任务健康</h2>
          <p className="text-xs text-[var(--color-fg-mid)]">
            查看定时任务运行状态；“立即运行一次”仅用于故障恢复，会检查并可能推进对应业务状态。
          </p>
        </div>
        {schedulerHealth ? (
          <SchedulerHealthPanel jobs={schedulerHealth} />
        ) : (
          <Panel>定时任务健康暂时无法读取，请稍后重试。</Panel>
        )}
      </section>

      <section id="ocr-configuration" className="space-y-4">
        <h2 className="text-base font-semibold text-[var(--color-fg)]">识别服务排查</h2>
        <Panel contentClassName="space-y-3 p-4 text-sm text-[var(--color-fg-mid)]">
          <p>
            识别失败时，请回到「外部服务 → 计分板
            OCR」重新点击「实测连通」，并按提示中的排查编号查询 Runtime Logs。
          </p>
          <p>不要在截图、日志或工单中提交密钥。</p>
        </Panel>
      </section>
    </div>
  );
}
