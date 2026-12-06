import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export async function notifyRegistration({ dbPath, token, apiBase = 'https://api.telegram.org', registration }) {
  if (!existsSync(dbPath)) {
    if (token) console.error('Notifikasi Telegram gagal: database dashboard tidak ditemukan.');
    return;
  }

  let recipients;
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const table = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'telegram_recipients'").get();
    recipients = table ? db.prepare('SELECT chat_id FROM telegram_recipients').all() : [];
  } finally {
    db.close();
  }

  if (recipients.length === 0) return;
  if (!token) {
    console.error('Notifikasi Telegram gagal: TELEGRAM_BOT_TOKEN belum diatur.');
    return;
  }

  const text = `Pendaftaran baru: ${registration.kost}\nID: ${registration.id}\nBuka dashboard untuk melihat detail.`;
  await Promise.all(recipients.map(async ({ chat_id }) => {
    try {
      const response = await fetch(`${apiBase}/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ chat_id, text }),
        signal: AbortSignal.timeout(8000),
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) throw new Error(`HTTP ${response.status}`);
    } catch (error) {
      console.error(`Notifikasi Telegram gagal untuk penerima ${chat_id}: ${error.name === 'TimeoutError' ? 'waktu habis' : 'pengiriman ditolak atau koneksi gagal'}.`);
    }
  }));
}
