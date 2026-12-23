export interface Business {
  id: string;
  name: string;
  description: string;
  phone: string;
  address: string;
  timezone: string;
  currency: string;
  accentColor: string;
  leadMinutes: number;
  maxDays: number;
  slotMinutes: number;
  cancelHours: number;
  logoUrl?: string;
  remindersEnabled?: boolean;
}
export interface Service {
  id: string;
  name: string;
  description: string;
  price: number;
  duration: number;
  buffer: number;
  active: boolean;
  sortOrder: number;
}
export interface WorkingHour {
  weekday: number;
  start: string;
  end: string;
}
export interface TimeOff {
  start: string;
  end: string;
  reason?: string;
}
export interface Staff {
  id: string;
  name: string;
  title: string;
  bio: string;
  active: boolean;
  serviceIds: string[];
  hours: WorkingHour[];
  timeOff: TimeOff[];
  avatarUrl?: string;
  sortOrder?: number;
}
export type BookingStatus = "confirmed" | "completed" | "cancelled" | "no-show";
export interface Booking {
  id: string;
  serviceId: string;
  staffId: string;
  serviceName: string;
  staffName: string;
  customerName: string;
  phone: string;
  note: string;
  date: string;
  time: string;
  startsAt: string;
  endsAt: string;
  occupiedUntil?: string;
  price: number;
  status: BookingStatus;
  customerId?: string;
  telegramChatId?: string;
}
export interface Slot {
  time: string;
  staffId: string;
  staffName: string;
  startsAt: string;
}
export interface BookingInput {
  serviceId: string;
  staffId: string;
  date: string;
  time: string;
  name: string;
  phone: string;
  note?: string;
  consent: true;
  email?: string;
  startsAt?: string;
}
export interface BookingResult {
  booking: Booking;
  linkToken?: string;
}
export interface Customer {
  id: string;
  name: string;
  phone: string;
  bookingCount: number;
  lastVisit: string | null;
  bookings: Booking[];
}
export interface PublicData {
  mode: "demo" | "connected";
  business: Business;
  services: Service[];
  staff: Staff[];
}
export interface AdminData extends PublicData {
  bookings: Booking[];
  customers: Customer[];
}
export type NotificationType =
  | "confirmation"
  | "reminder24"
  | "reminder2"
  | "cancellation"
  | "admin_new"
  | "admin_cancel";
export interface NotificationJob {
  id: string;
  booking: Booking;
  chatId: string;
  type: NotificationType;
}
