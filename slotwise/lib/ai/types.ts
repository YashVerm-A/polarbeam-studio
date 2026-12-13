import type { AiChannel, AiSession, Tenant } from "@prisma/client";

export type AssistantLanguage = "en" | "hi" | "hinglish";

export type AssistantSessionState = {
  stage?:
    | "idle"
    | "choose_service"
    | "choose_date"
    | "choose_time"
    | "ask_name"
    | "ask_phone"
    | "confirm"
    | "cancel_pick"
    | "cancel_confirm"
    | "reschedule_pick"
    | "reschedule_date"
    | "reschedule_time";
  language?: AssistantLanguage;
  phonePurpose?: "book" | "cancel" | "reschedule";
  serviceId?: string;
  staffId?: string;
  dateKey?: string;
  offered?: { startAt: string; staffId: string; label: string }[];
  pendingBookings?: { id: string; label: string; service: string; serviceId: string; staffId: string }[];
  pendingStartAt?: string;
  name?: string;
  phone?: string;
  cancelBookingId?: string;
  rescheduleBookingId?: string;
  lastBookingToken?: string;
};

export type AssistantTurnInput = {
  tenant: Tenant;
  channel: AiChannel;
  sessionId?: string;
  phone?: string;
  message: string;
  customerName?: string;
};

export type AssistantTurnResult = {
  sessionId: string;
  reply: string;
  state: AssistantSessionState;
  handedOff: boolean;
  language: AssistantLanguage;
  quickReplies?: string[];
  bookingToken?: string;
  paymentRequired?: boolean;
  depositInr?: number;
};

export type AssistantSessionRecord = AiSession;

export type ToolName =
  | "list_services"
  | "check_availability"
  | "next_available_dates"
  | "create_booking"
  | "list_upcoming_bookings"
  | "cancel_booking"
  | "reschedule_booking"
  | "business_facts";

export type ToolCallResult = {
  ok: boolean;
  data?: unknown;
  error?: string;
  summary: string;
};
