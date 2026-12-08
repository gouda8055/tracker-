// Tests use made-up names, numbers and companies only.
import { describe, expect, it } from "vitest";
import { normalisePhone, parseCard } from "./parseCard";

describe("parseCard", () => {
  it("reads a typical Indian business card", () => {
    const text = `
      Priya Testwala
      Founder & CEO
      Example Widgets Pvt Ltd
      Mob: +91 98765 43210
      Tel: 080 2345 6789
      priya@examplewidgets.in
      www.examplewidgets.in
      #12, 3rd Cross, Fictional Layout
      Bengaluru, Karnataka 560001
      GSTIN: 29ABCDE1234F1Z5
    `;
    const { fields, lowConfidence } = parseCard(text);
    expect(fields.full_name).toBe("Priya Testwala");
    expect(fields.role).toBe("Founder & CEO");
    expect(fields.company).toBe("Example Widgets Pvt Ltd");
    expect(fields.phones).toBe("+91 98765 43210, 08023456789");
    expect(fields.email).toBe("priya@examplewidgets.in");
    expect(fields.website).toBe("www.examplewidgets.in");
    expect(fields.address).toBe("#12, 3rd Cross, Fictional Layout, Bengaluru, Karnataka 560001");
    expect(fields.gstin).toBe("29ABCDE1234F1Z5");
    expect(lowConfidence).toEqual([]);
  });

  it("finds the company from the email domain", () => {
    const { fields } = parseCard(`Rohan Imaginary\nSenior Engineer\nZeptoBlocks\nrohan@zeptoblocks.com\n9123456780`);
    expect(fields.company).toBe("ZeptoBlocks");
    expect(fields.role).toBe("Senior Engineer");
    expect(fields.full_name).toBe("Rohan Imaginary");
    expect(fields.phones).toBe("+91 91234 56780");
  });

  it("does not take a company from a free email domain", () => {
    const { fields } = parseCard(`Meera Placeholder\nGmail Fans Club\nmeera.p@gmail.com`);
    expect(fields.company).toBe("");
  });

  it("picks the biggest line as the name when sizes are known", () => {
    const { fields } = parseCard([
      { text: "Sample Studio LLP", height: 30, confidence: 90 },
      { text: "Arjun Notreal", height: 48, confidence: 92 },
      { text: "Creative Lead", height: 20, confidence: 88 },
      { text: "Kavya Smallprint", height: 14, confidence: 85 },
    ]);
    expect(fields.full_name).toBe("Arjun Notreal");
    expect(fields.company).toBe("Sample Studio LLP");
    expect(fields.role).toBe("Creative Lead");
  });

  it("flags unsure lines and missing name/phone", () => {
    const { lowConfidence } = parseCard([
      { text: "Fake Labs", confidence: 60 },
      { text: "hello@fakelabs.io", confidence: 95 },
    ]);
    expect(lowConfidence).toContain("company");
    expect(lowConfidence).toContain("full_name");
    expect(lowConfidence).toContain("phones");
    expect(lowConfidence).not.toContain("email");
  });

  it("reads two numbers on one line and email with stray spaces", () => {
    const { fields } = parseCard(`Dev Madeup\n+91-99887-76655 / 0 98877 66554\ndev @ example.co.in`);
    expect(fields.phones).toBe("+91 99887 76655, +91 98877 66554");
    expect(fields.email).toBe("dev@example.co.in");
    expect(fields.website).toBe("");
  });
});

describe("normalisePhone", () => {
  it("accepts mobiles with or without +91 / 0", () => {
    expect(normalisePhone("9876543210")).toBe("+91 98765 43210");
    expect(normalisePhone("+91 98765-43210")).toBe("+91 98765 43210");
    expect(normalisePhone("09876543210")).toBe("+91 98765 43210");
  });
  it("accepts landlines with an STD code", () => {
    expect(normalisePhone("022-2345 6789")).toBe("02223456789");
  });
  it("rejects things that are not phone numbers", () => {
    expect(normalisePhone("12345")).toBeNull();
    expect(normalisePhone("1234567890")).toBeNull(); // no 0/+91 and not a mobile
  });
});
