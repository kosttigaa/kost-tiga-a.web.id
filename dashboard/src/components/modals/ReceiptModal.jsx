import { useEffect, useState } from 'react';
import { Printer, Download } from 'lucide-react';
import Logo3A from '../common/Logo3A';
import { formatDate, formatRupiah, getRoomLocation, formatTransactionNote } from '../../utils/formatters';
import { printReceipt, saveNativeReceipt } from '../../utils/receiptActions';

export default function ReceiptModal({
  receiptTrx,
  roomByNumber,
  onClose,
}) {
  const [pdf, setPdf] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [actionError, setActionError] = useState('');
  const [saving, setSaving] = useState(false);
  const isNative = window.Capacitor?.isNativePlatform?.() === true;

  useEffect(() => {
    let cancelled = false;
    let url;
    const preparePdf = async () => {
      try {
        const { createReceiptPdf } = await import('../../receiptPdf');
        const blob = await createReceiptPdf({
          amount: formatRupiah(receiptTrx.amount),
          rows: [
            ['No. Kuitansi:', receiptTrx.id],
            ['Tanggal Pembayaran:', formatDate(receiptTrx.date)],
            ['Diterima dari:', receiptTrx.tenantName],
            ['Untuk Sewa:', getRoomLocation(receiptTrx.roomNumber, roomByNumber)],
            ['Keterangan:', formatTransactionNote(receiptTrx, roomByNumber)],
          ],
        });
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPdf({ blob, url, receiptTrx, roomByNumber });
      } catch (error) {
        console.error('Gagal membuat PDF kuitansi:', error);
        if (!cancelled) setPdf({ error: true, receiptTrx, roomByNumber });
      }
    };
    preparePdf();
    return () => {
      cancelled = true;
      if (url) window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    };
  }, [receiptTrx, roomByNumber, attempt]);

  const currentPdf = pdf?.receiptTrx === receiptTrx && pdf?.roomByNumber === roomByNumber ? pdf : null;

  const handleAction = async (action) => {
    setActionError('');
    try {
      await action();
    } catch (error) {
      console.error('Gagal memproses kuitansi:', error);
      setActionError(error.message || 'Gagal memproses kuitansi. Silakan coba lagi.');
    }
  };

  const handleSave = () => handleAction(async () => {
    setSaving(true);
    try {
      await saveNativeReceipt(currentPdf.blob, `kuitansi-${receiptTrx.id}.pdf`);
    } finally {
      setSaving(false);
    }
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 print:p-0 print:bg-transparent print:static"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-4 sm:p-6 border border-slate-200 print:border-none print:shadow-none print:p-0 print:max-w-none max-h-[94dvh] sm:max-h-[90dvh] print:max-h-none flex flex-col">
        <div className="overflow-y-auto min-h-0 flex-1 print:overflow-visible">
        <div id="receipt-area" className="relative border-2 border-dashed border-[#bca878] p-4 sm:p-6 rounded-2xl bg-[#fffdf8]">
          <div className="text-center pb-4 border-b border-dashed border-slate-300">
            <div className="flex justify-center mb-2">
              <Logo3A size="lg" className="brand-logo-print" />
            </div>
            <h3 className="font-extrabold text-slate-900 text-lg font-heading tracking-tight">KOST TIGA A</h3>
            <p className="text-xs text-slate-500 font-medium">Jatimakmur, Pondok Gede, Bekasi</p>
            <p className="text-xs text-slate-500">08990004926</p>
          </div>

          <div className="py-4 space-y-2.5 text-xs text-slate-600">
            <div className="flex justify-between items-start gap-3">
              <span className="shrink-0">No. Kuitansi:</span>
              <span className="font-mono font-bold text-slate-900 text-right min-w-0 break-words">{receiptTrx.id}</span>
            </div>
            <div className="flex justify-between items-start gap-3">
              <span className="shrink-0">Tanggal Pembayaran:</span>
              <span className="font-medium text-slate-800 text-right min-w-0 break-words">{formatDate(receiptTrx.date)}</span>
            </div>
            <div className="flex justify-between items-start gap-3">
              <span className="shrink-0">Diterima dari:</span>
              <span className="font-bold text-slate-900 text-right min-w-0 break-words">{receiptTrx.tenantName}</span>
            </div>
            <div className="flex justify-between items-start gap-3">
              <span className="shrink-0">Untuk Sewa:</span>
              <span className="font-bold text-slate-900 text-right min-w-0 break-words">{getRoomLocation(receiptTrx.roomNumber, roomByNumber)}</span>
            </div>
            <div className="flex justify-between items-start gap-3">
              <span className="shrink-0">Keterangan:</span>
              <span className="text-slate-700 text-right min-w-0 break-words">{formatTransactionNote(receiptTrx, roomByNumber)}</span>
            </div>
          </div>

          <div className="py-3 my-2 border-t border-b border-dashed border-slate-300 flex flex-wrap justify-between items-center gap-2 bg-[#eeeadf]/60 px-3 rounded-lg">
            <span className="text-xs sm:text-sm font-bold text-slate-800 uppercase">Jumlah Bayar:</span>
            <span className="text-base sm:text-lg font-black text-[#1f3028] whitespace-nowrap">{formatRupiah(receiptTrx.amount)}</span>
          </div>

          <div className="pt-10 flex justify-between items-end gap-3 text-[11px] text-slate-500">
            <div>
              <p className="italic font-bold text-[#354c3f]">Status: LUNAS SAH</p>
              <p className="text-[10px] text-slate-400">Dicetak digital otomatis</p>
            </div>
            <div className="text-center shrink-0">
              <p className="mb-8">Pengelola Kost,</p>
              <p className="font-bold text-slate-900 border-t border-slate-400 pt-1">Kost Tiga A</p>
            </div>
          </div>

          <div
            aria-label="Stempel Lunas"
            className="pointer-events-none select-none absolute bottom-16 left-4 sm:left-7 -rotate-12 border-[3px] border-double border-red-600/85 text-red-600/90 px-3 py-1 rounded-sm bg-red-50/15 flex items-center justify-center"
          >
            <span className="block text-sm font-black tracking-[0.22em] pl-[0.22em] leading-none">
              LUNAS
            </span>
          </div>
        </div>
        </div>

        <div className="mt-4 sm:mt-5 flex flex-wrap gap-2 justify-end shrink-0 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-initial justify-center min-h-[40px] px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer text-center"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => handleAction(() => printReceipt())}
            className="flex-1 sm:flex-initial justify-center min-h-[40px] px-4 py-2.5 bg-[#354c3f] hover:bg-[#1f3028] text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow cursor-pointer text-center"
          >
            <Printer className="w-4 h-4" /> Cetak
          </button>
          {currentPdf?.url && isNative ? (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="flex-1 sm:flex-initial justify-center min-h-[40px] px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow cursor-pointer text-center disabled:opacity-60"
            >
              <Download className="w-4 h-4" /> {saving ? 'Menyimpan...' : 'Simpan PDF'}
            </button>
          ) : currentPdf?.url ? (
            <a
              href={currentPdf.url}
              download={`kuitansi-${receiptTrx.id}.pdf`}
              className="flex-1 sm:flex-initial justify-center min-h-[40px] px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow cursor-pointer text-center"
            >
              <Download className="w-4 h-4" /> Simpan PDF
            </a>
          ) : (
            <button
              type="button"
              disabled={!currentPdf?.error}
              onClick={() => {
                setPdf(null);
                setAttempt((value) => value + 1);
              }}
              className="flex-1 sm:flex-initial justify-center min-h-[40px] px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow cursor-pointer text-center disabled:opacity-60 disabled:cursor-wait"
            >
              <Download className="w-4 h-4" /> {currentPdf?.error ? 'Coba lagi' : 'Menyiapkan PDF...'}
            </button>
          )}
        </div>
        {currentPdf?.error && <p role="alert" className="mt-2 text-right text-xs text-red-700 print:hidden">Gagal membuat PDF kuitansi. Silakan coba lagi.</p>}
        {actionError && <p role="alert" className="mt-2 text-right text-xs text-red-700 print:hidden">{actionError}</p>}
      </div>
    </div>
  );
}

