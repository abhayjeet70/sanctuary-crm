import type { Villa, VillaMode } from "@/types";

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Sun–Thu by room, Fri–Sat whole villa. */
export const DEFAULT_SCHEDULE: VillaMode[] = ["split", "split", "split", "split", "split", "whole", "whole"];

type Scheduled = Pick<Villa, "modeSchedule">;

export const scheduleOf = (v: Scheduled): VillaMode[] =>
  v.modeSchedule?.length === 7 ? v.modeSchedule : DEFAULT_SCHEDULE;

export const modeOn = (v: Scheduled, date: Date): VillaMode => scheduleOf(v)[date.getDay()];

/** A stay with any whole-villa night is sold as the whole villa. Mirrors villa_stay_mode() in SQL. */
export function stayMode(v: Scheduled, checkIn: string, checkOut: string): VillaMode {
  const day = new Date(`${checkIn}T00:00:00`);
  const end = new Date(`${checkOut}T00:00:00`);
  if (Number.isNaN(day.getTime()) || !(end > day)) return modeOn(v, Number.isNaN(day.getTime()) ? new Date() : day);
  for (; day < end; day.setDate(day.getDate() + 1)) if (modeOn(v, day) === "whole") return "whole";
  return "split";
}
