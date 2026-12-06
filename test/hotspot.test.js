import assert from "node:assert/strict";
import { createServer as createHttpServer } from "node:http";
import { after, before, describe, it } from "node:test";
import {
  buildRouterQuery,
  createHotspotManager,
  generateHotspotCode,
  getHotspotLocationId,
  matchMikrotikUsersToTenants,
  prepareHotspotTasks,
} from "../dashboard/server/hotspot.js";
import {
  generateHotspotCode as generateFrontendCode,
  getTenantHotspotCode,
} from "../dashboard/src/utils/formatters.js";

describe("Athaya & Alya MikroTik hotspot automation", () => {
  it("generates XXYYZZ code from room number and check-in date", () => {
    // Athaya 01 (101), tanggal 01 Desember -> 010112
    assert.equal(generateHotspotCode("101", "2026-12-01"), "010112");
    // Alya 01 (201), tanggal 01 Desember -> 010112
    assert.equal(generateHotspotCode("201", "2026-12-01"), "010112");
    // Alya 11 (211), tanggal 11 November -> 111111
    assert.equal(generateHotspotCode("211", "2026-11-11"), "111111");
    assert.equal(generateHotspotCode("108", "2026-11-17"), "081711");
    assert.equal(generateHotspotCode("105", "05-12-2026"), "050512");

    // Konsisten dengan helper di sisi frontend
    assert.equal(generateFrontendCode("211", "2026-11-11"), "111111");
  });

  it("encodes query spaces as %20 instead of + for RouterOS REST API", () => {
    assert.equal(
      buildRouterQuery({ name: "111111", server: "kost alya" }),
      "name=111111&server=kost%20alya",
    );
  });

  it("identifies Athaya and Alya rooms while ignoring unconfigured locations", () => {
    const rooms = new Map([
      ["101", { number: "101", locationId: "athaya" }],
      ["201", { number: "201", locationId: "alya" }],
      ["301", { number: "301", locationId: "andayani" }],
    ]);

    assert.equal(getHotspotLocationId("101", rooms), "athaya");
    assert.equal(getHotspotLocationId("201", rooms), "alya");
    assert.equal(getHotspotLocationId("301", rooms), null);

    assert.equal(
      getTenantHotspotCode({ roomNumber: "101", entryDate: "2026-12-01" }, rooms),
      "010112",
    );
    assert.equal(
      getTenantHotspotCode({ roomNumber: "201", entryDate: "2026-12-05" }, rooms),
      "010512",
    );
    assert.equal(
      getTenantHotspotCode({ roomNumber: "301", entryDate: "2026-12-05" }, rooms),
      null,
    );
  });

  it("prepares create & delete tasks on check-in, check-out, and cross-kost room move", () => {
    const currentData = {
      rooms: [
        { id: "101", number: "101", locationId: "athaya" },
        { id: "102", number: "102", locationId: "athaya" },
        { id: "201", number: "201", locationId: "alya" },
        { id: "211", number: "211", locationId: "alya" },
      ],
      tenants: [
        { id: "T-OLD", name: "Lama Athaya", roomNumber: "102", entryDate: "2026-11-10", hotspotUser: "021011" },
        { id: "T-MOVE", name: "Pindah Kost", roomNumber: "101", entryDate: "2026-10-20", hotspotUser: "012010" },
      ],
    };

    const newAthayaTenant = {
      id: "T-NEW-ATH",
      name: "Siti Athaya",
      roomNumber: "101",
      entryDate: "2026-12-01",
    };
    const newAlyaTenant = {
      id: "T-NEW-ALY",
      name: "Rina Alya",
      roomNumber: "211",
      entryDate: "2026-11-11",
    };
    const movedTenant = {
      id: "T-MOVE",
      name: "Pindah Kost",
      roomNumber: "201",
      entryDate: "2026-10-20",
      hotspotUser: "012010",
    };

    const tasks = prepareHotspotTasks(
      {
        tenants: {
          upsert: [newAthayaTenant, newAlyaTenant, movedTenant],
          remove: ["T-OLD"],
        },
      },
      currentData,
    );

    assert.equal(newAthayaTenant.hotspotUser, "010112");
    assert.equal(newAlyaTenant.hotspotUser, "111111");
    assert.equal(movedTenant.hotspotUser, "012010");
    assert.deepEqual(tasks, [
      {
        locationId: "athaya",
        locationLabel: "Athaya",
        action: "create",
        username: "010112",
        roomNumber: "101",
        tenantName: "Siti Athaya",
      },
      {
        locationId: "alya",
        locationLabel: "Alya",
        action: "create",
        username: "111111",
        roomNumber: "211",
        tenantName: "Rina Alya",
      },
      {
        locationId: "athaya",
        locationLabel: "Athaya",
        action: "delete",
        username: "012010",
        roomNumber: "101",
        tenantName: "Pindah Kost",
      },
      {
        locationId: "alya",
        locationLabel: "Alya",
        action: "create",
        username: "012010",
        roomNumber: "201",
        tenantName: "Pindah Kost",
      },
      {
        locationId: "athaya",
        locationLabel: "Athaya",
        action: "delete",
        username: "021011",
        roomNumber: "102",
        tenantName: "Lama Athaya",
      },
    ]);
  });

  it("matches legacy manual MikroTik users to tenants and deletes exact synced user on check-out", () => {
    const rooms = [
      { id: "101", number: "101", locationId: "athaya" },
      { id: "108", number: "108", locationId: "athaya" },
      { id: "201", number: "201", locationId: "alya" },
    ];
    const tenants = [
      { id: "T-0195", name: "Fakhrina", roomNumber: "101", entryDate: "2026-10-20" },
      { id: "T-3672", name: "Stania", roomNumber: "108", entryDate: "2026-11-17" },
      { id: "T-0521", name: "Nur Kholipah", roomNumber: "201", entryDate: "2026-11-14" },
    ];

    const syncResult = matchMikrotikUsersToTenants(tenants, rooms, {
      athaya: [
        { ".id": "*6", name: "012009", comment: "Athaya 01", disabled: "false" },
        { ".id": "*4", name: "081606", comment: "Athaya 08", disabled: "false" },
        { ".id": "*10", name: "081711", comment: "Athaya 08", disabled: "false" },
      ],
      alya: [
        { ".id": "*A", name: "01010101", comment: "Farhan", disabled: "false" },
        { ".id": "*5", name: "011402", comment: "Alya 01", disabled: "false" },
      ],
    });

    assert.deepEqual(
      syncResult.mappings.map((m) => ({ tenantId: m.tenantId, hotspotUser: m.hotspotUser })),
      [
        { tenantId: "T-0195", hotspotUser: "012009" },
        { tenantId: "T-3672", hotspotUser: "081711" },
        { tenantId: "T-0521", hotspotUser: "011402" },
      ],
    );
    assert.equal(syncResult.duplicateRoomUsers.length, 1);
    assert.equal(syncResult.duplicateRoomUsers[0].chosen, "081711");

    // Terapkan hasil sync ke tenant, lalu pastikan saat check-out yang dihapus adalah user MikroTik asli (012009, bukan 012010)
    const syncedTenants = tenants.map((t) => ({
      ...t,
      hotspotUser: syncResult.mappings.find((m) => m.tenantId === t.id)?.hotspotUser,
    }));
    const deleteTasks = prepareHotspotTasks(
      { tenants: { upsert: [], remove: ["T-0195", "T-0521"] } },
      { rooms, tenants: syncedTenants },
    );
    assert.deepEqual(
      deleteTasks.map((t) => ({ locationId: t.locationId, username: t.username })),
      [
        { locationId: "athaya", username: "012009" },
        { locationId: "alya", username: "011402" },
      ],
    );
  });

  describe("MikroTik REST API multi-router integration (Athaya & Alya)", () => {
    let mockRouter;
    let routerUrl;
    let requests = [];
    let users = [];
    let activeSessions = [];

    before(async () => {
      mockRouter = createHttpServer(async (req, res) => {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const rawBody = Buffer.concat(chunks).toString("utf8");
        const parsedBody = rawBody ? JSON.parse(rawBody) : null;
        const url = new URL(req.url, "http://127.0.0.1");

        requests.push({
          method: req.method,
          rawUrl: req.url,
          pathname: url.pathname,
          auth: req.headers.authorization,
          body: parsedBody,
        });

        const expectedAuth = `Basic ${Buffer.from("rest_bot:#Ayah2026", "utf8").toString("base64")}`;
        if (req.headers.authorization !== expectedAuth) {
          res.writeHead(401, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: 401, message: "Unauthorized" }));
          return;
        }

        // Simulasikan perilaku ketat RouterOS v7 yang menolak '+' sebagai pengganti spasi di query string
        if (req.url.includes("+")) {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify([]));
          return;
        }

        if (req.method === "PUT" && url.pathname === "/rest/ip/hotspot/user") {
          const dup = users.find((u) => u.name === parsedBody.name && u.server === parsedBody.server);
          if (dup) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({
              error: 400,
              message: "Bad Request",
              detail: "failure: already have user with this name for this server",
            }));
            return;
          }
          const created = { ".id": `*${users.length + 1}`, ...parsedBody };
          users.push(created);
          res.writeHead(201, { "Content-Type": "application/json" });
          res.end(JSON.stringify(created));
          return;
        }

        if (req.method === "GET" && url.pathname === "/rest/ip/hotspot/user") {
          const name = url.searchParams.get("name");
          const server = url.searchParams.get("server");
          const filtered = users.filter(
            (u) => (!name || u.name === name) && (!server || u.server === server),
          );
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(filtered));
          return;
        }

        if (req.method === "PATCH" && url.pathname.startsWith("/rest/ip/hotspot/user/")) {
          const id = decodeURIComponent(url.pathname.split("/").pop());
          const target = users.find((u) => u[".id"] === id);
          Object.assign(target, parsedBody);
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(target));
          return;
        }

        if (req.method === "DELETE" && url.pathname.startsWith("/rest/ip/hotspot/user/")) {
          const id = decodeURIComponent(url.pathname.split("/").pop());
          users = users.filter((u) => u[".id"] !== id);
          res.writeHead(204);
          res.end();
          return;
        }

        if (req.method === "GET" && url.pathname === "/rest/ip/hotspot/active") {
          const user = url.searchParams.get("user");
          const server = url.searchParams.get("server");
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(
            activeSessions.filter((s) => (!user || s.user === user) && (!server || s.server === server)),
          ));
          return;
        }

        if (req.method === "DELETE" && url.pathname.startsWith("/rest/ip/hotspot/active/")) {
          const id = decodeURIComponent(url.pathname.split("/").pop());
          activeSessions = activeSessions.filter((s) => s[".id"] !== id);
          res.writeHead(204);
          res.end();
          return;
        }

        res.writeHead(404);
        res.end();
      });

      await new Promise((resolve) => mockRouter.listen(0, "127.0.0.1", resolve));
      routerUrl = `http://127.0.0.1:${mockRouter.address().port}`;
    });

    after(async () => {
      await new Promise((resolve) => mockRouter.close(resolve));
    });

    it("provisions and deletes hotspot users accurately for both Athaya and Alya", async () => {
      requests = [];
      users = [];
      activeSessions = [
        { ".id": "*91", user: "010112", server: "athaya" },
        { ".id": "*92", user: "111111", server: "kost alya" },
      ];

      const manager = createHotspotManager({
        athaya: { baseUrl: routerUrl, username: "rest_bot", password: "#Ayah2026" },
        alya: { baseUrl: routerUrl, username: "rest_bot", password: "#Ayah2026" },
      });

      // 1. Check-in Athaya & Alya
      const createRes = await manager.executeTasks([
        { locationId: "athaya", action: "create", username: "010112", roomNumber: "101" },
        { locationId: "alya", action: "create", username: "111111", roomNumber: "211" },
      ]);
      assert.equal(createRes.length, 2);
      assert.equal(createRes[0].ok, true);
      assert.equal(createRes[1].ok, true);

      assert.deepEqual(requests[0].body, {
        name: "010112",
        password: "010112",
        profile: "Penghuni-2024",
        server: "athaya",
        comment: "Athaya 01",
      });
      assert.deepEqual(requests[1].body, {
        name: "111111",
        password: "111111",
        profile: "Kost-Putri-Alya",
        server: "kost alya",
        comment: "Alya 11",
      });

      // 2. Check-out Alya (pastikan query string 'kost%20alya' menemukan dan menghapus user + sesi aktif)
      const deleteAlya = await manager.executeTasks([
        { locationId: "alya", action: "delete", username: "111111", roomNumber: "211" },
      ]);
      assert.equal(deleteAlya[0].ok, true);
      assert.equal(deleteAlya[0].notFound, undefined);
      assert.equal(users.length, 1);
      assert.equal(users[0].server, "athaya");
      assert.equal(activeSessions.length, 1);

      // 3. Check-out Athaya
      const deleteAthaya = await manager.executeTasks([
        { locationId: "athaya", action: "delete", username: "010112", roomNumber: "101" },
      ]);
      assert.equal(deleteAthaya[0].ok, true);
      assert.equal(users.length, 0);
      assert.equal(activeSessions.length, 0);
    });
  });
});
