const DEFAULT_TIMEOUT_MS = 8000;

export const HOTSPOT_LOCATION_DEFAULTS = {
  athaya: {
    label: 'Athaya',
    envPrefix: 'MIKROTIK_ATHAYA',
    profile: 'Penghuni-2024',
    server: 'athaya',
    resolveComment: (customComment, username, roomNumber) => {
      if (customComment) return customComment;
      const xx = getRoomDisplayDigits(roomNumber) || String(username ?? '').slice(0, 2);
      return xx ? `Athaya ${xx}` : 'Athaya';
    },
  },
  alya: {
    label: 'Alya',
    envPrefix: 'MIKROTIK_ALYA',
    profile: 'Kost-Putri-Alya',
    server: 'kost alya',
    resolveComment: (customComment, username, roomNumber) => {
      if (customComment) return customComment;
      const xx = getRoomDisplayDigits(roomNumber) || String(username ?? '').slice(0, 2);
      return xx ? `Alya ${xx}` : 'Alya';
    },
  },
};

export function getRoomDisplayDigits(roomNumber) {
  const digits = String(roomNumber ?? '').trim().replace(/\D/g, '');
  if (!digits) return '';
  return digits.slice(-2).padStart(2, '0');
}

export function getHotspotLocationId(roomNumber, roomByNumber) {
  const raw = String(roomNumber ?? '').trim();
  if (!raw || raw === '-') return null;
  const room = roomByNumber?.get(raw);
  if (room) {
    return HOTSPOT_LOCATION_DEFAULTS[room.locationId] ? room.locationId : null;
  }
  if (/^1\d{2}$/.test(raw)) return 'athaya';
  if (/^2\d{2}$/.test(raw)) return 'alya';
  return null;
}

export function isAthayaRoom(roomNumber, roomByNumber) {
  return getHotspotLocationId(roomNumber, roomByNumber) === 'athaya';
}

export function isHotspotRoom(roomNumber, roomByNumber) {
  return Boolean(getHotspotLocationId(roomNumber, roomByNumber));
}

/**
 * Generate kode user/password hotspot format XXYYZZ:
 * - XX: 2 digit nomor kamar (misal 101/201 -> 01)
 * - YY: 2 digit tanggal check-in (misal 01)
 * - ZZ: 2 digit bulan check-in (misal Desember -> 12)
 */
export function generateHotspotCode(roomNumber, entryDate) {
  const xx = getRoomDisplayDigits(roomNumber);
  if (!xx) return null;

  const rawDate = String(entryDate ?? '').trim();
  let yy = '';
  let zz = '';

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(rawDate);
  if (isoMatch) {
    zz = isoMatch[2];
    yy = isoMatch[3];
  } else {
    const dmyMatch = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(rawDate);
    if (dmyMatch) {
      yy = dmyMatch[1];
      zz = dmyMatch[2];
    }
  }

  if (!yy || !zz) return null;
  return `${xx}${yy}${zz}`;
}

export const generateAthayaHotspotCode = generateHotspotCode;

/**
 * RouterOS v7 REST API mengharuskan spasi di-encode sebagai `%20` (bukan `+`).
 */
export function buildRouterQuery(params) {
  return Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
}

/**
 * Bandingkan perubahan koleksi `tenants` sebelum & sesudah `/sync` untuk menentukan
 * user hotspot Kost Putri Athaya & Kost Putri Alya yang harus dibuat (check-in)
 * atau dihapus (check-out / pindah kamar).
 */
export function prepareHotspotTasks(changes, currentData, { init = false } = {}) {
  if (init || !changes?.tenants) return [];

  const roomByNumber = new Map(
    (currentData?.rooms ?? []).map((room) => [String(room.number), room]),
  );
  for (const room of changes.rooms?.upsert ?? []) {
    if (room?.number !== undefined && room?.number !== null) {
      roomByNumber.set(String(room.number), room);
    }
  }

  const oldTenantById = new Map(
    (currentData?.tenants ?? []).map((tenant) => [tenant.id, tenant]),
  );

  const tasks = [];

  for (const record of changes.tenants.upsert ?? []) {
    const previous = oldTenantById.get(record.id);

    if (!previous) {
      // Check-in penghuni baru
      const locationId = getHotspotLocationId(record.roomNumber, roomByNumber);
      if (locationId) {
        const code = record.hotspotUser || generateHotspotCode(record.roomNumber, record.entryDate);
        if (code) {
          record.hotspotUser = code;
          tasks.push({
            locationId,
            locationLabel: HOTSPOT_LOCATION_DEFAULTS[locationId].label,
            action: 'create',
            username: code,
            roomNumber: String(record.roomNumber),
            tenantName: record.name || '',
          });
        }
      }
      continue;
    }

    // Edit penghuni yang sudah ada: cek apakah pindah kamar
    const prevRoom = String(previous.roomNumber ?? '');
    const nextRoom = String(record.roomNumber ?? '');
    const prevLocation = getHotspotLocationId(prevRoom, roomByNumber);
    const nextLocation = getHotspotLocationId(nextRoom, roomByNumber);

    if (prevRoom !== nextRoom) {
      if (prevLocation) {
        const oldCode = previous.hotspotUser || generateHotspotCode(prevRoom, previous.entryDate);
        if (oldCode) {
          tasks.push({
            locationId: prevLocation,
            locationLabel: HOTSPOT_LOCATION_DEFAULTS[prevLocation].label,
            action: 'delete',
            username: oldCode,
            roomNumber: prevRoom,
            tenantName: previous.name || '',
          });
        }
      }

      if (nextLocation) {
        const newCode = generateHotspotCode(nextRoom, record.entryDate);
        if (newCode) {
          record.hotspotUser = newCode;
          tasks.push({
            locationId: nextLocation,
            locationLabel: HOTSPOT_LOCATION_DEFAULTS[nextLocation].label,
            action: 'create',
            username: newCode,
            roomNumber: nextRoom,
            tenantName: record.name || '',
          });
        }
      } else if ('hotspotUser' in record) {
        delete record.hotspotUser;
      }
    } else if (nextLocation && !record.hotspotUser && previous.hotspotUser) {
      record.hotspotUser = previous.hotspotUser;
    }
  }

  for (const removedId of changes.tenants.remove ?? []) {
    const previous = oldTenantById.get(removedId);
    if (!previous) continue;
    const prevLocation = getHotspotLocationId(previous.roomNumber, roomByNumber);
    if (prevLocation) {
      const oldCode = previous.hotspotUser || generateHotspotCode(previous.roomNumber, previous.entryDate);
      if (oldCode) {
        tasks.push({
          locationId: prevLocation,
          locationLabel: HOTSPOT_LOCATION_DEFAULTS[prevLocation].label,
          action: 'delete',
          username: oldCode,
          roomNumber: String(previous.roomNumber),
          tenantName: previous.name || '',
        });
      }
    }
  }

  return tasks;
}

export const prepareAthayaHotspotTasks = prepareHotspotTasks;

export function createMikrotikHotspotClient(options = {}) {
  const locationId = options.locationId || 'athaya';
  const defaults = HOTSPOT_LOCATION_DEFAULTS[locationId] || HOTSPOT_LOCATION_DEFAULTS.athaya;
  const prefix = defaults.envPrefix;

  const baseUrl = String(options.baseUrl ?? process.env[`${prefix}_URL`] ?? '').trim().replace(/\/+$/, '');
  const apiUser = String(options.username ?? process.env[`${prefix}_USER`] ?? '').trim();
  const apiPassword = String(options.password ?? process.env[`${prefix}_PASSWORD`] ?? '');
  const profile = String(options.profile ?? process.env[`${prefix}_PROFILE`] ?? defaults.profile).trim() || defaults.profile;
  const hotspotServer = String(options.server ?? process.env[`${prefix}_SERVER`] ?? defaults.server).trim() || defaults.server;
  const customComment = String(options.comment ?? process.env[`${prefix}_COMMENT`] ?? '').trim();
  const timeoutMs = Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? fetch;

  const isConfigured = Boolean(baseUrl && apiUser && apiPassword);
  const authHeader = isConfigured
    ? `Basic ${Buffer.from(`${apiUser}:${apiPassword}`, 'utf8').toString('base64')}`
    : '';

  const requestRouter = async (endpoint, { method = 'GET', body } = {}) => {
    const response = await fetchImpl(`${baseUrl}${endpoint}`, {
      method,
      headers: {
        Authorization: authHeader,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });

    const text = await response.text();
    let payload = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = { raw: text };
      }
    }

    if (!response.ok) {
      const detail = payload?.detail || payload?.message || `HTTP ${response.status}`;
      const error = new Error(detail);
      error.status = response.status;
      error.payload = payload;
      throw error;
    }

    return payload;
  };

  const listUsers = async () => {
    const query = buildRouterQuery({ server: hotspotServer });
    const list = await requestRouter(`/rest/ip/hotspot/user?${query}`);
    if (!Array.isArray(list)) return [];
    return list.filter((item) => item && (!item.server || item.server === hotspotServer));
  };

  const findUsersByName = async (name) => {
    const query = buildRouterQuery({ name, server: hotspotServer });
    const list = await requestRouter(`/rest/ip/hotspot/user?${query}`);
    if (!Array.isArray(list)) return [];
    return list.filter((item) => item && item.name === name && (!item.server || item.server === hotspotServer));
  };

  const createUser = async (hotspotUsername, { roomNumber } = {}) => {
    const comment = defaults.resolveComment(customComment, hotspotUsername, roomNumber);
    const userPayload = {
      name: hotspotUsername,
      password: hotspotUsername,
      profile,
      server: hotspotServer,
      comment,
    };

    try {
      await requestRouter('/rest/ip/hotspot/user', {
        method: 'PUT',
        body: userPayload,
      });
      return {
        ok: true,
        locationId,
        locationLabel: defaults.label,
        action: 'create',
        username: hotspotUsername,
      };
    } catch (err) {
      const msg = String(err?.message || '').toLowerCase();
      if (err?.status === 400 && msg.includes('already have user')) {
        const existing = await findUsersByName(hotspotUsername);
        if (existing.length > 0 && existing[0]['.id']) {
          const itemId = encodeURIComponent(existing[0]['.id']);
          await requestRouter(`/rest/ip/hotspot/user/${itemId}`, {
            method: 'PATCH',
            body: {
              password: hotspotUsername,
              profile,
              server: hotspotServer,
              comment,
              disabled: 'false',
            },
          });
          return {
            ok: true,
            locationId,
            locationLabel: defaults.label,
            action: 'create',
            username: hotspotUsername,
            updatedExisting: true,
          };
        }
      }
      throw err;
    }
  };

  const deleteUser = async (hotspotUsername) => {
    const matches = await findUsersByName(hotspotUsername);
    if (matches.length === 0) {
      return {
        ok: true,
        locationId,
        locationLabel: defaults.label,
        action: 'delete',
        username: hotspotUsername,
        notFound: true,
      };
    }

    for (const user of matches) {
      if (!user['.id']) continue;
      const itemId = encodeURIComponent(user['.id']);
      await requestRouter(`/rest/ip/hotspot/user/${itemId}`, { method: 'DELETE' });
    }

    // Putuskan juga sesi hotspot aktif (jika ada) agar perangkat langsung ter-logout.
    try {
      const activeQuery = buildRouterQuery({ user: hotspotUsername, server: hotspotServer });
      const activeSessions = await requestRouter(`/rest/ip/hotspot/active?${activeQuery}`);
      if (Array.isArray(activeSessions)) {
        for (const session of activeSessions) {
          if (session?.['.id'] && session.user === hotspotUsername) {
            await requestRouter(`/rest/ip/hotspot/active/${encodeURIComponent(session['.id'])}`, {
              method: 'DELETE',
            });
          }
        }
      }
    } catch {
      // Abaikan jika gagal menghapus sesi aktif; user utama sudah terhapus.
    }

    return {
      ok: true,
      locationId,
      locationLabel: defaults.label,
      action: 'delete',
      username: hotspotUsername,
    };
  };

  return {
    locationId,
    label: defaults.label,
    isConfigured,
    listUsers,
    createUser,
    deleteUser,
  };
}

const isSixDigitRoomUser = (name, xx) => {
  if (!/^\d{6}$/.test(String(name ?? ''))) return false;
  if (String(name).slice(0, 2) !== xx) return false;
  const dd = Number(String(name).slice(2, 4));
  const mm = Number(String(name).slice(4, 6));
  return dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12;
};

const matchesRoomComment = (comment, locationId, xx) => {
  const text = String(comment ?? '').trim();
  if (!text) return false;
  const roomNum = Number(xx);
  const pattern = new RegExp(`^${locationId}\\s*0*${roomNum}(?!\\d)`, 'i');
  return pattern.test(text);
};

/**
 * Cocokkan daftar user aktif dari MikroTik Athaya & Alya ke penghuni di database
 * berdasarkan nomor kamar (2 digit XX) dan/atau comment kamar ("Athaya XX" / "Alya XX").
 * Mengabaikan akun non-kamar (misalnya akun pemilik 8 digit "01010101" / "Farhan").
 */
export function matchMikrotikUsersToTenants(tenants, rooms, routerUsersByLocation = {}, { overwrite = false } = {}) {
  const roomByNumber = new Map(
    (rooms ?? []).map((room) => [String(room.number), room]),
  );

  const mappings = [];
  const unmatchedTenants = [];
  const duplicateRoomUsers = [];

  for (const tenant of tenants ?? []) {
    const locationId = getHotspotLocationId(tenant.roomNumber, roomByNumber);
    if (!locationId) continue;

    const routerUsers = routerUsersByLocation[locationId];
    if (!Array.isArray(routerUsers)) continue;

    // Jika tenant sudah punya hotspotUser yang memang masih eksis di MikroTik, pertahankan kecuali overwrite=true
    if (!overwrite && tenant.hotspotUser) {
      const stillExists = routerUsers.some((u) => u?.name === tenant.hotspotUser);
      if (stillExists) continue;
    }

    const xx = getRoomDisplayDigits(tenant.roomNumber);
    if (!xx) continue;

    const candidates = routerUsers.filter((u) => {
      if (!u?.name || u.disabled === 'true') return false;
      if (matchesRoomComment(u.comment, locationId, xx)) return true;
      return isSixDigitRoomUser(u.name, xx);
    });

    if (candidates.length === 0) {
      unmatchedTenants.push({
        tenantId: tenant.id,
        tenantName: tenant.name,
        roomNumber: String(tenant.roomNumber),
        locationId,
      });
      continue;
    }

    const expectedByEntryDate = generateHotspotCode(tenant.roomNumber, tenant.entryDate);
    const exactMatch = expectedByEntryDate
      ? candidates.find((u) => u.name === expectedByEntryDate)
      : null;
    const chosen = exactMatch || candidates[candidates.length - 1];

    if (candidates.length > 1) {
      duplicateRoomUsers.push({
        locationId,
        roomNumber: String(tenant.roomNumber),
        chosen: chosen.name,
        others: candidates.filter((u) => u.name !== chosen.name).map((u) => u.name),
      });
    }

    if (tenant.hotspotUser !== chosen.name) {
      mappings.push({
        tenantId: tenant.id,
        tenantName: tenant.name,
        roomNumber: String(tenant.roomNumber),
        locationId,
        previousHotspotUser: tenant.hotspotUser || null,
        hotspotUser: chosen.name,
      });
    }
  }

  return { mappings, unmatchedTenants, duplicateRoomUsers };
}

export async function syncHotspotUsersFromRouters(db, hotspotManager, { overwrite = false } = {}) {
  if (!db?.isInitialized?.() || !db?.updateTenantHotspotUsers) {
    return { updatedCount: 0, mappings: [], unmatchedTenants: [], duplicateRoomUsers: [] };
  }

  const routerUsersByLocation = {};
  for (const [locId, client] of Object.entries(hotspotManager.clients ?? {})) {
    if (!client?.isConfigured) continue;
    try {
      routerUsersByLocation[locId] = await client.listUsers();
    } catch (err) {
      console.warn(`[Hotspot ${client.label}] Gagal membaca daftar user dari MikroTik:`, err?.message || err);
    }
  }

  if (Object.keys(routerUsersByLocation).length === 0) {
    return { updatedCount: 0, mappings: [], unmatchedTenants: [], duplicateRoomUsers: [] };
  }

  const currentData = db.readAll({ includeTransactions: false });
  const result = matchMikrotikUsersToTenants(
    currentData.tenants,
    currentData.rooms,
    routerUsersByLocation,
    { overwrite },
  );

  const updatedCount = db.updateTenantHotspotUsers(result.mappings);
  return { updatedCount, ...result };
}

export function createHotspotManager(configs = {}) {
  const clients = {
    athaya: createMikrotikHotspotClient({ locationId: 'athaya', ...configs.athaya }),
    alya: createMikrotikHotspotClient({ locationId: 'alya', ...configs.alya }),
  };

  const executeTasks = async (tasks) => {
    if (!Array.isArray(tasks) || tasks.length === 0) return [];

    const results = [];
    for (const task of tasks) {
      const locId = task.locationId || 'athaya';
      const client = clients[locId];
      const label = client?.label || HOTSPOT_LOCATION_DEFAULTS[locId]?.label || locId;

      if (!client || !client.isConfigured) {
        console.warn(`Otomasi Hotspot ${label} dilewati: kredensial MikroTik ${label} belum diatur di .env`);
        results.push({
          ok: false,
          locationId: locId,
          locationLabel: label,
          action: task.action,
          username: task.username,
          roomNumber: task.roomNumber,
          error: `Konfigurasi MikroTik ${label} belum diatur di server`,
        });
        continue;
      }

      try {
        const res = task.action === 'create'
          ? await client.createUser(task.username, { roomNumber: task.roomNumber })
          : await client.deleteUser(task.username);
        results.push({ ...res, roomNumber: task.roomNumber });
      } catch (err) {
        console.error(`[Hotspot ${label}] Gagal ${task.action} user "${task.username}":`, err?.message || err);
        results.push({
          ok: false,
          locationId: locId,
          locationLabel: label,
          action: task.action,
          username: task.username,
          roomNumber: task.roomNumber,
          error: err?.message || `Gagal menghubungi router MikroTik ${label}`,
        });
      }
    }
    return results;
  };

  return {
    clients,
    executeTasks,
  };
}
