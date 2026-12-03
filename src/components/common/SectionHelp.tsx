import { useLocation } from "react-router-dom";
import { Info } from "lucide-react";

/** Two short sentences per section: what it is, what you do there. Keyed by the route's first two segments. */
const HELP: Record<string, string> = {
  // Admin
  "admin/dashboard": "Today at a glance: arrivals, departures, who is in-house and what needs attention. Use the quick actions to start the most common jobs.",
  "admin/frontdesk": "Check guests in and out and see which villas and rooms are ready. Everything the desk needs on arrival day, on one screen.",
  "admin/bookings": "Every booking with its dates, guests, status and balance. Open one to edit it, take payments, check in or cancel.",
  "admin/payments": "Receipts guests have uploaded, waiting for your check. Approve to confirm the booking, or reject with a reason.",
  "admin/villas": "Each villa's rooms, rates, times, amenities and Wi-Fi. Edit details here; booking mode by weekday is set in Settings.",
  "admin/customers": "Every guest with their stays, spend and preferences. Open a profile to see history and add notes.",
  "admin/calendar": "Confirmed stays only, coloured by villa. Unpaid and pending bookings stay in Booking requests until confirmed.",
  "admin/food": "Kitchen orders move left to right from placed to billed. Confirm, cook, serve and bill each order from its card.",
  "admin/requests": "Guest requests such as extra beds, towels and repairs. Assign each to a team and track it to done.",
  "admin/housekeeping": "Rooms to clean and turn around between stays. Mark them ready so the desk can check guests in.",
  "admin/lost-found": "Items found on the property and guest reports of lost items. Match them up and record the return.",
  "admin/maintenance": "Repairs and upkeep across the villas. Log an issue, assign it and close it when fixed.",
  "admin/amenities": "The amenities guests see for each villa. Keep the list accurate so guests know what to expect.",
  "admin/media": "Photos used for villas and menus. Upload, replace and organise images here.",
  "admin/wifi": "Guest Wi-Fi access for each villa. Manage networks, devices and the sign-in page.",
  "admin/enquiries": "Enquiries and unpaid bookings waiting on the guest or on you. Once paid and confirmed they move to the calendar.",
  "admin/waitlist": "Guests waiting for dates that are already sold. Offer them the stay if a booking cancels.",
  "admin/quotes": "Price quotes sent to prospective guests. Track which were accepted and convert them to bookings.",
  "admin/followups": "Guests to call or message back. Work through the list so no enquiry goes cold.",
  "admin/feedback": "Ratings and comments guests leave after their stay. Reply and mark each as reviewed.",
  "admin/invoices": "Invoices for every booking. Print, download or send them to the guest.",
  "admin/cancellations": "Cancelled bookings and the refunds they owe. Track each refund until it is paid.",
  "admin/reports": "Occupancy, revenue and expenses over time. Use it to see how the property is performing.",
  "admin/employees": "Your staff and their accounts. Add people and set which team they belong to.",
  "admin/expenses": "Money spent running the property. Record costs so reports show true profit.",
  "admin/roles": "What each role is allowed to see and do. Adjust permissions per department.",
  "admin/activity": "A log of every change made in the CRM. Use it to see who did what and when.",
  "admin/settings": "Property-wide settings: payments, invoices, taxes, menus, villas and channels. Booking mode sets which days each villa is booked by room or as a whole.",
  // Guest
  "guest/dashboard": "Your stay at a glance: dates, villa, payment and Wi-Fi. Request an extra bed or jump to anything else below.",
  "guest/book": "Choose dates and a villa to request a stay. Some nights are booked by room and others as the whole villa.",
  "guest/waitlist": "Dates you are waiting on because they were sold. We will let you know if they open up.",
  "guest/booking": "The full details of your booking. Check dates, guests and what is included.",
  "guest/payment": "What you owe, what you have paid and how to pay. Upload your receipt here and we will confirm it.",
  "guest/voucher": "Your stay voucher to show on arrival. Keep it handy on your phone.",
  "guest/people": "Everyone travelling with you. Add companions so they can use the portal too.",
  "guest/lost-found": "Report something you have lost during your stay. We will tell you if it turns up.",
  "guest/invoice": "A printable invoice for your stay. Download or print it any time.",
  "guest/amenities": "What your villa offers. Everything here is yours to use during your stay.",
  "guest/food": "Order food to your villa from our kitchen. Add dishes, review your cart and place the order.",
  "guest/requests": "Ask for anything you need, from towels to transport. Follow each request until it is done.",
  "guest/feedback": "Tell us how your stay was. A rating and a few words help us get better.",
};

export function SectionHelp() {
  const { pathname } = useLocation();
  const [area, section = "dashboard"] = pathname.split("/").filter(Boolean);
  const text = HELP[`${area}/${section}`];
  if (!text) return null;
  return (
    <p className="mb-5 flex items-start gap-2 text-xs leading-relaxed text-stone-600">
      <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      {text}
    </p>
  );
}
