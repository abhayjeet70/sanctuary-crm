import { useState } from "react";
import { toast } from "sonner";
import { BedDouble } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Eyebrow } from "@/components/common";
import { useMockData } from "@/hooks/useData";
import { useGuestStay } from "@/hooks/useGuest";
import { useSession } from "@/services/session";

/** One-tap extra bed request; lands in Requests as a room-setup job. */
export function ExtraBedCard() {
  const { view, requests } = useGuestStay();
  const { session } = useSession();
  const { createRequest } = useMockData();
  const [beds, setBeds] = useState(1);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  if (!view) return null;

  const open = requests.some(
    (r) => r.description.startsWith("Extra bed") && ["pending", "assigned", "in_progress"].includes(r.status),
  );

  const send = async () => {
    setSending(true);
    const { error } = await createRequest({
      id: `q-${Date.now()}`,
      reference: `REQ-${String(Date.now()).slice(-4)}`,
      bookingId: view.booking.id,
      customerId: view.booking.customerId,
      companionId: session?.companionId,
      villaId: view.booking.villaId,
      category: "room_setup",
      description: `Extra bed × ${beds}${note.trim() ? ` — ${note.trim()}` : ""}`,
      priority: "normal",
      status: "pending",
      createdAt: new Date().toISOString(),
    });
    setSending(false);
    if (error) return;
    setNote("");
    toast.success("Extra bed requested", { description: "The team will confirm shortly." });
  };

  return (
    <section className="rounded-2xl bg-white p-6 shadow-soft ring-1 ring-ink/[0.07]" aria-labelledby="extra-bed">
      <Eyebrow className="text-gold-700">For your room</Eyebrow>
      <h2 id="extra-bed" className="mt-1 flex items-center gap-2 font-display text-2xl text-ink">
        <BedDouble className="size-5" aria-hidden /> Extra bed
      </h2>
      <p className="mt-1 text-sm text-stone-600">
        Need room for one more? Ask here and we will set it up before you need it.
      </p>
      {open ? (
        <p className="mt-4 text-sm text-ink">Your extra bed request is with the team — track it in Requests.</p>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-3">
            <Label htmlFor="extra-beds">Beds</Label>
            <select
              id="extra-beds"
              value={beds}
              onChange={(e) => setBeds(Number(e.target.value))}
              className="rounded-lg border border-stone/40 bg-sand px-3 py-2 text-sm"
            >
              {[1, 2].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <Label htmlFor="extra-bed-note" className="sr-only">Note</Label>
          <Textarea
            id="extra-bed-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Which room, and anything we should know (optional)"
            rows={2}
          />
          <Button onClick={() => void send()} disabled={sending}>
            {sending ? "Sending…" : "Request extra bed"}
          </Button>
        </div>
      )}
    </section>
  );
}
