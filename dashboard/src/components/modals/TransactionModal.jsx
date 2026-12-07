import { useState, useMemo } from 'react';
import Modal from '../common/Modal';
import { getRoomLocation } from '../../utils/formatters';

export default function TransactionModal({
  isOpen,
  onClose,
  rooms,
  tenants = [],
  roomByNumber,
  initialData = null,
  onSave,
}) {
  const [category, setCategory] = useState(initialData?.category || 'Sewa Kamar');
  const [roomNumber, setRoomNumber] = useState(initialData?.roomNumber ? String(initialData.roomNumber) : '-');
  const [tenantName, setTenantName] = useState(initialData?.tenantName || '');
  const [amount, setAmount] = useState(initialData?.amount ? String(initialData.amount) : '');
  const [billingMonth, setBillingMonth] = useState(
    initialData?.billingMonth ||
      (initialData?.date || new Date().toISOString().split('T')[0]).slice(0, 7)
  );

  const activeTenants = useMemo(
    () =>
      [...tenants]
        .filter((t) => t?.name)
        .sort((a, b) => a.name.localeCompare(b.name, 'id')),
    [tenants]
  );

  if (!isOpen) return null;

  const isMonthlyRent = category === 'Sewa Kamar';

  const handleTenantSelect = (e) => {
    const selectedName = e.target.value;
    setTenantName(selectedName);
    const matchedTenant = activeTenants.find((t) => t.name === selectedName);
    if (matchedTenant) {
      if (!initialData?.billingMonth && matchedTenant.dueDate) {
        setBillingMonth(String(matchedTenant.dueDate).slice(0, 7));
      }
      if (matchedTenant.roomNumber) {
        const roomStr = String(matchedTenant.roomNumber);
        setRoomNumber(roomStr);
        const room = roomByNumber?.get(roomStr);
        if (room?.price && (!amount || activeTenants.some((t) => String(roomByNumber?.get(String(t.roomNumber))?.price) === amount))) {
          setAmount(String(room.price));
        }
      }
    }
  };

  const handleRoomChange = (e) => {
    const selectedRoom = e.target.value;
    setRoomNumber(selectedRoom);
    if (isMonthlyRent && selectedRoom !== '-') {
      const matchedTenant = activeTenants.find((t) => String(t.roomNumber) === selectedRoom);
      if (matchedTenant) {
        setTenantName(matchedTenant.name);
      }
      const room = roomByNumber?.get(selectedRoom);
      if (room?.price && (!amount || activeTenants.some((t) => String(roomByNumber?.get(String(t.roomNumber))?.price) === amount))) {
        setAmount(String(room.price));
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    onSave({
      date: fd.get('date'),
      type: fd.get('type'),
      category,
      amount,
      roomNumber: roomNumber || '-',
      tenantName: tenantName || '-',
      ...(isMonthlyRent && billingMonth ? { billingMonth } : {}),
      note: fd.get('note')
    });
  };

  return (
    <Modal title="Catat Pemasukan / Pengeluaran" onClose={onClose} maxWidth="max-w-md">
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="tx-type" className="text-xs font-semibold text-slate-600 block mb-1">Jenis Transaksi</label>
            <select
              id="tx-type"
              name="type"
              defaultValue={initialData?.type || 'income'}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none font-medium"
            >
              <option value="income">🟢 Pemasukan (+)</option>
              <option value="expense">🔴 Pengeluaran (-)</option>
            </select>
          </div>
          <div>
            <label htmlFor="tx-date" className="text-xs font-semibold text-slate-600 block mb-1">Tanggal</label>
            <input
              id="tx-date"
              type="date"
              required
              name="date"
              defaultValue={initialData?.date || new Date().toISOString().split('T')[0]}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="tx-category" className="text-xs font-semibold text-slate-600 block mb-1">Kategori Transaksi</label>
          <select
            id="tx-category"
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none"
          >
            <option value="Sewa Kamar">Sewa Kamar Bulanan</option>
            <option value="Denda Keterlambatan">Denda Keterlambatan</option>
            <option value="Listrik & Air">Listrik & Air Bersih</option>
            <option value="Internet/WiFi">Langganan Internet / WiFi</option>
            <option value="Perbaikan">Biaya Servis & Perbaikan Gedung</option>
            <option value="Kebersihan & Sampah">Iuran Sampah & Kebersihan</option>
            <option value="Lainnya">Operasional Lainnya</option>
          </select>
        </div>

        <div>
          <label htmlFor="tx-amount" className="text-xs font-semibold text-slate-600 block mb-1">Nominal (Rp)</label>
          <input
            id="tx-amount"
            required
            type="number"
            name="amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Misal: 1500000"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none font-bold"
          />
        </div>

        {isMonthlyRent && (
          <div>
            <label htmlFor="tx-billing-month" className="text-xs font-semibold text-slate-600 block mb-1">Periode Tagihan (Bulan Sewa)</label>
            <input
              id="tx-billing-month"
              type="month"
              required
              name="billingMonth"
              value={billingMonth}
              onChange={(e) => setBillingMonth(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="tx-room" className="text-xs font-semibold text-slate-600 block mb-1">Nomor Kamar (Opsional)</label>
            <select
              id="tx-room"
              name="roomNumber"
              value={roomNumber}
              onChange={handleRoomChange}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none"
            >
              <option value="-">Umum</option>
              {rooms.map(room => (
                <option key={room.id} value={String(room.number)}>{getRoomLocation(room.number, roomByNumber)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="tx-tenant" className="text-xs font-semibold text-slate-600 block mb-1">
              {isMonthlyRent ? 'Nama Penghuni' : 'Nama Penghuni (Opsional)'}
            </label>
            {isMonthlyRent ? (
              <select
                id="tx-tenant"
                name="tenantName"
                value={tenantName}
                onChange={handleTenantSelect}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none"
              >
                <option value="">-- Pilih Penghuni --</option>
                {tenantName && !activeTenants.some((t) => t.name === tenantName) && (
                  <option value={tenantName}>{tenantName}</option>
                )}
                {activeTenants.map((tenant) => (
                  <option key={tenant.id} value={tenant.name}>
                    {tenant.name}{tenant.roomNumber ? ` (${getRoomLocation(tenant.roomNumber, roomByNumber)})` : ''}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="tx-tenant"
                name="tenantName"
                value={tenantName}
                onChange={(e) => setTenantName(e.target.value)}
                placeholder="Nama penyewa"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none"
              />
            )}
          </div>
        </div>

        <div>
          <label htmlFor="tx-note" className="text-xs font-semibold text-slate-600 block mb-1">Keterangan / Catatan</label>
          <textarea
            id="tx-note"
            name="note"
            rows={2}
            defaultValue={initialData?.note || ''}
            placeholder="Keterangan rincian pembayaran..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none"
          />
        </div>

        <div className="pt-2 flex gap-2 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-initial justify-center px-4 py-2 border border-slate-300 text-slate-700 text-sm font-semibold rounded-xl hover:bg-slate-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="flex-1 sm:flex-initial justify-center px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 shadow cursor-pointer"
          >
            Simpan Transaksi
          </button>
        </div>
      </form>
    </Modal>
  );
}

