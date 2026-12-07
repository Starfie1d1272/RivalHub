import { expect, test } from "../fixtures";
import { assertPageResponse } from "../helpers/page-health";
import {
  createEliminationBracketFixtures,
  removeEliminationBracketFixtures,
} from "../helpers/elimination-bracket-fixture";

test.use({ scenarioProfile: "auth" });

test("Major 单败季军赛与 Rivals 双败对阵图统一渲染、展示队标且无布局裁切", async ({
  page,
  scenario,
}) => {
  test.setTimeout(90_000);
  const owner = scenario.accounts[0]!;
  const fixtures = await createEliminationBracketFixtures(owner.userId);

  try {
    // ── 1. Major Playoff (QF 4/4 finished, SF 2/2 scheduled, Final + Consolation Final pending)
    await page.setViewportSize({ width: 1280, height: 800 });
    await assertPageResponse(
      await page.goto(`/${fixtures.major.slug}/matches?stage=playoff`, {
        waitUntil: "domcontentloaded",
      }),
    );

    const viewer = page.locator(".rivalhub-bracket-viewer");
    await expect(viewer).toBeVisible();
    await expect(viewer.locator("[data-match-id]")).toHaveCount(8);

    // Persisted QF & SF nodes are visible with unclipped team names and clickable native links
    const qf1 = viewer.locator('[data-match-id="1"]');
    await expect(qf1).toHaveAttribute("data-clickable", "true");
    await expect(qf1.locator("a.bracket-match-link")).toHaveAttribute(
      "href",
      `/${fixtures.major.slug}/matches/${fixtures.major.qf1MatchId}`,
    );
    await expect(qf1).toContainText("Major Team 01");
    await expect(qf1).toContainText("Major Team 08");

    // Verify RivalHub theme variables beat upstream defaults (not #fff / 150px)
    await expect(viewer).not.toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(qf1).toHaveCSS("width", "280px");

    const qf1NameBox = await qf1.locator(".participant .name").first().boundingBox();
    expect(qf1NameBox).not.toBeNull();
    expect(qf1NameBox!.width).toBeGreaterThan(120);
    expect(qf1NameBox!.height).toBeGreaterThan(12);

    // Final resolves from SF winners; native consolation final resolves from SF losers (not QF losers)
    const finalNode = viewer.locator('[data-match-id="7"]');
    await expect(finalNode).not.toHaveAttribute("data-clickable", "true");
    await expect(finalNode.locator("a.bracket-match-link")).toHaveCount(0);
    await expect(finalNode).toContainText("Winner of Major Team 01 vs Major Team 04");
    await expect(finalNode).toContainText("Winner of Major Team 07 vs Major Team 03");

    const thirdPlaceNode = viewer.locator('[data-match-id="8"]');
    await expect(thirdPlaceNode).not.toHaveAttribute("data-clickable", "true");
    await expect(thirdPlaceNode.locator("a.bracket-match-link")).toHaveCount(0);
    await expect(thirdPlaceNode).toContainText("Loser of Major Team 01 vs Major Team 04");
    await expect(thirdPlaceNode).toContainText("Loser of Major Team 07 vs Major Team 03");

    // Team logos load cleanly with 18px inline-block contain sizing and stay on the same row as team name & score
    const logoImgs = viewer.locator(".participant .name > img");
    const firstLogo = logoImgs.first();
    await expect(firstLogo).toBeVisible();
    await expect(firstLogo).toHaveCSS("display", "inline-block");
    await expect(firstLogo).toHaveCSS("width", "18px");
    await expect(firstLogo).toHaveCSS("height", "18px");
    await expect(firstLogo).toHaveCSS("object-fit", "contain");
    await expect
      .poll(() =>
        logoImgs.evaluateAll(
          (imgs) =>
            imgs.length > 0 &&
            imgs.every(
              (img) =>
                img instanceof HTMLImageElement &&
                img.complete &&
                img.naturalWidth > 0 &&
                img.src !== "",
            ),
        ),
      )
      .toBe(true);

    // Inline row parity: logo row (Team 01) stays single-line and matches logo-less row (Team 08) height
    const qf1LogoRowBox = await qf1.locator(".participant").nth(0).boundingBox();
    const qf1PlainRowBox = await qf1.locator(".participant").nth(1).boundingBox();
    const qf1LogoBox = await qf1.locator(".participant .name > img").first().boundingBox();
    expect(qf1LogoRowBox).not.toBeNull();
    expect(qf1PlainRowBox).not.toBeNull();
    expect(qf1LogoBox).not.toBeNull();
    expect(qf1LogoRowBox!.height).toBeLessThanOrEqual(36);
    expect(Math.abs(qf1LogoRowBox!.height - qf1PlainRowBox!.height)).toBeLessThanOrEqual(2);
    expect(
      Math.abs(
        qf1LogoBox!.y + qf1LogoBox!.height / 2 - (qf1LogoRowBox!.y + qf1LogoRowBox!.height / 2),
      ),
    ).toBeLessThanOrEqual(5);

    // Narrow viewport scrolls inside the bracket viewer or its wrapper without blowing out page width
    await page.setViewportSize({ width: 390, height: 844 });
    const scrollMetrics = await viewer.evaluate((el) => {
      const scroller = el.parentElement;
      const viewerScrolls = el.scrollWidth > el.clientWidth;
      const parentScrolls = Boolean(scroller && scroller.scrollWidth > scroller.clientWidth);
      return {
        hasInternalScroll: viewerScrolls || parentScrolls,
        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(scrollMetrics.hasInternalScroll).toBe(true);
    expect(scrollMetrics.pageOverflow).toBeLessThanOrEqual(2);

    // ── 2. Rivals Double-Elimination regression + computed style & link navigation
    await page.setViewportSize({ width: 1280, height: 800 });
    await assertPageResponse(
      await page.goto(`/${fixtures.rivals.slug}/matches?stage=main`, {
        waitUntil: "domcontentloaded",
      }),
    );

    const rivalsViewer = page.locator(".rivalhub-bracket-viewer");
    await expect(rivalsViewer).toBeVisible();
    const rivalsFirstMatch = rivalsViewer.locator("[data-match-id]").first();
    await expect(rivalsFirstMatch).toBeVisible();
    await expect(rivalsFirstMatch).toHaveCSS("width", "280px");
    await expect(rivalsViewer).toContainText("Rivals Alpha");

    await expect
      .poll(() =>
        rivalsViewer
          .locator(".participant .name > img")
          .evaluateAll(
            (imgs) =>
              imgs.length > 0 &&
              imgs.every(
                (img) => img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0,
              ),
          ),
      )
      .toBe(true);

    const firstClickableLink = rivalsViewer
      .locator('[data-match-id][data-clickable="true"] a.bracket-match-link')
      .first();
    await expect(firstClickableLink).toBeVisible();
    const expectedHref = await firstClickableLink.getAttribute("href");
    expect(expectedHref).toMatch(new RegExp(`^/${fixtures.rivals.slug}/matches/`));

    await firstClickableLink.click();
    await expect(page).toHaveURL(new RegExp(`${expectedHref}$`));
  } finally {
    await removeEliminationBracketFixtures([fixtures.major.seasonId, fixtures.rivals.seasonId]);
  }
});
