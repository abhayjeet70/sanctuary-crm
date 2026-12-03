import { expect, test } from "vitest";
import { stayMode } from "./villaMode";

const v = {}; // default schedule: Sun–Thu by room, Fri–Sat whole
test("weekday stay is by room, any Fri/Sat night makes it whole", () => {
  expect(stayMode(v, "2026-12-07", "2026-12-10")).toBe("split"); // Mon–Thu
  expect(stayMode(v, "2026-12-10", "2026-12-12")).toBe("whole"); // Thu+Fri nights
  expect(stayMode(v, "2026-12-13", "2026-12-14")).toBe("split"); // Sun night
  expect(stayMode({ modeSchedule: ["whole", "split", "split", "split", "split", "split", "split"] }, "2026-12-13", "2026-12-14")).toBe("whole");
});
