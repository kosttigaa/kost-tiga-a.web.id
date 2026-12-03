import assert from "node:assert/strict";
import { it } from "node:test";
import { printReceipt, saveNativeReceipt } from "../dashboard/src/utils/receiptActions.js";

it("sends the PDF and print request to the Android receipt plugin", async () => {
  const calls = [];
  const plugin = {
    savePdf: async (data) => calls.push(data),
    printReceipt: async () => calls.push("print"),
  };
  const capacitor = {
    isNativePlatform: () => true,
    isPluginAvailable: (name) => name === "ReceiptActions",
    Plugins: { ReceiptActions: plugin },
  };
  const originalReader = globalThis.FileReader;
  globalThis.FileReader = class {
    readAsDataURL(blob) {
      assert.equal(blob.type, "application/pdf");
      this.result = "data:application/pdf;base64,JVBERi0=";
      this.onload();
    }
  };
  try {
    await saveNativeReceipt(new Blob(["%PDF-"], { type: "application/pdf" }), "kuitansi-1.pdf", capacitor);
    await printReceipt(capacitor);
    assert.deepEqual(calls, [{ data: "JVBERi0=", fileName: "kuitansi-1.pdf" }, "print"]);
  } finally {
    globalThis.FileReader = originalReader;
  }
});

it("reports that older Android apps need an update", async () => {
  const oldApp = { isNativePlatform: () => true, isPluginAvailable: () => false };
  await assert.rejects(printReceipt(oldApp), /Perbarui aplikasi Android/);
  await assert.rejects(saveNativeReceipt(new Blob(), "kuitansi.pdf", oldApp), /Perbarui aplikasi Android/);
});

it("keeps browser printing available", async () => {
  const originalWindow = globalThis.window;
  let printed = false;
  globalThis.window = { print: () => { printed = true; } };
  try {
    await printReceipt({ isNativePlatform: () => false });
    assert.equal(printed, true);
  } finally {
    globalThis.window = originalWindow;
  }
});
