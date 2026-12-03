/** Domain types for the Homes of Sanctuary CRM.
 *  These mirror the shape the Supabase tables will take in Phase 2, so the
 *  UI never has to change when the mock services are swapped for queries. */

export type ID = string;
/** ISO date, `YYYY-MM-DD`. */
export type ISODate = string;
/** ISO timestamp. */
export type ISODateTime = string;

/* ---------------------------------------------------------------- inventory */

export type VillaMode = "whole" | "split";
export type VillaStatus = "active" | "maintenance" | "inactive";
export type RoomStatus = "available" | "occupied" | "blocked" | "cleaning";

export interface Room {
  id: ID;
  villaId: ID;
  name: string;
  capacity: number;
  /** What the room is right now: a stay beats a cleaning flag beats a block. */
  status: RoomStatus;
  /** The flag housekeeping set, which a stay can sit on top of. */
  operational?: RoomStatus;
  baseRate: number;
  /** Photos guests see when choosing rooms. Managed in Admin → Media. */
  gallery?: string[];
  description?: string;
}

export interface Villa {
  id: ID;
  name: string;
  slug: string;
  description: string;
  image: string;
  gallery: string[];
  bedrooms: number;
  capacity: number;
  /** Today's selling mode, derived from `modeSchedule`. */
  mode: VillaMode;
  /** Mode per weekday, index 0 = Sunday. */
  modeSchedule?: VillaMode[];
  status: VillaStatus;
  baseRate: number;
  weekendRate: number;
  seasonalRate: number;
  checkInTime: string;
  checkOutTime: string;
  amenities: string[];
  wifiNetwork: string;
  wifiPassword: string;
  /** Guest Wi-Fi. `wifiNetwork` is the SSID guests are shown. */
  wifiEnabled?: boolean;
  captivePortalEnabled?: boolean;
  /** What the Wi-Fi controller calls this network. Empty until hardware is connected. */
  wifiNetworkId?: string;
  wifiConfigurationNotes?: string;
  /** VLAN the guest network is tagged with, and access points installed. */
  wifiVlanId?: number;
  wifiApCount?: number;
  /** Overrides the property-wide policy for this villa. Null means "same as all". */
  cancellationPolicy?: CancellationPolicy | null;
  rooms: Room[];
}

export interface CancellationPolicy {
  free: boolean;
  freeDays: number;
  tiers: CancellationTier[];
  note: string;
}

/* ---------------------------------------------------------------- customers */

export type GuestType = "new" | "returning" | "vip" | "corporate";

/** The photo IDs an Indian property is given at check-in. */
export type GovtIdType = "aadhaar" | "passport" | "driving_licence" | "voter_id" | "pan" | "other";

export interface Customer {
  id: ID;
  name: string;
  phone: string;
  email: string;
  city: string;
  /** Country of origin. Decides the foreign-national paperwork a property
   *  files, so it is asked for rather than assumed. */
  country: string;
  /** Decides CGST + SGST against IGST on the invoice. */
  state?: string;
  guestType: GuestType;
  /** Photo ID taken at check-in. `idImagePath` is a path in the private
   *  `guest-ids` bucket, never a URL — it needs signing to be shown. */
  idType?: GovtIdType;
  idNumber?: string;
  idImagePath?: string;
  preferences: string[];
  notes?: string;
  createdAt: ISODateTime;
}

/* ----------------------------------------------------------------- bookings */

export type BookingStatus =
  | "inquiry"
  | "pending_payment"
  | "payment_uploaded"
  | "payment_approved"
  | "confirmed"
  | "checked_in"
  | "in_house"
  | "checked_out"
  | "completed"
  | "cancelled"
  | "rejected"
  | "no_show";

export type PaymentStatus =
  | "pending"
  | "uploaded"
  | "approved"
  | "rejected"
  | "refunded"
  | "partial"
  | "paid";

export type BookingSource =
  | "website"
  | "phone"
  | "whatsapp"
  | "goibibo"
  | "walk_in"
  | "referral"
  | "other";

/** Every money line a booking can carry. Never collapse this into one
 *  "amount" field — the breakdown is shown across admin and guest views. */
export interface BookingCharges {
  nightlyRate: number;
  nights: number;
  weekendSurcharge: number;
  seasonalSurcharge: number;
  extraGuestCharge: number;
  food: number;
  addOns: number;
  discount: number;
  taxRate: number;
}

export interface Booking {
  id: ID;
  reference: string;
  customerId: ID;
  villaId: ID;
  /** Empty for a whole-villa booking; one or more room ids in split mode. */
  roomIds: ID[];
  bookingMode: VillaMode;
  checkIn: ISODate;
  checkOut: ISODate;
  /** Agreed arrival time, `HH:MM`. Undefined means the villa's standard time —
   *  which is different from "nobody asked", and is why it is not defaulted. */
  checkInTime?: string;
  /** Agreed departure time, `HH:MM`. Undefined means the villa's standard. */
  checkOutTime?: string;
  adults: number;
  children: number;
  source: BookingSource;
  /** Set when the stay came from a channel manager: "Booking.com", "Goibibo"… */
  channel?: string;
  /** The OTA's own reservation code, for matching against its extranet. */
  externalRef?: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  charges: BookingCharges;
  amountPaid: number;
  specialRequests?: string;
  internalNotes?: string;
  /** Set when the desk extends the stay: the extra balance is due by then. */
  extensionDueAt?: ISODateTime;
  createdAt: ISODateTime;
}

/* ---------------------------------------------------------------- waitlist */

export type WaitlistStatus = "waiting" | "offered" | "converted" | "expired" | "cancelled";

/**
 * Someone who wanted dates that were already sold.
 *
 * There is no `position` field on purpose. Position is `created_at` order,
 * derived on read — a stored number has to be rewritten for every row behind
 * one that leaves, and a renumbering that half-runs is a queue nobody trusts.
 */
export interface WaitlistEntry {
  id: ID;
  customerId: ID;
  /** Undefined means any villa — they want the dates more than the house. */
  villaId?: ID;
  checkIn: ISODate;
  checkOut: ISODate;
  adults: number;
  children: number;
  source: BookingSource;
  note: string;
  status: WaitlistStatus;
  /** When the desk offered them the freed dates. */
  offeredAt?: ISODateTime;
  /** The stay it became, once it became one. */
  bookingId?: ID;
  /** Arrival they asked for. Undefined means the villa's standard hours —
   *  the same rule bookings follow. */
  checkInTime?: string;
  checkOutTime?: string;
  /** Rooms wanted in a split villa. A preference, not a hold. */
  roomIds: ID[];
  createdAt: ISODateTime;
}

/* ------------------------------------------------------------- companions */

export type CompanionRelationship = "family" | "friend" | "colleague" | "child" | "other";

/**
 * Somebody staying on another person's booking.
 *
 * Booking-scoped, never a customer: they carry no financial identity and are
 * never counted in a guest's spend. See the booking_companions migration.
 */
export interface BookingCompanion {
  id: ID;
  bookingId: ID;
  fullName: string;
  phone: string;
  email: string;
  relationship: CompanionRelationship;
  isChild: boolean;
  /** What they type to sign in: HOS-G + five characters. */
  guestCode: string;
  profileId?: ID;
  revokedAt?: ISODateTime;
  createdAt: ISODateTime;
}

/** Access is derived, never stored: revoked is a fact, expired is a clock. */
export type CompanionAccess = "active" | "revoked" | "expired";

/** What the add RPC hands back — the only moment the password is readable. */
export interface CompanionCredentials {
  companionId: ID;
  guestCode: string;
  temporaryPassword: string;
}

/* ----------------------------------------------------------- lost & found */

export type LostItemCategory =
  | "electronics" | "jewellery" | "watch" | "clothing" | "bag" | "documents"
  | "medication" | "cash" | "toiletries" | "books" | "toys" | "accessories" | "other";

export type LostItemSensitivity = "normal" | "high_value" | "sensitive";

export type LostItemLocation =
  | "villa" | "room" | "common_area" | "restaurant" | "kitchen" | "pool"
  | "garden" | "front_desk" | "parking" | "other";

/** The state machine lives in the database (`lost_item_transition_allowed`);
 *  this is only its vocabulary. */
export type LostItemStatus =
  | "found" | "under_review" | "guest_identified" | "guest_contacted"
  | "claim_pending" | "claim_verified" | "claim_rejected"
  | "return_method_selected" | "return_arranged" | "ready_for_pickup"
  | "in_transit" | "returned" | "unclaimed" | "disposed" | "closed";

export type LostItemDisposition =
  | "returned" | "donated" | "disposed" | "transferred" | "handed_to_authorities" | "other";

export type CourierStatus =
  | "quote_required" | "awaiting_payment" | "ready_to_ship" | "pickup_scheduled"
  | "picked_up" | "in_transit" | "out_for_delivery" | "delivered"
  | "delivery_failed" | "returned_to_property";

/** A found item, as staff see it. Guests never receive this shape. */
export interface LostItem {
  id: ID;
  reference: string;
  title: string;
  category: LostItemCategory;
  sensitivity: LostItemSensitivity;
  description: string;
  brand: string;
  colour: string;
  /** The detail a real owner could describe. Never shown to a claimant. */
  distinguishing: string;
  quantity: number;
  photoPaths: string[];
  location: LostItemLocation;
  villaId?: ID;
  roomId?: ID;
  locationNote: string;
  foundAt: ISODateTime;
  foundByName: string;
  departmentId?: ID;
  bookingId?: ID;
  customerId?: ID;
  companionId?: ID;
  storageLocation: string;
  storageRef: string;
  secured: boolean;
  status: LostItemStatus;
  retentionUntil?: ISODate;
  disposition?: LostItemDisposition;
  dispositionNote: string;
  closedAt?: ISODateTime;
  createdBy?: ID;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface LostItemClaim {
  id: ID;
  itemId: ID;
  customerId?: ID;
  companionId?: ID;
  statement: string;
  status: "pending" | "verified" | "rejected";
  verifiedBy?: ID;
  verifiedAt?: ISODateTime;
  rejectionNote: string;
  createdAt: ISODateTime;
}

export interface LostItemReturn {
  id: ID;
  itemId: ID;
  method: "pickup" | "courier";
  pickupAt?: ISODateTime;
  collectedBy: string;
  idChecked: boolean;
  releasedAt?: ISODateTime;
  recipientName: string;
  recipientPhone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  deliveryNotes: string;
  courierProvider: string;
  trackingNumber: string;
  shippingCost?: number;
  paidBy?: "guest" | "property";
  paymentStatus: "pending" | "paid" | "waived";
  paymentReference: string;
  shippingStatus?: CourierStatus;
  pickupDate?: ISODate;
  expectedDelivery?: ISODate;
  deliveredAt?: ISODateTime;
}

/** A guest's own window onto their case — the `guest_lost_items` view.
 *  No storage, no finder, no distinguishing detail: those columns do not
 *  exist in the view, so they cannot leak through it. */
export interface GuestLostItem {
  id: ID;
  reference: string;
  title: string;
  category: LostItemCategory;
  description: string;
  brand: string;
  colour: string;
  photoPaths: string[];
  location: LostItemLocation;
  villaId?: ID;
  roomId?: ID;
  foundAt: ISODateTime;
  status: LostItemStatus;
  bookingId?: ID;
  companionId?: ID;
  claimStatus?: "pending" | "verified" | "rejected";
  claimNote?: string;
  returnMethod?: "pickup" | "courier";
  courierProvider?: string;
  trackingNumber?: string;
  shippingStatus?: CourierStatus;
  shippingCost?: number;
  paidBy?: "guest" | "property";
  shippingPaymentStatus?: "pending" | "paid" | "waived";
  expectedDelivery?: ISODate;
  deliveredAt?: ISODateTime;
  pickupAt?: ISODateTime;
  recipientName?: string;
  deliveryCity?: string;
  /** False for the holder looking at a companion's item: they may see it,
   *  but the companion is the one who answers for it. */
  isMineToAnswer: boolean;
  updatedAt: ISODateTime;
}

export interface LostReport {
  id: ID;
  reference: string;
  customerId?: ID;
  companionId?: ID;
  bookingId?: ID;
  title: string;
  category: LostItemCategory;
  description: string;
  colour: string;
  brand: string;
  locationNote: string;
  lostAt?: ISODateTime;
  photoPath?: string;
  contactPref: "portal" | "phone" | "whatsapp" | "email";
  status: "open" | "matched" | "closed";
  matchedItemId?: ID;
  createdAt: ISODateTime;
}

/* ------------------------------------------------------------ preferences */

export type DietaryPreference =
  | "none"
  | "vegetarian"
  | "jain"
  | "vegan"
  | "eggetarian"
  | "non_vegetarian";

/**
 * What the guest told us when they asked.
 *
 * Belongs to exactly one of a booking or a waitlist entry, and carries its own
 * stay context so the kitchen can read it without being handed the bookings
 * table — see the stay_preferences migration for why that matters.
 */
export interface StayPreferences {
  id: ID;
  bookingId?: ID;
  waitlistId?: ID;
  villaId?: ID;
  guestName: string;
  guestPhone: string;
  checkIn?: ISODate;
  checkOut?: ISODate;
  dietary: DietaryPreference;
  /** breakfast · lunch · dinner · snacks */
  meals: string[];
  /** indian · north_indian · south_indian · continental · asian · kids */
  cuisines: string[];
  allergies: string;
  dietaryNotes: string;
  foodNotes: string;
  /** late_arrival · early_departure · birthday · anniversary · children ·
   *  accessibility · other */
  occasions: string[];
  specialRequests: string;
  /** Dishes picked from the property's menu, by course: `{ breakfast: ["Upma"] }`. */
  mealChoices: Record<string, string[]>;
  createdAt: ISODateTime;
}

/** A course the property offers guests to choose from. */
export interface MealCategory {
  id: ID;
  slug: string;
  label: string;
  /** Most a guest may pick from it. Null means any number. */
  maxChoices: number | null;
  sortOrder: number;
  active: boolean;
}

export interface MealOption {
  id: ID;
  categoryId: ID;
  name: string;
  description: string;
  sortOrder: number;
  active: boolean;
}

/** What the forms send. The RPC lands each field in its own column. */
export type StayPreferencesDraft = Pick<
  StayPreferences,
  | "dietary"
  | "meals"
  | "cuisines"
  | "allergies"
  | "dietaryNotes"
  | "foodNotes"
  | "occasions"
  | "specialRequests"
  | "mealChoices"
>;

/* ----------------------------------------------------------------- payments */

export type PaymentMethod = "upi" | "bank_transfer" | "card" | "cash";

export type PaymentRejectionReason =
  | "wrong_amount"
  | "unreadable_receipt"
  | "duplicate_receipt"
  | "wrong_bank_account"
  | "invalid_transaction"
  | "other";

export interface Payment {
  id: ID;
  bookingId: ID;
  amount: number;
  method: PaymentMethod;
  reference: string;
  receiptImage?: string;
  status: Exclude<PaymentStatus, "partial" | "paid">;
  rejectionReason?: PaymentRejectionReason;
  rejectionNote?: string;
  verifiedBy?: string;
  verifiedAt?: ISODateTime;
  createdAt: ISODateTime;
}

/* ----------------------------------------------------------------- invoices */

export interface InvoiceLine {
  label: string;
  detail?: string;
  amount: number;
}

export interface Invoice {
  id: ID;
  number: string;
  bookingId: ID;
  issuedAt: ISODate;
  lines: InvoiceLine[];
  taxRate: number;
  status: "draft" | "issued" | "paid" | "void";
}

/* --------------------------------------------------------------------- food */

export type MenuCategory =
  | "breakfast"
  | "south_indian"
  | "continental"
  | "lunch"
  | "dinner"
  | "snacks"
  | "beverages";

export interface MenuItem {
  id: ID;
  /** Null means the dish is served at every villa. */
  villaId?: ID;
  sortOrder?: number;
  name: string;
  description: string;
  price: number;
  image: string;
  category: MenuCategory;
  isVeg: boolean;
  available: boolean;
}

export type FoodOrderStatus =
  | "placed"
  | "confirmation_pending"
  | "confirmed"
  | "cooking"
  | "ready"
  | "served"
  | "billed"
  | "cancelled";

export interface FoodOrderLine {
  menuItemId: ID;
  name: string;
  price: number;
  quantity: number;
}

export interface FoodOrder {
  id: ID;
  reference: string;
  bookingId: ID;
  customerId: ID;
  villaId: ID;
  roomId?: ID;
  lines: FoodOrderLine[];
  status: FoodOrderStatus;
  notes?: string;
  placedAt: ISODateTime;
  /** Who ordered, when it was not the booking holder. Billing stays with the
   *  booking either way (BR12). */
  companionId?: ID;
}

/* ----------------------------------------------------------------- requests */

export type RequestCategory =
  | "housekeeping"
  | "extra_towels"
  | "food"
  | "maintenance"
  | "transport"
  | "wifi"
  | "room_setup"
  | "other";

export type RequestStatus =
  | "pending"
  | "assigned"
  | "in_progress"
  | "completed"
  | "rejected";

export type RequestPriority = "low" | "normal" | "high" | "urgent";
export type Team = "housekeeping" | "kitchen" | "maintenance" | "manager";

export interface GuestRequest {
  id: ID;
  reference: string;
  bookingId: ID;
  customerId: ID;
  villaId: ID;
  category: RequestCategory;
  description: string;
  priority: RequestPriority;
  status: RequestStatus;
  departmentId?: ID;
  assignedTo?: Team;
  /** The person on the hook, where the department is only the team. */
  assignedUser?: ID;
  /** The roster entry doing the job — set even for staff with no login. */
  assignedEmployee?: ID;
  /** True when auto-assign chose them, so the desk can tell it from a decision. */
  autoAssigned?: boolean;
  acknowledgedAt?: ISODateTime;
  resolvedAt?: ISODateTime;
  /** What was actually done — sent to the guest when it is closed. */
  resolutionNote?: string;
  /** Who asked, when it was not the booking holder. */
  companionId?: ID;
  /** "Whole villa" or the rooms the stay holds — copied on when it was raised. */
  location?: string;
  createdAt: ISODateTime;
}

/* ----------------------------------------------------------------- feedback */

export interface Feedback {
  id: ID;
  bookingId: ID;
  customerId: ID;
  villaId: ID;
  rating: number;
  comment: string;
  reviewed: boolean;
  reply?: string;
  /** Who left it, when it was not the booking holder. */
  companionId?: ID;
  createdAt: ISODateTime;
}

/* ----------------------------------------------------------------- activity */

export type ActivityKind =
  | "booking"
  | "channel"
  | "waitlist"
  | "lost_found"
  | "wifi"
  | "payment"
  | "food"
  | "request"
  | "feedback"
  | "note"
  | "invoice";

export interface ActivityEvent {
  id: ID;
  entityId: ID;
  kind: ActivityKind;
  title: string;
  detail?: string;
  actor: string;
  at: ISODateTime;
}

/* -------------------------------------------------------------------- misc */

/** `manager` runs the property; `admin` is the owner and also holds the
 *  configuration. RLS enforces the difference — see is_owner(). */
export type Role = "admin" | "manager" | "staff" | "guest";

export interface MockSession {
  role: Role;
  /** Set for the guest role — the customer record they are signed in as. */
  customerId?: ID;
  /** Set for staff — which queue they see, and what they may do. */
  departmentId?: ID;
  permissions?: PermissionKey[];
  /** Legacy, from before departments were rows. */
  team?: Team;
  name: string;
  /** The sign-in address, used to re-authenticate before a password change. */
  email?: string;
  /** Set when this is a companion on somebody else's booking rather than the
   *  booking holder. A companion has no customerId at all — that absence is
   *  what keeps every guest policy from matching them. */
  companionId?: ID;
  /** The one booking a companion may act on. */
  companionBookingId?: ID;
}

/** Everything about the property that used to be hardcoded in the UI. */
export interface PropertySettings {
  legalName: string;
  tradingName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
  contactEmail: string;
  contactPhone: string;
  gstin: string;
  pan: string;

  upiId: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  ifsc: string;
  paymentNote: string;

  invoicePrefix: string;
  invoiceFooter: string;
  invoiceTerms: string;
  showGstinOnInvoice: boolean;

  /** GST state code of the place of supply. 29 is Karnataka. */
  stateCode: string;
  /** SAC for the service billed. 996311 is lodging. */
  hsnCode: string;
  invoiceDeclaration: string;
  signatoryName: string;
  /** Path of the signature image in the invoice-signature bucket. Empty: none. */
  signaturePath: string;

  /** What guests are told before booking and on their voucher. Multi-line
   *  fields hold one bullet per line. */
  diningMenu: string;
  addons: string;
  stayTerms: string;
  bookingPolicy: string;
  petPolicy: string;
  importantInfo: string;
  breakfastLine: string;
  website: string;
  instagram: string;

  /** Free cancellation until `cancellationFreeDays` before check-in, when on.
   *  After that — or from the start, when off — the tiers apply. */
  cancellationFree: boolean;
  cancellationFreeDays: number;
  cancellationTiers: CancellationTier[];
  cancellationNote: string;

  /** New requests go straight to a free person at the villa they came from. */
  autoAssignRequests: boolean;

  /** How long a found item is kept before it is due for a decision. */
  lostFoundRetentionDays: number;
  lostFoundHighValueRetentionDays: number;
  lostFoundSensitiveRetentionDays: number;

  /** Days a guest has to pay for nights added by a stay extension. */
  extensionPaymentDays: number;

  /** Where guests are sent to leave a Google review. Empty hides the button. */
  googleReviewUrl: string;
}

/** Cancelled at least `days` before check-in earns `refundPercent` of what was paid. */
export interface CancellationTier {
  days: number;
  refundPercent: number;
}

export type RefundStatus = "not_due" | "pending" | "processed";

/** The money side of a cancelled booking. One per booking. */
export interface Refund {
  id: ID;
  bookingId: ID;
  customerId: ID;
  amountPaid: number;
  refundPercent: number;
  refundAmount: number;
  /** Kept by the property: paid minus refunded. */
  retained: number;
  daysBefore: number;
  feeWaived: boolean;
  status: RefundStatus;
  reason: string;
  cancelledByRole: "guest" | "admin";
  cancelledAt: ISODateTime;
  processedAt?: ISODateTime;
  method?: string;
  reference?: string;
  note?: string;
}

/** What cancelling would cost the guest right now, as the server computes it. */
export interface CancellationQuote {
  daysBefore: number;
  refundPercent: number;
  amountPaid: number;
  refundAmount: number;
  retained: number;
  isFree: boolean;
  canCancel: boolean;
  blockedReason?: string;
}

/* ----------------------------------------------------------- departments */

/** What a department may do. Presence in `permissions` grants it. */
export type PermissionKey =
  | "requests.work"
  | "requests.all"
  | "kitchen.work"
  | "bookings.view"
  | "guests.view"
  | "frontdesk.view"
  | "waitlist.manage"
  | "wifi.view"
  | "wifi.disconnect"
  | "wifi.revoke"
  | "wifi.manage"
  | "wifi.configure";

export interface Department {
  id: ID;
  name: string;
  slug: string;
  description: string;
  /** Job titles this department offers, suggested on the employee form. */
  designations: string[];
  sortOrder: number;
  active: boolean;
  permissions: PermissionKey[];
}

/* ---------------------------------------------------------------- people */

export type EmploymentType = "full_time" | "part_time" | "contract" | "seasonal";
export type EmployeeStatus = "active" | "on_leave" | "left";

/** Someone the property employs — with or without a login. */
export interface Employee {
  id: ID;
  employeeCode: string;
  fullName: string;
  /** The job title as the property prints it: "Sous chef", "Front desk". */
  designation: string;
  /** Decides which queue they see once they have a login. */
  departmentId?: ID;
  /** Legacy, from before departments were rows. Not read any more. */
  team?: Team;
  phone: string;
  email: string;
  dateOfJoining?: ISODate;
  employmentType: EmploymentType;
  status: EmployeeStatus;
  address: string;
  emergencyName: string;
  emergencyPhone: string;
  idDocument: string;
  notes: string;
  photoUrl?: string;
  /** Their login, when they have one. */
  profileId?: ID;
  /** The villa they work at. Undefined means every villa — a floater. */
  villaId?: ID;
  createdAt: ISODateTime;
}

/** Kept apart from Employee so RLS can keep it to the owner. */
export interface EmployeePay {
  employeeId: ID;
  monthlySalary: number;
  effectiveFrom: ISODate;
  note: string;
}

/** A named tax the property charges. See services/domain.ts for the maths. */
export interface Tax {
  id: ID;
  name: string;
  /** A fraction: 0.18 is 18%. */
  rate: number;
  kind: "gst" | "levy";
  active: boolean;
  sortOrder: number;
}

/* ----------------------------------------------------------------- expenses */

export type ExpenseCategory =
  | "salaries"
  | "utilities"
  | "supplies"
  | "maintenance"
  | "food_and_beverage"
  | "marketing"
  | "commission"
  | "taxes_and_fees"
  | "other";

/** Money out. Owner-only, like pay — see the expenses migration. */
export interface Expense {
  id: ID;
  /** The villa it belongs to, when it belongs to one. */
  villaId?: ID;
  spentOn: ISODate;
  category: ExpenseCategory;
  amount: number;
  payee: string;
  note: string;
  method: string;
  reference: string;
  createdAt: ISODateTime;
}

export interface AppNotification {
  id: ID;
  /** Booking, order or request this is about, so the tray can link to it. */
  entityId?: ID;
  kind: ActivityKind;
  title: string;
  detail: string;
  at: ISODateTime;
  read: boolean;
}
