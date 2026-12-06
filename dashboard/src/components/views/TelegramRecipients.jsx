import { useEffect, useState } from 'react';
import { Bell, Trash2 } from 'lucide-react';
import { addTelegramRecipient, fetchTelegramRecipients, removeTelegramRecipient } from '../../api';

export default function TelegramRecipients() {
  const [recipients, setRecipients] = useState([]);
  const [name, setName] = useState('');
  const [chatId, setChatId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchTelegramRecipients()
      .then((data) => { if (active) setRecipients(data.recipients); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const addRecipient = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await addTelegramRecipient(name, chatId.trim());
      setRecipients(data.recipients);
      setName('');
      setChatId('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeRecipient = async (recipient) => {
    if (!window.confirm(`Hapus penerima ${recipient.name}?`)) return;
    setError('');
    setBusy(true);
    try {
      const data = await removeTelegramRecipient(recipient.chatId);
      setRecipients(data.recipients);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[#e8e1d1] bg-white p-5 sm:p-6" aria-labelledby="telegram-title">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-[#e6f3ef] p-2 text-[#24634d]"><Bell className="h-5 w-5" /></span>
        <div>
          <h2 id="telegram-title" className="text-lg font-extrabold text-[#242d29]">Notifikasi Telegram</h2>
          <p className="mt-1 text-sm text-[#6d716a]">Penerima mendapat pesan saat ada pendaftaran baru.</p>
        </div>
      </div>
      <p className="mt-4 text-sm text-[#6d716a]">
        Setiap penerima harus membuka bot dan menekan Mulai. Masukkan ID chat pribadi berupa angka, bukan nama pengguna.
        Token bot harus diatur pada server situs.
      </p>
      {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <form onSubmit={addRecipient} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="text-sm font-bold text-[#3c4540]">
          Nama penerima
          <input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="mt-1 block w-full rounded-xl border border-[#d9d4c8] px-3 py-2 font-normal" />
        </label>
        <label className="text-sm font-bold text-[#3c4540]">
          ID chat Telegram
          <input required inputMode="numeric" pattern="[1-9][0-9]{0,15}" value={chatId} onChange={(event) => setChatId(event.target.value)} className="mt-1 block w-full rounded-xl border border-[#d9d4c8] px-3 py-2 font-normal" />
        </label>
        <button disabled={busy || loading} className="min-h-10 rounded-xl bg-[#1f3028] px-4 font-bold text-white disabled:opacity-50">Tambah</button>
      </form>
      {loading ? <p className="mt-4 text-sm text-[#6d716a]">Memuat penerima...</p> : (
        <ul className="mt-4 divide-y divide-[#eee9df]">
          {recipients.map((recipient) => (
            <li key={recipient.chatId} className="flex items-center justify-between gap-3 py-3">
              <div><p className="font-bold text-[#242d29]">{recipient.name}</p><p className="text-sm text-[#6d716a]">ID: {recipient.chatId}</p></div>
              <button type="button" disabled={busy} onClick={() => removeRecipient(recipient)} aria-label={`Hapus ${recipient.name}`} className="rounded-lg p-2 text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
          {recipients.length === 0 && !error && <li className="py-3 text-sm text-[#6d716a]">Belum ada penerima.</li>}
        </ul>
      )}
    </section>
  );
}
