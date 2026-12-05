import { LOCATION_NAMES } from '../constants/kost.js';

export const formatRupiah = (number) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(number || 0);
};

export const getRoomTypeLabel = (type) => {
  switch (type) {
    case 'ac': return 'AC';
    case 'non_ac': return 'Non-AC';
    default: return type ? type.toUpperCase() : '-';
  }
};

export const getRoomDisplayNumber = (roomNumber) => String(roomNumber).slice(-2).padStart(2, '0');

export const HOTSPOT_PROFILES = {
  athaya: { label: 'Kost Putri Athaya', profile: 'Penghuni-2024' },
  alya: { label: 'Kost Putri Alya', profile: 'Kost-Putri-Alya' },
};

export const getHotspotLocationId = (roomNumber, roomsByNumber) => {
  const raw = String(roomNumber ?? '').trim();
  if (!raw || raw === '-') return null;
  const room = roomsByNumber?.get(raw);
  if (room) return HOTSPOT_PROFILES[room.locationId] ? room.locationId : null;
  if (/^1\d{2}$/.test(raw)) return 'athaya';
  if (/^2\d{2}$/.test(raw)) return 'alya';
  return null;
};

export const isHotspotRoom = (roomNumber, roomsByNumber) => Boolean(getHotspotLocationId(roomNumber, roomsByNumber));

export const isAthayaRoom = (roomNumber, roomsByNumber) => getHotspotLocationId(roomNumber, roomsByNumber) === 'athaya';

export const generateHotspotCode = (roomNumber, entryDate) => {
  const digits = String(roomNumber ?? '').trim().replace(/\D/g, '');
  if (!digits) return null;
  const xx = digits.slice(-2).padStart(2, '0');

  const rawDate = String(entryDate ?? '').trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(rawDate);
  if (isoMatch) {
    return `${xx}${isoMatch[3]}${isoMatch[2]}`;
  }
  const dmyMatch = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(rawDate);
  if (dmyMatch) {
    return `${xx}${dmyMatch[1]}${dmyMatch[2]}`;
  }
  return null;
};

export const generateAthayaHotspotCode = generateHotspotCode;

export const getTenantHotspotCode = (tenant, roomsByNumber) => {
  if (!tenant || !isHotspotRoom(tenant.roomNumber, roomsByNumber)) return null;
  return tenant.hotspotUser || generateHotspotCode(tenant.roomNumber, tenant.entryDate);
};

export const getRoomLabel = (room) => {
  if (!room) return 'Kamar -';
  return `${LOCATION_NAMES[room.locationId] || 'Kost'} - Kamar ${getRoomDisplayNumber(room.number)}`;
};

export const formatDate = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? ''));
  return match ? `${match[3]}-${match[2]}-${match[1]}` : (value || '-');
};

export const getRoomLocation = (roomNumber, roomsByNumber) => {
  const room = roomsByNumber.get(String(roomNumber));
  if (!room) return `Kamar ${getRoomDisplayNumber(roomNumber)}`;
  return getRoomLabel(room);
};

export const formatWhatsAppReminder = (tenant, roomsByNumber, dueDateOverride = null) => {
  const room = roomsByNumber.get(String(tenant.roomNumber));
  const nominal = room ? formatRupiah(room.price) : 'Rp 0';
  const targetDue = dueDateOverride || tenant.dueDate;
  return `Assalamu'alaikum wr wb\nKami ingin menginfokan bahwa sewa ${getRoomLocation(tenant.roomNumber, roomsByNumber)} jatuh tempo pada ${formatDate(targetDue)} sebesar ${nominal}\n\nQRIS pembayaran: https://kost-tiga-a.web.id/img/QrisStatisAthaya%20Alya%20Andayani.png\n\nMohon konfirmasi pembayaran jika sudah ditransfer ya. Terima kasih! 🙏`;
};

export const formatTransactionNote = (trx, roomsByNumber) => {
  if (!trx.note || !trx.roomNumber || trx.roomNumber === '-') return trx.note || '-';
  const raw = String(trx.roomNumber);
  const pattern = new RegExp(`kamar ${raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\d)`, 'i');
  return trx.note.replace(pattern, getRoomLocation(raw, roomsByNumber));
};

export const getNextTransactionId = (transactions) => {
  const highestId = transactions.reduce((highest, transaction) => {
    const match = /^TRX-(\d+)$/.exec(String(transaction.id));
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 0);
  return `TRX-${String(highestId + 1).padStart(5, '0')}`;
};

export const computeDueDateForMonth = (tenant, year, month) => {
  const base = tenant?.dueDate || tenant?.entryDate || '2026-01-01';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(base));
  const dayNum = match ? parseInt(match[3], 10) : 1;
  const maxDays = new Date(year, month + 1, 0).getDate();
  const safeDay = Math.min(Math.max(1, dayNum), maxDays);
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
};

export const getTransactionBillingMonth = (trx) => {
  if (!trx) return null;
  if (trx.billingMonth && /^\d{4}-\d{2}$/.test(trx.billingMonth)) {
    return trx.billingMonth;
  }
  const noteMatch = /periode jatuh tempo \d{2}-(\d{2})-(\d{4})/i.exec(String(trx.note ?? ''));
  if (noteMatch) {
    return `${noteMatch[2]}-${noteMatch[1]}`;
  }
  return trx.date ? String(trx.date).slice(0, 7) : null;
};

export const isTenantPaidForMonth = (tenant, monthKey, transactions = []) => {
  if (!tenant) return false;

  // 1. Status spesifik bulan ini yang diupdate admin
  if (tenant.monthlyStatus?.[monthKey] === 'paid') return true;
  if (tenant.lastPaidMonth === monthKey) return true;
  if (tenant.monthlyStatus?.[monthKey] === 'pending' || tenant.monthlyStatus?.[monthKey] === 'overdue') {
    return false;
  }

  // 2. Transaksi pemasukan sewa kamar untuk periode bulan ini
  const hasIncomeTrx = transactions.some(
    (trx) =>
      trx.type === 'income' &&
      (trx.category === 'Sewa Kamar' || !trx.category) &&
      getTransactionBillingMonth(trx) === monthKey &&
      (trx.tenantName === tenant.name || String(trx.roomNumber) === String(tenant.roomNumber))
  );
  if (hasIncomeTrx) return true;

  return false;
};

