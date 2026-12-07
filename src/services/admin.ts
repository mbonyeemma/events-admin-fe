import { api, BASE_URL } from "@/lib/api";

// Types mirror api/src/types/index.ts.

export type Role = "ticket_checker" | "admin";
export type TicketStatus = "valid" | "used" | "void";
export type ScanOutcome = "valid" | "used" | "invalid";
/** draft: an organiser is still working on it; pending: sent for approval. */
export type EventApproval = "draft" | "pending" | "approved" | "rejected";

export interface Staff {
  staffId: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: Role;
  isActive: boolean;
  lastLoginAt: string | null;
  /** Admins: when they set up their authenticator app (null: not yet). */
  twoFactorSince: string | null;
  assignmentCount?: number;
}

export interface Gate {
  id: string;
  label: string;
}

export interface EventSummary {
  id: string;
  name: string;
  venue: string;
  startsAt: string;
  endsAt: string | null;
  address: string | null;
  eventType: string | null;
  bannerId: string | null;
  ticketImageId: string | null;
  /** Most tickets that can be issued in total; null = no limit */
  ticketLimit: number | null;
  /** true = the limit can't be changed any more */
  ticketLimitLocked: boolean;
  ticketColor: string;
  gates: Gate[];
  ticketCount: number;
  admittedCount: number;
  isActive: boolean;
  /** Shown on the GatePass booking site. */
  description: string | null;
  city: string | null;
  country: string | null;
  category: string | null;
  /** Sports events: the sport (GET /admin/sports). */
  sportId: string | null;
  /** The season it belongs to: its season tickets get in here too. */
  seasonId: string | null;
  organizerName: string | null;
  isFeatured: boolean;
  isListed: boolean;
  /** Organisers' events wait for an admin before they go on the site. */
  approval: EventApproval;
  /** Organiser who posted it on the GatePass site, if any. */
  owner: { accountId: string; name: string; organization: string | null; phone: string; email: string | null } | null;
  /** Tickets sold (not voided, not complimentary) and their value, in the tickets' currency. */
  soldCount: number;
  revenue: number;
  currency: string;
  /** The country it shows under on the GatePass site. */
  siteCountry: "RW" | "UG";
  accessCode?: string | null;
  checkerCount?: number;
}

export interface Assignment {
  staffId: string;
  name: string;
  phone: string | null;
  email: string | null;
  gateId: string | null;
  gateLabel: string | null;
}

export interface StaffAssignment {
  eventId: string;
  eventName: string;
  venue: string;
  startsAt: string;
  isActive: boolean;
  gateId: string | null;
  gateLabel: string | null;
}

export interface Ticket {
  ticketId: string;
  eventId: string;
  holderName: string;
  holderEmail: string | null;
  holderPhone: string | null;
  tier: string;
  typeId: string | null;
  /** 0 for complimentary tickets */
  price: number | null;
  /** Given away free (guest, press, sponsor) rather than sold */
  complimentary: boolean;
  /** Who a complimentary ticket is for, or why */
  compNote: string | null;
  status: TicketStatus;
  scannedAt: string | null;
  scannedGate: string | null;
  scannedBy: string | null;
  scannedByName: string | null;
}

export interface ScanLog {
  id: number;
  ticketId: string;
  holderName: string | null;
  tier: string | null;
  gate: string | null;
  staffId: string;
  staffName: string;
  outcome: ScanOutcome;
  message: string;
  method: "scan" | "manual" | "list";
  createdAt: string;
}

export interface EventStats {
  sold: number;
  checkedIn: number;
  notCheckedIn: number;
  voided: number;
  /** Non-void complimentary tickets (part of `sold`) */
  complimentary: number;
  revenue: number;
  currency: string;
  tiers: Array<{ tier: string; sold: number; checkedIn: number; complimentary: number; revenue: number }>;
}

export interface TicketType {
  id: string;
  /** null for season tickets */
  eventId: string | null;
  /** Season tickets: the season it's sold for */
  seasonId: string | null;
  name: string;
  price: number;
  currency: string;
  /** null = no limit */
  capacity: number | null;
  notes: string | null;
  /** null = the event's ticket colour */
  color: string | null;
  isActive: boolean;
  /** Season tickets: one per QR code, however many events */
  issued: number;
  /** Non-void complimentary tickets (part of `issued`) */
  complimentary: number;
  checkedIn: number;
  remaining: number | null;
  revenue: number;
}

export type TicketTypeInput = { name: string; price: number; capacity: number | null; notes: string | null; color: string | null };

export interface EventDetailsInput {
  name: string;
  venue: string;
  startsAt: string;
  endsAt: string | null;
  address: string | null;
  eventType: string | null;
  bannerId: string | null;
  ticketLimit: number | null;
  ticketLimitLocked: boolean;
  description: string | null;
  city: string | null;
  country: string | null;
  category: string | null;
  sportId: string | null;
  seasonId: string | null;
  organizerName: string | null;
  isFeatured: boolean;
  isListed: boolean;
}

export type OrderStatus = "pending" | "paid" | "free" | "failed" | "expired" | "refund_due";

/** A purchase on the GatePass site (Mobile Money through MVend, or free tickets). */
export interface Order {
  code: string;
  /** null for season tickets */
  eventId: string | null;
  /** The event's name, or the season's */
  eventName: string;
  seasonId: string | null;
  events?: Array<{ id: string; name: string; startsAt: string; venue: string }>;
  status: OrderStatus;
  amount: number;
  currency: string;
  buyer: { name: string; phone: string; email: string | null };
  lines: Array<{ typeId: string; typeName: string; price: number; quantity: number }>;
  holdUntil: string;
  paidAt: string | null;
  createdAt: string;
  failureReason: string | null;
  tickets: Array<{ ticketId: string; tier: string; holderName: string; price: number | null; status: TicketStatus }>;
  payment?: { provider: string; txref: string | null; wallet: string | null; providerStatus: string | null; providerRef: string | null };
}

/** A GatePass site account: a buyer, or an organiser who posts events (with a team added by email). */
export interface AdminAccount {
  accountId: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: "attendee" | "organizer";
  organization: string | null;
  /** false = closed: can't sign in. */
  isActive: boolean;
  eventCount: number;
  teamCount: number;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface Overview {
  events: { total: number; upcoming: number };
  tickets: { issued: number; checkedIn: number };
  checkers: { total: number; active: number };
  today: { scans: number; admitted: number; rejected: number };
  recentScans: Array<ScanLog & { eventId: string; eventName: string }>;
}

export interface NewTicket {
  holderName: string;
  typeId?: string;
  tier?: string;
  holderEmail?: string;
  holderPhone?: string;
  ticketCode?: string;
}

/** Issue a batch free of charge (price 0); `compNote` says who it is for. */
export type CompOptions = { complimentary: true; compNote?: string };

// --- Auth ---
// --- Signing in: password, then the authenticator app (set up the first time) ---
export type AdminLoginStep =
  | { step: "code"; challengeToken: string }
  | { step: "setup"; challengeToken: string; secret: string; otpauthUrl: string; qrCode: string };
export interface AdminSignedIn {
  token: string;
  expiresAt: string;
  staff: Staff;
  /** Right after setting up: shown once. */
  recoveryCodes?: string[];
  /** Signed in with a recovery code: how many are left. */
  recoveryCodesLeft?: number;
}
export const adminLogin = (phone: string, password: string) =>
  api.post<AdminLoginStep>("/auth/admin/login", { phone, password }, { quiet: true, auth: false });
export const adminVerify = (challengeToken: string, code: string) =>
  api.post<AdminSignedIn>("/auth/admin/verify", { challengeToken, code }, { quiet: true, auth: false });
export const twoFactorStatus = () => api.get<{ since: string | null; recoveryCodesLeft: number }>("/admin/me/two-factor");
/** Needs a current code from the app; the old recovery codes stop working. */
export const renewRecoveryCodes = (code: string) => api.post<{ recoveryCodes: string[] }>("/admin/me/two-factor/recovery-codes", { code }, { quiet: true });
/** Turns an admin's 2-step sign-in off: they set it up again at their next sign-in. */
export const resetTwoFactor = (staffId: string) => api.del<Staff>(`/admin/staff/${staffId}/two-factor`);
export const changeOwnPassword = (currentPassword: string, newPassword: string) =>
  api.post("/auth/change-password", { currentPassword, newPassword });

// --- Dashboard ---
export const getOverview = () => api.get<Overview>("/admin/overview");

/** Transactions. Quiet: the server answers 404 until online payments are switched on. */
export const listOrders = (params: { status?: OrderStatus; eventId?: string; seasonId?: string; limit?: number; offset?: number }) =>
  api.get<{ orders: Order[]; total: number }>("/admin/orders", params, { quiet: true });

// --- Staff ---
export const listStaff = () => api.get<Staff[]>("/admin/staff");
export const createStaff = (body: { name: string; phone: string; password: string; email?: string; role: Role }) =>
  api.post<Staff>("/admin/staff", body);
export const updateStaff = (
  staffId: string,
  body: Partial<{ name: string; phone: string; email: string | null; password: string; role: Role; isActive: boolean }>
) => api.put<Staff>(`/admin/staff/${staffId}`, body);
/** Remove a user added by mistake. 409 when they've scanned tickets (deactivate them instead). Quiet: the caller explains. */
export const deleteStaff = (staffId: string) => api.del(`/admin/staff/${staffId}`, { quiet: true });
export const listStaffEvents = (staffId: string) => api.get<StaffAssignment[]>(`/admin/staff/${staffId}/events`);

// --- GatePass site accounts (organisers and buyers) ---
export const listAccounts = (role?: AdminAccount["role"]) => api.get<AdminAccount[]>("/admin/accounts", { role });
/** Close (false) or reopen (true) an account. */
export const setAccountActive = (accountId: string, isActive: boolean) => api.put(`/admin/accounts/${accountId}`, { isActive });

// --- Events ---
export const listEvents = () => api.get<EventSummary[]>("/admin/events");
export const getEvent = (eventId: string) => api.get<EventSummary>(`/admin/events/${eventId}`);
export const createEvent = (body: EventDetailsInput & { gates: string[]; accessCode?: string }) =>
  api.post<EventSummary>("/admin/events", body);
/** Approve or reject an event an organiser posted. */
export const setApproval = (eventId: string, approval: "approved" | "rejected") => api.put<EventSummary>(`/admin/events/${eventId}`, { approval });

export const updateEvent = (
  eventId: string,
  body: Partial<EventDetailsInput & { isActive: boolean; accessCode: string; ticketColor: string; ticketImageId: string | null }>
) => api.put<EventSummary>(`/admin/events/${eventId}`, body);
/** 409 when the event has tickets (deactivate it instead). Quiet: the caller explains. */
export const deleteEvent = (eventId: string) => api.del(`/admin/events/${eventId}`, { quiet: true });
export const getEventStats = (eventId: string) => api.get<EventStats>(`/admin/events/${eventId}/stats`);

// --- Gates ---
export const addGate = (eventId: string, label: string) => api.post<EventSummary>(`/admin/events/${eventId}/gates`, { label });
export const renameGate = (eventId: string, gateId: string, label: string) =>
  api.put<EventSummary>(`/admin/events/${eventId}/gates/${gateId}`, { label });
export const removeGate = (eventId: string, gateId: string) => api.del<EventSummary>(`/admin/events/${eventId}/gates/${gateId}`);

// --- Assignments ---
export const listAssignments = (eventId: string) => api.get<Assignment[]>(`/admin/events/${eventId}/staff`);
export const assignStaff = (eventId: string, staffId: string, gateId: string | null) =>
  api.put<Assignment[]>(`/admin/events/${eventId}/staff/${staffId}`, { gateId });
export const unassignStaff = (eventId: string, staffId: string) => api.del<Assignment[]>(`/admin/events/${eventId}/staff/${staffId}`);

// --- Tickets ---
export const listTickets = (
  eventId: string,
  params: { status?: string; search?: string; complimentary?: boolean; limit: number; offset: number }
) => api.get<{ tickets: Ticket[]; total: number }>(`/admin/events/${eventId}/tickets`, params);
export const issueTickets = (eventId: string, tickets: NewTicket[], comp?: CompOptions) =>
  api.post<Ticket[]>(`/admin/events/${eventId}/tickets`, { tickets, ...comp });
export const updateTicket = (code: string, body: Partial<Omit<NewTicket, "ticketCode">>) =>
  api.put<Ticket>(`/admin/tickets/${encodeURIComponent(code)}`, body);
export const voidTicket = (code: string) => api.put<Ticket>(`/admin/tickets/${encodeURIComponent(code)}/void`);
export const resetTicket = (code: string) => api.put<Ticket>(`/admin/tickets/${encodeURIComponent(code)}/reset`);

// --- Scans ---
export const listScans = (eventId: string, params: { outcome?: string; limit: number; offset: number }) =>
  api.get<ScanLog[]>(`/admin/events/${eventId}/scans`, params);

// --- Ticket types (an event's, or a season's: season tickets) ---
export type TypesOwner = { kind: "event" | "season"; id: string };
const typesPath = (o: TypesOwner) => `/admin/${o.kind === "event" ? "events" : "seasons"}/${o.id}/ticket-types`;
export const listTypes = (o: TypesOwner) => api.get<TicketType[]>(typesPath(o));
export const createType = (o: TypesOwner, body: TicketTypeInput) => api.post<TicketType>(typesPath(o), body);
export const updateType = (o: TypesOwner, typeId: string, body: Partial<TicketTypeInput & { isActive: boolean }>) =>
  api.put<TicketType>(`${typesPath(o)}/${typeId}`, body);
export const deleteType = (o: TypesOwner, typeId: string) => api.del(`${typesPath(o)}/${typeId}`);
export const listTicketTypes = (eventId: string) => listTypes({ kind: "event", id: eventId });

// --- Categories (the GatePass site's kinds of event, its menu) ---
export interface Category {
  id: string;
  name: string;
  /** Hidden categories stay on their events but aren't offered or shown on the site's menu. */
  isActive: boolean;
  eventCount: number;
  /** Sports: its events have a sport and seasons, so it can't be deleted. */
  builtIn: boolean;
}
export const listCategories = () => api.get<Category[]>("/admin/categories");
export const createCategory = (name: string) => api.post<Category>("/admin/categories", { name });
export const updateCategory = (categoryId: string, body: Partial<{ name: string; isActive: boolean }>) =>
  api.put<Category>(`/admin/categories/${categoryId}`, body);
/** Every category's id, in the new order. */
export const reorderCategories = (ids: string[]) => api.put<Category[]>("/admin/categories/order", { ids });
/** 409 when events use it, or it's built in (hide it instead). */
export const deleteCategory = (categoryId: string) => api.del(`/admin/categories/${categoryId}`);

// --- Sports (the GatePass site's Sports section) ---
export interface Sport {
  id: string;
  name: string;
  /** Hidden sports stay on their events but aren't offered or shown as filters. */
  isActive: boolean;
  eventCount: number;
  seasonCount: number;
}
export const listSports = () => api.get<Sport[]>("/admin/sports");
export const createSport = (name: string) => api.post<Sport>("/admin/sports", { name });
export const updateSport = (sportId: string, body: Partial<{ name: string; isActive: boolean }>) => api.put<Sport>(`/admin/sports/${sportId}`, body);
/** 409 when events or seasons use it (hide it instead). */
export const deleteSport = (sportId: string) => api.del(`/admin/sports/${sportId}`);

// --- Seasons (events sold together with season tickets) ---
export interface SeasonEvent {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string | null;
  venue: string;
  city: string | null;
  ended: boolean;
}
export interface Season {
  id: string;
  name: string;
  sportId: string | null;
  sport: string | null;
  country: string | null;
  description: string | null;
  bannerId: string | null;
  organizerName: string | null;
  isFeatured: boolean;
  isListed: boolean;
  isActive: boolean;
  events: SeasonEvent[];
  /** Season tickets sold (QR codes, not voided) and their value. */
  sold: number;
  revenue: number;
  currency: string;
  createdAt: string;
}
export type SeasonInput = {
  name: string;
  sportId: string;
  country: string;
  description: string | null;
  bannerId: string | null;
  organizerName: string | null;
  isFeatured: boolean;
  isListed: boolean;
  isActive: boolean;
};
export const listSeasons = () => api.get<Season[]>("/admin/seasons");
export const getSeason = (seasonId: string) => api.get<Season>(`/admin/seasons/${seasonId}`);
export const createSeason = (body: Pick<SeasonInput, "name" | "sportId" | "country"> & Partial<Pick<SeasonInput, "organizerName">>) =>
  api.post<Season>("/admin/seasons", body);
export const updateSeason = (seasonId: string, body: Partial<SeasonInput>) => api.put<Season>(`/admin/seasons/${seasonId}`, body);
/** 409 once season tickets were bought (turn it off instead). */
export const deleteSeason = (seasonId: string) => api.del(`/admin/seasons/${seasonId}`);

// --- Images (event banners, ticket artwork) ---
/** `purpose: "banner"`: the server checks it is 16:9 and at least 1200 × 675. */
export const uploadImage = (dataUrl: string, purpose?: "banner") =>
  api.post<{ id: string; url: string; contentType: string; size: number }>("/admin/media", { data: dataUrl, ...(purpose && { purpose }) });
/** Absolute URL of an uploaded image. */
export const mediaUrl = (id: string | null | undefined) => (id ? `${BASE_URL}/media/${id}` : null);
