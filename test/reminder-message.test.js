import assert from "node:assert/strict";
import { it } from "node:test";
import { formatWhatsAppReminder } from "../dashboard/src/utils/formatters.js";

it("formats the requested reminder with room, due date, and rent", () => {
  const rooms = new Map([["107", { number: "107", locationId: "athaya", price: 900000 }]]);
  const tenant = { name: "Contoh", roomNumber: "107", dueDate: "2026-12-04" };

  assert.equal(
    formatWhatsAppReminder(tenant, rooms),
    "Assalamu'alaikum wr wb\nKami ingin menginfokan bahwa sewa Kost Putri: Athaya - Kamar 07 jatuh tempo pada 04-12-2026 sebesar Rp\u00a0900.000\n\nQRIS pembayaran: https://kost-tiga-a.web.id/img/QrisStatisAthaya%20Alya%20Andayani.png\n\nMohon konfirmasi pembayaran jika sudah ditransfer ya. Terima kasih! 🙏",
  );
  assert.match(formatWhatsAppReminder(tenant, rooms, "2027-01-04"), /jatuh tempo pada 04-01-2027/);
});
