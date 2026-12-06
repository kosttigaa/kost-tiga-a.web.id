import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from '../dashboard/server/db.js';
import { createHotspotManager, syncHotspotUsersFromRouters } from '../dashboard/server/hotspot.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const serverDir = path.join(rootDir, 'dashboard', 'server');
const envFile = path.join(serverDir, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const dbPath = process.env.DB_PATH || path.join(serverDir, 'data', 'kost.db');
const overwrite = process.argv.includes('--overwrite');

const db = openDatabase(dbPath);
const hotspotManager = createHotspotManager();

try {
  const { updatedCount, mappings, unmatchedTenants, duplicateRoomUsers } =
    await syncHotspotUsersFromRouters(db, hotspotManager, { overwrite });

  console.log(`Database: ${dbPath}`);
  console.log(`Total penghuni diperbarui: ${updatedCount}`);

  if (mappings.length > 0) {
    console.table(mappings);
  }
  if (duplicateRoomUsers.length > 0) {
    console.log('\nCatatan: Ditemukan lebih dari 1 akun hotspot pada kamar berikut:');
    console.table(duplicateRoomUsers);
  }
  if (unmatchedTenants.length > 0) {
    console.log('\nPeringatan: Penghuni berikut belum memiliki akun hotspot yang cocok di MikroTik:');
    console.table(unmatchedTenants);
  }
} finally {
  db.checkpoint('PASSIVE');
  db.close();
}
