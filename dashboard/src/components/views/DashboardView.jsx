import {
  Plus,
  DollarSign,
  BedDouble,
  TrendingUp,
  TrendingDown,
  Clock,
  Send,
} from 'lucide-react';
import {
  formatRupiah,
  formatDate,
  getRoomDisplayNumber,
  getRoomLocation,
} from '../../utils/formatters';

export default function DashboardView({
  occupancyRate,
  occupiedRooms,
  availableRooms,
  maintenanceRooms,
  totalIncome,
  totalExpense,
  netProfit,
  overdueTenants,
  openComplaints,
  roomByNumber,
  onOpenCheckIn,
  onOpenTrxModal,
  onOpenComplaintModal,
  onSelectTab,
  onSendWhatsAppReminder,
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-[26px] sm:text-[32px] font-extrabold text-[#242d29] font-heading tracking-[-0.025em] leading-tight">
            Dashboard
          </h1>
          <p className="text-[14px] text-[#6d716a] mt-1">
            Ringkasan operasional, ketersediaan kamar, dan keuangan kost dalam satu halaman.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={onOpenCheckIn}
            className="flex-1 sm:flex-initial justify-center min-h-[42px] px-4 bg-[#354c3f] hover:bg-[#1f3028] text-white rounded-[10px] text-[13px] font-bold flex items-center gap-2 shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Check-in Baru
          </button>
          <button
            type="button"
            onClick={onOpenTrxModal}
            className="flex-1 sm:flex-initial justify-center min-h-[42px] px-4 bg-[#1f3028] hover:bg-[#17251e] text-white rounded-[10px] text-[13px] font-bold flex items-center gap-2 shadow-sm transition cursor-pointer"
          >
            <DollarSign className="w-4 h-4" /> Catat Kas
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between overflow-hidden">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-400">Tingkat Hunian</span>
            <div className="p-1.5 sm:p-2 bg-[#eeeadf] text-[#354c3f] rounded-lg border border-[#e8e1d1] shrink-0"><BedDouble className="w-4 h-4 sm:w-5 sm:h-5" /></div>
          </div>
          <div className="mt-2 sm:mt-3">
            <div className="text-xl sm:text-2xl font-bold text-slate-900">{occupancyRate}%</div>
            <div className="flex flex-wrap items-center gap-1 sm:gap-2 mt-1 text-[11px] sm:text-xs text-slate-500">
              <span className="font-medium text-emerald-600">{occupiedRooms} Terisi</span>
              <span>•</span>
              <span className="text-slate-500">{availableRooms} Kosong</span>
              <span>•</span>
              <span className="text-amber-600">{maintenanceRooms} Servis</span>
            </div>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2 sm:mt-3 overflow-hidden">
            <div className="bg-indigo-600 h-1.5 rounded-full" style={{ width: `${occupancyRate}%` }} />
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between overflow-hidden">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-400">Pemasukan</span>
            <div className="p-1.5 sm:p-2 bg-emerald-50 text-emerald-600 rounded-lg shrink-0"><TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" /></div>
          </div>
          <div className="mt-2 sm:mt-3">
            <div className="text-base sm:text-2xl font-bold text-emerald-600 break-words">{formatRupiah(totalIncome)}</div>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-1">Akumulasi sewa & denda</p>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between overflow-hidden">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-400">Pengeluaran</span>
            <div className="p-1.5 sm:p-2 bg-rose-50 text-rose-600 rounded-lg shrink-0"><TrendingDown className="w-4 h-4 sm:w-5 sm:h-5" /></div>
          </div>
          <div className="mt-2 sm:mt-3">
            <div className="text-base sm:text-2xl font-bold text-rose-600 break-words">{formatRupiah(totalExpense)}</div>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-1">Listrik, air, wifi & servis</p>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between overflow-hidden">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-400">Laba Bersih</span>
            <div className="p-1.5 sm:p-2 bg-indigo-50 text-indigo-600 rounded-lg shrink-0"><DollarSign className="w-4 h-4 sm:w-5 sm:h-5" /></div>
          </div>
          <div className="mt-2 sm:mt-3">
            <div className="text-base sm:text-2xl font-bold text-indigo-700 break-words">{formatRupiah(netProfit)}</div>
            <p className="text-[11px] sm:text-xs text-emerald-600 font-medium mt-1">Kas operasional aktif</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 bg-rose-100 text-rose-600 rounded-lg shrink-0"><Clock className="w-4 h-4" /></div>
              <div className="min-w-0">
                <h3 className="font-semibold text-slate-900 text-base">Perlu Ditagih / Jatuh Tempo</h3>
                <p className="text-xs text-slate-500">Penghuni yang mendekati jatuh tempo pembayaran</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('bills')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer shrink-0 whitespace-nowrap py-1.5 px-2 min-h-[36px]"
            >
              Lihat Semua
            </button>
          </div>

          <div className="space-y-2">
            {overdueTenants.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-sm">Semua pembayaran penghuni bulan ini lunas! 🎉</div>
            ) : (
              overdueTenants.map((t) => {
                const isOverdue = (t.effectivePaymentStatus || t.paymentStatus) === 'overdue';
                const isDueToday = Boolean(t.isDueToday);
                const rowHighlightClass = isOverdue
                  ? 'bg-rose-50 border-rose-200'
                  : isDueToday
                    ? 'bg-amber-50 border-amber-200'
                    : 'bg-white border-slate-100 hover:bg-slate-50/70';
                const roomBadgeClass = isOverdue
                  ? 'bg-rose-100 text-rose-700'
                  : isDueToday
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-700';
                const dueTextClass = isOverdue
                  ? 'text-rose-700 font-medium'
                  : isDueToday
                    ? 'text-amber-800 font-medium'
                    : 'text-slate-500';
                const badgeClass = isOverdue
                  ? 'bg-rose-100 text-rose-700 font-semibold'
                  : isDueToday
                    ? 'bg-amber-200/80 text-amber-900 font-semibold'
                    : 'bg-amber-100 text-amber-700';
                const badgeLabel = isOverdue
                  ? 'Telat Bayar'
                  : isDueToday
                    ? 'Jatuh Tempo Hari Ini'
                    : 'Menunggu Bayar';
                return (
                  <div key={t.id} className={`p-3 rounded-xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${rowHighlightClass}`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${roomBadgeClass}`}>
                        {getRoomDisplayNumber(t.roomNumber)}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-800">{t.name}</p>
                        <p className="text-xs text-slate-500">{getRoomLocation(t.roomNumber, roomByNumber)}</p>
                        <p className={`text-xs ${dueTextClass}`}>Jatuh Tempo: {formatDate(t.dueDate)}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
                      <span className={`px-2.5 py-1 text-xs rounded-full font-medium ${badgeClass}`}>
                        {badgeLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSendWhatsAppReminder(t, t.dueDate)}
                        className="px-3 py-1.5 min-h-[38px] shrink-0 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/80 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" /> WA Tagihan
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="font-semibold text-slate-900 text-base">Keluhan Terkini</h3>
              <button
                type="button"
                onClick={() => onSelectTab('complaints')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer shrink-0 whitespace-nowrap py-1.5 px-2 min-h-[36px]"
              >
                Buka Tiket
              </button>
            </div>
            <div className="space-y-3">
              {openComplaints.slice(0, 3).map((c) => (
                <div key={c.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="flex justify-between items-start gap-2">
                    <span className="text-xs font-bold text-slate-700 min-w-0">{getRoomLocation(c.roomNumber, roomByNumber)}</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded font-medium shrink-0 ${
                      c.status === 'in_progress' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {c.status === 'in_progress' ? 'Dikerjakan' : 'Belum Selesai'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2 break-words">{c.issue}</p>
                </div>
              ))}
              {openComplaints.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-6">Tidak ada komplain tertunda 🛠️</p>
              )}
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100">
            <button 
              type="button"
              onClick={onOpenComplaintModal}
              className="w-full py-2 min-h-[38px] border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              + Catat Keluhan Baru
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

