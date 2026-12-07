import { useState, useMemo } from 'react';
import { Wifi } from 'lucide-react';
import Modal from '../common/Modal';
import {
  formatRupiah,
  generateHotspotCode,
  getHotspotLocationId,
  getRoomLocation,
  getRoomTypeLabel,
  HOTSPOT_PROFILES,
} from '../../utils/formatters';

export default function TenantModal({
  isOpen,
  onClose,
  editingTenant,
  rooms = [],
  roomByNumber,
  onSave,
}) {
  const isEditing = Boolean(editingTenant?.id);
  const isFromRegistration = Boolean(editingTenant?.registrationId);

  // Kamar yang tersedia
  const availableRooms = useMemo(() => rooms.filter(r => r.status === 'available'), [rooms]);

  // Pilih kamar awal yang sesuai
  const initialRoomNumber = useMemo(() => {
    if (isEditing && editingTenant?.roomNumber) return String(editingTenant.roomNumber);
    if (editingTenant?.roomNumber) return String(editingTenant.roomNumber);

    // Prioritaskan kamar yang cocok dengan kost yang dipilih saat mendaftar
    if (editingTenant?.preferredKost) {
      const prefLower = editingTenant.preferredKost.toLowerCase();
      const loc = prefLower.includes('athaya') ? 'athaya' : prefLower.includes('alya') ? 'alya' : null;
      if (loc) {
        const match = availableRooms.find(r => r.locationId === loc);
        if (match) return String(match.number);
      }
    }

    return availableRooms[0]?.number ? String(availableRooms[0].number) : '';
  }, [isEditing, editingTenant, availableRooms]);

  const [selectedRoomNumber, setSelectedRoomNumber] = useState(initialRoomNumber);

  const selectedRoomObj = useMemo(() => {
    return roomByNumber?.get(String(selectedRoomNumber)) || availableRooms.find(r => String(r.number) === String(selectedRoomNumber));
  }, [selectedRoomNumber, roomByNumber, availableRooms]);

  const [firstPayment, setFirstPayment] = useState(() => selectedRoomObj?.price || 1200000);
  const defaultEntryDate = editingTenant?.entryDate || new Date().toISOString().split('T')[0];
  const [entryDateVal, setEntryDateVal] = useState(defaultEntryDate);

  if (!isOpen) return null;

  const handleRoomChange = (e) => {
    const val = e.target.value;
    setSelectedRoomNumber(val);
    const rm = roomByNumber?.get(String(val)) || availableRooms.find(r => String(r.number) === String(val));
    if (rm?.price) {
      setFirstPayment(rm.price);
    }
  };

  const defaultDueDate = editingTenant?.dueDate || (() => {
    const d = new Date(defaultEntryDate);
    d.setMonth(d.getMonth() + 1);
    return d.toISOString().split('T')[0];
  })();

  const hotspotLocationId = getHotspotLocationId(selectedRoomNumber, roomByNumber);
  const hotspotMeta = hotspotLocationId ? HOTSPOT_PROFILES[hotspotLocationId] : null;
  const willCreateHotspot = Boolean(hotspotMeta) && (!isEditing || String(selectedRoomNumber) !== String(editingTenant?.roomNumber));
  const hotspotPreview = willCreateHotspot ? generateHotspotCode(selectedRoomNumber, entryDateVal) : null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const chosenRoom = fd.get('roomNumber') || selectedRoomNumber;

    if (!chosenRoom) {
      alert('Pilih nomor kamar terlebih dahulu!');
      return;
    }

    onSave({
      id: isEditing ? editingTenant.id : null,
      registrationId: editingTenant?.registrationId || null,
      name: fd.get('name'),
      phone: fd.get('phone'),
      ktp: fd.get('ktp'),
      roomNumber: chosenRoom,
      entryDate: fd.get('entryDate'),
      dueDate: fd.get('dueDate'),
      paymentStatus: fd.get('paymentStatus'),
      deposit: Number(fd.get('deposit') || 0),
      emergencyContact: fd.get('emergencyContact') || '',
      firstPayment: fd.get('firstPayment') || firstPayment,
    });
  };

  const title = isEditing
    ? 'Edit Data Penghuni'
    : isFromRegistration
    ? 'Form Check-In dari Pendaftaran Online'
    : 'Form Check-In Penghuni Baru';

  return (
    <Modal title={title} onClose={onClose} maxWidth="max-w-lg">
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        {isFromRegistration && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900">
            <span className="font-bold">Calon Penghuni Terdaftar:</span> {editingTenant.name}
            {editingTenant.preferredKost && (
              <span className="ml-1 inline-block px-2 py-0.5 rounded-full bg-emerald-100 font-bold text-emerald-800 border border-emerald-200">
                Pilihan: {editingTenant.preferredKost}
              </span>
            )}
            <p className="text-[11px] text-emerald-700 mt-1">
              Pilih kamar kosong di bawah. Sistem akan otomatis memasukkan data ke Penghuni, mengubah status Kamar jadi Terisi, dan mencatat mutasi awal di Keuangan.
            </p>
          </div>
        )}

        <div>
          <label htmlFor="tenant-name" className="text-xs font-semibold text-slate-600 block mb-1">Nama Lengkap Penghuni</label>
          <input
            id="tenant-name"
            required
            name="name"
            autoComplete="name"
            defaultValue={editingTenant?.name || ''}
            placeholder="Misal: Bagas Saputra"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="tenant-phone" className="text-xs font-semibold text-slate-600 block mb-1">Nomor WhatsApp / HP</label>
            <input
              id="tenant-phone"
              type="tel"
              inputMode="tel"
              required
              name="phone"
              autoComplete="tel"
              defaultValue={editingTenant?.phone || ''}
              placeholder="0812xxxxxxxx"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="tenant-ktp" className="text-xs font-semibold text-slate-600 block mb-1">No. KTP / NIK</label>
            <input
              id="tenant-ktp"
              inputMode="numeric"
              required
              name="ktp"
              defaultValue={editingTenant?.ktp || ''}
              placeholder="16 digit NIK KTP"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="tenant-room" className="text-xs font-semibold text-slate-600 block mb-1">Pilih Kamar Kosong</label>
            <select
              id="tenant-room"
              name="roomNumber"
              required
              value={selectedRoomNumber}
              onChange={handleRoomChange}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none cursor-pointer"
            >
              <option value="" disabled>-- Pilih Kamar --</option>
              {isEditing && (
                <option value={editingTenant.roomNumber}>
                  {getRoomLocation(editingTenant.roomNumber, roomByNumber)} (Saat Ini)
                </option>
              )}
              {availableRooms.length === 0 && !isEditing ? (
                <option value="" disabled>Semua kamar penuh</option>
              ) : (
                availableRooms.map(r => (
                  <option key={r.id} value={r.number}>
                    {getRoomLocation(r.number, roomByNumber)} ({getRoomTypeLabel(r.type)} - {formatRupiah(r.price)})
                  </option>
                ))
              )}
            </select>
          </div>
          <div>
            <label htmlFor="tenant-deposit" className="text-xs font-semibold text-slate-600 block mb-1">Uang Deposit (Rp)</label>
            <input
              id="tenant-deposit"
              type="number"
              name="deposit"
              defaultValue={editingTenant?.deposit ?? 500000}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="tenant-entry-date" className="text-xs font-semibold text-slate-600 block mb-1">Tanggal Masuk</label>
            <input
              id="tenant-entry-date"
              type="date"
              required
              name="entryDate"
              value={entryDateVal}
              onChange={(e) => setEntryDateVal(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="tenant-due-date" className="text-xs font-semibold text-slate-600 block mb-1">Tanggal Jatuh Tempo</label>
            <input
              id="tenant-due-date"
              type="date"
              required
              name="dueDate"
              defaultValue={defaultDueDate}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="tenant-payment-status" className="text-xs font-semibold text-slate-600 block mb-1">Status Pembayaran</label>
            <select
              id="tenant-payment-status"
              name="paymentStatus"
              defaultValue={editingTenant?.paymentStatus || 'paid'}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none cursor-pointer"
            >
              <option value="paid">Lunas (Sudah Bayar)</option>
              <option value="pending">Menunggu Transfer</option>
              <option value="overdue">Belum Bayar (Nunggak)</option>
            </select>
          </div>
          <div>
            <label htmlFor="tenant-emergency-contact" className="text-xs font-semibold text-slate-600 block mb-1">Kontak Darurat / Ortu</label>
            <input
              id="tenant-emergency-contact"
              type="tel"
              inputMode="tel"
              name="emergencyContact"
              defaultValue={editingTenant?.emergencyContact || ''}
              placeholder="0812... (Orang Tua)"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none"
            />
          </div>
        </div>

        {hotspotPreview && hotspotMeta && (
          <div className="p-3 bg-teal-50/80 border border-teal-200 rounded-xl flex items-start gap-2.5">
            <Wifi className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
            <div className="text-xs text-teal-950">
              <p className="font-bold">Otomasi Hotspot Wi-Fi {hotspotMeta.label}</p>
              <p className="text-[11px] text-teal-800 mt-0.5">
                Saat disimpan, user hotspot MikroTik otomatis dibuat dengan Username &amp; Password:{' '}
                <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-white border border-teal-200 text-teal-950">
                  {hotspotPreview}
                </span>{' '}
                (Profile: <span className="font-semibold">{hotspotMeta.profile}</span>).
              </p>
            </div>
          </div>
        )}

        {!isEditing && (
          <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-xl">
            <div className="flex flex-wrap justify-between items-center gap-1.5 mb-1">
              <label htmlFor="tenant-first-payment" className="text-xs font-bold text-blue-900">
                Pembayaran Pertama Masuk (Otomatis Masuk Kas)
              </label>
              {selectedRoomObj && (
                <span className="text-[11px] text-blue-700 font-semibold">
                  Tarif sewa: {formatRupiah(selectedRoomObj.price)}
                </span>
              )}
            </div>
            <input
              id="tenant-first-payment"
              type="number"
              name="firstPayment"
              value={firstPayment}
              onChange={(e) => setFirstPayment(e.target.value)}
              placeholder="1200000"
              className="w-full px-3 py-2 text-sm bg-white border border-blue-200 rounded-lg focus:outline-none font-semibold text-blue-950"
            />
          </div>
        )}

        <div className="pt-3 flex gap-2 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-initial justify-center px-4 py-2 border border-slate-300 text-slate-700 text-sm font-semibold rounded-xl hover:bg-slate-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="flex-1 sm:flex-initial justify-center px-5 py-2 bg-[#1f3028] text-white text-sm font-bold rounded-xl hover:bg-[#354c3f] shadow cursor-pointer transition-colors"
          >
            Simpan & Check-In
          </button>
        </div>
      </form>
    </Modal>
  );
}
