import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { openPdfBlob } from "../dashboard/src/utils/pdfDelivery.js";

const originalWindow = globalThis.window;
const createdUrls = [];

afterEach(() => {
  for (const url of createdUrls.splice(0)) URL.revokeObjectURL(url);
  if (originalWindow === undefined) delete globalThis.window;
  else globalThis.window = originalWindow;
});

const prepareBrowserMock = () => {
  const scheduled = [];
  const assigned = [];
  globalThis.window = {
    location: { assign: (url) => assigned.push(url) },
    setTimeout: (callback, delay) => scheduled.push({ callback, delay }),
  };
  return { assigned, scheduled };
};

it("opens the generated PDF in the mobile preview window", async () => {
  const { assigned, scheduled } = prepareBrowserMock();
  const openedUrls = [];
  openPdfBlob(new Blob(["%PDF-1.4"], { type: "application/pdf" }), {
    closed: false,
    location: { replace: (url) => openedUrls.push(url) },
  });

  assert.equal(assigned.length, 0);
  assert.equal(openedUrls.length, 1);
  assert.match(openedUrls[0], /^blob:/);
  createdUrls.push(openedUrls[0]);
  assert.equal(scheduled[0].delay, 300_000);
});

it("opens the PDF in the current tab if the mobile preview window was blocked", async () => {
  const { assigned, scheduled } = prepareBrowserMock();
  openPdfBlob(new Blob(["%PDF-1.4"], { type: "application/pdf" }), null);

  assert.equal(assigned.length, 1);
  assert.match(assigned[0], /^blob:/);
  createdUrls.push(assigned[0]);
  assert.equal(scheduled[0].delay, 300_000);
});
