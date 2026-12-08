import { describe, expect, it } from "vitest";
import { displayRecordWeapon, displayWeaponName } from "@/lib/stats/presentation";

describe("weapon display names backed by @cs2-toolkit/game-data", () => {
  it("formats guns and standard utility in English and knives/fire in Chinese", () => {
    expect(displayWeaponName("ak47")).toBe("AK-47");
    expect(displayWeaponName("weapon_m4a1_silencer")).toBe("M4A1-S");
    expect(displayWeaponName("deserteagle")).toBe("Desert Eagle");
    expect(displayWeaponName("hkp2000")).toBe("P2000");
    expect(displayWeaponName("taser")).toBe("Zeus x27");
    expect(displayWeaponName("hegrenade")).toBe("HE Grenade");

    expect(displayWeaponName("knife")).toBe("匕首");
    expect(displayWeaponName("weapon_knife_karambit")).toBe("爪子刀");
    expect(displayWeaponName("knife_m9_bayonet")).toBe("M9 刺刀");
    expect(displayWeaponName("molotov")).toBe("燃烧瓶");
    expect(displayWeaponName("incgrenade")).toBe("燃烧弹");
  });

  it("preserves non-item event damage source labels", () => {
    expect(displayWeaponName("planted_c4")).toBe("C4");
    expect(displayWeaponName("worldspawn")).toBe("环境");
    expect(displayWeaponName("trigger_hurt")).toBe("环境");
    expect(displayWeaponName("inferno")).toBe("火焰");
    expect(displayRecordWeapon("world")).toBe("环境");
  });

  it("resolves numeric Valve itemDefinitionId strings via toolkit auto mode", () => {
    expect(displayWeaponName("7")).toBe("AK-47");
    expect(displayRecordWeapon("9")).toBe("AWP");
  });

  it("ignores Object.prototype keys in event label lookup", () => {
    expect(displayWeaponName("constructor")).toBe("Constructor");
    expect(displayRecordWeapon("constructor")).toBe("其他武器");
    expect(displayRecordWeapon("__proto__")).toBe("其他武器");
    expect(displayRecordWeapon("toString")).toBe("其他武器");
  });

  it("keeps distinct fallback contracts for general weapon display vs record events", () => {
    expect(displayWeaponName("custom_blaster")).toBe("Custom_blaster");
    expect(displayRecordWeapon("custom_blaster")).toBe("其他武器");
  });
});
