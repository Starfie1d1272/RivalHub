export type SmtpPresetId = "qq" | "163" | "resend" | "custom";

export interface SmtpPreset {
  id: SmtpPresetId;
  label: string;
  host: string | null;
  port: number | null;
  secure: boolean;
  /** Connection identity that is fixed by the provider, if any. */
  defaultUser: string | null;
  userHint: string;
  passHint: string;
  note: string;
}

/**
 * Client-safe presets for the setup wizard. Only connection shape is fixed
 * here; credentials are always entered by the maintainer.
 */
export const SMTP_PRESETS: readonly SmtpPreset[] = [
  {
    id: "qq",
    label: "QQ 邮箱",
    host: "smtp.qq.com",
    port: 465,
    secure: true,
    defaultUser: null,
    userHint: "完整 QQ 邮箱地址",
    passHint: "QQ 邮箱设置中生成的 SMTP 授权码（不是登录密码）",
    note: "需先在 QQ 邮箱「设置 → 账户」中开启 SMTP 服务。",
  },
  {
    id: "163",
    label: "163 邮箱",
    host: "smtp.163.com",
    port: 465,
    secure: true,
    defaultUser: null,
    userHint: "完整 163 邮箱地址",
    passHint: "163 邮箱设置中生成的客户端授权密码",
    note: "需先在 163 邮箱「设置 → POP3/SMTP/IMAP」中开启 SMTP 服务。",
  },
  {
    id: "resend",
    label: "Resend",
    host: "smtp.resend.com",
    port: 465,
    secure: true,
    defaultUser: "resend",
    userHint: "固定填写 resend",
    passHint: "Resend API Key",
    note: "免费版每日上限 100 封；百人以上同日集中报名建议使用付费档或云邮件推送。发件人地址请使用已在 Resend 验证过的域名邮箱。",
  },
  {
    id: "custom",
    label: "自定义 SMTP",
    host: null,
    port: null,
    secure: true,
    defaultUser: null,
    userHint: "发信账号（无认证可留空）",
    passHint: "发信密码或授权码（无认证可留空）",
    note: "请确认服务器到该主机与端口的出站连通性。",
  },
];

export function resolveSmtpPreset(id: string): SmtpPreset {
  return SMTP_PRESETS.find((preset) => preset.id === id) ?? SMTP_PRESETS[SMTP_PRESETS.length - 1]!;
}

/** A saved host identifies its provider; anything else is a custom server. */
export function detectSmtpPresetId(host: string | null | undefined): SmtpPresetId | null {
  const value = host?.trim().toLowerCase();
  if (!value) return null;
  return SMTP_PRESETS.find((preset) => preset.host?.toLowerCase() === value)?.id ?? "custom";
}
