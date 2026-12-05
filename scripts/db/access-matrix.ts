import type { Pool } from "pg";

const TABLE_PRIVILEGES = ["SELECT", "INSERT", "UPDATE", "DELETE"] as const;
type TablePrivilege = (typeof TABLE_PRIVILEGES)[number];

const ACCESS_TARGET_CLASSES = [
  "server_only",
  "client_read_rls",
  "client_write_rls",
  "realtime_only",
] as const;
type AccessTargetClass = (typeof ACCESS_TARGET_CLASSES)[number];

export interface DatabaseAccessEntry {
  table: string;
  domain: string;
  sensitivity: string;
  serverDrizzleConsumer: string;
  browserDataApiConsumer: string;
  realtimeConsumer: string;
  anonPrivileges: readonly TablePrivilege[];
  authenticatedPrivileges: readonly TablePrivilege[];
  rlsEnabled: boolean;
  policyNames: readonly string[];
  publicationMembership: boolean;
  targetClass: AccessTargetClass;
  reason: string;
}

export interface DatabaseAccessFacts {
  table_name: string;
  rls_enabled: boolean;
  anon_privileges: string[];
  authenticated_privileges: string[];
  policy_names: string[];
  publication_membership: boolean;
}

const NO_BROWSER_DATA_API = "无（仅服务端 Drizzle；浏览器不直连业务表）";
const NO_REALTIME = "无（Realtime 已移除；使用现有 polling fallback）";

function serverOnly(
  table: string,
  domain: string,
  sensitivity: string,
  serverDrizzleConsumer: string,
  reason: string,
): DatabaseAccessEntry {
  return {
    table,
    domain,
    sensitivity,
    serverDrizzleConsumer,
    browserDataApiConsumer: NO_BROWSER_DATA_API,
    realtimeConsumer: NO_REALTIME,
    anonPrivileges: [],
    authenticatedPrivileges: [],
    rlsEnabled: true,
    policyNames: [],
    publicationMembership: false,
    targetClass: "server_only",
    reason,
  };
}

/**
 * Canonical terminal access contract for every application-owned public base
 * table. The live checker below compares this list with PostgreSQL itself, so
 * adding a table without adding an explicit classification fails closed.
 */
export const DATABASE_ACCESS_MATRIX: readonly DatabaseAccessEntry[] = [
  serverOnly("stored_assets", "附件存储", "公开图片与私有教育材料", "src/lib/assets/; src/lib/education/", "公开版本和私有教育材料分别通过应用路由授权。"),
  serverOnly("free_prediction_choices", "免费预测", "私有选择与锁定审计", "src/lib/free-predictions/", "服务端授权选择与匿名聚合，不开放 Data API。"),
  serverOnly("free_prediction_requests", "免费预测", "私有选择与锁定审计", "src/lib/free-predictions/", "服务端授权选择与匿名聚合，不开放 Data API。"),
  serverOnly("free_prediction_locks", "免费预测", "私有选择与锁定审计", "src/lib/free-predictions/", "服务端授权选择与匿名聚合，不开放 Data API。"),

  serverOnly("auth_credentials", "账号认证", "邮箱与 bcrypt 密码哈希", "src/lib/auth/credentials.ts", "服务端登录与身份绑定。"),
  serverOnly("auth_pending_signups", "账号认证", "待确认邮箱及 bcrypt 密码哈希", "src/actions/auth.ts; src/actions/auth-confirmation.ts", "邮箱确认前暂存，到期后清理。"),
  serverOnly("auth_email_tokens", "账号认证", "一次性邮件凭据哈希", "src/lib/auth/email-tokens.ts", "服务端原子消费及按期清理。"),
  serverOnly("application_sessions", "账号认证", "服务端会话注册表", "src/lib/auth/session-registry.ts", "只经 cookie 加注册表校验，不开放 Data API。"),
  serverOnly("application_session_controls", "账号认证", "会话撤销边界", "src/lib/auth/session-registry.ts", "跨请求撤销与并发颁发边界，只允许服务端操作。"),
  serverOnly("lineup_population_state", "赛事统计", "公开阵容历史总体版本", "src/lib/matches/lineup-comparison-query.ts", "事务内推进的缓存版本，无历史正文或身份资料。"),
  serverOnly("statistics_projection_repair_cursors", "赛事统计", "后台修复进度", "src/lib/stats/projection-backfill.ts", "后台有界扫描游标，不是统计或发布验收事实。"),
  serverOnly("match_demo_stat_projections", "赛事统计", "版本化每图统计与身份绑定", "src/lib/stats/projection.ts; src/lib/stats/tournament-query.ts", "只经服务端验证当前来源与身份后返回公开统计 DTO。"),
  serverOnly("bet_programs", "BET", "服务端积分预测事实", "src/lib/bet/", "仅经授权服务端操作；不开放浏览器 Data API。"),
  serverOnly("bet_accounts", "BET", "服务端积分预测事实", "src/lib/bet/", "仅经授权服务端操作；不开放浏览器 Data API。"),
  serverOnly("bet_markets", "BET", "服务端积分预测事实", "src/lib/bet/", "仅经授权服务端操作；不开放浏览器 Data API。"),
  serverOnly("bet_options", "BET", "服务端积分预测事实", "src/lib/bet/", "仅经授权服务端操作；不开放浏览器 Data API。"),
  serverOnly("bet_stakes", "BET", "服务端积分预测事实", "src/lib/bet/", "仅经授权服务端操作；不开放浏览器 Data API。"),
  serverOnly("bet_settlements", "BET", "服务端积分预测事实", "src/lib/bet/", "仅经授权服务端操作；不开放浏览器 Data API。"),
  serverOnly("bet_ledger", "BET", "服务端积分预测事实", "src/lib/bet/", "仅经授权服务端操作；不开放浏览器 Data API。"),
  serverOnly("bet_stage_milestones", "BET", "服务端积分预测事实", "src/lib/bet/", "仅经授权服务端操作；不开放浏览器 Data API。"),
  serverOnly("prediction_stage_milestones", "观赛预测", "阶段首次开放事实", "src/lib/predictions/service.ts", "恢复比赛不能重发历史阶段补给。"),
  serverOnly("prediction_programs", "观赛预测", "服务端预测事实与积分流水", "src/lib/predictions/", "不开放浏览器 Data API；只返回明确的公开或本人 DTO。"),
  serverOnly("prediction_contests", "观赛预测", "服务端预测事实与积分流水", "src/lib/predictions/", "不开放浏览器 Data API；只返回明确的公开或本人 DTO。"),
  serverOnly("prediction_accounts", "观赛预测", "服务端预测事实与积分流水", "src/lib/predictions/", "不开放浏览器 Data API；只返回明确的公开或本人 DTO。"),
  serverOnly("prediction_picks", "观赛预测", "服务端预测事实与积分流水", "src/lib/predictions/", "不开放浏览器 Data API；只返回明确的公开或本人 DTO。"),
  serverOnly("prediction_judgements", "观赛预测", "服务端预测事实与积分流水", "src/lib/predictions/", "不开放浏览器 Data API；只返回明确的公开或本人 DTO。"),
  serverOnly("prediction_market_options", "观赛预测", "不可变市场选项", "src/lib/predictions/", "投注通过复合外键绑定所属市场选项。"),
  serverOnly("prediction_markets", "观赛预测", "服务端预测事实与积分流水", "src/lib/predictions/", "不开放浏览器 Data API；只返回明确的公开或本人 DTO。"),
  serverOnly("prediction_stakes", "观赛预测", "服务端预测事实与积分流水", "src/lib/predictions/", "不开放浏览器 Data API；只返回明确的公开或本人 DTO。"),
  serverOnly("prediction_settlements", "观赛预测", "服务端预测事实与积分流水", "src/lib/predictions/", "不开放浏览器 Data API；只返回明确的公开或本人 DTO。"),
  serverOnly("prediction_ledger", "观赛预测", "服务端预测事实与积分流水", "src/lib/predictions/", "不开放浏览器 Data API；只返回明确的公开或本人 DTO。"),
  serverOnly("prediction_jobs", "观赛预测", "服务端预测事实与积分流水", "src/lib/predictions/", "不开放浏览器 Data API；只返回明确的公开或本人 DTO。"),

  serverOnly("coverage_allocations", "比赛运营", "官方转播分配", "src/lib/matches/coverage.ts", "分配容量与解说展示是不同事实。"),
  serverOnly("coverage_holds", "比赛运营", "短期转播容量占用", "src/lib/matches/coverage.ts", "过期占用只释放容量，不删除排期提议。"),
  serverOnly("match_lineup_incidents", "比赛首发", "临场调整与裁决事实", "src/lib/match-rosters/service.ts", "自动默认首发不产生事故；管理员临时换人需审计。"),
  serverOnly("official_coverage_slots", "比赛运营", "官方转播时段", "src/lib/matches/coverage.ts", "运营容量由服务端事务维护。"),
  serverOnly("match_live_sessions", "制播集成", "单场单活跃数据源与 authority revision", "src/lib/mizar/live.ts; src/lib/mizar/source.ts", "低频权威与连续性事实；不存储 LiveSnapshot 高频历史。"),
  serverOnly("mizar_installations", "制播集成", "赛事级设备凭据散列与撤销状态", "src/lib/mizar/installation.ts", "设备凭据只授权一个赛事，且不进入浏览器或公开 DTO。"),
  serverOnly("mizar_pairing_intents", "制播集成", "短期浏览器授权意图与轮询密钥散列", "src/lib/mizar/installation.ts", "轮询密钥仅由 Mizar 本机持有，浏览器只看到 pairingId。"),
  serverOnly("mizar_claim_receipts", "制播集成", "认领结果与迟到请求隔离", "src/lib/mizar/source.ts", "回执按赛事安装与比赛核对，禁止公开客户端直接读取。"),
  serverOnly("mizar_legacy_claim_fences", "制播集成", "阻止仍未受理的旧版认领在恢复后到达", "src/lib/mizar/source.ts", "只核对原安装、比赛与来源身份，禁止公开客户端读取。"),
  serverOnly("mizar_reliable_receipts", "制播集成", "可靠事件幂等去重", "src/lib/mizar/reliable.ts", "只保存低频事件摘要，不保存帧。"),


  serverOnly(
    "admin_invite_claims",
    "鉴权 / 管理员提权",
    "高敏感授权 ledger",
    "src/lib/auth/admin-invites.ts",
    "邀请码领取、计数和幂等事实只能在服务端事务内写入。",
  ),
  serverOnly(
    "admin_invites",
    "鉴权 / 管理员提权",
    "高敏感邀请码与授权范围",
    "src/lib/auth/admin-invites.ts; src/actions/admin.ts",
    "包含角色、赛季范围和使用限制，不是公开配置。",
  ),
  serverOnly(
    "announcements",
    "运营公告",
    "公告内容、发布状态与 actor metadata",
    "src/lib/announcements/commands.ts; src/lib/announcements/read-model.ts",
    "公告 fact 与 actor metadata 由服务端维护，公开公告只经安全 Markdown projection。",
  ),
  serverOnly(
    "audit_logs",
    "审计",
    "高敏感管理操作记录",
    "src/lib/audit/; src/actions/audit.ts",
    "审计 actor、目标和内部 metadata 由服务端审计 owner 维护。",
  ),
  serverOnly(
    "captain_votes",
    "Rivals 队长投票",
    "参赛者投票事实",
    "src/actions/captains.ts; src/lib/captains/data.ts",
    "投票 mutation 与结果读取通过 Server Action/Server Component；浏览器只轮询刷新。",
  ),
  serverOnly(
    "community_award_evidence",
    "赛后 / 社区奖项",
    "内部证据与提交人信息",
    "src/lib/community-awards/service.ts; src/lib/audit/targets.ts",
    "证据用于审核和审计，公开奖项只消费显式 read model。",
  ),
  serverOnly(
    "community_award_recipients", "社区奖", "公开获奖者关联",
    "src/lib/community-awards/", "完整获奖名单由服务端事务维护；浏览器只消费公开 DTO。",
  ),
  serverOnly(
    "community_awards",
    "赛后 / 社区奖项",
    "审核、结果与奖项内部事实",
    "src/lib/community-awards/service.ts; src/actions/community-awards.ts",
    "public_note 等公开字段由服务端 projection 决定，原始审核记录仍为 server-only。",
  ),
  serverOnly(
    "community_groups",
    "赛事公开运营信息",
    "赛事群组与二维码运营事实",
    "src/lib/season-public-info/commands.ts; src/lib/season-public-info/read-model.ts",
    "公开 projection 仍由服务端生成，群号、二维码路径和关闭状态不能由客户端旁路修改。",
  ),
  serverOnly(
    "competition_stage_bracket_states",
    "赛事 bracket runtime",
    "高敏感、阶段范围运行时 JSON",
    "src/lib/bracket/index.ts",
    "每个 logical Stage 由 (competition_id, stage_key) 独立拥有 provider state；阶段 key 是领域 identity，浏览器不直连。",
  ),
  serverOnly(
    "competition_entries",
    "CompetitionEntry / 报名",
    "参赛身份、代表人与报名状态",
    "src/lib/competition-entries/; src/actions/competition-entries.ts",
    "CompetitionEntry 是报名与 runtime 的 canonical aggregate，不通过 Data API 旁路访问。",
  ),
  serverOnly(
    "competition_entry_active_claims",
    "CompetitionEntry integrity",
    "并发占用 ledger",
    "src/lib/competition-entries/commands.ts",
    "用于跨 Entry 用户占用约束和并发收敛。",
  ),
  serverOnly(
    "competition_entry_legacy_identities",
    "CompetitionEntry provenance",
    "历史身份追溯",
    "src/lib/competition-entries/commands.ts; migration provenance owner",
    "legacy provenance 只服务于服务端迁移和历史事实审计。",
  ),
  serverOnly(
    "competition_entry_participants",
    "CompetitionEntry / roster",
    "参赛成员身份与状态",
    "src/lib/competition-entries/commands.ts; src/actions/competition-entries.ts",
    "成员邀请、确认和退出是受鉴权保护的服务端领域操作。",
  ),
  serverOnly(
    "competition_entry_representative_changes",
    "CompetitionEntry provenance",
    "代表人变更审计",
    "src/lib/competition-entries/commands.ts",
    "代表人历史是 append-only 的服务端 owner 事实。",
  ),
  serverOnly(
    "competition_entry_roster_members",
    "CompetitionEntry / roster",
    "提交名单成员与起发标记",
    "src/lib/competition-entries/commands.ts; src/app/admin/[seasonSlug]/registrations/page.tsx",
    "名单包含个人身份和参赛资格上下文，仅由服务端 read model 投影。",
  ),
  serverOnly(
    "competition_entry_roster_revisions",
    "CompetitionEntry / roster",
    "提交名单版本与审核事实",
    "src/lib/competition-entries/roster-change.ts; src/lib/competition-entries/commands.ts",
    "revision、审批指针和 remediation 不能由客户端直接修改。",
  ),
  serverOnly(
    "competition_entry_submissions",
    "CompetitionEntry / review",
    "报名审核决策历史",
    "src/lib/competition-entries/commands.ts",
    "提交序列和审核决策用于 canonical lifecycle 与 audit。",
  ),
  serverOnly(
    "competition_entry_restriction_overrides",
    "CompetitionEntry / review",
    "资格限制解除与审计事实",
    "src/lib/competition-entries/restriction-overrides.ts; src/lib/competition-entries/commands.ts",
    "只记录管理员针对当前 roster revision 的显式、可解除政策限制；资料缺失仍由资格 owner 阻断。",
  ),
  serverOnly(
    "competition_qualification_entrants",
    "Major Qualification",
    "冻结候选预排名与参赛身份",
    "src/lib/competition-qualification/runtime.ts; src/lib/admin/season-workspace/major-prestart.ts",
    "资格赛候选顺序与晋级路线只经服务端读写，公开页面只消费显式赛程投影。",
  ),
  serverOnly(
    "competition_qualification_drafts",
    "Major Qualification",
    "赛委会共享预排名草稿",
    "src/lib/competition-qualification/draft.ts",
    "只经授权服务端 action 读取和保存，不开放 Data API。",
  ),
  serverOnly(
    "competition_qualification_runs",
    "Major Qualification",
    "资格赛配置、运行状态与 actor",
    "src/lib/competition-qualification/runtime.ts; src/actions/competition-qualification.ts",
    "资格赛生命周期由服务端事务维护，浏览器不直连运行记录。",
  ),
  serverOnly(
    "competitive_platform_ranks",
    "竞技资料目录",
    "内部等级目录配置",
    "src/lib/competitive/catalog.ts",
    "目录由服务端 bootstrap 和冻结快照 owner 管理。",
  ),
  serverOnly(
    "competitive_platform_seasons",
    "竞技资料目录",
    "内部赛季目录配置",
    "src/lib/competitive/catalog.ts; src/actions/competitive-platform.ts",
    "目录 season key 和 rank order 不能由 Data API 改写。",
  ),
  serverOnly(
    "competitive_platforms",
    "竞技资料目录",
    "内部平台目录配置",
    "src/lib/competitive/catalog.ts; src/actions/competitive-platform.ts",
    "平台定义是服务端产品配置，不是浏览器公开写入面。",
  ),
  serverOnly(
    "conversion_policies",
    "竞技资料目录",
    "跨平台换算策略",
    "src/lib/competitive/conversion-policy.ts; src/lib/seasons/lifecycle.ts",
    "版本化换算策略是服务端产品配置，冻结快照由注册开放 owner 管理。",
  ),
  serverOnly(
    "dak_pairing_intents",
    "DAK 集成 / 设备配对",
    "一次性轮询 hash、授权状态与 TTL",
    "src/lib/demo-integration/pairing.ts",
    "轮询凭据只保存单向 hash；配对授权与交付状态由服务端事务维护，不形成浏览器 Data API 或 Realtime surface。",
  ),
  serverOnly(
    "dak_pairings",
    "DAK 集成 / 设备配对",
    "长期设备 credential hash、scope 与赛季范围",
    "src/lib/demo-integration/pairing.ts; src/app/api/integrations/dak/pairings/[pairingId]/route.ts",
    "设备 credential 只由服务端 hash 校验、按 scope 鉴权和撤销；原始 token 不写数据库。",
  ),
  serverOnly(
    "competitive_rank_facts",
    "个人竞技资料",
    "个人竞技事实",
    "src/actions/competitive-profile.ts; src/lib/qualification/service.ts",
    "竞技资料与资格判断需要服务端授权、冻结和 projection。",
  ),
  serverOnly(
    "disciplinary_case_idempotency",
    "纪律",
    "纪律 mutation ledger",
    "src/lib/discipline/service.ts",
    "幂等 key 只用于服务端纪律事务，不形成客户端数据面。",
  ),
  serverOnly(
    "disciplinary_cases",
    "纪律",
    "高敏感纪律事实",
    "src/lib/discipline/service.ts; src/actions/discipline.ts",
    "sanction、effect 和内部 reason 由授权管理员服务端维护。",
  ),
  serverOnly(
    "draft_picks",
    "Rivals 选秀",
    "选秀选择与幂等事实",
    "src/actions/draft/picks.ts; src/lib/draft/data.ts",
    "选秀写入由服务端事务保护；直播 UI 使用 polling，不直连 Data API。",
  ),
  serverOnly(
    "draft_state",
    "Rivals 选秀",
    "选秀运行时状态",
    "src/actions/draft/state.ts; src/actions/draft/picks.ts; src/lib/draft/data.ts",
    "当前队伍、deadline 和 active 状态是服务端 runtime owner 事实。",
  ),
  serverOnly(
    "education_verifications",
    "教育资格",
    "高敏感教育证据与审核结果",
    "src/actions/education-verifications.ts; src/lib/qualification/service.ts",
    "教育材料、evidence code 和 review note 绝不通过浏览器 Data API 暴露。",
  ),
  serverOnly(
    "event_roster_members",
    "Major event roster",
    "冻结参赛名单与身份映射",
    "src/actions/major-prestart.ts; src/lib/major/prestart-roster.ts",
    "event roster 是开赛前/运行时 canonical roster owner。",
  ),
  serverOnly(
    "event_rosters",
    "Major event roster",
    "名单状态与冻结边界",
    "src/actions/major-prestart.ts; src/lib/match-rosters/service.ts",
    "preparing/confirmed/frozen transition 只能经服务端领域操作。",
  ),
  serverOnly(
    "feedback_reports",
    "用户反馈",
    "反馈内容、fingerprint 与匿名上下文",
    "src/lib/feedback/commands.ts; src/lib/feedback/read-model.ts",
    "反馈正文、fingerprint 和匿名上下文只在服务端处理，运营 triage 不形成浏览器数据面。",
  ),
  serverOnly(
    "institution_email_domains",
    "教育目录",
    "内部高校邮箱规则",
    "src/lib/qualification/service.ts; src/actions/education-verifications.ts",
    "邮箱域名目录用于资格验证，不能作为公开可写配置。",
  ),
  serverOnly(
    "institutions",
    "教育目录",
    "高校目录与官方编码",
    "src/lib/qualification/service.ts; src/actions/education-verifications.ts",
    "机构目录可能被公开 projection 间接使用，但原始表仍由服务端控制。",
  ),
  serverOnly(
    "identity_link_requests",
    "身份 / credential",
    "高敏感邮箱绑定挑战",
    "src/lib/identity/linking.ts; src/actions/identity.ts",
    "绑定请求包含邮箱和一次性挑战状态，只能在服务端验证与消费。",
  ),
  serverOnly(
    "major_final_results",
    "Major post-event",
    "官方最终结果事实",
    "src/lib/postevent/service.ts; src/lib/major/placement.ts",
    "最终结果需 confirmation/adjudication 后归档，禁止客户端旁路写入。",
  ),
  serverOnly(
    "major_prestart_issues",
    "Major prestart / compatibility shell",
    "历史兼容 contract（无 active business owner）",
    "src/db/schema/major-prestart.ts（deprecated N/N+1 compatibility shell；无 active consumer）",
    "Release N+1 已移除所有业务 consumer；为 previous stable migration window 保留物理表与 schema declaration，待后续 release contract cleanup。",
  ),
  serverOnly(
    "major_prestart_states",
    "Major prestart",
    "开赛前状态与锁定事实",
    "src/actions/major-prestart.ts; src/lib/major/prestart-state.ts",
    "entrant/seed lock 是开赛门禁，不是客户端状态。",
  ),
  serverOnly(
    "major_seed_recommendation_snapshots",
    "Major prestart",
    "高敏感冻结竞技事实与来源",
    "src/lib/major/prestart-entrants.ts; src/lib/major/prestart-seeds.ts; src/lib/admin/season-workspace/major-prestart.ts",
    "系统建议快照绑定冻结 entrant/EventRoster、竞技 provenance 与 ConversionPolicy，只由服务端 freeze/read model 访问，不能通过 Data API 暴露。",
  ),
  serverOnly(
    "major_stage_entrants",
    "Major stage runtime",
    "阶段参赛事实",
    "src/lib/major/run-entrants.ts; src/lib/major/stage-transition.ts",
    "stage entrant 与 StageRun 的一致性由 Major runtime owner 维护。",
  ),
  serverOnly(
    "major_stage_runs",
    "Major stage runtime",
    "阶段运行时与恢复状态",
    "src/lib/major/; src/actions/major-prestart.ts",
    "StageRun 是 Swiss/playoff/recovery 的 canonical runtime boundary。",
  ),
  serverOnly(
    "major_tournament_entrants",
    "Major prestart",
    "赛事参赛物化事实",
    "src/lib/major/run-entrants.ts; src/actions/major-prestart.ts",
    "正式参赛队及其冻结 roster 只由 server-side prestart 流程物化。",
  ),
  serverOnly(
    "major_tournament_seeds",
    "Major prestart",
    "正式 seed 与锁定事实",
    "src/actions/major-prestart.ts; src/lib/major/run-entrants.ts",
    "seed 是开赛时按冻结规则重验的内部事实。",
  ),
  serverOnly(
    "match_commentators",
    "赛后 / 解说",
    "管理员分配关系与内部 roster",
    "src/lib/postmatch/service.ts; src/actions/postmatch.ts",
    "解说分配和提交冻结由服务端 scope guard 维护。",
  ),
  serverOnly(
    "match_demo_imports",
    "比赛 / DAK 证据",
    "不可变 Demo Evidence artifact 与接收状态",
    "src/lib/demo-integration/submit.ts; src/lib/demo-integration/read.ts",
    "证据 payload、identity、revision 与 decision 仅由服务端 owner 维护，公开赛事只经显式 remote DTO 投影。",
  ),
  serverOnly(
    "match_maps",
    "比赛 / BP",
    "地图选择与比分事实",
    "src/actions/matches/veto.ts; src/actions/player-stats.ts",
    "BP 与地图结果必须通过比赛 mutation owner 写入。",
  ),
  serverOnly(
    "match_mvp_votes",
    "比赛 / MVP",
    "MVP 投票事实",
    "src/actions/player-stats.ts",
    "MVP 投票仅由服务端 action 写入和聚合。",
  ),
  serverOnly(
    "match_player_stats",
    "比赛 / 统计",
    "选手比赛统计",
    "src/actions/player-stats.ts; src/lib/stats/",
    "统计写入与公开展示之间存在服务端 projection 边界。",
  ),
  serverOnly(
    "match_roster_players",
    "比赛 / roster",
    "比赛阵容成员事实",
    "src/lib/match-rosters/service.ts",
    "比赛 roster 必须引用已确认 event roster，禁止直接 Data API 写入。",
  ),
  serverOnly(
    "match_rosters",
    "比赛 / roster",
    "比赛阵容状态",
    "src/lib/match-rosters/service.ts; src/actions/matches/roster.ts",
    "阵容提交、确认和 starter preflight 是服务端操作。",
  ),
  serverOnly(
    "match_round_facts",
    "比赛 / DAK 证据",
    "已确认 Demo 的规范化回合事实",
    "src/lib/demo-integration/submit.ts",
    "回合事实是 DAK evidence 的服务端投影，不通过 Data API 或 Realtime 暴露。",
  ),
  serverOnly(
    "match_time_proposals",
    "比赛 / 排期",
    "时间协商与自动判定事实",
    "src/lib/matches/time-proposals.ts; src/actions/matches/scheduling.ts",
    "proposal lifecycle 和 auto-award 由服务端事务维护。",
  ),
  serverOnly(
    "match_veto_appeals",
    "比赛 / BP 申诉",
    "超时申诉原因、提交人与裁定事实",
    "src/lib/matches/veto-room/service.ts; src/actions/matches/veto-room.ts",
    "申诉与裁定只通过服务端 Veto Room action 读写，不直接开放 browser Data API。",
  ),
  serverOnly(
    "operator_scoreboard_receipts",
    "比赛 / OCR 回执",
    "当前 actor 的操作编号、输入摘要、内容版本、数量与提交时间；无原图或输入正文",
    "src/lib/ocr/scoreboard-receipts.ts",
    "服务端授权恢复回执，随 actor 或地图删除；无 Data API 或 Realtime consumer。",
  ),
  serverOnly(
    "match_veto_invalidations",
    "比赛 / BP 缓存交付",
    "按比赛合并的失效 generation 与已交付 watermark，不含身份或申诉正文",
    "src/lib/matches/projection-invalidation/delivery.ts; src/lib/scheduler/runners.ts",
    "同事务登记 BP 事实失效，提交后幂等交付；随比赛删除，不向 Data API 或 Realtime 开放。",
  ),
  serverOnly(
    "match_veto_sessions",
    "比赛 / BP",
    "开赛请求、冻结先手、地图池与倒计时事实",
    "src/lib/matches/veto-room/service.ts; src/lib/matches/veto-room/read-model.ts",
    "Session 与 Match 生命周期在同一服务端事务内推进；浏览器只消费显式 Veto Room DTO。",
  ),
  serverOnly(
    "match_veto_timeout_incidents",
    "比赛 / BP 申诉",
    "超时责任、可选项、随机结果与申诉关联事实",
    "src/lib/matches/veto-room/service.ts; src/actions/matches/veto-room.ts",
    "超时选择和申诉关联仅由服务端事务维护，不通过 Data API 或 Realtime 暴露。",
  ),
  serverOnly(
    "match_veto_steps",
    "比赛 / BP",
    "BP 操作历史",
    "src/actions/matches/veto.ts; src/lib/teams/data.ts",
    "veto step 是比赛过程事实，不能被浏览器直接改写。",
  ),
  serverOnly(
    "matches",
    "比赛 runtime",
    "比赛、赛果与恢复事实",
    "src/actions/matches/; src/lib/major/; src/lib/match-corrections/",
    "manual/Major match、结果更正和 stage progression 均由服务端 owner 管理。",
  ),
  serverOnly(
    "post_event_adjudications",
    "赛后裁决",
    "高敏感裁决事实",
    "src/lib/postevent/service.ts; src/actions/postevent.ts",
    "裁决影响范围和撤销历史必须通过管理员服务端操作。",
  ),
  serverOnly(
    "post_match_reports",
    "赛后 / 解说",
    "赛后提交事实",
    "src/lib/postmatch/service.ts; src/actions/postmatch.ts",
    "视频和解说提交完成度由服务端 scope guard 与 postmatch owner 判定。",
  ),
  serverOnly(
    "recruitment_intents",
    "Team recruitment",
    "队伍/个人求职意图与联系方式",
    "src/lib/recruitment/commands.ts; src/lib/recruitment/data.ts",
    "公开招聘卡片由服务端 read model 过滤并投影，原始 intent 仍 server-only。",
  ),
  serverOnly(
    "recruitment_interests",
    "Team recruitment",
    "求职意向与用户关系",
    "src/lib/recruitment/commands.ts; src/lib/recruitment/data.ts",
    "兴趣记录包含用户关系和 mutation 状态，只能由鉴权命令访问。",
  ),
  serverOnly(
    "registration_drafts",
    "报名",
    "未提交报名草稿",
    "src/actions/register.ts; src/components/admin/DraftRegistrationTable.tsx",
    "草稿可能包含联系方式和未审核材料，不形成公开数据面。",
  ),
  serverOnly(
    "season_admin_grants",
    "鉴权 / 赛季授权",
    "高敏感管理员授权事实",
    "src/lib/auth/session.ts; src/actions/admin.ts",
    "管理员范围由当前数据库授权事实读取，客户端不能缓存或修改。",
  ),
  serverOnly(
    "season_contacts",
    "赛事公开运营信息",
    "赛事联系方式与运营配置",
    "src/lib/season-public-info/commands.ts; src/lib/season-public-info/read-model.ts",
    "显式公开字段由服务端 projection 投影，联系方式原始配置保持 server-only。",
  ),
  serverOnly(
    "scheduled_job_health",
    "Scheduler runtime",
    "定时任务当前健康投影",
    "src/lib/scheduler/health.ts; src/lib/scheduler/admin.ts",
    "只保存每个 job 的有界当前状态，供服务端调度与超级管理员系统状态页读取；不形成浏览器 Data API 或 Realtime surface。",
  ),
  serverOnly(
    "steam_profiles",
    "Steam identity / profile",
    "Steam 官方资料缓存投影",
    "src/lib/steam-profiles.ts; public read models",
    "官方 persona、profile URL 和头像只作为按 Steam64 键控的服务端缓存读取；provider credential 与写入永不进入浏览器数据面。steam_profiles 是唯一 Steam 官方资料 authority。",
  ),
  serverOnly(
    "season_public_info",
    "赛事公开运营信息",
    "赛事规则入口配置",
    "src/lib/season-public-info/commands.ts; src/lib/season-public-info/read-model.ts",
    "规则入口通过服务端 projection 暴露，规则配置与赛季绑定不能由客户端旁路修改。",
  ),
  serverOnly(
    "season_registrations",
    "Rivals 报名",
    "报名、资格与个人竞技资料",
    "src/actions/register.ts; src/lib/qualification/service.ts",
    "报名状态和教育/竞技资料由服务端验证后投影。",
  ),
  serverOnly(
    "seasons",
    "赛事配置",
    "赛事生命周期与冻结配置",
    "src/actions/seasons.ts; src/lib/seasons/; src/db/schema/seasons.ts",
    "赛事 capability、注册窗口和冻结配置是业务控制面，不允许 Data API 旁路。",
  ),
  serverOnly(
    "team_captain_changes",
    "长期 Team",
    "队长变更历史",
    "src/lib/teams/commands.ts; src/app/teams/[slug]/page.tsx",
    "队长 tenure/变更审计只由 Team command owner 写入。",
  ),
  serverOnly(
    "team_invitations",
    "长期 Team",
    "邀请 token 与成员关系",
    "src/lib/teams/invitations.ts; src/actions/teams.ts",
    "邀请状态和 token 是高敏感 mutation 事实。",
  ),
  serverOnly(
    "team_memberships",
    "长期 Team",
    "用户队伍归属",
    "src/lib/teams/invitations.ts; src/lib/teams/commands.ts",
    "成员状态和结束原因由 Team command owner 维护。",
  ),
  serverOnly(
    "team_name_changes",
    "长期 Team",
    "队伍名称历史",
    "src/lib/teams/commands.ts",
    "名称历史是不可旁路修改的 Team provenance。",
  ),
  serverOnly(
    "team_slug_aliases",
    "长期 Team",
    "队伍 URL 别名映射",
    "src/lib/teams/commands.ts; src/app/teams/[slug]/page.tsx",
    "slug alias 由 canonical Team mutation 创建并用于服务端解析。",
  ),
  serverOnly(
    "teams",
    "长期 Team",
    "队伍身份、状态与队长",
    "src/lib/teams/; src/actions/teams.ts",
    "公开队伍页消费显式 projection，原始队伍与 owner 事实仍 server-only。",
  ),
  serverOnly(
    "tournament_honors",
    "赛后 / 荣誉",
    "官方荣誉与撤销状态",
    "src/lib/postevent/service.ts; src/lib/community-awards/read-model.ts",
    "荣誉必须基于 final result/adjudication 的服务端事实形成。",
  ),
  serverOnly(
    "user_competitive_roles",
    "个人竞技资料",
    "个人位置偏好",
    "src/actions/competitive-profile.ts; src/lib/recruitment/data.ts",
    "位置资料用于资格和展示 projection，不能由客户端直接访问。",
  ),
  serverOnly(
    "user_gameplay_steam_ids",
    "Steam identity / gameplay",
    "可审计、可撤销的历史游戏 Steam64 身份",
    "src/lib/identity/gameplay-steam.ts; 后续 Demo identity consumer",
    "观察到的 gameplay identity 不等于登录或账号 ownership；此表只由统一 identity owner 维护，后续 #686 应复用该 substrate。",
  ),
  serverOnly(
    "user_identities",
    "身份 / credential",
    "高敏感 credential 与 provider subject",
    "src/lib/identity/; src/actions/identity.ts",
    "credential 绑定、撤销与归并只经服务端 identity owner，公开页面不读取原始标识。",
  ),
  serverOnly(
    "user_map_preferences",
    "个人竞技资料",
    "个人地图熟练度",
    "src/actions/competitive-profile.ts; src/lib/maps.ts; src/lib/recruitment/data.ts",
    "长期资料由服务端 action 更新；个人页与组队大厅只消费按当前 Active Duty 或目标赛事图池生成的最小 projection。",
  ),
  serverOnly(
    "user_merge_authorizations",
    "身份 / 数据归并",
    "高敏感双重 identity 控制证明",
    "src/lib/identity/linking.ts; src/lib/identity/merge.ts",
    "self-service merge 只消费短期、服务端验证的双重控制授权，不能由客户端伪造。",
  ),
  serverOnly(
    "user_merge_ledger",
    "身份 / 数据归并",
    "高敏感 canonical alias 与归并审计",
    "src/lib/identity/merge.ts; src/actions/user-merge.ts",
    "old user 到 canonical user 的 durable alias、证据类别和 domain summary 仅供服务端解析与审计。",
  ),
  serverOnly(
    "user_sessions",
    "鉴权 / 会话",
    "高敏感应用会话",
    "src/lib/auth/session.ts; src/db/schema/user-sessions.ts",
    "应用 session 与角色事实在服务端读取，绝不通过 Data API 暴露。",
  ),
  serverOnly(
    "users",
    "身份 / 账户",
    "高敏感 email、角色、教育与竞技身份",
    "src/lib/auth/; src/actions/account.ts; src/lib/identity/",
    "email、QQ、studentId、authId、审核材料和内部备注默认不是公开字段。",
  ),
] as const;

export const DATABASE_ACCESS_TABLES = DATABASE_ACCESS_MATRIX.map((entry) => entry.table);

export function validateDatabaseAccessMatrixConfig(
  entries: readonly DatabaseAccessEntry[] = DATABASE_ACCESS_MATRIX,
): void {
  const seen = new Set<string>();
  for (const entry of entries) {
    if (seen.has(entry.table)) {
      throw new Error(`Database access matrix 存在重复 table：${entry.table}`);
    }
    seen.add(entry.table);
    if (!ACCESS_TARGET_CLASSES.includes(entry.targetClass)) {
      throw new Error(`Database access matrix 存在未知 target class：${entry.targetClass}`);
    }
    if (entry.targetClass === "server_only") {
      if (
        entry.anonPrivileges.length > 0 ||
        entry.authenticatedPrivileges.length > 0 ||
        !entry.rlsEnabled ||
        entry.policyNames.length > 0 ||
        entry.publicationMembership
      ) {
        throw new Error(`server_only table ${entry.table} 的 terminal contract 不安全。`);
      }
    } else if (!entry.rlsEnabled || entry.policyNames.length === 0) {
      throw new Error(`client/realtime table ${entry.table} 必须声明 RLS 和 policy。`);
    }
  }
}

export async function verifyDatabaseAccessMatrix(
  pool: Pick<Pool, "query">,
  context: string,
  entries: readonly DatabaseAccessEntry[] = DATABASE_ACCESS_MATRIX,
  ignoredTables: readonly string[] = [],
): Promise<readonly DatabaseAccessFacts[]> {
  validateDatabaseAccessMatrixConfig(entries);

  const roleResult = await pool.query<{ rolname: string }>(
    "SELECT rolname FROM pg_roles WHERE rolname = ANY($1::text[]) ORDER BY rolname",
    [["anon", "authenticated"]],
  );
  const roles = roleResult.rows.map((row) => row.rolname);
  if (roles.join(",") !== "anon,authenticated") {
    throw new Error(`${context} 缺少 anon/authenticated database roles；access matrix 无法完成 effective privilege 检查。`);
  }

  const tableResult = await pool.query<{ table_name: string }>(`
    SELECT c.relname AS table_name
    FROM pg_class AS c
    JOIN pg_namespace AS n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
    ORDER BY c.relname
  `);
  const factsResult = await pool.query<DatabaseAccessFacts>(
    `
      SELECT
        c.relname AS table_name,
        c.relrowsecurity AS rls_enabled,
        ARRAY(
          SELECT privilege.privilege_name
          FROM unnest($1::text[]) WITH ORDINALITY AS privilege(privilege_name, ordinal)
          WHERE has_table_privilege('anon', c.oid, privilege.privilege_name)
          ORDER BY privilege.ordinal
        ) AS anon_privileges,
        ARRAY(
          SELECT privilege.privilege_name
          FROM unnest($1::text[]) WITH ORDINALITY AS privilege(privilege_name, ordinal)
          WHERE has_table_privilege('authenticated', c.oid, privilege.privilege_name)
          ORDER BY privilege.ordinal
        ) AS authenticated_privileges,
        COALESCE(
          (
            SELECT array_agg(policyname::text ORDER BY policyname)::text[]
            FROM pg_policies
            WHERE schemaname = 'public' AND tablename = c.relname
          ),
          ARRAY[]::text[]
        )::text[] AS policy_names,
        EXISTS (
          SELECT 1
          FROM pg_publication AS publication
          LEFT JOIN pg_publication_rel AS publication_relation
            ON publication_relation.prpubid = publication.oid
           AND publication_relation.prrelid = c.oid
          WHERE publication.pubname = 'supabase_realtime'
            AND (publication.puballtables OR publication_relation.prrelid IS NOT NULL)
        ) AS publication_membership
      FROM pg_class AS c
      JOIN pg_namespace AS n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
      ORDER BY c.relname
    `,
    [TABLE_PRIVILEGES],
  );
  const facts = factsResult.rows.map((row) => ({
    ...row,
    anon_privileges: normalizeTextArray(row.anon_privileges),
    authenticated_privileges: normalizeTextArray(row.authenticated_privileges),
    policy_names: normalizeTextArray(row.policy_names),
  }));
  assertDatabaseAccessMatrixFacts(
    tableResult.rows.map((row) => row.table_name),
    facts,
    entries,
    ignoredTables,
  );

  console.log(
    `${context} database access matrix passed: ${entries.length} public base tables, deny-by-default, RLS/policy/publication contract aligned.`,
  );
  return facts;
}

export function assertDatabaseAccessMatrixFacts(
  actualTables: readonly string[],
  actualFacts: readonly DatabaseAccessFacts[],
  entries: readonly DatabaseAccessEntry[] = DATABASE_ACCESS_MATRIX,
  ignoredTables: readonly string[] = [],
): void {
  const expectedTables = entries.map((entry) => entry.table);
  const ignored = new Set(ignoredTables);
  const tableDiff = diffNames(
    [...expectedTables].sort(),
    actualTables.filter((table) => !ignored.has(table)).sort(),
  );
  const actualByTable = new Map(actualFacts.map((row) => [row.table_name, row]));
  const failures = [...tableDiff.map((item) => `public table ${item}`)];

  for (const entry of entries) {
    const actual = actualByTable.get(entry.table);
    if (!actual) {
      failures.push(`${entry.table}: table missing from PostgreSQL`);
      continue;
    }
    compare(
      failures,
      entry.table,
      "anon privileges",
      entry.anonPrivileges,
      actual.anon_privileges,
    );
    compare(
      failures,
      entry.table,
      "authenticated privileges",
      entry.authenticatedPrivileges,
      actual.authenticated_privileges,
    );
    compare(failures, entry.table, "RLS", entry.rlsEnabled, actual.rls_enabled);
    compare(failures, entry.table, "policies", entry.policyNames, actual.policy_names);
    compare(
      failures,
      entry.table,
      "Realtime publication",
      entry.publicationMembership,
      actual.publication_membership,
    );
  }

  if (failures.length > 0) {
    throw new Error(`database access matrix 校验失败：\n- ${failures.join("\n- ")}`);
  }
}

export function renderDatabaseAccessMatrixMarkdown(): string {
  const rows = DATABASE_ACCESS_MATRIX.map((entry) => {
    const policySummary = entry.policyNames.length > 0 ? entry.policyNames.join(", ") : "无（RLS deny）";
    const publication = entry.publicationMembership ? "supabase_realtime" : "无";
    return [
      entry.table,
      entry.sensitivity,
      entry.domain,
      entry.serverDrizzleConsumer,
      entry.browserDataApiConsumer,
      entry.realtimeConsumer,
      formatPrivileges(entry.anonPrivileges),
      formatPrivileges(entry.authenticatedPrivileges),
      entry.rlsEnabled ? "是" : "否",
      policySummary,
      publication,
      entry.targetClass,
      entry.reason,
    ].map(escapeMarkdownCell).join(" | ");
  });

  return [
    "# public 数据库访问矩阵",
    "",
    "> 本文由 [`scripts/db/access-matrix.ts`](../../scripts/db/access-matrix.ts) 的 canonical config 生成；表内 privilege、RLS、policy 和 publication 是 active migration 完成后的 terminal contract，并由 Local PostgreSQL 与 production read-only verifier 实际比对。",
    "",
    "## 结论",
    "",
    `- 当前 active chain 的 ${DATABASE_ACCESS_MATRIX.length} 张 application-owned \`public\` base table 全部归类为 \`server_only\`。业务数据库只由 server-side Drizzle 访问，browser Data API consumer 为零。`,
    "- `users`、`user_sessions`、`admin_invites`、`admin_invite_claims`、`season_admin_grants`、`audit_logs`、education evidence、Major prestart/runtime 和 bracket runtime 均按高敏感 server-only 处理。",
    "- 通用 provider bracket state 按 `(competition_id, stage_key)` 归属 canonical logical Stage；Major Swiss standings 只由 StageRun entrants、managed matches 与 finalized round 投影。",
    "- `DraftLiveRoom` 与 `CaptainVotingPanel` 继续使用 10 秒 polling；`ResetPasswordForm` 通过 Server Action 使用本地密码恢复。比赛直播通过应用 HTTP 路由读取进程内快照。",
    "- `supabase_realtime` publication 不包含应用业务表。比赛直播应用流量使用 HTTP。",
    "",
    "## Terminal access matrix",
    "",
    "| Table | Sensitivity | Domain | Server Drizzle consumer | Browser Data API consumer | Realtime consumer | anon privileges | authenticated privileges | RLS enabled | policy summary | publication membership | Target class | Reason |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...rows.map((row) => `| ${row} |`),
    "",
  ].join("\n");
}

function formatPrivileges(privileges: readonly string[]): string {
  return privileges.length > 0 ? privileges.join(", ") : "无";
}

function normalizeTextArray(value: readonly string[] | string): string[] {
  if (typeof value !== "string") return [...value];
  if (value === "{}") return [];
  return value
    .slice(1, -1)
    .split(",")
    .map((item) => item.replace(/^"|"$/g, "").replaceAll('\\"', '"').replaceAll('\\\\', '\\'))
    .filter(Boolean);
}

function escapeMarkdownCell(value: string): string {
  return value.replaceAll("|", "\\|").replaceAll("\n", "<br>");
}

function diffNames(expected: readonly string[], actual: readonly string[]): string[] {
  const expectedSet = new Set(expected);
  const actualSet = new Set(actual);
  return [
    ...expected.filter((name) => !actualSet.has(name)).map((name) => `missing ${name}`),
    ...actual.filter((name) => !expectedSet.has(name)).map((name) => `unclassified ${name}`),
  ];
}

function compare(
  failures: string[],
  table: string,
  label: string,
  expected: unknown,
  actual: unknown,
): void {
  if (JSON.stringify(expected) !== JSON.stringify(actual)) {
    failures.push(`${table}: ${label} expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}
