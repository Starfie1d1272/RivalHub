import "server-only";

import nodemailer from "nodemailer";
import { requireApplicationOrigin } from "@/lib/runtime/public-config";
import { logEvent } from "@/lib/observability/server";
import { readEffectiveSmtpConfig, type EffectiveSmtpConfig } from "@/lib/settings/service";
import { assertPublicSmtpHost } from "@/lib/settings/endpoint-guard";
import type { EmailTokenPurpose } from "./email-tokens";

const templates: Record<EmailTokenPurpose, { subject: string; instruction: string }> = {
  signup: {
    subject: "验证 RivalHub 注册邮箱",
    instruction: "打开链接并确认，完成 RivalHub 注册。",
  },
  password_reset: { subject: "重置 RivalHub 密码", instruction: "打开链接，设置新的登录密码。" },
  reverify: {
    subject: "重新验证 RivalHub 账号邮箱",
    instruction: "打开链接并确认，验证当前账号的邮箱。",
  },
  link_identity: {
    subject: "确认绑定 RivalHub 二级邮箱",
    instruction: "请先登录发起绑定的账号，再打开链接确认。",
  },
};

export type MailFailureCategory =
  "connection_failed" | "auth_failed" | "sender_unverified" | "rate_limited" | "invalid_config";

const FAILURE_SUMMARIES: Record<MailFailureCategory, string> = {
  connection_failed: "无法连接发信服务器，请检查主机、端口与网络。",
  auth_failed: "发信账号或授权码不正确，请重新填写。",
  sender_unverified: "发件人地址未通过服务商验证，请使用已验证的发件地址。",
  rate_limited: "发信频率或额度受限，请稍后再试。",
  invalid_config: "发信配置不完整或格式有误，请补全后重试。",
};

export type MailSendResult =
  { ok: true; summary: string } | { ok: false; category: MailFailureCategory; summary: string };

function failure(category: MailFailureCategory): MailSendResult {
  return { ok: false, category, summary: FAILURE_SUMMARIES[category] };
}

/**
 * Provider bodies and recipient addresses never leave this module; only the
 * fixed category and its human-readable summary are returned.
 */
export function classifyMailFailure(error: unknown): MailFailureCategory {
  const code = (error as { code?: unknown } | null)?.code;
  const responseCode = (error as { responseCode?: unknown } | null)?.responseCode;
  const message = error instanceof Error ? error.message : "";

  if (code === "EAUTH" || responseCode === 530 || responseCode === 534 || responseCode === 535) {
    return "auth_failed";
  }
  if (
    responseCode === 421 ||
    responseCode === 429 ||
    responseCode === 450 ||
    responseCode === 451 ||
    /rate limit|too many|quota/i.test(message)
  ) {
    return "rate_limited";
  }
  if (responseCode === 550 || responseCode === 553 || responseCode === 554) {
    return "sender_unverified";
  }
  if (
    code === "ECONNECTION" ||
    code === "ECONNREFUSED" ||
    code === "EHOSTUNREACH" ||
    code === "ENOTFOUND" ||
    code === "ETIMEDOUT" ||
    code === "EDNS" ||
    code === "ESOCKET"
  ) {
    return "connection_failed";
  }
  return /not verified|unverified|sender|from address/i.test(message)
    ? "sender_unverified"
    : "connection_failed";
}

function validateSmtpConfig(config: EffectiveSmtpConfig): MailFailureCategory | null {
  if (
    !config.host ||
    !config.from ||
    !Number.isInteger(config.port) ||
    config.port < 1 ||
    config.port > 65535 ||
    Boolean(config.user) !== Boolean(config.pass)
  ) {
    return "invalid_config";
  }
  return null;
}

function createTransport(config: EffectiveSmtpConfig) {
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.user ? { user: config.user, pass: config.pass ?? "" } : undefined,
    requireTLS: Boolean(config.user) && !config.secure,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

/**
 * A database-backed host was typed into the web form, so it must still respect
 * the network boundary at the moment it is actually dialled. Deployment
 * environment variables are exempt: an operator may legitimately use an
 * internal relay.
 */
async function isEndpointAllowed(config: EffectiveSmtpConfig): Promise<boolean> {
  if (config.managedByEnv) return true;
  try {
    await assertPublicSmtpHost(config.host, "发信服务器");
    return true;
  } catch {
    return false;
  }
}

function logMailFailure(operation: string, category: MailFailureCategory, purpose?: string): void {
  logEvent({
    level: "error",
    event: "auth.mail.provider_failure",
    scope: "provider",
    operation,
    errorClass: "dependency",
    safeContext: { provider: "smtp", category, ...(purpose ? { purpose } : {}) },
  });
}

export async function sendAuthEmail(
  purpose: EmailTokenPurpose,
  email: string,
  token: string,
  query: Record<string, string> = {},
): Promise<boolean> {
  const config = await readEffectiveSmtpConfig();
  if (!config || validateSmtpConfig(config) || !(await isEndpointAllowed(config))) {
    logMailFailure("auth.mail_send", "invalid_config", purpose);
    return false;
  }
  try {
    const url = new URL(
      purpose === "password_reset" ? "/reset-password" : "/auth/confirmation",
      requireApplicationOrigin(),
    );
    url.search = new URLSearchParams({ ...query, flow: purpose, token }).toString();
    const { subject, instruction } = templates[purpose];
    await createTransport(config).sendMail({
      from: config.from,
      to: { name: "", address: email },
      subject,
      text: `${instruction}\n\n${url}\n\n若非本人操作，请忽略此邮件。`,
    });
    return true;
  } catch (error) {
    logMailFailure("auth.mail_send", classifyMailFailure(error), purpose);
    return false;
  }
}

/** Real delivery check for the settings screen; it never queues or fakes a send. */
export async function sendTestEmail(recipient: string): Promise<MailSendResult> {
  const config = await readEffectiveSmtpConfig();
  if (!config) return failure("invalid_config");
  const invalid = validateSmtpConfig(config);
  if (invalid) return failure(invalid);
  if (!(await isEndpointAllowed(config))) return failure("invalid_config");
  try {
    await createTransport(config).sendMail({
      from: config.from,
      to: { name: "", address: recipient },
      subject: "RivalHub 发信测试",
      text: "这是一封来自 RivalHub 后台的测试邮件。收到即表示发信配置可用。",
    });
    return { ok: true, summary: "测试邮件已发出，请到收件箱确认。" };
  } catch (error) {
    const category = classifyMailFailure(error);
    logMailFailure("settings.smtp_test", category);
    return failure(category);
  }
}
