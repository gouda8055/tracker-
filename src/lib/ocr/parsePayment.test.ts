// All screenshots here are made-up text in the style of each app.
import { describe, expect, it } from "vitest";
import { parsePayment } from "./parsePayment";

describe("parsePayment", () => {
  it("reads a PhonePe 'Paid to' screen", () => {
    const r = parsePayment(`
      Transaction Successful
      04:30 pm on 08 Dec 2026
      Paid to
      Sample Chai Stall
      samplechai@ybl
      ₹1,250
      Transfer Details
      Transaction ID
      T2612081630123456789
      Debited from
      XXXXXXXX1234 ₹1,250
      UTR: 412345678901
      Powered by PhonePe
    `);
    expect(r.app).toBe("PhonePe");
    expect(r.direction).toBe("expense");
    expect(r.status).toBe("success");
    expect(r.amount).toBe(1250);
    expect(r.counterparty).toBe("Sample Chai Stall");
    expect(r.upiId).toBe("samplechai@ybl");
    expect(r.txnId).toBe("T2612081630123456789");
    expect(r.utr).toBe("412345678901");
    expect(r.date).toBe("2026-12-08");
    expect(r.time).toBe("16:30");
    expect(r.lowConfidence).toEqual([]);
  });

  it("reads a PhonePe 'Received from' screen", () => {
    const r = parsePayment(`
      Received Successfully
      11:05 am on 2 Nov 2026
      Received from
      Fictional Client Co
      ₹ 45,000.00
      Credited to
      XXXXXX9876
      Transaction ID T2611021105987654321
    `);
    expect(r.direction).toBe("income");
    expect(r.amount).toBe(45000);
    expect(r.counterparty).toBe("Fictional Client Co");
    expect(r.date).toBe("2026-11-02");
    expect(r.time).toBe("11:05");
  });

  it("reads a Google Pay receipt", () => {
    const r = parsePayment(`
      ₹560
      Completed
      8 Dec 2026, 9:15 pm
      To: Example Print House
      From: My Bank Account
      UPI transaction ID
      398765432109
      Google transaction ID
      CICAgKdemo1234x
      exampleprint@okaxis
    `);
    expect(r.app).toBe("Google Pay");
    expect(r.amount).toBe(560);
    expect(r.counterparty).toBe("Example Print House");
    expect(r.utr).toBe("398765432109");
    expect(r.txnId).toBe("CICAgKdemo1234x");
    expect(r.upiId).toBe("exampleprint@okaxis");
    expect(r.time).toBe("21:15");
  });

  it("reads a Paytm screen with Rs. and a numeric date", () => {
    const r = parsePayment(`
      Paytm
      Paid Successfully to
      Imaginary Cabs
      Rs. 349
      08/12/2026 07:45 PM
      UPI Ref No: 334455667788
      Order ID: 20261208123456
    `);
    expect(r.app).toBe("Paytm");
    expect(r.direction).toBe("expense");
    expect(r.amount).toBe(349);
    expect(r.counterparty).toBe("Imaginary Cabs");
    expect(r.date).toBe("2026-12-08");
    expect(r.utr).toBe("334455667788");
    expect(r.txnId).toBe("20261208123456");
  });

  it("flags failed and pending payments", () => {
    expect(parsePayment("Payment Failed\nPaid to Demo Shop\n₹100").status).toBe("failed");
    expect(parsePayment("Payment Pending\nSent to Demo Shop\n₹100").status).toBe("pending");
  });

  it("never takes an account number as amount or reference", () => {
    const r = parsePayment(`Sent to Demo Person\n₹200\nA/c No 123456789012\nDebited from XXXX5678`);
    expect(r.amount).toBe(200);
    expect(r.utr).toBe("");
    expect(JSON.stringify(r)).not.toContain("123456789012");
  });

  it("flags what it could not find", () => {
    const r = parsePayment("hello world");
    expect(r.lowConfidence).toEqual(expect.arrayContaining(["amount", "counterparty", "date", "direction"]));
  });
});
