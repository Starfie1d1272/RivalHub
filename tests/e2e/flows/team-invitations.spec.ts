import { expect, signInProgrammatically, test } from "../fixtures";

test.use({ scenarioProfile: "team-invite" });

test("未入队用户可以从 /my 和 /teams 发现并处理 direct invitation", async ({
  browser,
  page,
  scenario,
}) => {
  const captain = scenario.accounts.find((account) => account.key === "player2");
  const invitee = scenario.accounts.find((account) => account.key === "player1");
  if (!captain || !invitee)
    throw new Error(`E2E scenario ${scenario.scenarioId} 缺少邀请流程账号。`);

  await signInProgrammatically(page, captain, scenario, "/my/teams");
  const inviteeContext = await browser.newContext();
  try {
    const inviteePage = await inviteeContext.newPage();
    const captainWorkspace = page.getByText("队伍资料", { exact: true });
    const teamName = scenario.invitationTeam.name;
    await expect(captainWorkspace).toBeVisible();

    const pendingInvitations = inviteePage.getByText("待处理邀请", { exact: true });
    await page.getByPlaceholder("已注册邮箱").fill(invitee.email);
    await page.getByRole("button", { name: "直接邀请", exact: true }).click();
    await expect(page.getByText(invitee.email, { exact: false })).toBeVisible();

    await page.getByRole("button", { name: "生成单次邀请链接", exact: true }).click();
    await expect(page.getByText("单次邀请链接 · 7 天有效", { exact: true })).toBeVisible();
    await expect(page.getByText(/^到期时间：/)).toBeVisible();

    // First visit follows creation: the earlier pre-invitation /my/teams load
    // proved nothing and repeated layout/hydration before the actual journey.
    await signInProgrammatically(inviteePage, invitee, scenario, "/my");
    await expect(inviteePage.getByText(/\d+ 个队伍邀请待处理/).first()).toBeVisible();
    await expect(
      inviteePage.getByRole("link", { name: "处理队伍邀请", exact: true }).first(),
    ).toHaveAttribute("href", "/my/teams");

    await inviteePage.getByRole("banner").getByRole("link", { name: "队伍", exact: true }).click();
    await expect(inviteePage).toHaveURL(/\/teams$/);
    await expect(
      inviteePage.getByRole("link", { name: "处理队伍邀请", exact: true }).first(),
    ).toHaveAttribute("href", "/my/teams");

    await inviteePage.getByRole("link", { name: "处理队伍邀请", exact: true }).first().click();
    await expect(inviteePage).toHaveURL(/\/my\/teams$/);
    await expect(pendingInvitations).toBeVisible();
    // Client navigation retains hidden route DOM; target the visible invitation link.
    await expect(inviteePage.getByRole("link", { name: teamName, exact: true })).toBeVisible();
    await inviteePage.getByRole("button", { name: "接受", exact: true }).click();
    await expect(inviteePage.getByText("队伍身份", { exact: true })).toBeVisible();
    await expect(inviteePage.getByRole("button", { name: "退出队伍", exact: true })).toBeVisible();
    for (const control of [
      "保存资料",
      "直接邀请",
      "发布招募",
      "交接队长",
      "解散队伍",
      "更换队伍图标",
    ]) {
      await expect(inviteePage.getByRole("button", { name: control, exact: true })).toHaveCount(0);
    }
    await expect(inviteePage.getByRole("textbox", { name: "队伍名称", exact: true })).toHaveCount(
      0,
    );
  } finally {
    await inviteeContext.close();
  }
});
