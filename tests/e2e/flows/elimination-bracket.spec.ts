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

    const qf1NameBox = await qf1.locator(".participant .name").first().boundingBox();
    expect(qf1NameBox).not.toBeNull();
    expect(qf1NameBox!.width).toBeGreaterThan(40);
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

    // Team logos load cleanly for teams with logoUrl; logo-less teams emit no broken <img>
    const logoImgs = viewer.locator(".participant .name > img");
    expect(await logoImgs.count()).toBeGreaterThan(0);
    const allLogosLoaded = await logoImgs.evaluateAll((imgs) =>
      imgs.every(
        (img) =>
          img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0 && img.src !== "",
      ),
    );
    expect(allLogosLoaded).toBe(true);

    // Narrow viewport scrolls inside the bracket container without blowing out page width
    await page.setViewportSize({ width: 390, height: 844 });
    const scrollMetrics = await viewer.evaluate((el) => {
      const scroller = el.parentElement;
      return {
        scrollerScrollWidth: scroller?.scrollWidth ?? 0,
        scrollerClientWidth: scroller?.clientWidth ?? 0,
        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(scrollMetrics.scrollerScrollWidth).toBeGreaterThan(scrollMetrics.scrollerClientWidth);
    expect(scrollMetrics.pageOverflow).toBeLessThanOrEqual(2);

    // ── 2. Rivals Double-Elimination regression + Cmd/Ctrl click pass-through
    await page.setViewportSize({ width: 1280, height: 800 });
    await assertPageResponse(
      await page.goto(`/${fixtures.rivals.slug}/matches?stage=main`, {
        waitUntil: "domcontentloaded",
      }),
    );

    const rivalsViewer = page.locator(".rivalhub-bracket-viewer");
    await expect(rivalsViewer).toBeVisible();
    await expect(rivalsViewer.locator("[data-match-id]").first()).toBeVisible();
    await expect(rivalsViewer).toContainText("Rivals Alpha");

    const rivalsLogosLoaded = await rivalsViewer
      .locator(".participant .name > img")
      .evaluateAll(
        (imgs) =>
          imgs.length > 0 &&
          imgs.every(
            (img) => img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0,
          ),
      );
    expect(rivalsLogosLoaded).toBe(true);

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
