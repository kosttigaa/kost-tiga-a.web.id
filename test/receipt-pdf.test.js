import assert from "node:assert/strict";
import { it } from "node:test";
import { createReceiptPdf } from "../dashboard/src/receiptPdf.js";

it("generates a downloadable PDF containing the receipt details", async () => {
  const blob = await createReceiptPdf({
    rows: [
      ["No. Kuitansi:", "TRX-001"],
      ["Diterima dari:", "Contoh Penghuni"],
    ],
    amount: "Rp900.000",
  });

  assert.equal(blob.type, "application/pdf");
  const pdf = Buffer.from(await blob.arrayBuffer());
  assert.ok(pdf.length > 1000);
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert.match(pdf.toString("latin1"), /TRX-001/);
  assert.match(pdf.toString("latin1"), /Contoh Penghuni/);
  assert.match(pdf.toString("latin1"), /Rp900\.000/);
});
