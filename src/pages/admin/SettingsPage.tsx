import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Building2, Database, Eye, EyeOff, Palette, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Eyebrow, LoadingState, PageHeader } from "@/components/common";
import { MenuManager } from "./MenuManager";
import { MealOptionsManager } from "./MealOptionsManager";
import { CancellationPolicyEditor } from "./CancellationPolicyEditor";
import { SignatureUpload } from "@/components/admin/SignatureUpload";
import { TaxManager } from "./TaxManager";
import { DepartmentManager } from "./DepartmentManager";
import { AccountSettings } from "./AccountSettings";
import { ChannelsSettings } from "./ChannelsSettings";
import { VillaModeSchedule } from "./VillaModeSchedule";
import { useDemoData, useMockData, useSettings, useVillas } from "@/hooks/useData";
import { useSession } from "@/services/session";
import { money } from "@/lib/format";
import type { PropertySettings } from "@/types";

/**
 * Everything about the property that the UI used to hardcode.
 *
 * The payment details in particular are read by the guest portal and printed on
 * every invoice — a change here reaches both immediately, which is the point.
 */
/** One active style for all of them, so none drifts. */
const TAB =
  "data-[state=active]:bg-ink data-[state=active]:text-sand data-[state=active]:shadow-soft shrink-0 rounded-lg px-3 py-1.5 text-stone-600 hover:text-ink";

export default function SettingsPage() {
  const villas = useVillas();
  const { session } = useSession();
  const settings = useSettings();
  const { updateSettings } = useMockData();

  const [draft, setDraft] = useState<PropertySettings | null>(settings);
  const [saving, setSaving] = useState(false);

  // The settings arrive after the first render, so the draft follows them —
  // but only until the user starts editing, or their typing would be undone.
  useEffect(() => {
    setDraft((current) => current ?? settings);
  }, [settings]);

  if (!settings || !draft) {
    return (
      <div className="space-y-8">
        <PageHeader eyebrow="Property configuration" title="Settings" />
        <LoadingState label="Loading settings" />
      </div>
    );
  }

  const set = <K extends keyof PropertySettings>(key: K, value: PropertySettings[K]) =>
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));

  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);

  const save = () => {
    setSaving(true);
    updateSettings(draft);
    toast.success("Settings saved", {
      description: "Guests and invoices pick this up immediately.",
    });
    window.setTimeout(() => setSaving(false), 500);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Property configuration"
        title="Settings"
        description="Payment details, invoice identity, the kitchen menu and OTA channel sync."
        actions={
          dirty && (
            <Button onClick={save} disabled={saving}>
              <Save aria-hidden />
              {saving ? "Saving…" : "Save changes"}
            </Button>
          )
        }
      />

      <Tabs defaultValue="payment">
        <TabsList className="scrollbar-none h-auto w-full justify-start gap-1 overflow-x-auto p-1.5 sm:w-fit sm:flex-wrap">
          <TabsTrigger value="payment" className={TAB}>Payment</TabsTrigger>
          <TabsTrigger value="invoice" className={TAB}>Invoice</TabsTrigger>
          <TabsTrigger value="guestinfo" className={TAB}>Guest info</TabsTrigger>
          <TabsTrigger value="cancellation" className={TAB}>Cancellation</TabsTrigger>
          <TabsTrigger value="taxes" className={TAB}>Taxes</TabsTrigger>
          <TabsTrigger value="property" className={TAB}>Property</TabsTrigger>
          <TabsTrigger value="departments" className={TAB}>Departments</TabsTrigger>
          <TabsTrigger value="menu" className={TAB}>Menu</TabsTrigger>
          <TabsTrigger value="mealchoices" className={TAB}>Guest menu choices</TabsTrigger>
          <TabsTrigger value="villas" className={TAB}>Villas</TabsTrigger>
          <TabsTrigger value="bookingmode" className={TAB}>Booking mode</TabsTrigger>
          <TabsTrigger value="channels" className={TAB}>Channels</TabsTrigger>
          <TabsTrigger value="account" className={TAB}>Account</TabsTrigger>
          <TabsTrigger value="demo" className={TAB}>
            <Database aria-hidden className="mr-1 inline size-3.5" />
            Demo Data
          </TabsTrigger>
        </TabsList>

        {/* ------------------------------------------------------- payment */}
        <TabsContent value="payment" className="space-y-6 pt-5">
          <Section
            title="Where guests pay"
            note="Shown on the guest payment page and printed on every invoice. Change it here and both follow."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                id="upi"
                label="UPI ID"
                value={draft.upiId}
                onChange={(v) => set("upiId", v)}
                placeholder="sanctuary@hdfcbank"
              />
              <Field
                id="bank"
                label="Bank"
                value={draft.bankName}
                onChange={(v) => set("bankName", v)}
                placeholder="HDFC Bank"
              />
              <Field
                id="account-name"
                label="Account name"
                value={draft.accountName}
                onChange={(v) => set("accountName", v)}
              />
              <Field
                id="account-number"
                label="Account number"
                value={draft.accountNumber}
                onChange={(v) => set("accountNumber", v)}
              />
              <Field
                id="ifsc"
                label="IFSC"
                value={draft.ifsc}
                onChange={(v) => set("ifsc", v)}
                placeholder="HDFC0001284"
              />
            </div>
            <div className="mt-4 space-y-1.5">
              <Label htmlFor="payment-note">Note to guests</Label>
              <Textarea
                id="payment-note"
                rows={2}
                value={draft.paymentNote}
                onChange={(e) => set("paymentNote", e.target.value)}
              />
            </div>

            {!draft.upiId && !draft.accountNumber && (
              <p role="alert" className="mt-4 rounded-lg bg-status-cancelled-bg p-3 text-sm text-ink">
                With neither a UPI ID nor an account number, guests are shown no way to
                pay at all.
              </p>
            )}
          </Section>
        </TabsContent>

        {/* ------------------------------------------------------- invoice */}
        <TabsContent value="invoice" className="space-y-6 pt-5">
          <Section
            title="Invoice"
            note="What appears on the document a guest receives and prints."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                id="legal-name"
                label="Legal name"
                value={draft.legalName}
                onChange={(v) => set("legalName", v)}
              />
              <Field
                id="gstin"
                label="GSTIN"
                value={draft.gstin}
                onChange={(v) => set("gstin", v)}
                placeholder="29ABCDE1234F1Z5"
              />
              <Field
                id="pan"
                label="PAN"
                value={draft.pan}
                onChange={(v) => set("pan", v)}
              />
              <Field
                id="invoice-prefix"
                label="Invoice number prefix"
                value={draft.invoicePrefix}
                onChange={(v) => set("invoicePrefix", v)}
                placeholder="HOS"
              />
              <Field
                id="state-code"
                label="GST state code"
                value={draft.stateCode}
                onChange={(v) => set("stateCode", v)}
                placeholder="29"
              />
              <Field
                id="hsn-code"
                label="SAC / HSN"
                value={draft.hsnCode}
                onChange={(v) => set("hsnCode", v)}
                placeholder="996311"
              />
              <Field
                id="signatory"
                label="Authorised signatory"
                value={draft.signatoryName}
                onChange={(v) => set("signatoryName", v)}
                placeholder="Anjali Rao"
              />
            </div>

            <SignatureUpload />

            <div className="mt-4 space-y-1.5">
              <Label htmlFor="invoice-declaration">Declaration</Label>
              <Textarea
                id="invoice-declaration"
                rows={2}
                value={draft.invoiceDeclaration}
                onChange={(e) => set("invoiceDeclaration", e.target.value)}
              />
              <p className="text-xs text-stone-600">
                Printed above the signature, as a tax invoice is expected to carry.
              </p>
            </div>

            <label className="mt-4 flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={draft.showGstinOnInvoice}
                onChange={(e) => set("showGstinOnInvoice", e.target.checked)}
                className="size-4 accent-[var(--color-clay)]"
              />
              Print the GSTIN on invoices
            </label>

            <div className="mt-4 space-y-1.5">
              <Label htmlFor="invoice-terms">Terms</Label>
              <Textarea
                id="invoice-terms"
                rows={3}
                value={draft.invoiceTerms}
                onChange={(e) => set("invoiceTerms", e.target.value)}
                placeholder="Cancellation policy, check-in conditions…"
              />
            </div>
            <div className="mt-4 space-y-1.5">
              <Label htmlFor="invoice-footer">Footer line</Label>
              <Input
                id="invoice-footer"
                value={draft.invoiceFooter}
                onChange={(e) => set("invoiceFooter", e.target.value)}
                placeholder="Thank you for staying with us."
              />
            </div>

            {draft.showGstinOnInvoice && !draft.gstin && (
              <p role="alert" className="mt-4 rounded-lg bg-status-pending-bg p-3 text-sm text-ink">
                GSTIN is set to print but is empty, so invoices will show a blank where a
                tax number should be.
              </p>
            )}
          </Section>
        </TabsContent>

        {/* ---------------------------------------------------- guest info */}
        <TabsContent value="guestinfo" className="space-y-6 pt-5">
          <Section
            title="What guests are told"
            note="Shown on the guest booking form and printed on the booking voucher and its email. One bullet per line."
          >
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {(
                [
                  ["diningMenu", "Dining & menu", 6, "BREAKFAST — …"],
                  ["addons", "Optional add-ons", 6, "High tea — ₹350 per person"],
                  ["stayTerms", "Stay terms", 5, "Maximum 8 adults per villa"],
                  ["bookingPolicy", "Booking & cancellation policy", 5, "100% advance to confirm"],
                  ["importantInfo", "Important information (on the voucher)", 4, "Carry a government ID"],
                ] as const
              ).map(([key, label, rows, placeholder]) => (
                <div key={key} className="space-y-1.5">
                  <Label htmlFor={key}>{label}</Label>
                  <Textarea
                    id={key}
                    rows={rows}
                    value={draft[key]}
                    placeholder={placeholder}
                    onChange={(e) => set(key, e.target.value)}
                  />
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field
                id="breakfast-line"
                label="Breakfast line on voucher"
                value={draft.breakfastLine}
                onChange={(v) => set("breakfastLine", v)}
                placeholder="Complimentary Breakfast"
              />
              <Field
                id="website"
                label="Website"
                value={draft.website}
                onChange={(v) => set("website", v)}
                placeholder="www.homesofsanctuary.com"
              />
              <Field
                id="instagram"
                label="Instagram"
                value={draft.instagram}
                onChange={(v) => set("instagram", v)}
                placeholder="@homesofsanctuary"
              />
            </div>
            <p className="mt-4 text-xs text-stone-600">
              Payment details are edited under the Payment tab and appear here automatically.
            </p>
          </Section>
        </TabsContent>

        {/* --------------------------------------------------- cancellation */}
        <TabsContent value="cancellation" className="space-y-6 pt-5">
          <Section
            title="Cancellation policy"
            note="The default for every villa. Guests see this when they book and before they cancel. The refund is worked out from it by the database, so the guest's warning and the amount recorded always match."
          >
            <CancellationPolicyEditor draft={draft} set={(key, value) => set(key, value as never)} />
            <p className="mt-5 text-xs text-stone-600">
              This applies to every villa. To give one villa different terms, open it under{" "}
              <Link to="/admin/villas" className="underline underline-offset-2">Villas</Link>{" "}
              and choose a custom cancellation policy there
              {villas.some((v) => v.cancellationPolicy) &&
                ` — currently custom: ${villas.filter((v) => v.cancellationPolicy).map((v) => v.name).join(", ")}`}
              .
            </p>
          </Section>
        </TabsContent>

        {/* --------------------------------------------------------- taxes */}
        <TabsContent value="taxes" className="pt-5">
          <TaxManager />
        </TabsContent>

        {/* ------------------------------------------------------ property */}
        <TabsContent value="property" className="space-y-6 pt-5">
          <Section title="The property" note="Address and contact details.">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field id="trading-name" label="Trading name" value={draft.tradingName} onChange={(v) => set("tradingName", v)} />
              <Field id="contact-email" label="Contact email" value={draft.contactEmail} onChange={(v) => set("contactEmail", v)} />
              <Field id="contact-phone" label="Contact phone" value={draft.contactPhone} onChange={(v) => set("contactPhone", v)} />
              <Field id="google-review" label="Google review link" value={draft.googleReviewUrl} onChange={(v) => set("googleReviewUrl", v)} />
              <Field id="address1" label="Address line 1" value={draft.addressLine1} onChange={(v) => set("addressLine1", v)} />
              <Field id="address2" label="Address line 2" value={draft.addressLine2} onChange={(v) => set("addressLine2", v)} />
              <Field id="city" label="City" value={draft.city} onChange={(v) => set("city", v)} />
              <Field id="state" label="State" value={draft.state} onChange={(v) => set("state", v)} />
              <Field id="postcode" label="Postcode" value={draft.postcode} onChange={(v) => set("postcode", v)} />
            </div>
          </Section>

          <Section
            title="Lost & found retention"
            note="How many days a found item is kept before it is due for a decision. Applies to items logged from now on."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {(
                [
                  ["lostFoundRetentionDays", "Ordinary items", "lf-days"],
                  ["lostFoundHighValueRetentionDays", "High-value items", "lf-high"],
                  ["lostFoundSensitiveRetentionDays", "Sensitive items (documents, medication)", "lf-sensitive"],
                ] as const
              ).map(([key, label, id]) => (
                <div key={key} className="space-y-1.5">
                  <Label htmlFor={id}>{label}</Label>
                  <Input
                    id={id}
                    type="number"
                    min={1}
                    max={3650}
                    value={draft[key]}
                    onChange={(e) => set(key, Math.min(3650, Math.max(1, Math.round(Number(e.target.value) || 1))))}
                  />
                </div>
              ))}
            </div>
          </Section>

          <Section
            title="Stay extensions"
            note="When the desk extends a stay, the guest's portal access runs to the new departure and the extra nights are due within this many days."
          >
            <div className="max-w-xs space-y-1.5">
              <Label htmlFor="ext-days">Days to pay for an extension</Label>
              <Input
                id="ext-days"
                type="number"
                min={0}
                max={60}
                value={draft.extensionPaymentDays}
                onChange={(e) => set("extensionPaymentDays", Math.min(60, Math.max(0, Math.round(Number(e.target.value) || 0))))}
              />
            </div>
          </Section>

          <section className="rounded-xl bg-white p-6 shadow-soft ring-1 ring-ink/[0.06]">
            <Eyebrow className="text-gold-700">This build</Eyebrow>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-stone-600">
              Signed in as {session?.name} · {session?.role}. Authentication, the database
              and storage are real. There is no payment gateway by design — guests pay by
              UPI or transfer and upload a receipt, which staff verify.
            </p>
            <Button asChild variant="outline" size="sm" className="mt-4">
              <Link to="/design-system">
                <Palette aria-hidden />
                Design system
              </Link>
            </Button>
          </section>
        </TabsContent>

        {/* --------------------------------------------------- departments */}
        <TabsContent value="departments" className="pt-5">
          <DepartmentManager />
        </TabsContent>

        {/* ---------------------------------------------------------- menu */}
        <TabsContent value="menu" className="pt-5">
          <MenuManager />
        </TabsContent>

        {/* ------------------------------------------------ guest menu choices */}
        <TabsContent value="mealchoices" className="pt-5">
          <MealOptionsManager />
        </TabsContent>

        {/* -------------------------------------------------------- villas */}
        <TabsContent value="villas" className="pt-5">
          <section className="rounded-xl bg-white p-6 shadow-soft ring-1 ring-ink/[0.06]">
            <Eyebrow className="text-gold-700">Villas</Eyebrow>
            <p className="mt-2 text-sm text-stone-600">
              Rooms, capacity, rates, times, amenities and Wi-Fi live on each villa.
            </p>
            <ul className="mt-4 space-y-3">
              {villas.map((villa) => (
                <li key={villa.id} className="flex flex-wrap items-center gap-4">
                  <img
                    src={villa.image}
                    alt=""
                    aria-hidden
                    className="size-12 rounded-lg object-cover ring-1 ring-gold/25"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-ink">{villa.name}</p>
                    <p className="text-xs text-stone-600">
                      {villa.mode === "whole" ? "Whole villa today" : "By room today"} ·{" "}
                      {villa.bedrooms} rooms · sleeps {villa.capacity} ·{" "}
                      {money(villa.baseRate)} base
                    </p>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <Link to={`/admin/villas/${villa.id}`}>
                      <Building2 aria-hidden />
                      Edit
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        </TabsContent>
        {/* ------------------------------------------------------- account */}
        <TabsContent value="bookingmode" className="pt-5">
          <VillaModeSchedule />
        </TabsContent>

        <TabsContent value="channels" className="pt-5">
          <ChannelsSettings />
        </TabsContent>

        <TabsContent value="account" className="pt-5">
          <AccountSettings />
        </TabsContent>

        {/* ------------------------------------------------------- demo data */}
        <TabsContent value="demo" className="pt-5">
          <DemoDataSection />
        </TabsContent>
      </Tabs>

      {dirty && (
        <div className="sticky bottom-4 flex items-center justify-between gap-4 rounded-xl bg-ink p-4 text-sand shadow-deep ring-1 ring-gold/30">
          <p className="text-sm">You have unsaved changes.</p>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="text-sand/70 hover:bg-sand/12 hover:text-sand"
              onClick={() => setDraft(settings)}
            >
              Discard
            </Button>
            <Button size="sm" onClick={save} disabled={saving}>
              <Save aria-hidden />
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl bg-white p-6 shadow-soft ring-1 ring-ink/[0.06]">
      <h2 className="text-xl text-ink">{title}</h2>
      {note && <p className="mt-1.5 text-sm text-stone-600">{note}</p>}
      <hr className="rule-gold my-4" />
      {children}
    </section>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

/** -------------------------------------------------------- demo data section */

/**
 * A simple toggle that shows or hides the seeded demo data across every screen.
 *
 * Nothing is deleted — the rows stay in Supabase. The choice is persisted in
 * localStorage so it survives a page reload. Toggling back ON restores
 * everything instantly.
 */
function DemoDataSection() {
  const { demoDataVisible, setDemoDataVisible } = useDemoData();
  const { bookings, customers, payments, invoices, foodOrders, requests, feedback, waitlist } =
    useMockData();

  // Counts of what is currently shown in each category.
  const counts = [
    { label: "Bookings",         n: bookings.length },
    { label: "Customers",        n: customers.length },
    { label: "Payments",         n: payments.length },
    { label: "Invoices",         n: invoices.length },
    { label: "Food orders",      n: foodOrders.length },
    { label: "Requests",         n: requests.length },
    { label: "Feedback entries", n: feedback.length },
    { label: "Waitlist entries", n: waitlist.length },
  ].filter((c) => c.n > 0);

  const handleToggle = () => {
    const next = !demoDataVisible;
    setDemoDataVisible(next);
    toast(next ? "Demo data shown" : "Demo data hidden", {
      description: next
        ? "Sample bookings, customers and activity are now visible across all screens."
        : "Demo records are hidden everywhere. Toggle back on to restore them.",
    });
  };

  return (
    <div className="space-y-4">
      {/* Main card with toggle */}
      <section className="rounded-xl bg-white p-6 shadow-soft ring-1 ring-ink/[0.06]">
        <div className="flex items-start justify-between gap-6">
          <div className="flex-1">
            <Eyebrow className="text-gold-700">Demo data</Eyebrow>
            <h2 className="mt-2 text-xl text-ink">Sample bookings &amp; guests</h2>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-stone-600">
              The database includes sample stays, customers, payments and activity
              so every screen has something to show out of the box. Toggle them off
              while presenting to a client, or when the property is ready for real
              bookings. Toggle them back on at any time — nothing is deleted.
            </p>
          </div>

          {/* Toggle switch */}
          <button
            id="demo-data-toggle"
            role="switch"
            aria-checked={demoDataVisible}
            onClick={handleToggle}
            className={[
              "relative mt-1 inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent",
              "transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay/50",
              demoDataVisible ? "bg-[var(--color-clay)]" : "bg-stone-300",
            ].join(" ")}
          >
            <span
              className={[
                "pointer-events-none inline-block size-5 rounded-full bg-white shadow-sm",
                "ring-0 transition-transform duration-300",
                demoDataVisible ? "translate-x-5" : "translate-x-0",
              ].join(" ")}
            />
          </button>
        </div>

        {/* Status pill */}
        <div className="mt-5 flex items-center gap-2">
          <span
            className={[
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
              "transition-colors duration-300",
              demoDataVisible
                ? "bg-[var(--color-clay)]/10 text-[var(--color-clay)]"
                : "bg-stone-100 text-stone-500",
            ].join(" ")}
          >
            {demoDataVisible ? (
              <><Eye className="size-3" aria-hidden /> Demo data ON</>
            ) : (
              <><EyeOff className="size-3" aria-hidden /> Demo data OFF</>
            )}
          </span>
          <span className="text-xs text-stone-400">
            {demoDataVisible
              ? "Sample records are visible on all screens."
              : "Sample records are hidden. Real bookings will appear normally."}
          </span>
        </div>

        <hr className="rule-gold my-5" />

        {/* Live count grid */}
        {counts.length === 0 ? (
          <p className="text-sm text-stone-500">No records currently visible.</p>
        ) : (
          <>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-stone-400">
              Currently visible ({demoDataVisible ? "demo + real" : "real only"})
            </p>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {counts.map(({ label, n }) => (
                <li
                  key={label}
                  className={[
                    "flex flex-col rounded-lg border px-3 py-2 transition-colors duration-300",
                    demoDataVisible
                      ? "border-[var(--color-clay)]/20 bg-[var(--color-clay)]/5"
                      : "border-stone-200 bg-stone-50",
                  ].join(" ")}
                >
                  <span className="text-lg font-semibold tabular-nums text-ink">{n}</span>
                  <span className="text-xs text-stone-500">{label}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* Context note */}
      <section className="rounded-xl bg-white p-6 shadow-soft ring-1 ring-ink/[0.06]">
        <Eyebrow className="text-gold-700">How it works</Eyebrow>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-stone-600">
          <li className="flex gap-2">
            <span className="mt-0.5 text-[var(--color-clay)]">•</span>
            <span>
              <strong className="text-ink">Instant &amp; reversible.</strong>{" "}
              The toggle hides rows in the app — nothing is deleted from the database.
              Switching back on restores everything in under a second.
            </span>
          </li>
          <li className="flex gap-2">
            <span className="mt-0.5 text-[var(--color-clay)]">•</span>
            <span>
              <strong className="text-ink">Persists across reloads.</strong>{" "}
              Your choice is saved in the browser and remembered the next time you open the app.
            </span>
          </li>
          <li className="flex gap-2">
            <span className="mt-0.5 text-[var(--color-clay)]">•</span>
            <span>
              <strong className="text-ink">Safe to leave off.</strong>{" "}
              Real bookings, customers and payments you create always appear, regardless of this toggle.
            </span>
          </li>
          <li className="flex gap-2">
            <span className="mt-0.5 text-[var(--color-clay)]">•</span>
            <span>
              <strong className="text-ink">Per-browser setting.</strong>{" "}
              Other staff members on different devices are not affected by your choice.
            </span>
          </li>
        </ul>
      </section>
    </div>
  );
}
