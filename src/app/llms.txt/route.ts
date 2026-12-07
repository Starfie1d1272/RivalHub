import { connection } from "next/server";
import { publicGet } from "@/lib/public-api/http";

export {
  methodNotAllowed as POST,
  methodNotAllowed as PUT,
  methodNotAllowed as PATCH,
  methodNotAllowed as DELETE,
  options as OPTIONS,
} from "@/lib/public-api/http";

const llms = [
  "# RivalHub Public Data API",
  "",
  "> 匿名只读的 CS2 赛事公开数据：赛事目录、名单、赛果、OCR 记分板与 Demo 统计、单图逐回合事实。自动化客户端优先使用细粒度端点。",
  "",
  "## Discovery",
  "",
  "- API 导航根入口：[/api/public/v1](/api/public/v1)",
  "- API 元信息：[/api/public/v1/meta](/api/public/v1/meta)",
  "- OpenAPI 3.1 契约：[/api/public/v1/openapi.json](/api/public/v1/openapi.json)",
  "- API Catalog（RFC 9727）：[/.well-known/api-catalog](/.well-known/api-catalog)",
  "",
  "## 查找链与任务路由",
  "",
  "标准串联路径：`seasonSlug` → `entryId` / `matchId` → `mapId`。先用赛季目录或详情取得 `seasonSlug`，再用队伍与赛程端点把 `entryId`、`matchId` 解析为具体实体，最后用单图端点读取 `mapId` 的逐回合事实。",
  "",
  "- [公开赛事目录](/api/public/v1/seasons)与详情：`GET /api/public/v1/seasons/{slug}`（先获取 `seasonSlug` 与各阶段 `stages[].key`）",
  "- 参赛队伍与名单：`GET /api/public/v1/seasons/{slug}/teams`（从中解析 `entryId`）",
  "- 赛程与单场：`GET /api/public/v1/seasons/{slug}/matches`（支持 `limit`、`offset`、`stage`、`status`、`entryId`；`?include=maps` 随当前页返回地图顺序、比分与完赛时间；`stage` 取自赛事详情 `stages[].key`，分页通过 `pagination.hasMore` 与 `offset` 续读）、`GET /api/public/v1/matches/{matchId}`（解析 `matchId` 与 `mapId`，含 veto 与单图记分板）",
  "- 选手统计：`GET /api/public/v1/seasons/{slug}/stats/players`（支持 `stage`、`format`、`map`、`entryId`；没有 `playerId` 查询参数，个人数据请先按队伍或赛季拉取，再按 `playerId` / `displayName` 过滤）",
  "- 战队统计：`GET /api/public/v1/seasons/{slug}/stats/teams`（支持 `stage`、`format`、`map` 与单队 `?entryId=...`；`record` 给出系列赛与地图的场次、胜场和负场）",
  "- 单图 Demo 事实：`GET /api/public/v1/maps/{mapId}/data`（逐回合、击杀、目标与经济事实，含 `meta.coverage` 与 `meta.capabilities`）",
  "- 赛季聚合导出：`GET /api/public/v1/seasons/{slug}/dataset`（包含赛季目录、队伍、赛果摘要 `matchSummary` 与选手/战队聚合统计，不包含全部逐回合或单图原始事实；重复拉取请发送 `If-None-Match` 以获取 `304`）",
  "",
  "## 统计口径与调用约束",
  "",
  "- 匿名只读，无需认证；`entryId` 是赛季参赛实体的主关联键，用于关联名单、赛程与统计。",
  "- `scoreboard` 来自 OCR 记分板，`demo` 来自已确认 Demo；两者分块提供，缺失能力不等于 0。",
  "- 量纲不统一：`hsPercent` 为 `0–100`；`kast` 及胜率/成功率类比例为 `0–1`；通用的 `{ successes, attempts, rate }` 也用于每回合/每次道具均值（如 `utilityDamagePerRound`、`enemyBlindSecondsPerFlash`），其 `rate` 可能大于 `1`，需结合具体指标与 OpenAPI 解读。",
  "- 不要将 `null`、缺失能力或未覆盖样本视为真实零值；计数 `0` 与空数组应结合 `coverage`、`capabilities` 与分母解读。",
  "- 比赛列表 `limit` 默认 `50`、最大 `100`。其他集合端点是否分页以 OpenAPI 为准。",
  "- 优先用 `entryId` / `stage` 缩小读取范围。拉取全量统计或 `dataset` 等大型 JSON 时，用普通 HTTP 客户端下载到文件并用程序解析，避免工具输出截断。",
  "- `kind` 是赛事组织者自定义的展示文本。程序分类使用稳定枚举 `competitionTemplate`。",
  "- 战队统计中 `demo.*.rounds` 是实际比赛回合数，`demo.*.playerCombat.rounds` 是选手累计参与回合数。按 `map` 筛选时，`record.maps/mapWins/mapLosses` 统计该图胜负，`record.matches/matchWins/matchLosses` 统计包含该图的系列赛胜负。",
  "- `completedMaps === detailedMaps` 只表示地图级 Demo 覆盖。请分别检查 OCR 的 `ratingProSamples` / `rwsSamples` / `weSamples` 与单图 `capabilities`。`ratingPro`、`rws`、`we` 来自 OCR 记分板，API 未提供计算公式。当前报名名单与历史出场统计集合可能不同。",
  "- 收到 `429` 或 `503` 时，请遵守响应中的 `Retry-After` 再重试。",
].join("\n");

export async function GET(request: Request) {
  await connection();
  return publicGet(
    request,
    () =>
      new Response(llms, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "public, max-age=300",
          "Access-Control-Allow-Origin": "*",
        },
      }),
    "contract",
  );
}
