import { modeOn } from "@/lib/villaMode";
import type { CancellationQuote, Refund } from "@/types";
/**
 * Row -> domain mappers.
 *
 * Postgres is snake_case, the domain types are camelCase, and the booking
 * charge columns are flat where `Booking.charges` is nested. Every difference
 * is absorbed here so no page component ever sees a database shape.
 */
import type {
  ActivityEvent,
  AppNotification,
  Booking,
  Customer,
  Feedback,
  FoodOrder,
  GuestRequest,
  Invoice,
  MenuItem,
  Payment,
  PropertySettings,
  Department,
  Employee,
  EmployeePay,
  Tax,
  Expense,
  StayPreferences,
  BookingCompanion,
  LostItem,
  LostItemClaim,
  LostItemReturn,
  GuestLostItem,
  LostReport,
  Room,
  Villa,
  WaitlistEntry,
} from "@/types";

type Row = Record<string, never>;
const r = (row: unknown) => row as Record<string, never>;

export const toRoom = (row: unknown): Room => {
  const x = r(row);
  return {
    id: x.id,
    villaId: x.villa_id,
    name: x.name,
    capacity: x.capacity,
    status: x.status,
    baseRate: x.base_rate,
    gallery: x.gallery ?? [],
    description: x.description ?? "",
  };
};

export const toVilla = (row: unknown): Villa => {
  const x = r(row);
  return {
    id: x.id,
    name: x.name,
    slug: x.slug,
    description: x.description,
    image: x.image ?? "",
    gallery: x.gallery ?? [],
    bedrooms: x.bedrooms,
    capacity: x.capacity,
    modeSchedule: x.mode_schedule ?? undefined,
    mode: modeOn({ modeSchedule: x.mode_schedule ?? undefined }, new Date()),
    status: x.status,
    baseRate: x.base_rate,
    weekendRate: x.weekend_rate,
    seasonalRate: x.seasonal_rate,
    // Postgres `time` comes back as HH:MM:SS; the UI shows HH:MM.
    checkInTime: String(x.check_in_time ?? "14:00:00").slice(0, 5),
    checkOutTime: String(x.check_out_time ?? "11:00:00").slice(0, 5),
    amenities: x.amenities ?? [],
    wifiNetwork: x.wifi_network,
    wifiPassword: x.wifi_password,
    cancellationPolicy: x.cancellation_policy ?? null,
    wifiEnabled: x.wifi_enabled ?? true,
    captivePortalEnabled: x.captive_portal_enabled ?? false,
    wifiNetworkId: x.wifi_network_id ?? "",
    wifiConfigurationNotes: x.wifi_configuration_notes ?? "",
    wifiVlanId: x.wifi_vlan_id ?? undefined,
    wifiApCount: Number(x.wifi_ap_count ?? 0),
    rooms: ((x.rooms ?? []) as unknown[])
      .map(toRoom)
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
};

export const toCustomer = (row: unknown): Customer => {
  const x = r(row);
  return {
    id: x.id,
    name: x.name,
    phone: x.phone,
    email: x.email,
    city: x.city,
    country: x.country || "India",
    state: x.state || undefined,
    guestType: x.guest_type,
    idType: x.id_type || undefined,
    idNumber: x.id_number || undefined,
    idImagePath: x.id_image_path || undefined,
    preferences: x.preferences ?? [],
    notes: x.notes ?? undefined,
    createdAt: x.created_at,
  };
};

export const toBooking = (row: unknown): Booking => {
  const x = r(row);
  return {
    id: x.id,
    reference: x.reference,
    customerId: x.customer_id,
    villaId: x.villa_id,
    // booking_rooms holds every bedroom for a whole-villa stay; the UI only
    // wants an explicit room list when the villa is sold room by room.
    roomIds:
      x.booking_mode === "whole"
        ? []
        : ((x.booking_rooms ?? []) as { room_id: string }[]).map((br) => br.room_id),
    bookingMode: x.booking_mode,
    checkIn: x.check_in,
    checkOut: x.check_out,
    // Postgres hands back `HH:MM:SS`; the form and every label want `HH:MM`.
    checkInTime: x.check_in_time ? String(x.check_in_time).slice(0, 5) : undefined,
    checkOutTime: x.check_out_time ? String(x.check_out_time).slice(0, 5) : undefined,
    adults: x.adults,
    children: x.children,
    source: x.source,
    channel: x.channel ?? undefined,
    externalRef: x.external_ref ?? undefined,
    status: x.status,
    paymentStatus: x.payment_status,
    charges: {
      nightlyRate: x.nightly_rate,
      nights: x.nights,
      weekendSurcharge: x.weekend_surcharge,
      seasonalSurcharge: x.seasonal_surcharge,
      extraGuestCharge: x.extra_guest_charge,
      food: x.food,
      addOns: x.add_ons,
      discount: x.discount,
      taxRate: Number(x.tax_rate),
    },
    amountPaid: x.amount_paid,
    specialRequests: x.special_requests ?? undefined,
    internalNotes: x.internal_notes ?? undefined,
    extensionDueAt: x.extension_due_at ?? undefined,
    createdAt: x.created_at,
  };
};

/**
 * A companion's stay, from the `companion_stays` view.
 *
 * The view has no money columns on purpose, so there is nothing to map them
 * from: the charges are zero and the payment state is "pending" as a neutral
 * placeholder. Nothing a companion is shown reads these — the shell never
 * offers them a money screen — and a zero is honest where a guessed number
 * would not be.
 */
export const toCompanionStay = (row: unknown, roomIds: string[]): Booking => {
  const x = r(row);
  return {
    id: x.id,
    reference: x.reference,
    customerId: x.customer_id,
    villaId: x.villa_id,
    roomIds: x.booking_mode === "whole" ? [] : roomIds,
    bookingMode: x.booking_mode,
    checkIn: x.check_in,
    checkOut: x.check_out,
    checkInTime: x.check_in_time ? String(x.check_in_time).slice(0, 5) : undefined,
    checkOutTime: x.check_out_time ? String(x.check_out_time).slice(0, 5) : undefined,
    adults: x.adults,
    children: x.children,
    source: "other",
    status: x.status,
    paymentStatus: "pending",
    charges: {
      nightlyRate: 0,
      nights: 0,
      weekendSurcharge: 0,
      seasonalSurcharge: 0,
      extraGuestCharge: 0,
      food: 0,
      addOns: 0,
      discount: 0,
      taxRate: 0,
    },
    amountPaid: 0,
    createdAt: x.created_at,
  };
};

export const toPayment = (row: unknown): Payment => {
  const x = r(row);
  return {
    id: x.id,
    bookingId: x.booking_id,
    amount: x.amount,
    method: x.method,
    reference: x.reference,
    // A storage path, not a URL — resolved to a signed URL on demand.
    receiptImage: x.receipt_path ?? undefined,
    status: x.status,
    rejectionReason: x.rejection_reason ?? undefined,
    rejectionNote: x.rejection_note ?? undefined,
    verifiedBy: x.verified_by ?? undefined,
    verifiedAt: x.verified_at ?? undefined,
    createdAt: x.created_at,
  };
};

export const toInvoice = (row: unknown): Invoice => {
  const x = r(row);
  return {
    id: x.id,
    number: x.number,
    bookingId: x.booking_id,
    issuedAt: x.issued_at,
    // Invoice lines are derived from the booking's charge breakdown rather than
    // stored twice, so the invoice can never disagree with the booking.
    lines: [],
    taxRate: Number(x.tax_rate),
    status: x.status,
  };
};

export const toMenuItem = (row: unknown): MenuItem => {
  const x = r(row);
  return {
    id: x.id,
    villaId: x.villa_id ?? undefined,
    sortOrder: x.sort_order ?? 0,
    name: x.name,
    description: x.description,
    price: x.price,
    image: x.image ?? "",
    category: x.category,
    isVeg: x.is_veg,
    available: x.available,
  };
};

export const toFoodOrder = (row: unknown): FoodOrder => {
  const x = r(row);
  return {
    id: x.id,
    reference: x.reference,
    bookingId: x.booking_id,
    customerId: x.customer_id,
    villaId: x.villa_id,
    roomId: x.room_id ?? undefined,
    lines: ((x.food_order_lines ?? []) as unknown[]).map((line) => {
      const l = r(line);
      return {
        menuItemId: l.menu_item_id,
        name: l.name,
        price: l.price,
        quantity: l.quantity,
      };
    }),
    status: x.status,
    notes: x.notes ?? undefined,
    placedAt: x.placed_at,
    companionId: x.companion_id ?? undefined,
  };
};

export const toGuestRequest = (row: unknown): GuestRequest => {
  const x = r(row);
  return {
    id: x.id,
    reference: x.reference,
    bookingId: x.booking_id,
    customerId: x.customer_id,
    villaId: x.villa_id,
    category: x.category,
    description: x.description,
    priority: x.priority,
    status: x.status,
    departmentId: x.department_id ?? undefined,
    assignedTo: x.assigned_to ?? undefined,
    assignedUser: x.assigned_user ?? undefined,
    assignedEmployee: x.assigned_employee ?? undefined,
    autoAssigned: x.auto_assigned ?? false,
    acknowledgedAt: x.acknowledged_at ?? undefined,
    resolvedAt: x.resolved_at ?? undefined,
    resolutionNote: x.resolution_note ?? undefined,
    companionId: x.companion_id ?? undefined,
    location: x.location ?? undefined,
    createdAt: x.created_at,
  };
};

export const toFeedback = (row: unknown): Feedback => {
  const x = r(row);
  return {
    id: x.id,
    bookingId: x.booking_id,
    customerId: x.customer_id,
    villaId: x.villa_id,
    rating: x.rating,
    comment: x.comment,
    reviewed: x.reviewed,
    reply: x.reply ?? undefined,
    companionId: x.companion_id ?? undefined,
    createdAt: x.created_at,
  };
};

export const toActivityEvent = (row: unknown): ActivityEvent => {
  const x = r(row);
  return {
    id: x.id,
    entityId: x.entity_id,
    kind: x.kind,
    title: x.title,
    detail: x.detail ?? undefined,
    actor: x.actor,
    at: x.at,
  };
};

export const toNotification = (row: unknown): AppNotification => {
  const x = r(row);
  return {
    id: x.id,
    entityId: x.entity_id ?? undefined,
    kind: x.kind,
    title: x.title,
    detail: x.detail,
    at: x.at,
    read: x.read,
  };
};

/**
 * Fold today's derived occupancy onto each villa's rooms.
 *
 * `rooms.status` is only the operational override a person sets (blocked,
 * cleaning). Whether a guest is actually in the room comes from
 * `room_availability`, which computes it from live holds — so a check-out
 * frees the room without anyone remembering to update a column.
 */
export function withDerivedRoomStatus(villas: Villa[], availability: unknown[]): Villa[] {
  const byRoom = new Map<string, Record<string, never>>();
  for (const row of availability) {
    const x = r(row);
    byRoom.set(x.room_id, x);
  }

  return villas.map((villa) => ({
    ...villa,
    rooms: villa.rooms.map((room) => {
      const derived = byRoom.get(room.id);
      return derived
        ? { ...room, status: derived.effective_status, operational: derived.operational_status }
        : room;
    }),
  }));
}

export const toSettings = (row: unknown): PropertySettings => {
  const x = r(row);
  return {
    legalName: x.legal_name,
    tradingName: x.trading_name,
    addressLine1: x.address_line1,
    addressLine2: x.address_line2,
    city: x.city,
    state: x.state,
    postcode: x.postcode,
    country: x.country,
    contactEmail: x.contact_email,
    contactPhone: x.contact_phone,
    gstin: x.gstin,
    pan: x.pan,
    upiId: x.upi_id,
    bankName: x.bank_name,
    accountName: x.account_name,
    accountNumber: x.account_number,
    ifsc: x.ifsc,
    paymentNote: x.payment_note,
    invoicePrefix: x.invoice_prefix,
    invoiceFooter: x.invoice_footer,
    invoiceTerms: x.invoice_terms,
    showGstinOnInvoice: x.show_gstin_on_invoice,
    stateCode: x.state_code ?? "29",
    hsnCode: x.hsn_code ?? "996311",
    invoiceDeclaration: x.invoice_declaration ?? "",
    signatoryName: x.signatory_name ?? "",
    signaturePath: x.signature_path ?? "",
    diningMenu: x.dining_menu ?? "",
    addons: x.addons ?? "",
    stayTerms: x.stay_terms ?? "",
    bookingPolicy: x.booking_policy ?? "",
    petPolicy: x.pet_policy ?? "",
    importantInfo: x.important_info ?? "",
    breakfastLine: x.breakfast_line ?? "Complimentary Breakfast",
    website: x.website ?? "",
    instagram: x.instagram ?? "",
    cancellationFree: x.cancellation_free ?? false,
    cancellationFreeDays: x.cancellation_free_days ?? 15,
    cancellationTiers: x.cancellation_tiers ?? [
      { days: 10, refundPercent: 50 },
      { days: 0, refundPercent: 0 },
    ],
    cancellationNote: x.cancellation_note ?? "",
    autoAssignRequests: x.auto_assign_requests ?? false,
    lostFoundRetentionDays: x.lost_found_retention_days ?? 90,
    lostFoundHighValueRetentionDays: x.lost_found_high_value_retention_days ?? 180,
    lostFoundSensitiveRetentionDays: x.lost_found_sensitive_retention_days ?? 30,
    extensionPaymentDays: x.extension_payment_days ?? 1,
    googleReviewUrl: x.google_review_url ?? "",
  };
};

/** Column names for a settings patch, so the UI can stay in camelCase. */
export const settingsColumns: Record<keyof PropertySettings, string> = {
  legalName: "legal_name",
  tradingName: "trading_name",
  addressLine1: "address_line1",
  addressLine2: "address_line2",
  city: "city",
  state: "state",
  postcode: "postcode",
  country: "country",
  contactEmail: "contact_email",
  contactPhone: "contact_phone",
  gstin: "gstin",
  pan: "pan",
  upiId: "upi_id",
  bankName: "bank_name",
  accountName: "account_name",
  accountNumber: "account_number",
  ifsc: "ifsc",
  paymentNote: "payment_note",
  invoicePrefix: "invoice_prefix",
  invoiceFooter: "invoice_footer",
  invoiceTerms: "invoice_terms",
  showGstinOnInvoice: "show_gstin_on_invoice",
  stateCode: "state_code",
  hsnCode: "hsn_code",
  invoiceDeclaration: "invoice_declaration",
  signatoryName: "signatory_name",
  signaturePath: "signature_path",
  diningMenu: "dining_menu",
  addons: "addons",
  stayTerms: "stay_terms",
  bookingPolicy: "booking_policy",
  petPolicy: "pet_policy",
  importantInfo: "important_info",
  breakfastLine: "breakfast_line",
  website: "website",
  instagram: "instagram",
  cancellationFree: "cancellation_free",
  cancellationFreeDays: "cancellation_free_days",
  cancellationTiers: "cancellation_tiers",
  cancellationNote: "cancellation_note",
  autoAssignRequests: "auto_assign_requests",
  lostFoundRetentionDays: "lost_found_retention_days",
  lostFoundHighValueRetentionDays: "lost_found_high_value_retention_days",
  lostFoundSensitiveRetentionDays: "lost_found_sensitive_retention_days",
  extensionPaymentDays: "extension_payment_days",
  googleReviewUrl: "google_review_url",
};

export const toDepartment = (row: unknown): Department => {
  const x = r(row);
  return {
    id: x.id,
    name: x.name,
    slug: x.slug,
    description: x.description ?? "",
    designations: x.designations ?? [],
    sortOrder: x.sort_order ?? 0,
    active: x.active,
    // Filled in by the provider, which reads the permission rows separately.
    permissions: [],
  };
};

export const toEmployee = (row: unknown): Employee => {
  const x = r(row);
  return {
    id: x.id,
    employeeCode: x.employee_code,
    fullName: x.full_name,
    designation: x.designation ?? "",
    departmentId: x.department_id ?? undefined,
    team: x.team ?? undefined,
    phone: x.phone ?? "",
    email: x.email ?? "",
    dateOfJoining: x.date_of_joining ?? undefined,
    employmentType: x.employment_type,
    status: x.status,
    address: x.address ?? "",
    emergencyName: x.emergency_name ?? "",
    emergencyPhone: x.emergency_phone ?? "",
    idDocument: x.id_document ?? "",
    notes: x.notes ?? "",
    photoUrl: x.photo_url ?? undefined,
    profileId: x.profile_id ?? undefined,
    villaId: x.villa_id ?? undefined,
    createdAt: x.created_at,
  };
};

export const toEmployeePay = (row: unknown): EmployeePay => {
  const x = r(row);
  return {
    employeeId: x.employee_id,
    monthlySalary: x.monthly_salary ?? 0,
    effectiveFrom: x.effective_from,
    note: x.note ?? "",
  };
};

export const toWaitlistEntry = (row: unknown): WaitlistEntry => {
  const x = r(row);
  return {
    id: x.id,
    customerId: x.customer_id,
    villaId: x.villa_id ?? undefined,
    checkIn: x.check_in,
    checkOut: x.check_out,
    adults: x.adults,
    children: x.children,
    source: x.source,
    note: x.note ?? "",
    status: x.status,
    offeredAt: x.offered_at ?? undefined,
    bookingId: x.booking_id ?? undefined,
    checkInTime: x.check_in_time ?? undefined,
    checkOutTime: x.check_out_time ?? undefined,
    roomIds: x.room_ids ?? [],
    createdAt: x.created_at,
  };
};

export const toStayPreferences = (row: unknown): StayPreferences => {
  const x = r(row);
  return {
    id: x.id,
    bookingId: x.booking_id ?? undefined,
    waitlistId: x.waitlist_id ?? undefined,
    villaId: x.villa_id ?? undefined,
    guestName: x.guest_name ?? "",
    guestPhone: x.guest_phone ?? "",
    checkIn: x.check_in ?? undefined,
    checkOut: x.check_out ?? undefined,
    dietary: x.dietary ?? "none",
    meals: x.meals ?? [],
    cuisines: x.cuisines ?? [],
    allergies: x.allergies ?? "",
    dietaryNotes: x.dietary_notes ?? "",
    foodNotes: x.food_notes ?? "",
    occasions: x.occasions ?? [],
    specialRequests: x.special_requests ?? "",
    mealChoices: (x.meal_choices as unknown as Record<string, string[]>) ?? {},
    createdAt: x.created_at,
  };
};

export const toTax = (row: unknown): Tax => {
  const x = r(row);
  return {
    id: x.id,
    name: x.name,
    rate: Number(x.rate),
    kind: x.kind,
    active: x.active,
    sortOrder: x.sort_order ?? 0,
  };
};

export const toExpense = (row: unknown): Expense => {
  const x = r(row);
  return {
    id: x.id,
    villaId: x.villa_id ?? undefined,
    spentOn: x.spent_on,
    category: x.category,
    amount: Number(x.amount),
    payee: x.payee ?? "",
    note: x.note ?? "",
    method: x.method ?? "",
    reference: x.reference ?? "",
    createdAt: x.created_at,
  };
};

export const toCompanion = (row: unknown): BookingCompanion => {
  const x = r(row);
  return {
    id: x.id,
    bookingId: x.booking_id,
    fullName: x.full_name,
    phone: x.phone ?? "",
    email: x.email ?? "",
    relationship: x.relationship,
    isChild: Boolean(x.is_child),
    guestCode: x.guest_code,
    profileId: x.profile_id ?? undefined,
    revokedAt: x.revoked_at ?? undefined,
    createdAt: x.created_at,
  };
};

/* -------------------------------------------------------- lost & found */

const orUndefined = <T>(value: T | null | undefined) => value ?? undefined;

export const toLostItem = (row: unknown): LostItem => {
  const x = r(row);
  return {
    id: x.id,
    reference: x.reference,
    title: x.title,
    category: x.category,
    sensitivity: x.sensitivity,
    description: x.description ?? "",
    brand: x.brand ?? "",
    colour: x.colour ?? "",
    distinguishing: x.distinguishing ?? "",
    quantity: x.quantity ?? 1,
    photoPaths: x.photo_paths ?? [],
    location: x.location,
    villaId: orUndefined(x.villa_id),
    roomId: orUndefined(x.room_id),
    locationNote: x.location_note ?? "",
    foundAt: x.found_at,
    foundByName: x.found_by_name ?? "",
    departmentId: orUndefined(x.department_id),
    bookingId: orUndefined(x.booking_id),
    customerId: orUndefined(x.customer_id),
    companionId: orUndefined(x.companion_id),
    storageLocation: x.storage_location ?? "",
    storageRef: x.storage_ref ?? "",
    secured: Boolean(x.secured),
    status: x.status,
    retentionUntil: orUndefined(x.retention_until),
    disposition: orUndefined(x.disposition),
    dispositionNote: x.disposition_note ?? "",
    closedAt: orUndefined(x.closed_at),
    createdBy: orUndefined(x.created_by),
    createdAt: x.created_at,
    updatedAt: x.updated_at,
  };
};

export const toLostItemClaim = (row: unknown): LostItemClaim => {
  const x = r(row);
  return {
    id: x.id,
    itemId: x.item_id,
    customerId: orUndefined(x.customer_id),
    companionId: orUndefined(x.companion_id),
    statement: x.statement ?? "",
    status: x.status,
    verifiedBy: orUndefined(x.verified_by),
    verifiedAt: orUndefined(x.verified_at),
    rejectionNote: x.rejection_note ?? "",
    createdAt: x.created_at,
  };
};

export const toLostItemReturn = (row: unknown): LostItemReturn => {
  const x = r(row);
  return {
    id: x.id,
    itemId: x.item_id,
    method: x.method,
    pickupAt: orUndefined(x.pickup_at),
    collectedBy: x.collected_by ?? "",
    idChecked: Boolean(x.id_checked),
    releasedAt: orUndefined(x.released_at),
    recipientName: x.recipient_name ?? "",
    recipientPhone: x.recipient_phone ?? "",
    addressLine1: x.address_line1 ?? "",
    addressLine2: x.address_line2 ?? "",
    city: x.city ?? "",
    state: x.state ?? "",
    country: x.country ?? "India",
    postalCode: x.postal_code ?? "",
    deliveryNotes: x.delivery_notes ?? "",
    courierProvider: x.courier_provider ?? "",
    trackingNumber: x.tracking_number ?? "",
    shippingCost: orUndefined(x.shipping_cost),
    paidBy: orUndefined(x.paid_by),
    paymentStatus: x.payment_status ?? "pending",
    paymentReference: x.payment_reference ?? "",
    shippingStatus: orUndefined(x.shipping_status),
    pickupDate: orUndefined(x.pickup_date),
    expectedDelivery: orUndefined(x.expected_delivery),
    deliveredAt: orUndefined(x.delivered_at),
  };
};

export const toGuestLostItem = (row: unknown): GuestLostItem => {
  const x = r(row);
  return {
    id: x.id,
    reference: x.reference,
    title: x.title,
    category: x.category,
    description: x.description ?? "",
    brand: x.brand ?? "",
    colour: x.colour ?? "",
    photoPaths: x.photo_paths ?? [],
    location: x.location,
    villaId: orUndefined(x.villa_id),
    roomId: orUndefined(x.room_id),
    foundAt: x.found_at,
    status: x.status,
    bookingId: orUndefined(x.booking_id),
    companionId: orUndefined(x.companion_id),
    claimStatus: orUndefined(x.claim_status),
    claimNote: orUndefined(x.claim_note),
    returnMethod: orUndefined(x.return_method),
    courierProvider: orUndefined(x.courier_provider),
    trackingNumber: orUndefined(x.tracking_number),
    shippingStatus: orUndefined(x.shipping_status),
    shippingCost: orUndefined(x.shipping_cost),
    paidBy: orUndefined(x.paid_by),
    shippingPaymentStatus: orUndefined(x.shipping_payment_status),
    expectedDelivery: orUndefined(x.expected_delivery),
    deliveredAt: orUndefined(x.delivered_at),
    pickupAt: orUndefined(x.pickup_at),
    recipientName: orUndefined(x.recipient_name),
    deliveryCity: orUndefined(x.delivery_city),
    isMineToAnswer: Boolean(x.is_mine_to_answer),
    updatedAt: x.updated_at,
  };
};

export const toLostReport = (row: unknown): LostReport => {
  const x = r(row);
  return {
    id: x.id,
    reference: x.reference,
    customerId: orUndefined(x.customer_id),
    companionId: orUndefined(x.companion_id),
    bookingId: orUndefined(x.booking_id),
    title: x.title,
    category: x.category,
    description: x.description ?? "",
    colour: x.colour ?? "",
    brand: x.brand ?? "",
    locationNote: x.location_note ?? "",
    lostAt: orUndefined(x.lost_at),
    photoPath: orUndefined(x.photo_path),
    contactPref: x.contact_pref ?? "portal",
    status: x.status,
    matchedItemId: orUndefined(x.matched_item_id),
    createdAt: x.created_at,
  };
};

export type { Row };

export const toRefund = (row: unknown): Refund => {
  const x = r(row);
  return {
    id: x.id,
    bookingId: x.booking_id,
    customerId: x.customer_id,
    amountPaid: x.amount_paid,
    refundPercent: x.refund_percent,
    refundAmount: x.refund_amount,
    retained: x.retained,
    daysBefore: x.days_before,
    feeWaived: x.fee_waived,
    status: x.status,
    reason: x.reason ?? "",
    cancelledByRole: x.cancelled_by_role,
    cancelledAt: x.cancelled_at,
    processedAt: x.processed_at ?? undefined,
    method: x.method ?? undefined,
    reference: x.reference ?? undefined,
    note: x.note ?? undefined,
  };
};

export const toQuote = (row: unknown): CancellationQuote => {
  const x = r(row);
  return {
    daysBefore: x.days_before,
    refundPercent: x.refund_percent,
    amountPaid: x.amount_paid,
    refundAmount: x.refund_amount,
    retained: x.retained,
    isFree: x.is_free,
    canCancel: x.can_cancel,
    blockedReason: x.blocked_reason ?? undefined,
  };
};
