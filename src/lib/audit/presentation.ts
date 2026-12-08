/**
 * Audit-log presentation is deliberately separate from the audit fact.
 * Nothing in this module reads the database or exposes the stored meta.
 */

export const AUDIT_LOG_LOAD_ERROR_MESSAGE = "操作日志加载失败，请稍后重试。";

const AUDIT_CATEGORIES = {
  admin: { label: "管理", color: "var(--color-accent)" },
  registration: { label: "报名", color: "var(--color-ok)" },
  captain: { label: "队长投票", color: "var(--color-info)" },
  draft: { label: "选秀", color: "var(--color-accent)" },
  match: { label: "赛程", color: "var(--color-accent-b)" },
  season: { label: "赛季", color: "var(--color-warn)" },
  team: { label: "队伍", color: "var(--color-info)" },
  entry: { label: "参赛队", color: "var(--color-info)" },
  user: { label: "用户", color: "var(--color-fg-mid)" },
  education: { label: "教育认证", color: "var(--color-ok)" },
  competitive: { label: "竞技资料", color: "var(--color-info)" },
  bet: { label: "BET", color: "var(--color-accent)" },
  predictions: { label: "观赛预测", color: "var(--color-accent)" },
  major: { label: "Major", color: "var(--color-accent-b)" },
  postevent: { label: "赛后裁定", color: "var(--color-warn)" },
  postmatch: { label: "赛后资料", color: "var(--color-accent-b)" },
  community: { label: "社区奖", color: "var(--color-warn)" },
  discipline: { label: "纪律", color: "var(--color-danger)" },
  recruitment: { label: "招募", color: "var(--color-info)" },
} as const;

export type AuditCategory = keyof typeof AUDIT_CATEGORIES;

interface AuditActionDefinition {
  label: string;
  category: AuditCategory;
}

export type AuditTargetLifecycle = "stable" | "ephemeral" | "tombstone";

export interface AuditTargetContract {
  type: string;
  lifecycle: AuditTargetLifecycle;
}

export interface AuditEventDefinition extends AuditActionDefinition {
  target: AuditTargetContract;
  legacy?: true;
}

export type AuditReadAction = keyof typeof AUDIT_ACTION_DEFINITIONS;
/** Retired actions remain readable, but cannot be selected by new producers. */
export type AuditAction = {
  [Action in AuditReadAction]: (typeof AUDIT_ACTION_DEFINITIONS)[Action] extends { legacy: true }
    ? never
    : Action;
}[AuditReadAction];

const DEFAULT_TARGETS: Record<AuditCategory, AuditTargetContract> = {
  bet: { type: "bet_program", lifecycle: "stable" },
  predictions: { type: "prediction_program", lifecycle: "stable" },
  admin: { type: "admin_user", lifecycle: "stable" },
  registration: { type: "registration", lifecycle: "stable" },
  captain: { type: "captain_vote", lifecycle: "ephemeral" },
  draft: { type: "draft_state", lifecycle: "stable" },
  match: { type: "match", lifecycle: "stable" },
  season: { type: "season", lifecycle: "stable" },
  team: { type: "team", lifecycle: "stable" },
  entry: { type: "competition_entry", lifecycle: "stable" },
  user: { type: "user", lifecycle: "stable" },
  education: { type: "education_verification", lifecycle: "stable" },
  competitive: { type: "competitive_platform", lifecycle: "stable" },
  major: { type: "major_prestart_state", lifecycle: "stable" },
  postevent: { type: "post_event_adjudication", lifecycle: "stable" },
  postmatch: { type: "match", lifecycle: "stable" },
  community: { type: "community_award", lifecycle: "stable" },
  discipline: { type: "disciplinary_case", lifecycle: "stable" },
  recruitment: { type: "recruitment_intent", lifecycle: "stable" },
};

const TARGET_OVERRIDES: Readonly<Partial<Record<AuditReadAction, AuditTargetContract>>> = {
  "bet.close": { type: "bet_market", lifecycle: "stable" },
  "bet.void": { type: "bet_market", lifecycle: "stable" },
  "predictions.open_market": { type: "prediction_market", lifecycle: "stable" },
  "predictions.open_contest": { type: "prediction_contest", lifecycle: "stable" },
  "predictions.void_contest": { type: "prediction_contest", lifecycle: "stable" },
  "admin.dak.pair": { type: "dak_pairing", lifecycle: "stable" },
  "admin.dak.revoke_pairing": { type: "dak_pairing", lifecycle: "tombstone" },
  "admin.create_invite": { type: "admin_invite", lifecycle: "stable" },
  "admin.deactivate_invite": { type: "admin_invite", lifecycle: "stable" },
  "admin.revoke_role": { type: "user", lifecycle: "stable" },
  "instance.settings.update": { type: "instance_settings", lifecycle: "stable" },
  "instance.service.test": { type: "instance_settings", lifecycle: "stable" },
  "instance.setup.claim": { type: "instance_settings", lifecycle: "stable" },
  "instance.setup.complete": { type: "instance_settings", lifecycle: "stable" },
  "instance.setup.recovery_key_clear_requested": { type: "instance_settings", lifecycle: "stable" },
  "instance.setup.restore_request": { type: "instance_settings", lifecycle: "stable" },
  "instance.maintenance.request": { type: "instance_settings", lifecycle: "stable" },
  "announcement.create": { type: "announcement", lifecycle: "stable" },
  "announcement.update": { type: "announcement", lifecycle: "stable" },
  "announcement.publish": { type: "announcement", lifecycle: "stable" },
  "announcement.unpublish": { type: "announcement", lifecycle: "stable" },
  "feedback.status_update": { type: "feedback_report", lifecycle: "stable" },
  "scheduler.manual_trigger": { type: "scheduler_job", lifecycle: "stable" },
  "season_public_info.create": { type: "season_public_info", lifecycle: "stable" },
  "season_public_info.update": { type: "season_public_info", lifecycle: "stable" },
  "season_public_info.group.create": { type: "community_group", lifecycle: "stable" },
  "season_public_info.group.update": { type: "community_group", lifecycle: "stable" },
  "season_public_info.group.move": { type: "community_group", lifecycle: "stable" },
  "season_public_info.group.delete": { type: "community_group", lifecycle: "tombstone" },
  "season_public_info.contact.create": { type: "season_contact", lifecycle: "stable" },
  "season_public_info.contact.update": { type: "season_contact", lifecycle: "stable" },
  "season_public_info.contact.move": { type: "season_contact", lifecycle: "stable" },
  "season_public_info.contact.delete": { type: "season_contact", lifecycle: "tombstone" },
  "recruitment.interest.withdraw": { type: "recruitment_intent", lifecycle: "stable" },
  "recruitment.interest.dismiss": { type: "recruitment_intent", lifecycle: "stable" },
  "recruitment.interest.create": { type: "recruitment_interest", lifecycle: "ephemeral" },
  "captain.confirm": { type: "season", lifecycle: "stable" },
  "draft.pick": { type: "draft_pick", lifecycle: "stable" },
  "draft.start": { type: "season", lifecycle: "stable" },
  "match.save_player_stats": { type: "match_map", lifecycle: "stable" },
  "match.demo.auto_confirm": { type: "match_demo_import", lifecycle: "stable" },
  "match.demo.archive_store": { type: "match_demo_import", lifecycle: "stable" },
  "match.demo.needs_attention": { type: "match_demo_import", lifecycle: "stable" },
  "match.demo.identity_confirm": { type: "match_demo_import", lifecycle: "stable" },
  "match.demo.recheck": { type: "match_demo_import", lifecycle: "stable" },
  "match.demo.reject": { type: "match_demo_import", lifecycle: "stable" },
  "match.demo.identity_retire": { type: "user_gameplay_steam_id", lifecycle: "stable" },
  "match.delete_player_stats": { type: "match_map", lifecycle: "tombstone" },
  "match.clear_operator_scoreboard": { type: "match_map", lifecycle: "stable" },
  "match.generate_schedule": { type: "season", lifecycle: "stable" },
  "match.initialize_stage": { type: "season", lifecycle: "stable" },
  "match.batch_set_completion_deadline": { type: "season", lifecycle: "stable" },
  "match.delete": { type: "match", lifecycle: "tombstone" },
  "match.roster.system_default": { type: "match_roster", lifecycle: "stable" },
  "match.roster.late_lineup": { type: "match_roster", lifecycle: "stable" },
  "mizar.installation.paired": { type: "mizar_installation", lifecycle: "stable" },
  "mizar.installation.revoke": { type: "mizar_installation", lifecycle: "stable" },
  "mizar.source.claim": { type: "match", lifecycle: "stable" },
  "mizar.source.release": { type: "match", lifecycle: "stable" },
  "mizar.source.admin_cleanup": { type: "match", lifecycle: "stable" },
  "mizar.map.revalidated": { type: "match", lifecycle: "stable" },
  "mizar.map.manual_takeover": { type: "match", lifecycle: "stable" },
  "mizar.reliable.accept": { type: "match", lifecycle: "stable" },
  "match.start.reality_warning": { type: "match", lifecycle: "stable" },
  "season.logo.upload": { type: "season", lifecycle: "stable" },
  "match.roster.submit": { type: "match_roster", lifecycle: "stable" },
  "match.roster.gameplay_identity.add": { type: "user_gameplay_steam_id", lifecycle: "stable" },
  "match.roster.gameplay_steam.select": { type: "match_roster", lifecycle: "stable" },
  "match.roster.admin_select": { type: "match_roster", lifecycle: "stable" },
  "match.roster.confirm": { type: "match_roster", lifecycle: "stable" },
  "match.roster.unlock": { type: "match_roster", lifecycle: "stable" },
  "match.propose_time": { type: "match", lifecycle: "stable" },
  "match.respond_time_proposal": { type: "match_time_proposal", lifecycle: "stable" },
  "institution.manual_created": { type: "institution", lifecycle: "stable" },
  "competitive_platform_season.create": {
    type: "competitive_platform_season",
    lifecycle: "stable",
  },
  "competitive_platform_season.update": {
    type: "competitive_platform_season",
    lifecycle: "stable",
  },
  "competitive_platform_season.set_active": {
    type: "competitive_platform_season",
    lifecycle: "stable",
  },
  "competitive_platform_season.set_current": {
    type: "competitive_platform_season",
    lifecycle: "stable",
  },
  "competitive_platform_season.move": { type: "competitive_platform_season", lifecycle: "stable" },
  "competitive_platform_season.delete": {
    type: "competitive_platform_season",
    lifecycle: "tombstone",
  },
  "competitive_platform_rank.create": { type: "competitive_platform_rank", lifecycle: "stable" },
  "competitive_platform_rank.rename": { type: "competitive_platform_rank", lifecycle: "stable" },
  "competitive_platform_rank.move": { type: "competitive_platform_rank", lifecycle: "stable" },
  "competitive_platform_rank.delete": { type: "competitive_platform_rank", lifecycle: "tombstone" },
  "competitive_profile.repair_missing_season": { type: "user", lifecycle: "stable" },
  "competitive_profile.self_declare": { type: "user", lifecycle: "stable" },
  "competitive_roles.self_declare": { type: "user", lifecycle: "stable" },
  "map_preferences.self_declare": { type: "user", lifecycle: "stable" },
  "major_prestart.add_entrant": { type: "major_prestart_state", lifecycle: "stable" },
  "major_prestart.confirm_roster": { type: "major_tournament_entrant", lifecycle: "stable" },
  "major_prestart.reconcile_roster": { type: "major_tournament_entrant", lifecycle: "stable" },
  "major_prestart.repair_roster": { type: "major_prestart_entrant", lifecycle: "stable" },
  "major_prestart.remove_entrant": { type: "major_prestart_entrant", lifecycle: "tombstone" },
  "major_prestart.save_roster": { type: "major_tournament_entrant", lifecycle: "stable" },
  "major_prestart.reopen_roster": { type: "major_tournament_entrant", lifecycle: "stable" },
  "major.stage.transition": { type: "major_stage_run", lifecycle: "stable" },
  "major.playoff.start": { type: "major_stage_run", lifecycle: "stable" },
  "major.playoff.finalize_round": { type: "major_stage_run", lifecycle: "stable" },
  "major.result.pending_confirmation": { type: "major_final_result", lifecycle: "stable" },
  "major.result.confirm": { type: "major_final_result", lifecycle: "stable" },
  "major.stage.finalized_round.revoked": { type: "major_stage_run", lifecycle: "stable" },
  "major.start": { type: "major_stage_run", lifecycle: "stable" },
  "major.archive": { type: "season", lifecycle: "stable" },
  "major.swiss.finalize_round": { type: "major_stage_run", lifecycle: "stable" },
  "postevent.adjudication.create": { type: "post_event_adjudication", lifecycle: "stable" },
  "postevent.adjudication.revoke": { type: "post_event_adjudication", lifecycle: "stable" },
  "postevent.honor.grant": { type: "tournament_honor", lifecycle: "stable" },
  "postevent.honor.revoke": { type: "tournament_honor", lifecycle: "stable" },
  "community_award.evidence.verify": { type: "community_award_evidence", lifecycle: "stable" },
  "community_award.evidence.submit": { type: "community_award_evidence", lifecycle: "stable" },
  "identity.link.merge_required": { type: "user_merge_authorization", lifecycle: "stable" },
  "identity.link.complete": { type: "user", lifecycle: "stable" },
  "identity.link.revoke": { type: "user_identity", lifecycle: "tombstone" },
  "user_identity.merge": { type: "user", lifecycle: "stable" },
  "conversion_policy.create_draft": { type: "conversion_policy", lifecycle: "stable" },
  "conversion_policy.update_draft": { type: "conversion_policy", lifecycle: "stable" },
  "conversion_policy.approve": { type: "conversion_policy", lifecycle: "stable" },
  "conversion_policy.set_current": { type: "conversion_policy", lifecycle: "stable" },
  "conversion_policy.retire": { type: "conversion_policy", lifecycle: "stable" },
};

/**
 * This is the only action dictionary used by the log UI. Keep compatibility
 * entries here as well: old immutable rows must remain readable after a
 * producer has been retired.
 */
export const AUDIT_ACTION_DEFINITIONS = {
  "announcement.import_release_history": {
    label: "导入历史发布公告",
    category: "season",
    legacy: true,
  },
  "identity.merge_preflight.remediation": {
    label: "修复身份合并预检数据",
    category: "user",
    legacy: true,
  },
  "identity.steam64.remediation": {
    label: "修复 Steam64 身份资料",
    category: "user",
    legacy: true,
  },
  "match.roster.correction": { label: "修正比赛阵容", category: "match", legacy: true },
  "match.import_demo": { label: "导入 Demo 数据", category: "match", legacy: true },
  "match.admin_update_roster": { label: "管理员调整比赛阵容", category: "match", legacy: true },
  "season.recompute_ratings": { label: "重新计算赛季 Rating", category: "season", legacy: true },
  "season.rollback_to_voting": {
    label: "将赛季恢复到队长投票阶段",
    category: "season",
    legacy: true,
  },
  "admin.dak.pair": { label: "连接 DAK Studio", category: "admin" },
  "admin.dak.revoke_pairing": { label: "撤销 DAK Studio 连接", category: "admin" },
  "announcement.create": { label: "创建公告", category: "season" },
  "announcement.update": { label: "更新公告", category: "season" },
  "announcement.publish": { label: "发布公告", category: "season" },
  "announcement.unpublish": { label: "撤回公告", category: "season" },
  "feedback.status_update": { label: "更新反馈状态", category: "admin" },
  "scheduler.manual_trigger": { label: "手动触发调度任务", category: "admin" },
  "season_public_info.create": { label: "创建赛事公开信息", category: "season" },
  "season_public_info.update": { label: "更新赛事公开信息", category: "season" },
  "season_public_info.group.create": { label: "创建社区群组", category: "season" },
  "season_public_info.group.update": { label: "更新社区群组", category: "season" },
  "season_public_info.group.move": { label: "调整社区群组顺序", category: "season" },
  "season_public_info.group.delete": { label: "删除社区群组", category: "season" },
  "season_public_info.contact.create": { label: "创建赛事联系方式", category: "season" },
  "season_public_info.contact.update": { label: "更新赛事联系方式", category: "season" },
  "season_public_info.contact.move": { label: "调整赛事联系方式顺序", category: "season" },
  "season_public_info.contact.delete": { label: "删除赛事联系方式", category: "season" },
  "bet.enable": { label: "启用 BET", category: "bet" },
  "bet.pause": { label: "暂停 BET 投入", category: "bet" },
  "bet.resume": { label: "恢复 BET 投入", category: "bet" },
  "bet.close": { label: "提前锁盘", category: "bet" },
  "bet.void": { label: "作废并退款", category: "bet" },
  "bet.retry": { label: "重试 BET 结算", category: "bet" },
  "match.map.start": { label: "开始正式地图", category: "match" },
  "predictions.open_market": { label: "开放积分池", category: "predictions" },
  "predictions.open_contest": { label: "开放阶段预测", category: "predictions" },
  "predictions.void_contest": { label: "作废阶段预测", category: "predictions" },
  "predictions.configure": { label: "调整纪念币挑战门槛", category: "predictions" },
  "predictions.enable": { label: "开放观赛预测并冻结规则", category: "predictions" },
  "predictions.open_window": { label: "开放预测窗口", category: "predictions" },
  "predictions.moderate": { label: "调整预测参与状态", category: "predictions" },
  "admin.create_invite": { label: "创建管理员邀请码", category: "admin" },
  "admin.deactivate_invite": { label: "停用管理员邀请码", category: "admin" },
  "admin.register": { label: "管理员注册", category: "admin" },
  "admin.change_password": { label: "修改管理员密码", category: "admin" },
  "admin.revoke_role": { label: "撤销管理员权限", category: "admin" },
  "instance.settings.update": { label: "修改实例配置", category: "admin" },
  "instance.service.test": { label: "实测外部服务", category: "admin" },
  "instance.setup.claim": { label: "认领实例并创建首个超级管理员", category: "admin" },
  "instance.setup.complete": { label: "完成实例初始化", category: "admin" },
  "instance.setup.recovery_key_clear_requested": {
    label: "请求服务器清除恢复密钥副本",
    category: "admin",
  },
  "instance.setup.restore_request": { label: "提交备份恢复请求", category: "admin" },
  "instance.maintenance.request": { label: "提交宿主机维护请求", category: "admin" },
  "admin.deactivate_user": { label: "停用用户", category: "admin" },
  "admin.reactivate_user": { label: "恢复用户", category: "admin" },

  "registration.submit": { label: "提交报名", category: "registration" },
  "registration.pending": { label: "报名设为待审核", category: "registration" },
  "registration.approved": { label: "通过报名", category: "registration" },
  "registration.rejected": { label: "驳回报名", category: "registration" },
  "registration.waitlisted": { label: "报名列入候补", category: "registration" },
  "registration.approve": { label: "通过报名", category: "registration" },
  "registration.reject": { label: "驳回报名", category: "registration" },
  "registration.waitlist": { label: "报名列入候补", category: "registration" },

  "captain.cast_vote": { label: "投出队长票", category: "captain" },
  "captain.retract_vote": { label: "撤回队长票", category: "captain" },
  "captain.confirm": { label: "确认队长分组", category: "captain" },

  "draft.start": { label: "开始选秀", category: "draft" },
  "draft.pick": { label: "完成选秀选人", category: "draft" },
  "draft.skip_turn": { label: "跳过选秀回合", category: "draft" },
  "draft.pause": { label: "暂停选秀", category: "draft" },
  "draft.resume": { label: "恢复选秀", category: "draft" },

  "match.generate_schedule": { label: "生成赛程", category: "match" },
  "match.initialize_stage": { label: "初始化比赛阶段", category: "match" },
  "match.create": { label: "创建比赛", category: "match" },
  "match.record_result": { label: "录入比赛比分", category: "match" },
  "match.record_map_result": { label: "录入地图比分", category: "match" },
  "match.save_player_stats": { label: "录入地图选手数据", category: "match" },
  "match.demo.auto_confirm": { label: "自动接收 Demo 证据", category: "match" },
  "match.demo.archive_store": { label: "保存 Demo Research ZIP", category: "match" },
  "match.demo.needs_attention": { label: "标记 Demo 证据待处理", category: "match" },
  "match.demo.identity_confirm": { label: "确认比赛 Steam 身份", category: "match" },
  "match.demo.recheck": { label: "重新检查 Demo 数据", category: "match" },
  "match.demo.reject": { label: "拒绝 Demo 数据", category: "match" },
  "match.demo.identity_retire": { label: "撤销比赛 Steam 身份", category: "match" },
  "match.delete_player_stats": { label: "删除地图选手数据", category: "match" },
  "match.status_update": { label: "更新比赛状态", category: "match" },
  "match.mvp.settle": { label: "确定比赛 MVP", category: "match" },
  "match.start": { label: "开始比赛", category: "match" },
  "match.submit_roster": { label: "提交比赛阵容", category: "match" },
  "match.roster.submit": { label: "提交比赛阵容", category: "match" },
  "match.roster.gameplay_identity.add": { label: "确认赛事替代 Steam 账号", category: "match" },
  "match.roster.gameplay_steam.select": { label: "选择本场 Steam 账号", category: "match" },
  "match.roster.admin_select": { label: "管理员选择首发", category: "match" },
  "match.roster.confirm": { label: "确认比赛首发", category: "match" },
  "match.clear_operator_scoreboard": { label: "清除地图计分板输入", category: "match" },
  "match.roster.unlock": { label: "解锁比赛阵容", category: "match" },
  "match.roster.system_default": { label: "系统采用本届默认首发", category: "match" },
  "match.roster.late_lineup": { label: "管理员调整临场首发", category: "match" },
  "mizar.installation.paired": { label: "连接制播设备", category: "match" },
  "mizar.installation.revoke": { label: "撤销制播设备", category: "match" },
  "mizar.source.claim": { label: "切换本场数据源", category: "match" },
  "mizar.source.release": { label: "停止本场数据源", category: "match" },
  "mizar.source.admin_cleanup": { label: "关闭已完赛来源", category: "match" },
  "mizar.map.revalidated": { label: "本图采集重新核验通过", category: "match" },
  "mizar.map.manual_takeover": { label: "人工接管本图", category: "match" },
  "mizar.reliable.accept": { label: "接收制播比赛事件", category: "match" },
  "match.start.reality_warning": { label: "补认比赛实际开始", category: "match" },
  "season.logo.upload": { label: "更新赛事标识", category: "season" },
  "match.unlock_roster": { label: "解锁比赛阵容", category: "match" },
  "match.save_veto": { label: "保存禁选流程", category: "match" },
  "match.veto.privileged_entry_set": { label: "指定 BP 先手队伍", category: "match" },
  "match.veto.representative_set": { label: "指定本场 BP 负责人", category: "match" },
  "match.veto.representative_claim": { label: "认领本场 BP 负责人", category: "match" },
  "match.veto.start_request": { label: "确认开始 BP", category: "match" },
  "match.veto.start": { label: "开始 BP 房间", category: "match" },
  "match.veto.role_select": { label: "确定 BP 队伍顺序", category: "match" },
  "match.veto.step": { label: "完成 BP 操作", category: "match" },
  "match.veto.timeout": { label: "BP 超时自动完成", category: "match" },
  "match.veto.complete": { label: "完成 BP 地图计划", category: "match" },
  "match.veto.pause": { label: "暂停 BP 房间", category: "match" },
  "match.veto.resume": { label: "恢复 BP 房间", category: "match" },
  "match.veto.appeal_submit": { label: "提交 BP 技术申诉", category: "match" },
  "match.veto.appeal_resolve": { label: "裁定 BP 技术申诉", category: "match" },
  "match.veto.appeal_close": { label: "正式开赛后结束 BP 技术申诉", category: "match" },
  "match.veto.rewind": { label: "恢复 BP 操作步骤", category: "match" },
  "match.veto.admin_reassign": { label: "管理员更换 BP 负责人", category: "match" },
  "match.propose_time": { label: "提议比赛时间", category: "match" },
  "match.respond_time_proposal": { label: "回应时间提议", category: "match" },
  "match.force_set_time": { label: "强制设定比赛时间", category: "match" },
  "match.auto_accept_proposal_timeout": { label: "超时自动接受时间提议", category: "match" },
  "match.auto_award_time": { label: "自动裁定比赛时间", category: "match" },
  "match.update_scheduled_at": { label: "更新比赛时间", category: "match" },
  "match.update_completion_deadline": { label: "更新完赛截止时间", category: "match" },
  "match.batch_set_completion_deadline": { label: "批量设置完赛截止时间", category: "match" },
  "match.correct_score": { label: "修正比赛比分", category: "match" },
  "match.correct_map_score": { label: "修正地图比分", category: "match" },
  "match.delete": { label: "删除比赛", category: "match" },
  "match.forfeit": { label: "判定比赛弃权", category: "match" },
  update_match_completed_at: { label: "更新比赛完成时间", category: "match" },
  "match.series.corrected": { label: "更正系列赛果", category: "match" },
  "match.result.corrected": { label: "修正正式赛果", category: "match" },
  "match.managed.invalidated": { label: "使后续比赛失效", category: "match" },
  "competition_qualification.invalidate_match": {
    label: "作废后续 Play-in 比赛",
    category: "major",
  },
  "match.recovery.adjudicated": { label: "裁定比赛恢复结果", category: "match" },

  "season.create": { label: "创建赛季", category: "season" },
  "season.update": { label: "更新赛季", category: "season" },
  "season.publish": { label: "发布赛季", category: "season" },
  "season.deleted": { label: "删除赛季", category: "season" },
  "season.revert_to_draft": { label: "撤回至草稿阶段", category: "season" },
  "season.revert_to_registration": { label: "撤回至报名阶段", category: "season" },
  "season.force_finish": { label: "手动结束赛季", category: "season" },
  "season.archive": { label: "归档赛季", category: "season" },
  "season.auto_advance": { label: "自动推进赛季阶段", category: "season" },
  "season.auto_finish": { label: "自动结束赛季", category: "season" },
  "season.registration_open": { label: "开放赛季报名", category: "season" },

  "team.create": { label: "创建队伍", category: "team" },
  "team.update_profile": { label: "更新队伍资料", category: "team" },
  "team.logo.update": { label: "更新队伍标志", category: "team" },
  "team.rename": { label: "修改队伍名称", category: "team" },
  "team.upload_logo": { label: "上传队伍标志", category: "team" },
  "team.invite": { label: "邀请队员", category: "team" },
  "team.invite.accept": { label: "接受队伍邀请", category: "team" },
  "team.invite.decline": { label: "拒绝队伍邀请", category: "team" },
  "team.invite.revoke": { label: "撤销队伍邀请", category: "team" },
  "team.membership.status_change": { label: "调整队员状态", category: "team" },
  "team.membership.leave": { label: "队员退出队伍", category: "team" },
  "team.membership.kick": { label: "移出队员", category: "team" },
  "team.captain.transfer": { label: "转移队长", category: "team" },
  "team.disband": { label: "解散队伍", category: "team" },

  "competition_entry.create": { label: "创建参赛队", category: "entry" },
  "competition_entry.participant.reinvite": { label: "重新邀请参赛成员", category: "entry" },
  "competition_entry.participant.remove": { label: "从参赛名单移除成员", category: "entry" },
  "competition_entry.participant.confirm": { label: "确认参赛成员", category: "entry" },
  "competition_entry.participant.withdraw": { label: "参赛成员退出", category: "entry" },
  "competition_entry.participant.decline": { label: "拒绝参赛邀请", category: "entry" },
  "competition_entry.roster.save": { label: "保存参赛队阵容", category: "entry" },
  "competition_entry.roster_change.request": { label: "申请修改参赛阵容", category: "entry" },
  "competition_entry.withdraw": { label: "撤回参赛队报名", category: "entry" },
  "competition_entry.review.withdraw": { label: "撤回报名审核", category: "entry" },
  "competition_entry.registration.restore": { label: "恢复赛事报名", category: "entry" },
  "competition_entry.submit": { label: "提交参赛队报名", category: "entry" },
  "competition_entry.submitted": { label: "参赛队进入待审核", category: "entry" },
  "competition_entry.changes_requested": { label: "要求修改参赛队报名", category: "entry" },
  "competition_entry.waitlisted": { label: "参赛队列入候补", category: "entry" },
  "competition_entry.approved": { label: "通过参赛队报名", category: "entry" },
  "competition_entry.sync_event_roster": { label: "同步已批准赛事名单", category: "entry" },
  "competition_entry.rejected": { label: "驳回参赛队报名", category: "entry" },
  "competition_entry.withdrawn": { label: "参赛队退出赛事", category: "entry" },
  "competition_entry.representative.transfer": { label: "转移参赛队代表", category: "entry" },
  "competition_entry.restriction_override.grant": { label: "解除参赛限制", category: "entry" },
  "competition_entry.restriction_override.revoke": { label: "撤销参赛限制解除", category: "entry" },

  "user.password_update_started": { label: "开始密码更新并退出旧会话", category: "user" },
  "user.reset_password": { label: "找回密码", category: "user" },
  "user.password_update_failed": { label: "密码更新失败并退出旧会话", category: "user" },
  "user.sessions_revoke": { label: "撤销用户登录", category: "user" },
  "user.change_password": { label: "修改密码", category: "user" },
  "user.claim_invite": { label: "使用管理员邀请码", category: "user" },
  "user.owner_bootstrap": { label: "初始化平台所有者", category: "user" },
  "identity.link.merge_required": { label: "身份绑定需合并账号", category: "user" },
  "identity.link.complete": { label: "完成身份绑定", category: "user" },
  "identity.link.revoke": { label: "撤销身份绑定", category: "user" },
  "user_identity.merge": { label: "合并用户身份", category: "user" },

  "institution.manual_created": { label: "新增院校目录条目", category: "education" },
  "education_verification.evidence_accessed": { label: "查看教育核验材料", category: "education" },
  "education_verification.submit": { label: "提交教育认证", category: "education" },
  "education_verification.institutional_email": {
    label: "通过校邮箱完成认证",
    category: "education",
  },
  "education_verification.approved": { label: "通过教育认证审核", category: "education" },
  "education_verification.rejected": { label: "驳回教育认证审核", category: "education" },

  "competitive_platform.update": { label: "更新竞技平台", category: "competitive" },
  "competitive_platform_season.create": { label: "创建平台赛季目录", category: "competitive" },
  "competitive_platform_season.update": { label: "更新平台赛季目录", category: "competitive" },
  "competitive_platform_season.set_active": {
    label: "调整平台赛季启用状态",
    category: "competitive",
  },
  "competitive_platform_season.set_current": { label: "切换当前平台赛季", category: "competitive" },
  "competitive_platform_season.move": { label: "调整平台赛季顺序", category: "competitive" },
  "competitive_platform_season.delete": { label: "删除平台赛季目录", category: "competitive" },
  "competitive_platform_rank.create": { label: "创建平台段位", category: "competitive" },
  "competitive_platform_rank.rename": { label: "重命名平台段位", category: "competitive" },
  "competitive_platform_rank.move": { label: "调整平台段位顺序", category: "competitive" },
  "competitive_platform_rank.delete": { label: "删除平台段位", category: "competitive" },
  "competitive_profile.repair_missing_season": {
    label: "补齐历史最高达成赛季",
    category: "competitive",
  },
  "competitive_profile.self_declare": { label: "更新竞技段位资料", category: "competitive" },
  "competitive_roles.self_declare": { label: "更新竞技位置资料", category: "competitive" },
  "map_preferences.self_declare": { label: "更新地图熟练度", category: "competitive" },
  "conversion_policy.create_draft": { label: "创建换算策略草稿", category: "competitive" },
  "conversion_policy.update_draft": { label: "更新换算策略草稿", category: "competitive" },
  "conversion_policy.approve": { label: "批准换算策略", category: "competitive" },
  "conversion_policy.set_current": { label: "切换当前换算策略", category: "competitive" },
  "conversion_policy.retire": { label: "退役换算策略", category: "competitive" },

  "major.start": { label: "启动 Major", category: "major" },
  "major.archive": { label: "归档 Major", category: "major" },
  "major_prestart.add_entrant": { label: "加入 Major 参赛队", category: "major" },
  "major_prestart.remove_entrant": { label: "移除 Major 参赛队", category: "major" },
  "major_prestart.select_entrants": { label: "选择并同步 Major 参赛队", category: "major" },
  "major_prestart.reconcile_roster": { label: "同步 Major 报名名单", category: "major" },
  "major_prestart.repair_roster": { label: "补正 Major 参赛名单", category: "major" },
  "major_prestart.save_roster": { label: "保存 Major 参赛阵容", category: "major" },
  "major_prestart.confirm_roster": { label: "确认 Major 参赛阵容", category: "major" },
  "major_prestart.reopen_roster": { label: "重新打开 Major 阵容", category: "major" },
  "major_prestart.save_schedule": { label: "调整 Major 赛前计划", category: "major" },
  "major_prestart.lock_entrants": { label: "锁定 Major 参赛队", category: "major" },
  "major_prestart.unlock_entrants": { label: "撤回 Major 名单冻结", category: "major" },
  "major_prestart.set_managed_profile": { label: "调整 Major 正赛规模", category: "major" },
  "major_prestart.save_tournament_seeds": { label: "保存 Major 种子", category: "major" },
  "major_prestart.confirm_tournament_seeds": { label: "确认 Major 种子", category: "major" },
  "competition_qualification.configure": { label: "配置 Play-in", category: "major" },
  "competition_qualification.save_draft": { label: "保存预排名草稿", category: "major" },
  "competition_qualification.rank": { label: "调整 Play-in 预排名", category: "major" },
  "competition_qualification.generate_round": { label: "生成 Play-in 轮次", category: "major" },
  "competition_qualification.reset": { label: "重置 Play-in 配置", category: "major" },
  "competition_qualification.sync_roster": { label: "同步 Play-in 参赛名单", category: "major" },
  "competition_qualification.reconcile_roster": {
    label: "同步 Play-in 报名名单",
    category: "major",
  },
  "major.swiss.finalize_round": { label: "确认 Major 瑞士轮", category: "major" },
  "major.stage.transition": { label: "推进 Major 阶段", category: "major" },
  "major.playoff.start": { label: "启动 Major 淘汰赛", category: "major" },
  "major.playoff.finalize_round": { label: "确认 Major 淘汰赛轮次", category: "major" },
  "major.result.pending_confirmation": { label: "生成待确认 Major 赛果", category: "major" },
  "major.result.confirm": { label: "确认 Major 最终赛果", category: "major" },
  "major.stage.finalized_round.revoked": { label: "撤销 Major 轮次确认", category: "major" },

  "postevent.adjudication.create": { label: "创建赛后裁定", category: "postevent" },
  "postevent.adjudication.revoke": { label: "撤销赛后裁定", category: "postevent" },
  "postevent.honor.grant": { label: "授予赛事荣誉", category: "postevent" },
  "postevent.honor.revoke": { label: "撤销赛事荣誉", category: "postevent" },

  "postmatch.commentator.add": { label: "登记比赛解说", category: "postmatch" },
  "postmatch.commentator.cancel": { label: "取消解说认领", category: "postmatch" },
  "postmatch.commentator.remove": { label: "移除比赛解说", category: "postmatch" },
  "postmatch.recording.save": { label: "保存解说回放", category: "postmatch" },
  "postmatch.recording.remove": { label: "移除解说回放", category: "postmatch" },
  "postmatch.recording.move": { label: "调整回放顺序", category: "postmatch" },
  "postmatch.video.update": { label: "更新比赛录像", category: "postmatch" },
  "postmatch.report.submit": { label: "确认解说名单", category: "postmatch" },
  "postmatch.report.revoke": { label: "重开解说名单", category: "postmatch" },

  "community_award.legacy.resolve": { label: "兼容写入社区奖结果", category: "community" },
  "community_award.recipient.merge": { label: "归并社区奖获奖者身份", category: "community" },
  "community_award.configure": { label: "设置社区奖结奖规则", category: "community" },
  "community_award.evidence.verify": { label: "核验社区奖候选证据", category: "community" },
  "community_award.submit": { label: "提交社区奖", category: "community" },
  "community_award.revise": { label: "重新提交社区奖", category: "community" },
  "community_award.update_details": { label: "更新已公开社区奖信息", category: "community" },
  "community_award.request_supplement": { label: "要求补充社区奖材料", category: "community" },
  "community_award.withdraw": { label: "撤回社区奖", category: "community" },
  "community_award.evidence.submit": { label: "提交社区奖证据", category: "community" },
  "community_award.approved": { label: "通过社区奖审核", category: "community" },
  "community_award.rejected": { label: "驳回社区奖审核", category: "community" },
  "community_award.awarded": { label: "记录社区奖获奖结果", category: "community" },
  "community_award.not_awarded": { label: "记录社区奖不颁结果", category: "community" },
  "community_award.cancelled": { label: "取消社区奖结果", category: "community" },

  "sanction.issue": { label: "发出纪律处罚", category: "discipline" },
  "sanction.revoke": { label: "撤销纪律处罚", category: "discipline" },
  "sanction.expire": { label: "使纪律处罚到期", category: "discipline" },

  "recruitment.team.upsert": { label: "更新队伍招募意向", category: "recruitment" },
  "recruitment.team.create": { label: "发布队伍招募意向", category: "recruitment" },
  "recruitment.team.close": { label: "关闭队伍招募意向", category: "recruitment" },
  "recruitment.player.upsert": { label: "更新个人求队意向", category: "recruitment" },
  "recruitment.player.create": { label: "发布个人求队意向", category: "recruitment" },
  "recruitment.player.close": { label: "关闭个人求队意向", category: "recruitment" },
  "recruitment.interest.create": { label: "提交招募意向申请", category: "recruitment" },
  "recruitment.interest.withdraw": { label: "撤回招募意向申请", category: "recruitment" },
  "recruitment.interest.dismiss": { label: "忽略招募意向申请", category: "recruitment" },

  // Historical v1/team-application keys retained for readable old rows.
  "team_application.create": { label: "创建报名队伍", category: "entry" },
  "team_application.update": { label: "更新报名队伍", category: "entry" },
  "team_application.create_join_link": { label: "生成队伍邀请链接", category: "entry" },
  "team_application.regenerate_join_link": { label: "重新生成队伍邀请链接", category: "entry" },
  "team_application.claim_join_link": { label: "通过邀请链接加入队伍", category: "entry" },
  "team_application.confirm_member": { label: "确认报名成员", category: "entry" },
  "team_application.submit": { label: "提交队伍报名", category: "entry" },
  "team_application.rejected": { label: "退回队伍报名", category: "entry" },
  "team_application.waitlisted": { label: "队伍报名列入候补", category: "entry" },
  "team_application.approved": { label: "通过队伍报名", category: "entry" },
  "team_application.materialize": { label: "生成正式参赛队", category: "entry" },
} as const;

export const AUDIT_EVENT_REGISTRY: Readonly<{ [Action in AuditReadAction]: AuditEventDefinition }> =
  Object.freeze(
    Object.fromEntries(
      Object.entries(AUDIT_ACTION_DEFINITIONS).map(([action, definition]) => [
        action,
        {
          ...definition,
          target:
            TARGET_OVERRIDES[action as AuditReadAction] ?? DEFAULT_TARGETS[definition.category],
        },
      ]),
    ) as { [Action in AuditReadAction]: AuditEventDefinition },
  );

export const AUDIT_ACTION_KEYS = Object.freeze(Object.keys(AUDIT_EVENT_REGISTRY));

export interface AuditActionPresentation {
  actionKey: string;
  label: string;
  categoryLabel: string;
  categoryColor: string;
  known: boolean;
}

export interface AuditActionFilterOption {
  value: string;
  label: string;
  categoryLabel: string;
}

export interface AuditLogView {
  id: string;
  createdAt: string;
  actionKey: string;
  actionLabel: string;
  categoryLabel: string;
  categoryColor: string;
  actorLabel: string;
  targetTypeLabel: string;
  targetLabel: string;
  summary: string | null;
  seasonLabel?: string;
}

export interface AuditLogDetail extends AuditLogView {
  description: string | null;
  authorizedByLabel: string | null;
  targetContext: string | null;
  targetHref: string | null;
  fields: Array<{ label: string; value: string }>;
}

export function getAuditActionPresentation(
  action: string | null | undefined,
): AuditActionPresentation {
  const actionKey = action ?? "";
  const definition = Object.hasOwn(AUDIT_EVENT_REGISTRY, actionKey)
    ? AUDIT_EVENT_REGISTRY[actionKey as AuditReadAction]
    : undefined;
  if (!definition) {
    return {
      actionKey,
      label: "未知操作",
      categoryLabel: "其他",
      categoryColor: "var(--color-fg-dim)",
      known: false,
    };
  }

  const category = AUDIT_CATEGORIES[definition.category];
  return {
    actionKey,
    label: definition.label,
    categoryLabel: category.label,
    categoryColor: category.color,
    known: true,
  };
}

export function getAuditActionFilterOptions(): AuditActionFilterOption[] {
  return AUDIT_ACTION_KEYS.map((value) => {
    const presentation = getAuditActionPresentation(value);
    return { value, label: presentation.label, categoryLabel: presentation.categoryLabel };
  });
}

const TARGET_TYPE_LABELS: Readonly<Record<string, string>> = {
  user: "用户",
  admin_user: "管理员",
  season: "赛季",
  team: "队伍",
  competition_entry: "参赛队",
  team_application: "报名队伍",
  registration: "报名记录",
  captain_vote: "队长投票",
  draft_state: "选秀状态",
  draft_pick: "选秀选人",
  match: "比赛",
  match_map: "比赛地图",
  match_roster: "比赛阵容",
  match_demo_import: "Demo 数据",
  user_gameplay_steam_id: "选手 Steam 身份",
  mizar_installation: "制播设备",
  dak_pairing: "DAK Studio 连接",
  match_time_proposal: "比赛时间提议",
  institution: "院校目录",
  education_verification: "教育认证",
  competitive_platform: "竞技平台",
  competitive_platform_rank: "平台段位",
  competitive_platform_season: "平台赛季目录",
  disciplinary_case: "纪律案件",
  admin_invite: "管理员邀请码",
  community_award: "社区奖",
  community_award_evidence: "社区奖证据",
  major_prestart_state: "Major 赛前状态",
  major_prestart_entrant: "Major 赛前参赛队",
  major_tournament_entrant: "Major 参赛队",
  prediction_program: "观赛预测项目",
  prediction_contest: "阶段预测窗口",
  prediction_market: "单场积分池",
  major_stage_run: "Major 阶段",
  major_final_result: "Major 最终赛果",
  post_event_adjudication: "赛后裁定",
  tournament_honor: "赛事荣誉",
  recruitment_intent: "招募意向",
  recruitment_interest: "招募意向申请",
  announcement: "公告",
  season_public_info: "赛事公开信息",
  community_group: "社区群组",
  season_contact: "赛事联系方式",
  feedback_report: "反馈报告",
  scheduler_job: "调度任务",
  instance_settings: "实例配置",
};

export function getAuditTargetTypeLabel(targetType: string | null | undefined): string {
  return (targetType && TARGET_TYPE_LABELS[targetType]) ?? "其他对象";
}

export function getAuditTargetFallbackLabel(
  targetId: string | null | undefined,
  lifecycle: AuditTargetLifecycle = "stable",
): string {
  if (!targetId) return "未指定目标";
  if (lifecycle === "tombstone") return "已删除 / 历史目标";
  return "记录未找到";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function numberValue(meta: Record<string, unknown>, key: string): number | null {
  return typeof meta[key] === "number" && Number.isFinite(meta[key]) ? (meta[key] as number) : null;
}

function booleanValue(meta: Record<string, unknown>, key: string): boolean | null {
  return typeof meta[key] === "boolean" ? (meta[key] as boolean) : null;
}

const STATE_LABELS: Readonly<Record<string, string>> = {
  draft: "草稿",
  pending: "待处理",
  pending_review: "待审核",
  submitted: "已提交",
  changes_requested: "待修改",
  approved: "已通过",
  rejected: "已驳回",
  waitlisted: "候补",
  withdrawn: "已撤回",
  open: "开放",
  closed: "已关闭",
  active: "生效",
  inactive: "停用",
  revoked: "已撤销",
  expired: "已到期",
  scheduled: "已排期",
  in_progress: "进行中",
  finished: "已结束",
  cancelled: "已取消",
  registration: "报名阶段",
  voting: "投票阶段",
  drafting: "选秀阶段",
  playing: "比赛阶段",
  archived: "已归档",
  awarded: "已颁发",
  not_awarded: "未颁发",
  vacant: "空缺",
  confirmed: "已确认",
  preparing: "准备中",
  frozen: "已冻结",
};

const EVIDENCE_TYPE_LABELS: Readonly<Record<string, string>> = {
  institutional_email: "校邮箱",
  chsi_enrollment_report: "学信网在读报告",
  chsi_education_report: "学信网学历报告",
  manual_other: "录取通知书材料",
};

function safeState(value: unknown): string | null {
  return typeof value === "string" ? (STATE_LABELS[value] ?? null) : null;
}

function appendCount(
  parts: string[],
  meta: Record<string, unknown>,
  key: string,
  label: string,
): void {
  const value = numberValue(meta, key);
  if (value !== null && value >= 0) parts.push(`${label} ${value}`);
}

function appendBoolean(
  parts: string[],
  meta: Record<string, unknown>,
  key: string,
  yes: string,
  no?: string,
): void {
  const value = booleanValue(meta, key);
  if (value === true) parts.push(yes);
  else if (value === false && no) parts.push(no);
}

function appendSteam64(parts: string[], meta: Record<string, unknown>): void {
  if (typeof meta.observedSteam64 === "string" && /^\d{17}$/.test(meta.observedSteam64)) {
    parts.push(`Steam64 ${meta.observedSteam64}`);
  }
}

/**
 * Convert only explicitly approved, low-sensitivity fields to a short line.
 * In particular, this function never stringifies the object and never emits
 * evidence, tokens, notes, reasons, email addresses, URLs, or internal IDs.
 */
export function summarizeAuditMeta(action: string, meta: unknown): string | null {
  if (!isRecord(meta)) return null;

  const parts: string[] = [];
  if (action === "postmatch.report.revoke") parts.push("开放名单更正");
  if (action === "postmatch.video.update" && typeof meta.videoChange === "string") {
    const change = Object.hasOwn(VIDEO_CHANGE_LABELS, meta.videoChange)
      ? VIDEO_CHANGE_LABELS[meta.videoChange]
      : undefined;
    if (change) parts.push(change);
  }
  const scoreA = numberValue(meta, "scoreA");
  const scoreB = numberValue(meta, "scoreB");
  if (scoreA !== null && scoreB !== null && action.startsWith("match.")) {
    parts.push(`比分 ${scoreA}:${scoreB}`);
  }

  if (action.startsWith("match.")) {
    const mapOrder = numberValue(meta, "mapOrder");
    if (mapOrder !== null && Number.isInteger(mapOrder) && mapOrder > 0)
      parts.push(`第 ${mapOrder} 图`);
    appendCount(parts, meta, "playerCount", "选手");
    if (action.startsWith("match.demo.")) appendCount(parts, meta, "issueCount", "待处理问题");
    appendCount(parts, meta, "stepCount", "步骤");
    appendBoolean(parts, meta, "seriesFinished", "系列赛已完成");
    appendBoolean(parts, meta, "winnerChanged", "胜者已变化");
    appendBoolean(parts, meta, "isForfeit", "弃权赛果");
    appendBoolean(parts, meta, "postMatch", "赛后修改");
    if (
      action === "match.demo.identity_confirm" &&
      typeof meta.playerName === "string" &&
      meta.playerName.trim()
    ) {
      parts.push(`选手 ${meta.playerName.trim().slice(0, 72)}`);
    }
    if (action === "match.demo.identity_confirm" || action === "match.demo.identity_retire")
      appendSteam64(parts, meta);
  }

  appendCount(parts, meta, "matchCount", "比赛");
  appendCount(parts, meta, "rosterSize", "阵容人数");
  appendCount(parts, meta, "primaryStarterCount", "首发");
  appendCount(parts, meta, "entrantCount", "参赛队");
  appendCount(parts, meta, "seedCount", "种子");
  appendCount(parts, meta, "placementGroupCount", "名次组");
  appendCount(parts, meta, "createdNextRound", "生成下轮比赛");
  appendCount(parts, meta, "managedMatches", "托管比赛");
  appendCount(parts, meta, "approvedCount", "通过");
  appendCount(parts, meta, "revision", "修订");
  appendCount(parts, meta, "rosterRevision", "阵容修订");

  const from = safeState(meta.from);
  const to = safeState(meta.to);
  if (from && to) parts.push(`状态 ${from} → ${to}`);
  else if (to) parts.push(`状态 ${to}`);

  const evidenceType =
    typeof meta.evidenceType === "string" ? EVIDENCE_TYPE_LABELS[meta.evidenceType] : undefined;
  if (evidenceType && action.startsWith("education_verification."))
    parts.push(`材料 ${evidenceType}`);

  appendBoolean(parts, meta, "reviewNote", "含审核备注");
  appendBoolean(parts, meta, "hasReviewNote", "含审核备注");
  appendBoolean(parts, meta, "hasPublicNote", "含公开说明");
  appendBoolean(parts, meta, "hasVideoUrl", "已关联录像", "未关联录像");
  appendBoolean(parts, meta, "prestartInvalidated", "已使赛前状态失效");
  appendBoolean(parts, meta, "active", "已启用", "已停用");
  appendBoolean(parts, meta, "isCurrent", "已设为当前");
  appendBoolean(parts, meta, "autoPicked", "自动选人");
  if (action === "team.captain.transfer")
    appendBoolean(parts, meta, "emergencyOverride", "管理员紧急转移");
  if (action === "user_identity.merge" && isRecord(meta.summary)) {
    appendCount(parts, meta.summary, "AUTOMATIC", "合并记录");
    appendCount(parts, meta.summary, "PRESERVE", "保留历史记录");
  }

  if (typeof meta.direction === "string") {
    const directionLabel = { up: "上移", down: "下移", left: "左移", right: "右移" }[
      meta.direction
    ];
    if (directionLabel) parts.push(directionLabel);
  }

  const sourceLabel =
    typeof meta.source === "string"
      ? ({ linked_team: "关联队伍", event_native: "赛事原生" } as Record<string, string>)[
          meta.source
        ]
      : undefined;
  if (sourceLabel) parts.push(sourceLabel);

  if (parts.length > 0) return parts.join(" · ");
  return Object.keys(meta).length > 0 ? "已记录" : null;
}

export const VIDEO_CHANGE_LABELS: Readonly<Record<string, string>> = {
  added: "新增录像链接",
  replaced: "替换录像链接",
  cleared: "清除录像链接",
  unchanged: "录像链接未变化",
};
