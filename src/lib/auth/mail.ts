import "server-only";

import nodemailer from "nodemailer";
import { requireApplicationOrigin } from "@/lib/runtime/public-config";
import { logEvent } from "@/lib/observability/server";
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

export async function sendAuthEmail(
  purpose: EmailTokenPurpose,
  email: string,
  token: string,
  query: Record<string, string> = {},
): Promise<boolean> {
  try {
    const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
    const secure = SMTP_SECURE === "true";
    const port = Number(SMTP_PORT || (secure ? 465 : 587));
    if (
      !SMTP_HOST ||
      !SMTP_FROM ||
      !Number.isInteger(port) ||
      port < 1 ||
      port > 65535 ||
      Boolean(SMTP_USER) !== Boolean(SMTP_PASS)
    ) {
      throw new Error("Invalid SMTP configuration");
    }
    const url = new URL(
      purpose === "password_reset" ? "/reset-password" : "/auth/confirmation",
      requireApplicationOrigin(),
    );
    url.search = new URLSearchParams({ ...query, flow: purpose, token }).toString();
    const { subject, instruction } = templates[purpose];
    const transport = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure,
      auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
      requireTLS: Boolean(SMTP_USER) && !secure,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    await transport.sendMail({
      from: SMTP_FROM,
      to: { name: "", address: email },
      subject,
      text: `${instruction}\n\n${url}\n\n若非本人操作，请忽略此邮件。`,
    });
    return true;
  } catch {
    // SMTP errors can contain recipient addresses and provider response bodies.
    logEvent({
      level: "error",
      event: "auth.mail.provider_failure",
      scope: "provider",
      operation: "auth.mail_send",
      errorClass: "dependency",
      safeContext: { provider: "smtp", purpose },
    });
    return false;
  }
}
