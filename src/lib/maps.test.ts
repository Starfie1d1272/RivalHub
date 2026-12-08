import { describe, expect, it } from "vitest";
import { buildPerfectRoomGuide } from "@/lib/admin/matches/operator-workflow";
import { CS2_MAP_CATALOG } from "@/lib/config/cs2-maps";
import { mapLabel, mapZhLabel } from "@/lib/maps";

describe("map display labels backed by @cs2-toolkit/game-data", () => {
  it("resolves official English and Chinese map names from game-data", () => {
    expect(mapLabel("de_mirage")).toBe("Mirage");
    expect(mapLabel("de_dust2")).toBe("Dust II");
    expect(mapLabel("de_ancient_night")).toBe("Ancient (Night)");
    expect(mapZhLabel("de_mirage")).toBe("荒漠迷城");
    expect(mapZhLabel("de_dust2")).toBe("炙热沙城 II");
    expect(mapZhLabel("de_ancient_night")).toBe("远古雨迹");
  });

  it("derives all CS2_MAP_CATALOG labels from official game-data names", () => {
    expect(CS2_MAP_CATALOG).toHaveLength(10);
    for (const entry of CS2_MAP_CATALOG) {
      expect(entry.label).toBe(mapLabel(entry.key));
      expect(entry.label).not.toMatch(/^de_/);
      expect(mapZhLabel(entry.key)).toBeTruthy();
    }
    expect(CS2_MAP_CATALOG.find((entry) => entry.key === "de_dust2")?.label).toBe("Dust II");
    expect(CS2_MAP_CATALOG.find((entry) => entry.key === "de_mirage")?.label).toBe("Mirage");
  });

  it("handles unknown and empty map names with optional strict fallback", () => {
    expect(mapLabel("de_custom_arena")).toBe("Custom_arena");
    expect(mapLabel("de_custom_arena", { fallback: "地图" })).toBe("地图");
    expect(mapLabel("", { fallback: "地图" })).toBe("地图");
    expect(mapZhLabel("de_custom_arena")).toBeNull();
  });

  it("formats Perfect room map options with official Chinese name + map id", () => {
    const dust2Guide = buildPerfectRoomGuide({
      seasonName: "S1",
      roundLabel: "R1",
      description: null,
      teamAName: "A",
      teamBName: "B",
      map: { order: 1, name: "de_dust2", startSide: "ct" },
    });
    expect(dust2Guide.mapName).toBe("Dust II");
    expect(dust2Guide.fields.mapMode.value).toBe("炙热沙城 II de_dust2");

    const customGuide = buildPerfectRoomGuide({
      seasonName: "S1",
      roundLabel: "R1",
      description: null,
      teamAName: "A",
      teamBName: "B",
      map: { order: 2, name: "de_custom_arena", startSide: "t" },
    });
    expect(customGuide.fields.mapMode.value).toBe("Custom_arena");
  });
});
