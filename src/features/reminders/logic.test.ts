import { describe, expect, it } from "vitest";
import {
  daysUntil,
  dueState,
  ITR_OPTIONS,
  itrReminder,
  nextDateOn,
  nextDueDate,
  ordinal,
  quietContacts,
  suggestBills,
  TAX_PRESETS,
} from "./logic";

describe("dates", () => {
  it("counts days", () => {
    expect(daysUntil("2026-12-15", "2026-12-12")).toBe(3);
    expect(daysUntil("2026-12-10", "2026-12-12")).toBe(-2);
    expect(daysUntil("2027-01-01", "2026-12-31")).toBe(1);
  });

  it("works out the due state", () => {
    expect(dueState("2026-12-11", "2026-12-12", 3)).toBe("overdue");
    expect(dueState("2026-12-12", "2026-12-12", 3)).toBe("today");
    expect(dueState("2026-12-15", "2026-12-12", 3)).toBe("soon");
    expect(dueState("2026-12-16", "2026-12-12", 3)).toBe("later");
    expect(dueState("2026-12-13", "2026-12-12", 0)).toBe("later");
  });

  it("repeats like the database does", () => {
    expect(nextDueDate("2027-01-31", "monthly", 31)).toBe("2027-02-28");
    expect(nextDueDate("2027-02-28", "monthly", 31)).toBe("2027-03-31");
    expect(nextDueDate("2026-12-10", "monthly", 10)).toBe("2027-01-10");
    expect(nextDueDate("2026-06-15", "quarterly")).toBe("2026-09-15");
    expect(nextDueDate("2026-11-30", "half-yearly")).toBe("2027-05-30");
    expect(nextDueDate("2028-02-29", "yearly", 29)).toBe("2029-02-28");
    expect(nextDueDate("2026-07-31", "none")).toBeNull();
  });

  it("finds the next date on given months", () => {
    expect(nextDateOn([7], 31, "2026-12-12")).toBe("2027-07-31");
    expect(nextDateOn([3, 6, 9, 12], 15, "2026-12-12")).toBe("2026-12-15");
    expect(nextDateOn([3, 6, 9, 12], 15, "2026-12-16")).toBe("2027-03-15");
    expect(nextDateOn([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 11, "2026-12-11")).toBe("2026-12-11");
    expect(nextDateOn([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 31, "2027-02-10")).toBe("2027-02-28");
  });

  it("writes ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 31].map(ordinal)).toEqual([
      "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "31st",
    ]);
  });
});

describe("tax presets", () => {
  const today = "2026-12-12";
  it("makes four TDS return reminders on the right dates", () => {
    const items = TAX_PRESETS.find((p) => p.key === "tds-returns")!.items(today);
    expect(items.map((i) => i.due_date)).toEqual(["2027-07-31", "2027-10-31", "2027-01-31", "2027-05-31"]);
    expect(items.every((i) => i.repeat === "yearly")).toBe(true);
  });
  it("uses the next upcoming date for monthly ones", () => {
    const [gstr1] = TAX_PRESETS.find((p) => p.key === "gstr1")!.items(today);
    expect(gstr1.due_date).toBe("2027-01-11");
    const [gstr3b] = TAX_PRESETS.find((p) => p.key === "gstr3b")!.items(today);
    expect(gstr3b.due_date).toBe("2026-12-20");
  });
  it("sets the ITR date by kind of taxpayer", () => {
    expect(itrReminder(ITR_OPTIONS[1], today).due_date).toBe("2027-08-31");
    expect(itrReminder(ITR_OPTIONS[0], "2027-07-31").due_date).toBe("2027-07-31");
  });
});

describe("bill suggestions", () => {
  const rows = [
    { vendor: "BESCOM", amount_inr: 1100, date: "2026-10-08", category_id: "c1" },
    { vendor: "bescom ", amount_inr: 1250, date: "2026-11-09", category_id: "c1" },
    { vendor: "Airtel", amount_inr: 799, date: "2026-11-02", category_id: null },
    { vendor: "Airtel", amount_inr: 799, date: "2026-11-20", category_id: null },
    { vendor: "Cafe", amount_inr: 200, date: "2026-11-02", category_id: null },
    { vendor: null, amount_inr: 50, date: "2026-10-02", category_id: null },
  ];
  it("finds vendors paid in two or more months", () => {
    const out = suggestBills(rows, []);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ vendor: "bescom", amount: 1250, day: 9, months: 2, category_id: "c1" });
  });
  it("skips vendors already set up", () => {
    expect(suggestBills(rows, ["Bescom"])).toHaveLength(0);
  });
});

describe("quiet contacts", () => {
  const today = "2026-12-12";
  const contacts = [
    { id: "a", created_at: "2026-01-01T10:00:00Z", follow_up_status: "New", next_follow_up_date: null },
    { id: "b", created_at: "2026-01-01T10:00:00Z", follow_up_status: "Waiting", next_follow_up_date: null },
    { id: "c", created_at: "2026-12-01T10:00:00Z", follow_up_status: "New", next_follow_up_date: null },
    { id: "d", created_at: "2026-01-01T10:00:00Z", follow_up_status: "Done", next_follow_up_date: null },
    { id: "e", created_at: "2026-01-01T10:00:00Z", follow_up_status: "New", next_follow_up_date: "2026-12-20" },
    { id: "f", created_at: "2026-01-01T10:00:00Z", follow_up_status: "New", next_follow_up_date: "2026-11-20" },
  ];
  const interactions = [
    { contact_id: "a", date: "2026-10-01" },
    { contact_id: "a", date: "2026-08-01" },
    { contact_id: "b", date: "2026-12-01" },
  ];
  it("lists people not contacted for 30 days, oldest first", () => {
    const out = quietContacts(contacts, interactions, today, 30);
    expect(out.map((o) => o.id)).toEqual(["f", "a"]);
    expect(out.find((o) => o.id === "a")!.last).toBe("2026-10-01");
    expect(out.find((o) => o.id === "f")!.last).toBeNull();
  });
});
