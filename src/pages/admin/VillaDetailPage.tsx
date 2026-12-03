import { WEEKDAYS, scheduleOf } from "@/lib/villaMode";
import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Eye, EyeOff, ImagePlus, Pencil, Plus, Save, Wifi, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ErrorState, Eyebrow, StatusBadge, Photo } from "@/components/common";
import { RoomDialog } from "@/components/admin/RoomDialog";
import { VillaCancellationPolicy } from "./VillaCancellationPolicy";
import { VillaWifiPanel } from "@/components/wifi/VillaWifiPanel";
import { VillaStaff } from "@/components/admin/VillaStaff";
import { useBookings, useCustomers, useMockData, useVilla } from "@/hooks/useData";
import { bookingsOnDate } from "@/services/domain";
import { ACCEPTED_PHOTO_TYPES, uploadVillaPhoto } from "@/services/supabase/receipts";
import { formatDateRange, money } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Room } from "@/types";

export default function VillaDetailPage() {
  const { id } = useParams();
  const villa = useVilla(id);
  const bookings = useBookings();
  const customers = useCustomers();
  const { updateVilla, today } = useMockData();
  const photoInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  // null = closed, "new" = adding, a Room = editing that one.
  const [roomEdit, setRoomEdit] = useState<Room | "new" | null>(null);
  const [amenity, setAmenity] = useState("");

  if (!villa) {
    return (
      <ErrorState
        title="Villa not found"
        action={
          <Button asChild variant="outline" className="mt-2">
            <Link to="/admin/villas">Back to villas</Link>
          </Button>
        }
      />
    );
  }

  const live = bookingsOnDate(bookings, villa.id, today);
  const split = villa.mode === "split";
  const fields = draft ?? {
    capacity: String(villa.capacity),
    baseRate: String(villa.baseRate),
    weekendRate: String(villa.weekendRate),
    seasonalRate: String(villa.seasonalRate),
    checkInTime: villa.checkInTime,
    checkOutTime: villa.checkOutTime,
    description: villa.description,
    wifiNetwork: villa.wifiNetwork,
    wifiPassword: villa.wifiPassword,
  };
  const set = (key: string, value: string) => setDraft({ ...fields, [key]: value });

  const save = () => {
    updateVilla(villa.id, {
      capacity: Number(fields.capacity),
      baseRate: Number(fields.baseRate),
      weekendRate: Number(fields.weekendRate),
      seasonalRate: Number(fields.seasonalRate),
      checkInTime: fields.checkInTime,
      checkOutTime: fields.checkOutTime,
      description: fields.description,
      wifiNetwork: fields.wifiNetwork,
      wifiPassword: fields.wifiPassword,
    });
    setDraft(null);
    toast.success(`${villa.name} updated`);
  };

  return (
    <div className="space-y-6">
      <Button asChild variant="link" size="sm" className="-ml-2">
        <Link to="/admin/villas">
          <ArrowLeft aria-hidden />
          All villas
        </Link>
      </Button>

      {/* ------------------------------------------------------------ header */}
      <div className="overflow-hidden rounded-xl bg-white shadow-soft ring-1 ring-ink/[0.07]">
        <div className="relative h-48 sm:h-64">
          <Photo src={villa.image} alt={villa.name} className="size-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/40 to-transparent" />

          {/* Replacing the photograph is a one-click job from the picture
              itself, rather than a URL field buried in the form below. */}
          <input
            ref={photoInput}
            id="villa-photo-replace"
            type="file"
            accept={ACCEPTED_PHOTO_TYPES.join(",")}
            className="sr-only"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file || !villa) return;
              setUploading(true);
              const { url, error } = await uploadVillaPhoto(villa.id, file);
              setUploading(false);
              event.target.value = "";
              if (error || !url) {
                toast.error("Could not upload the photograph", { description: error ?? "" });
                return;
              }
              updateVilla(villa.id, { image: url });
              toast.success("Photograph updated");
            }}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={uploading}
            onClick={() => photoInput.current?.click()}
            className="absolute top-4 right-4 bg-white/90 text-ink hover:bg-white"
          >
            <ImagePlus aria-hidden />
            {uploading ? "Uploading…" : villa.image ? "Replace photo" : "Add photo"}
          </Button>
          <div className="absolute inset-x-6 bottom-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <Eyebrow className="text-gold-400">
                {villa.bedrooms} bedrooms · sleeps {villa.capacity}
              </Eyebrow>
              <h1 className="display-caps mt-2 text-3xl text-white sm:text-4xl">
                {villa.name}
              </h1>
            </div>
            <StatusBadge
              label={split ? "Split into rooms" : "Whole villa"}
              tone={split ? "uploaded" : "confirmed"}
            />
          </div>
        </div>

        {/* --------------------------------------------------- mode toggle */}
        <div className="border-t border-gold/15 p-6">
          <Eyebrow className="text-gold-700">Operating mode</Eyebrow>
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Weekly booking mode">
            {WEEKDAYS.map((day, i) => (
              <li
                key={day}
                className={cn(
                  "w-20 rounded-lg px-2 py-2 text-center text-xs ring-1",
                  scheduleOf(villa)[i] === "whole" ? "bg-ink text-sand ring-ink" : "bg-sand text-ink ring-stone/40",
                )}
              >
                <span className="block font-medium">{day}</span>
                <span className="block opacity-80">{scheduleOf(villa)[i] === "whole" ? "Whole villa" : "By room"}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-stone-600">
            Change the days in{" "}
            <Link to="/admin/settings" className="text-clay underline">Settings → Booking mode</Link>.
            A whole-villa hold always blocks every room, so the two never overlap.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          {/* -------------------------------------------------------- rooms */}
          <section className="rounded-xl bg-white p-6 shadow-soft ring-1 ring-ink/[0.06]">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <h2 className="text-xl text-ink">Rooms</h2>
                <p className="mt-1 text-sm text-stone-600">
                  {villa.bedrooms} bedrooms ·{" "}
                  {split ? "individually bookable" : "held together as one unit"}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setRoomEdit("new")}>
                <Plus aria-hidden />
                Add room
              </Button>
            </div>
            <hr className="rule-gold my-4" />
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {villa.rooms.map((room) => {
                const holder = live.find(
                  (b) => b.roomIds.length === 0 || b.roomIds.includes(room.id),
                );
                const guest = customers.find((c) => c.id === holder?.customerId);
                return (
                  <li
                    key={room.id}
                    className={cn(
                      "rounded-xl p-4",
                      holder ? "bg-status-inhouse-bg" : "bg-sand-200/60",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-ink">{room.name}</p>
                        <p className="mt-0.5 text-xs text-stone-600">
                          Sleeps {room.capacity} · {money(room.baseRate)} / night
                        </p>
                      </div>
                      <span className="flex items-center gap-1">
                        <StatusBadge
                          label={holder ? "Occupied" : "Available"}
                          tone={holder ? "inhouse" : "confirmed"}
                        />
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Edit ${room.name}`}
                          onClick={() => setRoomEdit(room)}
                        >
                          <Pencil aria-hidden />
                        </Button>
                      </span>
                    </div>
                    {holder && (
                      <p className="mt-3 border-t border-status-inhouse/20 pt-3 text-sm">
                        <Link
                          to={`/admin/bookings/${holder.id}`}
                          className="font-medium text-ink underline-offset-4 hover:underline"
                        >
                          {guest?.name}
                        </Link>
                        <span className="block text-xs text-stone-600">
                          {holder.roomIds.length === 0 ? "Whole-villa booking" : "Room booking"} ·{" "}
                          {formatDateRange(holder.checkIn, holder.checkOut)}
                        </span>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {/* ------------------------------------------------------ details */}
          <section className="rounded-xl bg-white p-6 shadow-soft ring-1 ring-ink/[0.06]">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-xl text-ink">Villa details</h2>
              {draft && (
                <Button size="sm" onClick={save}>
                  <Save aria-hidden />
                  Save changes
                </Button>
              )}
            </div>
            <hr className="rule-gold my-4" />

            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  rows={4}
                  value={fields.description}
                  onChange={(event) => set("description", event.target.value)}
                />
              </div>

              <div className="space-y-1.5 sm:max-w-40">
                <Label htmlFor="capacity">Sleeps (whole villa)</Label>
                <Input
                  id="capacity"
                  type="number"
                  min={1}
                  max={40}
                  value={fields.capacity}
                  onChange={(event) => set("capacity", event.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <RateField id="baseRate" label="Base rate" value={fields.baseRate} onChange={set} />
                <RateField id="weekendRate" label="Weekend rate" value={fields.weekendRate} onChange={set} />
                <RateField id="seasonalRate" label="Seasonal rate" value={fields.seasonalRate} onChange={set} />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="checkInTime">Check-in time</Label>
                  <Input
                    id="checkInTime"
                    type="time"
                    value={fields.checkInTime}
                    onChange={(event) => set("checkInTime", event.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="checkOutTime">Check-out time</Label>
                  <Input
                    id="checkOutTime"
                    type="time"
                    value={fields.checkOutTime}
                    onChange={(event) => set("checkOutTime", event.target.value)}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* ---------------------------------------------------- amenities */}
          <section className="rounded-xl bg-white p-6 shadow-soft ring-1 ring-ink/[0.06]">
            <h2 className="text-xl text-ink">Amenities</h2>
            <p className="mt-1 text-sm text-stone-600">
              Shown to guests in the portal, on this villa only.
            </p>
            <hr className="rule-gold my-4" />
            <ul className="flex flex-wrap gap-2">
              {villa.amenities.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-1 rounded-full bg-sand-200 py-1.5 pr-1.5 pl-3 text-sm text-ink"
                >
                  {item}
                  <button
                    type="button"
                    aria-label={`Remove ${item}`}
                    onClick={() =>
                      updateVilla(villa.id, {
                        amenities: villa.amenities.filter((a) => a !== item),
                      })
                    }
                    className="rounded-full p-0.5 text-stone hover:bg-white hover:text-ink"
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>

            <form
              className="mt-4 flex max-w-sm gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const value = amenity.trim();
                if (!value) return;
                if (villa.amenities.includes(value)) {
                  setAmenity("");
                  return toast.error(`${value} is already listed`);
                }
                updateVilla(villa.id, { amenities: [...villa.amenities, value] });
                setAmenity("");
              }}
            >
              <Input
                aria-label="New amenity"
                value={amenity}
                onChange={(event) => setAmenity(event.target.value)}
                placeholder="Plunge pool"
              />
              <Button type="submit" variant="outline">
                <Plus aria-hidden />
                Add
              </Button>
            </form>
          </section>

          <VillaStaff villa={villa} />

          <VillaWifiPanel villa={villa} />

          <VillaCancellationPolicy villa={villa} />
        </div>

        {/* --------------------------------------------------------- aside */}
        <aside className="space-y-6 xl:sticky xl:top-20 xl:self-start">
          <section className="rounded-xl bg-ink p-6 text-sand shadow-lift ring-1 ring-gold/30">
            <div className="flex items-center gap-2">
              <Wifi className="size-4 text-gold-400" aria-hidden />
              <Eyebrow className="text-gold-400">Wi-Fi</Eyebrow>
            </div>
            <div className="mt-4 space-y-1.5">
              <Label htmlFor="wifiNetwork" className="text-sand/60">
                Network
              </Label>
              <Input
                id="wifiNetwork"
                value={fields.wifiNetwork}
                onChange={(event) => set("wifiNetwork", event.target.value)}
                className="border-0 bg-sand/10 text-sand"
              />
            </div>
            <div className="mt-3 space-y-1.5">
              <Label htmlFor="wifiPassword" className="text-sand/60">
                Password
              </Label>
              <div className="relative">
                <Input
                  id="wifiPassword"
                  type={showPassword ? "text" : "password"}
                  value={fields.wifiPassword}
                  onChange={(event) => set("wifiPassword", event.target.value)}
                  className="border-0 bg-sand/10 pr-10 font-mono text-sand"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-sand/60 hover:text-sand"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" aria-hidden />
                  ) : (
                    <Eye className="size-4" aria-hidden />
                  )}
                </button>
              </div>
            </div>
            <p className="mt-3 text-xs text-sand/55">
              Shown to guests on their portal, on a card designed for reading aloud.
            </p>
          </section>

          <section className="rounded-xl bg-white p-6 shadow-soft ring-1 ring-ink/[0.06]">
            <Eyebrow className="text-gold-700">Gallery</Eyebrow>
            <ul className="mt-3 grid grid-cols-3 gap-2">
              {villa.gallery.map((src, index) => (
                <li key={`${src}-${index}`}>
                  <Photo
                    src={src}
                    alt={`${villa.name}, view ${index + 1}`}
                    loading="lazy"
                    className="h-16 w-full rounded-lg object-cover ring-1 ring-gold/20"
                  />
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>


      {roomEdit && (
        <RoomDialog
          villaId={villa.id}
          room={roomEdit === "new" ? null : roomEdit}
          occupied={
            roomEdit !== "new" &&
            live.some((b) => b.roomIds.length === 0 || b.roomIds.includes(roomEdit.id))
          }
          onClose={() => setRoomEdit(null)}
        />
      )}
    </div>
  );
}

function RateField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (key: string, value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        min={0}
        step={500}
        value={value}
        onChange={(event) => onChange(id, event.target.value)}
      />
    </div>
  );
}
