import { toast } from "sonner";
import { Eyebrow } from "@/components/common";
import { useMockData, useVillas } from "@/hooks/useData";
import { WEEKDAYS, scheduleOf } from "@/lib/villaMode";
import { cn } from "@/lib/utils";
import type { Villa } from "@/types";

/** Per villa, per weekday: sold room-by-room or as the whole villa. */
export function VillaModeSchedule() {
  const villas = useVillas();
  const { updateVilla } = useMockData();

  const toggle = (villa: Villa, day: number) => {
    const next = [...scheduleOf(villa)];
    next[day] = next[day] === "whole" ? "split" : "whole";
    updateVilla(villa.id, { modeSchedule: next });
    toast.success(`${villa.name}: ${WEEKDAYS[day]} now ${next[day] === "whole" ? "whole villa" : "by room"}`);
  };

  return (
    <section className="rounded-xl bg-white p-6 shadow-soft ring-1 ring-ink/[0.06]">
      <Eyebrow className="text-gold-700">Booking mode by day</Eyebrow>
      <p className="mt-2 text-sm text-stone-600">
        Choose, for each night of the week, whether a villa is booked room by room or only as a
        whole. A stay that includes any whole-villa night is booked as the whole villa.
      </p>
      <ul className="mt-5 space-y-5">
        {villas.map((villa) => {
          const schedule = scheduleOf(villa);
          return (
            <li key={villa.id}>
              <p className="font-medium text-ink">{villa.name}</p>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={`${villa.name} weekly booking mode`}>
                {WEEKDAYS.map((day, i) => {
                  const whole = schedule[i] === "whole";
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggle(villa, i)}
                      aria-pressed={whole}
                      aria-label={`${day}: ${whole ? "whole villa" : "by room"}. Press to switch.`}
                      className={cn(
                        "w-20 rounded-lg px-2 py-2 text-center text-xs ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay",
                        whole ? "bg-ink text-sand ring-ink" : "bg-sand text-ink ring-stone/40 hover:ring-stone",
                      )}
                    >
                      <span className="block font-medium">{day}</span>
                      <span className="block opacity-80">{whole ? "Whole villa" : "By room"}</span>
                    </button>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
