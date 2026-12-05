import { createHash, randomBytes } from "node:crypto";
import { Pool } from "pg";
import { expect, signInProgrammatically, test } from "../fixtures";
import { assertLocalDatabaseUrl } from "../../../scripts/db/local-environment";

test.use({ scenarioProfile: "auth" });

test("logout rejects a saved cookie while another login survives", async ({
  page,
  browser,
  scenario,
}) => {
  const account = scenario.accounts[0]!;
  const otherContext = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
  });
  const other = await otherContext.newPage();
  try {
    await Promise.all([
      signInProgrammatically(page, account, scenario, "/settings/security"),
      signInProgrammatically(other, account, scenario, "/settings/security"),
    ]);
    const saved = await page.context().cookies();
    await page.getByRole("button", { name: "账号菜单", exact: true }).click();
    await page.getByRole("menuitem", { name: "退出登录", exact: true }).click();
    await expect(page.getByRole("link", { name: "登录", exact: true }).first()).toBeVisible();
    await page.context().addCookies(saved);
    await page.goto("/settings/security");
    await expect(page).toHaveURL(/\/login/);
    await other.reload();
    await expect(other).toHaveURL(/\/settings\/security$/);
    await expect(other.getByLabel("原密码", { exact: true })).toBeVisible();
  } finally {
    await otherContext.close();
  }
});

test("changing password revokes both prior logins and rejects saved cookies", async ({
  page,
  browser,
  scenario,
}) => {
  const account = scenario.accounts[0]!;
  const otherContext = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
  });
  const other = await otherContext.newPage();
  try {
    await Promise.all([
      signInProgrammatically(page, account, scenario, "/settings/security"),
      signInProgrammatically(other, account, scenario, "/settings/security"),
    ]);
    const beforeChange = await page.context().cookies();
    await page.getByLabel("原密码", { exact: true }).fill(scenario.password);
    await page.getByLabel("新密码", { exact: true }).fill("New-Session-Password-7!");
    await page.getByLabel("确认新密码", { exact: true }).fill("New-Session-Password-7!");
    await page.getByRole("button", { name: "更新密码", exact: true }).click();
    await expect(page).toHaveURL(/\/login/);
    await other.goto("/settings/security");
    await expect(other).toHaveURL(/\/login/);
    await page.context().addCookies(beforeChange);
    await page.goto("/settings/security");
    await expect(page).toHaveURL(/\/login/);
    await signInProgrammatically(
      page,
      account,
      { ...scenario, password: "New-Session-Password-7!" },
      "/settings/security",
    );
  } finally {
    await otherContext.close();
  }
});

test("local email recovery through the real browser form revokes both prior application sessions", async ({
  page,
  browser,
  scenario,
}) => {
  const account = scenario.accounts[0]!;
  const otherContext = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
  });
  const other = await otherContext.newPage();
  try {
    await Promise.all([
      signInProgrammatically(page, account, scenario, "/settings/security"),
      signInProgrammatically(other, account, scenario, "/settings/security"),
    ]);
    const saved = await page.context().cookies();
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const pool = new Pool({
      connectionString: assertLocalDatabaseUrl(process.env.DATABASE_URL),
      ssl: false,
    });
    try {
      const proof = await pool.query(
        `INSERT INTO auth_email_tokens (purpose, token_hash, email, user_id, credential_id, expires_at)
         SELECT 'password_reset', $1, email, user_id, id, now() + interval '30 minutes'
         FROM auth_credentials WHERE email = $2`,
        [tokenHash, account.email],
      );
      expect(proof.rowCount).toBe(1);
    } finally {
      await pool.end();
    }
    await page.goto(`/reset-password?token=${token}`);
    await expect(page).toHaveURL(/\/reset-password/);
    await expect(page.getByRole("status").filter({ hasText: account.email })).toBeVisible();
    await page.getByLabel("新密码", { exact: true }).fill("Recovered-Session-Password-8!");
    await page.getByLabel("确认新密码", { exact: true }).fill("Recovered-Session-Password-8!");
    await page.getByRole("button", { name: "设置新密码", exact: true }).click();
    await expect(page).toHaveURL(/\/login/);
    await other.goto("/settings/security");
    await expect(other).toHaveURL(/\/login/);
    await page.context().addCookies(saved);
    await page.goto("/settings/security");
    await expect(page).toHaveURL(/\/login/);
    await signInProgrammatically(
      page,
      account,
      { ...scenario, password: "Recovered-Session-Password-8!" },
      "/settings/security",
    );
  } finally {
    await otherContext.close();
  }
});

test.describe("administrator session revocation", () => {
  test.use({ scenarioProfile: "layout" });
  test("administrator revokes the user's sessions and the user can log in again", async ({
    page,
    browser,
    scenario,
  }) => {
    const admin = scenario.accounts.find((account) => account.key === "admin")!;
    const player = scenario.accounts.find((account) => account.key === "player2")!;
    const context = await browser.newContext({
      baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
    });
    const userPage = await context.newPage();
    try {
      await signInProgrammatically(userPage, player, scenario, "/settings/security");
      await signInProgrammatically(page, admin, scenario, "/admin/users");
      await page.goto(`/admin/users?tab=users&q=${encodeURIComponent(player.email)}`);
      const row = page.getByRole("row").filter({ hasText: player.email });
      await row.getByRole("button", { name: "退出旧登录" }).click();
      await page.getByRole("button", { name: "确认退出所有登录" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await userPage.reload();
      await expect(userPage).toHaveURL(/\/login/);
      await signInProgrammatically(userPage, player, scenario, "/settings/security");
      await expect(userPage.getByLabel("原密码", { exact: true })).toBeVisible();
    } finally {
      await context.close();
    }
  });
});
