import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { OCRFailure } from "./errors";
import { extractScoreboardFromBase64 } from "./index";

export const OCR_SAMPLE_SCOREBOARD_PATH = "/ocr/sample-scoreboard.jpg";

export type OcrSampleFailure =
  "unconfigured" | "authentication" | "rate_limit" | "network" | "timeout" | "upstream" | "image";

export type OcrSampleResult =
  | { ok: true; summary: string; players: number }
  | { ok: false; category: OcrSampleFailure; summary: string };

const SAMPLE_FAILURE_SUMMARIES: Record<OcrSampleFailure, string> = {
  unconfigured: "尚未配置 OCR 服务，请先填写模型与密钥。",
  authentication: "OCR 上游鉴权失败，请检查 API Key。",
  rate_limit: "OCR 上游限流或额度不足，请稍后重试。",
  network: "无法连接 OCR 上游，请检查网络或自定义端点。",
  timeout: "OCR 上游响应超时，请稍后重试。",
  upstream: "OCR 上游返回异常，请稍后重试或改用人工录入。",
  image: "内置示例计分板无法读取，请联系维护者。",
};

async function readSampleBase64(): Promise<string> {
  const bytes = await readFile(join(process.cwd(), "public", "ocr", "sample-scoreboard.jpg"));
  return bytes.toString("base64");
}

/** One-click trial recognition against the bundled sample scoreboard. */
export async function testOcrSampleRecognition(): Promise<OcrSampleResult> {
  let base64: string;
  try {
    base64 = await readSampleBase64();
  } catch {
    return { ok: false, category: "image", summary: SAMPLE_FAILURE_SUMMARIES.image };
  }
  try {
    const result = await extractScoreboardFromBase64(base64, "image/jpeg");
    return {
      ok: true,
      summary: `示例计分板识别成功，共识别 ${result.players.length} 名选手。`,
      players: result.players.length,
    };
  } catch (error) {
    const category = classifySampleFailure(error);
    return { ok: false, category, summary: SAMPLE_FAILURE_SUMMARIES[category] };
  }
}

function classifySampleFailure(error: unknown): OcrSampleFailure {
  if (!(error instanceof OCRFailure)) return "upstream";
  switch (error.kind) {
    case "configuration":
      return "unconfigured";
    case "authentication":
    case "rate_limit":
    case "network":
    case "timeout":
    case "image":
      return error.kind;
    default:
      return "upstream";
  }
}
