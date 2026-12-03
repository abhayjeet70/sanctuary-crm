import { stayMode } from "@/lib/villaMode";
import { emailProblem } from "@/lib/email";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, Check, Loader2, ListPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Eyebrow, PageHeader, StatusBadge } from "@/components/common";
import { FinancialBreakdown } from "@/components/booking/FinancialBreakdown";
import { useBookings, useCustomers, useMockData, useVillas } from "@/hooks/useData";
import { bookingTotals, findConflicts } from "@/services/domain";
import { bookingSource, sourceOptions } from "@/lib/status";
import { cleanPhone, formatDate, isPhone, money, nightsBetween } from "@/lib/format";
import { GST_RATES, suggestedGstRate } from "@/lib/tax";
import { cn } from "@/lib/utils";
import type { Booking, BookingSource } from "@/types";

const NEW_GUEST = "__new__";

interface FormState {
  source: BookingSource;
  villaId: string;
  roomIds: string[];
  checkIn: string;
  checkOut: string;
  checkInTime: string;
  checkOutTime: string;
  adults: string;
  children: string;
  customerId: string;
  name: string;
  phone: string;
  email: string;
  nightlyRate: string;
  discount: string;
  taxRate: string;
  advance: string;
  specialRequests: string;
}

export default function NewBookingPage() {
  const villas = useVillas();
  const customers = useCustomers();
  const bookings = useBookings();
  const {
    createBooking,
    joinWaitlist,
    convertWaitlistEntry,
    updateBooking,
    waitlist,
    preferences,
    today,
  } = useMockData();
  const navigate = useNavigate();

  // Arriving from the waiting list: everything the guest already told us,
  // carried across rather than retyped. `waitlist` is the entry to close out
  // once the stay actually exists.
  const [params] = useSearchParams();
  const fromWaitlist = params.get("waitlist");
  const preset = <K extends string>(key: string, fallback: K) =>
    (params.get(key) as K) || fallback;

  const [form, setForm] = useState<FormState>({
    source: "phone",
    villaId: params.get("villa") || (villas[0]?.id ?? ""),
    roomIds: [],
    checkIn: params.get("from") ?? "",
    checkOut: params.get("to") ?? "",
    // Seeded from the villa's standard times, so the common case is one less
    // thing to type — and an explicit agreed time is what actually gets stored.
    checkInTime: villas[0]?.checkInTime ?? "14:00",
    checkOutTime: villas[0]?.checkOutTime ?? "11:00",
    adults: preset("adults", "2"),
    children: preset("children", "0"),
    customerId: params.get("customer") || NEW_GUEST,
    name: "",
    phone: "",
    email: "",
    nightlyRate: String(villas[0]?.baseRate ?? 0),
    discount: "0",
    taxRate: "18",
    advance: "0",
    specialRequests: "",
  });
  /**
   * Arriving from the waiting list.
   *
   * Everything the guest told us, seeded into the form once — `seeded` is what
   * keeps a refetch from overwriting an edit the desk has just made. Whatever
   * is not on the booking form itself (diet, allergies, the occasion) is
   * carried across by `convert_waitlist_entry` when the stay is written, so it
   * survives without needing a field here to hold it.
   */
  const entry = waitlist.find((row) => row.id === fromWaitlist);
  const entryPrefs = preferences.find((p) => p.waitlistId === fromWaitlist);
  const [seeded, setSeeded] = useState(false);

  useEffect(() => {
    if (seeded || !entry) return;
    setSeeded(true);
    const entryVilla = villas.find((v) => v.id === entry.villaId);
    setForm((prev) => ({
      ...prev,
      source: entry.source,
      villaId: entry.villaId ?? prev.villaId,
      roomIds: entry.roomIds ?? [],
      checkIn: entry.checkIn,
      checkOut: entry.checkOut,
      checkInTime: entry.checkInTime ?? entryVilla?.checkInTime ?? prev.checkInTime,
      checkOutTime: entry.checkOutTime ?? entryVilla?.checkOutTime ?? prev.checkOutTime,
      adults: String(entry.adults),
      children: String(entry.children),
      customerId: entry.customerId,
      nightlyRate: String(entryVilla?.baseRate ?? prev.nightlyRate),
      specialRequests: entry.note || entryPrefs?.specialRequests || prev.specialRequests,
    }));
  }, [entry, entryPrefs, seeded, villas]);

  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [waitlisting, setWaitlisting] = useState(false);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const villa = villas.find((v) => v.id === form.villaId);
  const isSplit = !!villa && stayMode(villa, form.checkIn, form.checkOut) === "split";
  const nights =
    form.checkIn && form.checkOut ? nightsBetween(form.checkIn, form.checkOut) : 0;

  /* ------------------------------------------------------------ validation */

  const errors = useMemo(() => {
    const next: Partial<Record<keyof FormState | "dates" | "conflict", string>> = {};
    if (!form.villaId) next.villaId = "Choose a villa.";
    if (isSplit && form.roomIds.length === 0)
      next.roomIds = "These dates are sold by room — pick at least one room.";
    if (!form.checkIn) next.checkIn = "A check-in date is required.";
    if (!form.checkOut) next.checkOut = "A check-out date is required.";
    if (form.checkIn && form.checkOut && form.checkOut <= form.checkIn)
      next.dates = "Check-out has to be after check-in.";

    if (form.customerId === NEW_GUEST) {
      if (!form.name.trim()) next.name = "The guest's name is required.";
      if (!isPhone(form.phone))
        next.phone = "Enter a reachable phone number.";
      const emailIssue = emailProblem(form.email, { required: false });
      if (emailIssue) next.email = emailIssue;
    }

    const rate = Number(form.nightlyRate);
    if (!Number.isFinite(rate) || rate <= 0) next.nightlyRate = "Enter a nightly rate.";

    const guests = Number(form.adults) + Number(form.children);
    if (Number(form.adults) < 1) next.adults = "At least one adult.";
    if (villa && guests > villa.capacity)
      next.adults = `${villa.name} sleeps ${villa.capacity}. That is ${guests} guests.`;

    return next;
  }, [form, isSplit, villa]);

  /* --------------------------------------------------- BR5: block conflicts */

  const conflicts = useMemo(() => {
    if (!form.villaId || !form.checkIn || !form.checkOut || form.checkOut <= form.checkIn)
      return [];
    return findConflicts(
      {
        villaId: form.villaId,
        roomIds: isSplit ? form.roomIds : [],
        checkIn: form.checkIn,
        checkOut: form.checkOut,
      },
      bookings,
    );
  }, [form.villaId, form.roomIds, form.checkIn, form.checkOut, isSplit, bookings]);

  const charges = {
    nightlyRate: Number(form.nightlyRate) || 0,
    nights,
    weekendSurcharge: 0,
    seasonalSurcharge: 0,
    extraGuestCharge: 0,
    food: 0,
    addOns: 0,
    discount: Number(form.discount) || 0,
    taxRate: (Number(form.taxRate) || 0) / 100,
  };
  const totals = bookingTotals(charges, Number(form.advance) || 0);

  const blocked = Object.keys(errors).length > 0 || conflicts.length > 0;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (blocked) {
      toast.error("The booking cannot be saved yet", {
        description:
          conflicts.length > 0
            ? "Those dates conflict with an existing hold."
            : "Some fields still need attention.",
      });
      return;
    }

    setSaving(true);
    const id = `b-${Date.now()}`;
    const isNewGuest = form.customerId === NEW_GUEST;

    const booking: Booking = {
      id,
      reference: `HOS-${String(Date.now()).slice(-4)}`,
      // Ignored when `isNewGuest`: the RPC creates the customer and uses its id.
      customerId: isNewGuest ? "" : form.customerId,
      villaId: form.villaId,
      roomIds: isSplit ? form.roomIds : [],
      bookingMode: isSplit ? "split" : "whole",
      checkIn: form.checkIn,
      checkOut: form.checkOut,
      checkInTime: form.checkInTime || undefined,
      checkOutTime: form.checkOutTime || undefined,
      adults: Number(form.adults),
      children: Number(form.children),
      source: form.source,
      status: Number(form.advance) > 0 ? "confirmed" : "pending_payment",
      paymentStatus: Number(form.advance) > 0 ? "partial" : "pending",
      charges,
      amountPaid: Number(form.advance) || 0,
      specialRequests: form.specialRequests.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    const { id: created, error } = await createBooking(
      booking,
      isNewGuest
        ? { name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim() }
        : undefined,
    );

    if (error || !created) {
      // The dates may have gone in the time it took to fill this in — the
      // exclusion constraint is the final word, and it has just spoken. The
      // waiting-list entry is deliberately left exactly as it was.
      setSaving(false);
      return;
    }

    // The agreed times travel separately: they touch no inventory and no
    // money, and the creation RPC does not carry them.
    if (form.checkInTime || form.checkOutTime) {
      updateBooking(created, {
        checkInTime: form.checkInTime || undefined,
        checkOutTime: form.checkOutTime || undefined,
      });
    }

    // Only now does the request stop being a request. Converting links the
    // entry to the stay and carries the preferences across, so the kitchen
    // reads them against the booking rather than against history.
    if (fromWaitlist) await convertWaitlistEntry(fromWaitlist, created);

    toast.success("Booking created", {
      description: `${villa?.name} · ${formatDate(form.checkIn)}`,
    });
    window.setTimeout(() => navigate(`/admin/bookings/${created}`), 400);
  };

  /**
   * The other answer to "those dates are taken".
   *
   * Reception has already typed everything a waiting-list entry needs by the
   * time the conflict appears, so this reuses the form rather than opening a
   * second one. Position in the queue is arrival order — nothing here lets
   * anyone jump it.
   */
  const addToWaitlist = async () => {
    const isNewGuest = form.customerId === NEW_GUEST;
    if (!form.checkIn || !form.checkOut || form.checkOut <= form.checkIn) {
      return toast.error("Set the dates they are waiting for first");
    }
    if (isNewGuest && form.name.trim().length < 2) {
      return toast.error("Whose name should go on the list?");
    }

    setWaitlisting(true);
    const { error } = await joinWaitlist(
      {
        customerId: isNewGuest ? "" : form.customerId,
        villaId: form.villaId || undefined,
        checkIn: form.checkIn,
        checkOut: form.checkOut,
        adults: Number(form.adults) || 1,
        children: Number(form.children) || 0,
        source: form.source,
        note: form.specialRequests.trim(),
        roomIds: isSplit ? form.roomIds : [],
        checkInTime: form.checkInTime || undefined,
        checkOutTime: form.checkOutTime || undefined,
      },
      isNewGuest
        ? { name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim() }
        : undefined,
    );
    setWaitlisting(false);

    if (error) {
      return toast.error("Could not add them to the waiting list", { description: error });
    }
    toast.success("Added to the waiting list", {
      description: `${villa?.name ?? "Any villa"} · ${formatDate(form.checkIn)}. You will be told if these dates free up.`,
    });
    navigate("/admin/frontdesk");
  };

  const showError = (key: string) => submitted && key in errors;

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <div>
        <Button asChild variant="link" size="sm" className="mb-2 -ml-2">
          <Link to="/admin/bookings">
            <ArrowLeft aria-hidden />
            All bookings
          </Link>
        </Button>
        <PageHeader
          eyebrow="Phone · WhatsApp · Goibibo · Walk-in"
          title="New booking"
          description="For stays taken anywhere other than the website. The dates are checked against existing holds before it can be saved."
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          {/* ------------------------------------------------------- source */}
          <Section title="Where did this come from?">
            <Field label="Booking source" htmlFor="source" className="sm:max-w-xs">
              <Select
                value={form.source}
                onValueChange={(value) => set("source", value as BookingSource)}
              >
                <SelectTrigger id="source" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sourceOptions.map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </Section>

          {/* ------------------------------------------------------ the stay */}
          <Section title="The stay">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Villa" htmlFor="villa" error={showError("villaId") ? errors.villaId : undefined}>
                <Select
                  value={form.villaId}
                  onValueChange={(value) => {
                    const next = villas.find((v) => v.id === value);
                    const rate = next?.baseRate ?? Number(form.nightlyRate);
                    setForm((prev) => ({
                      ...prev,
                      villaId: value,
                      roomIds: [],
                      nightlyRate: String(rate),
                      // Each villa keeps its own standard hours.
                      checkInTime: next?.checkInTime ?? prev.checkInTime,
                      checkOutTime: next?.checkOutTime ?? prev.checkOutTime,
                      // The legal rate follows the tariff, so it moves with it.
                      taxRate: String(suggestedGstRate(rate)),
                    }));
                  }}
                >
                  <SelectTrigger id="villa" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {villas.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.name} — {stayMode(v, form.checkIn, form.checkOut) === "whole" ? "whole villa" : "by room"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <div className="flex items-end">
                <div
                  className={cn(
                    "w-full rounded-lg p-3 text-sm",
                    isSplit ? "bg-status-uploaded-bg" : "bg-status-confirmed-bg",
                  )}
                >
                  <p className="font-medium text-ink">
                    {isSplit ? "Split into rooms" : "Whole villa"}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-600">
                    {isSplit
                      ? "Pick the rooms below. Other rooms stay bookable."
                      : "This booking holds all four bedrooms."}
                  </p>
                </div>
              </div>
            </div>

            {isSplit && villa && (
              <fieldset className="mt-4">
                <legend className="label-caps mb-2">Rooms</legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  {villa.rooms.map((room) => {
                    const checked = form.roomIds.includes(room.id);
                    return (
                      <label
                        key={room.id}
                        className={cn(
                          "cursor-pointer rounded-lg p-3 text-sm transition-colors",
                          checked
                            ? "bg-gold/15 ring-1 ring-gold/50"
                            : "bg-sand-200/70 hover:bg-sand-300/70",
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              const nextRooms = checked
                                ? form.roomIds.filter((r) => r !== room.id)
                                : [...form.roomIds, room.id];
                              // Price from the rooms actually taken. Leaving
                              // the whole-villa rate here billed HOS-1020
                              // 29,000 a night for two rooms worth 17,000.
                              const roomTotal = (villa?.rooms ?? [])
                                .filter((r) => nextRooms.includes(r.id))
                                .reduce((sum, r) => sum + r.baseRate, 0);
                              setForm((prev) => ({
                                ...prev,
                                roomIds: nextRooms,
                                nightlyRate: String(
                                  roomTotal > 0 ? roomTotal : villa?.baseRate ?? 0,
                                ),
                                taxRate: String(
                                  suggestedGstRate(roomTotal > 0 ? roomTotal : villa?.baseRate ?? 0),
                                ),
                              }));
                            }}
                            className="size-4 accent-[var(--color-clay)]"
                          />
                          <span className="font-medium text-ink">{room.name}</span>
                        </span>
                        <span className="mt-1 block pl-6 text-xs text-stone-600">
                          Sleeps {room.capacity} · {money(room.baseRate)}
                        </span>
                      </label>
                    );
                  })}
                </div>
                {showError("roomIds") && (
                  <p role="alert" className="mt-2 text-xs text-status-cancelled">
                    {errors.roomIds}
                  </p>
                )}
              </fieldset>
            )}

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
              <Field label="Check-in" htmlFor="check-in" error={showError("checkIn") ? errors.checkIn : undefined}>
                <Input
                  id="check-in"
                  type="date"
                  min={today}
                  value={form.checkIn}
                  onChange={(event) => set("checkIn", event.target.value)}
                />
              </Field>
              <Field label="Check-out" htmlFor="check-out" error={showError("checkOut") ? errors.checkOut : undefined}>
                <Input
                  id="check-out"
                  type="date"
                  min={form.checkIn || today}
                  value={form.checkOut}
                  onChange={(event) => set("checkOut", event.target.value)}
                />
              </Field>
              <Field label="Adults" htmlFor="adults" error={showError("adults") ? errors.adults : undefined}>
                <Input
                  id="adults"
                  type="number"
                  min={1}
                  value={form.adults}
                  onChange={(event) => set("adults", event.target.value)}
                />
              </Field>
              <Field label="Children" htmlFor="children">
                <Input
                  id="children"
                  type="number"
                  min={0}
                  value={form.children}
                  onChange={(event) => set("children", event.target.value)}
                />
              </Field>
              <Field
                label="Arrival time"
                htmlFor="check-in-time"
                hint={`${villa?.name ?? "The villa"} normally opens at ${villa?.checkInTime ?? "14:00"}`}
              >
                <Input
                  id="check-in-time"
                  type="time"
                  value={form.checkInTime}
                  onChange={(event) => set("checkInTime", event.target.value)}
                />
              </Field>
              <Field
                label="Departure time"
                htmlFor="check-out-time"
                hint={`Standard check-out is ${villa?.checkOutTime ?? "11:00"}`}
              >
                <Input
                  id="check-out-time"
                  type="time"
                  value={form.checkOutTime}
                  onChange={(event) => set("checkOutTime", event.target.value)}
                />
              </Field>
            </div>

            {submitted && errors.dates && (
              <p role="alert" className="mt-2 text-xs text-status-cancelled">
                {errors.dates}
              </p>
            )}

            {/* BR5 — a known conflict blocks the save and names the culprit. */}
            {conflicts.length > 0 && (
              <div role="alert" className="mt-4 flex gap-3 rounded-xl bg-status-cancelled-bg p-4">
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0 text-status-cancelled"
                  aria-hidden
                />
                <div className="text-sm">
                  <p className="font-medium text-ink">
                    {conflicts.length === 1 ? "That conflicts with an existing booking" : "Those dates are already held"}
                  </p>
                  <ul className="mt-2 space-y-1">
                    {conflicts.map((other) => (
                      <li key={other.id}>
                        <Link
                          to={`/admin/bookings/${other.id}`}
                          className="text-status-cancelled underline underline-offset-4"
                        >
                          {other.reference}
                        </Link>
                        <span className="text-stone-600">
                          {" "}
                          — {other.roomIds.length === 0 ? "whole villa" : "rooms"},{" "}
                          {formatDate(other.checkIn)} to {formatDate(other.checkOut)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-stone-600">
                    {isSplit
                      ? "A whole-villa hold blocks every room; a room can only be sold once."
                      : "A whole-villa booking needs all four bedrooms free."}
                  </p>
                  {/* A "no" that keeps the guest. First come, first served if
                      the stay above is ever cancelled. */}
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-3"
                    disabled={waitlisting}
                    onClick={() => void addToWaitlist()}
                  >
                    {waitlisting ? (
                      <Loader2 className="animate-spin" aria-hidden />
                    ) : (
                      <ListPlus aria-hidden />
                    )}
                    Add them to the waiting list
                  </Button>
                </div>
              </div>
            )}

            {nights > 0 && conflicts.length === 0 && form.checkOut > form.checkIn && (
              <p className="mt-4 flex items-center gap-2 text-sm text-status-confirmed">
                <Check className="size-4" aria-hidden />
                {villa?.name} is free for those {nights} {nights === 1 ? "night" : "nights"}.
              </p>
            )}
          </Section>

          {/* --------------------------------------------------------- guest */}
          <Section title="Guest">
            <Field label="Existing guest" htmlFor="customer" className="sm:max-w-sm">
              <Select value={form.customerId} onValueChange={(value) => set("customerId", value)}>
                <SelectTrigger id="customer" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NEW_GUEST}>Someone new</SelectItem>
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} — {c.phone}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {form.customerId === NEW_GUEST && (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Field label="Name" htmlFor="name" error={showError("name") ? errors.name : undefined}>
                  <Input
                    id="name"
                    value={form.name}
                    onChange={(event) => set("name", event.target.value)}
                    placeholder="Deepti Krishnan"
                  />
                </Field>
                <Field label="Phone" htmlFor="phone" error={showError("phone") ? errors.phone : undefined}>
                  <Input
                    id="phone"
                    type="tel"
                    value={form.phone}
                    onChange={(event) => set("phone", cleanPhone(event.target.value))}
                    placeholder="+91 98860 71592"
                  />
                </Field>
                <Field label="Email" htmlFor="email" error={showError("email") ? errors.email : undefined}>
                  <Input
                    id="email"
                    type="email"
                    value={form.email}
                    onChange={(event) => set("email", event.target.value)}
                    placeholder="deepti@example.com"
                  />
                </Field>
              </div>
            )}

            <Field label="Special requests" htmlFor="requests" className="mt-4">
              <Textarea
                id="requests"
                rows={3}
                value={form.specialRequests}
                onChange={(event) => set("specialRequests", event.target.value)}
                placeholder="Vegetarian kitchen. Airport transfer on arrival."
              />
            </Field>
          </Section>

          {/* --------------------------------------------------------- money */}
          <Section title="Rate & payment">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <Field
                label="Nightly rate"
                htmlFor="rate"
                error={showError("nightlyRate") ? errors.nightlyRate : undefined}
              >
                <Input
                  id="rate"
                  type="number"
                  min={0}
                  step={500}
                  value={form.nightlyRate}
                  onChange={(event) => set("nightlyRate", event.target.value)}
                />
              </Field>
              <Field label="Discount" htmlFor="discount">
                <Input
                  id="discount"
                  type="number"
                  min={0}
                  step={500}
                  value={form.discount}
                  onChange={(event) => set("discount", event.target.value)}
                />
              </Field>
              <Field label="GST" htmlFor="tax">
                <Select value={form.taxRate} onValueChange={(value) => set("taxRate", value)}>
                  <SelectTrigger id="tax" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GST_RATES.map((rate) => (
                      <SelectItem key={rate.value} value={String(rate.value)}>
                        {rate.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Advance taken" htmlFor="advance">
                <Input
                  id="advance"
                  type="number"
                  min={0}
                  step={1000}
                  value={form.advance}
                  onChange={(event) => set("advance", event.target.value)}
                />
              </Field>
            </div>
            <p className="mt-3 text-xs text-stone-600">
              {isSplit && form.roomIds.length > 0
                ? `Rate covers ${form.roomIds.length} ${form.roomIds.length === 1 ? "room" : "rooms"} at ${villa?.name}.`
                : `Rate covers the whole of ${villa?.name ?? "the villa"} — all ${villa?.bedrooms ?? 4} bedrooms.`}
            </p>
            <p className="mt-2 text-xs text-stone-600">
              GST on accommodation is 12% up to a tariff of ₹7,500 a night and 18% above
              it — {money(Number(form.nightlyRate) || 0)} suggests{" "}
              <strong>{suggestedGstRate(Number(form.nightlyRate) || 0)}%</strong>.
            </p>
            <p className="mt-2 text-xs text-stone-600">
              An advance above zero saves the booking as <strong>confirmed</strong>. Leave it
              at zero and it saves as <strong>pending payment</strong>, and the guest is sent
              instructions.
            </p>
          </Section>
        </div>

        {/* --------------------------------------------------------- summary */}
        <aside className="xl:sticky xl:top-20 xl:self-start">
          <div className="rounded-xl bg-ink p-6 text-sand shadow-lift ring-1 ring-gold/30">
            <Eyebrow className="text-gold-400">Summary</Eyebrow>
            <p className="mt-3 font-display text-2xl text-white">
              {villa?.name ?? "Choose a villa"}
            </p>
            <p className="mt-1 text-sm text-sand/70">
              {bookingSource[form.source]}
              {isSplit && form.roomIds.length > 0 && ` · ${form.roomIds.length} rooms`}
              {nights > 0 && ` · ${nights} ${nights === 1 ? "night" : "nights"}`}
            </p>

            {conflicts.length > 0 && (
              <div className="mt-4">
                <StatusBadge label="Dates unavailable" tone="cancelled" />
              </div>
            )}

            <hr className="rule-gold my-5" />
            {nights > 0 ? (
              <FinancialBreakdown charges={charges} totals={totals} tone="dark" />
            ) : (
              <p className="text-sm text-sand/60">
                Pick the dates to see the breakdown.
              </p>
            )}

            <Button type="submit" className="mt-6 w-full" disabled={saving}>
              {saving ? "Saving…" : "Create booking"}
            </Button>
            {submitted && blocked && (
              <p role="alert" className="mt-3 text-xs text-clay-200">
                Fix the highlighted fields before saving.
              </p>
            )}
          </div>
        </aside>
      </div>
    </form>
  );
}

/* --------------------------------------------------------------- fragments */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl bg-white p-6 shadow-soft ring-1 ring-ink/[0.06]">
      <h2 className="text-xl text-ink">{title}</h2>
      <hr className="rule-gold my-4" />
      {children}
    </section>
  );
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  /** Suppressed while an error is showing — two messages under one input is
   *  one message too many. */
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const errorId = htmlFor ? `${htmlFor}-error` : undefined;
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      <div aria-describedby={error ? errorId : undefined}>{children}</div>
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-status-cancelled">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-stone-600">{hint}</p>
      )}
    </div>
  );
}
