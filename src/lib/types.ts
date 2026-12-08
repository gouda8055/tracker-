// What each kind of record looks like (matches supabase/migrations).

export const PROJECT_STATUSES = ["Planned", "Active", "On hold", "Done"] as const;
export const PAYMENT_METHODS = ["UPI", "Cash", "Card", "Bank transfer", "Company card"] as const;
export const INCOME_METHODS = ["UPI", "Cash", "Card", "Bank transfer", "Cheque", "Other"] as const;
export const REIMBURSEMENT_STATUSES = ["Not claimable", "Claimed", "Reimbursed"] as const;
export const ATTENDED = ["yes", "no", "unknown"] as const;
export const OUTCOME_TYPES = ["outcome", "idea", "next_step"] as const;
export const FOLLOW_UP_STATUSES = ["New", "To follow up", "Waiting", "Done", "Not relevant"] as const;
export const CHANNELS = ["call", "WhatsApp", "email", "meeting", "event"] as const;
export const SOURCES = ["manual", "payment_scan", "import"] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type ReimbursementStatus = (typeof REIMBURSEMENT_STATUSES)[number];
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];
export type OutcomeType = (typeof OUTCOME_TYPES)[number];

/** Columns every table has. */
type Base = {
  id: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  is_sample: boolean;
};

export type Project = Base & {
  name: string;
  client_org: string | null;
  budget_inr: number | null;
  status: ProjectStatus;
  notes: string | null;
};

export type Category = Base & { name: string; colour: string };

export type Expense = Base & {
  amount_inr: number;
  date: string;
  category_id: string | null;
  vendor: string | null;
  payment_method: PaymentMethod;
  notes: string | null;
  project_id: string | null;
  event_id: string | null;
  gst_amount: number | null;
  gstin: string | null;
  reimbursement_status: ReimbursementStatus;
  upi_ref: string | null;
  txn_id: string | null;
  source: "manual" | "payment_scan" | "import";
};

export type Income = Base & {
  amount_inr: number;
  date: string;
  from_name: string | null;
  project_id: string | null;
  method: string;
  upi_ref: string | null;
  txn_id: string | null;
  notes: string | null;
  source: "manual" | "payment_scan" | "import";
};

export type EventRow = Base & {
  name: string;
  start_date: string;
  end_date: string | null;
  location: string | null;
  organizer: string | null;
  cost_inr: number | null;
  purpose: string | null;
  notes: string | null;
  project_id: string | null;
  attended: "yes" | "no" | "unknown";
  reminder_at: string | null;
};

export type EventOutcome = Base & {
  event_id: string;
  type: OutcomeType;
  text: string;
  done: boolean;
};

export type ContactRow = Base & {
  full_name: string;
  company: string | null;
  role: string | null;
  phones: string[];
  email: string | null;
  website: string | null;
  address: string | null;
  gstin: string | null;
  notes: string | null;
  met_at_event_id: string | null;
  follow_up_status: FollowUpStatus;
  next_follow_up_date: string | null;
  next_step: string | null;
  source: "manual" | "card_scan";
};

export type Interaction = Base & {
  contact_id: string;
  date: string;
  channel: (typeof CHANNELS)[number];
  summary: string;
  next_step: string | null;
};

export type Tag = Base & { name: string };

export type EntityType = "project" | "expense" | "income" | "event" | "contact";

export type EntityTag = Base & { tag_id: string; entity_type: EntityType; entity_id: string };

export type ActivityEntry = Base & {
  entity_type: string;
  entity_id: string | null;
  action: string;
  summary: string;
};

export type Settings = Base & {
  budget_warn_pct: number;
  backup_reminder_days: number;
  last_backup_at: string | null;
};

/** Database table for each kind of tagged record. */
export const TABLE_FOR: Record<EntityType, string> = {
  project: "projects",
  expense: "expenses",
  income: "incomes",
  event: "events",
  contact: "contacts",
};

/** All tables, in an order that is safe for inserting (parents before children). */
export const ALL_TABLES = [
  "settings",
  "categories",
  "tags",
  "projects",
  "events",
  "event_outcomes",
  "expenses",
  "incomes",
  "contacts",
  "interactions",
  "entity_tags",
  "activity_log",
] as const;
export type TableName = (typeof ALL_TABLES)[number];
