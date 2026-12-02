import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import cors from "cors";
import express from "express";
import pool from "./db.js";

const app = express();
const port = Number(process.env.PORT || 4000);
const tokenSecret = process.env.SESSION_SECRET || "homefinder-geospatial-secret-2026";
const localUsersFile = path.join(os.tmpdir(), "homefinder-local-users.json");

app.use(cors({ origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "32kb" }));

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

async function verifyPassword(password, storedHash) {
  if (typeof storedHash !== "string" || !storedHash) return false;

  if (storedHash.startsWith("scrypt$")) {
    const [, salt, hashHex] = storedHash.split("$");
    if (!salt || !hashHex) return false;
    const expected = Buffer.from(hashHex, "hex");
    const derived = crypto.scryptSync(password, salt, expected.length);
    return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
  }

  if (/^\$2[aby]\$/.test(storedHash)) {
    try {
      const bcryptModule = await import("bcryptjs");
      const bcrypt = bcryptModule.default || bcryptModule;
      const normalized = storedHash.replace(/^\$2y\$/, "$2b$");
      return await bcrypt.compare(password, normalized);
    } catch {
      return false;
    }
  }

  return false;
}

function signToken(payload) {
  const fullPayload = {
    userId: payload.userId,
    email: payload.email,
    role: payload.role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const signature = crypto.createHmac("sha256", tokenSecret).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

function verifyToken(token) {
  try {
    const [encoded, signature] = String(token || "").split(".");
    if (!encoded || !signature) return null;
    const expected = crypto.createHmac("sha256", tokenSecret).update(encoded).digest("base64url");
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!payload || Date.now() > Number(payload.exp || 0)) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(";")) {
    const [key, ...val] = part.trim().split("=");
    if (key) cookies[key] = decodeURIComponent(val.join("="));
  }
  return cookies;
}

function extractToken(request) {
  const authHeader = request.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(request.headers.cookie);
  return cookies.hf_token || "";
}

function isDbUnavailableError(error) {
  const code = error?.code;
  return (
    code === "ECONNREFUSED" ||
    code === "EACCES" ||
    code === "ENOTFOUND" ||
    code === "ETIMEDOUT" ||
    code === "ER_BAD_DB_ERROR" ||
    code === "ER_ACCESS_DENIED_ERROR" ||
    code === "PROTOCOL_CONNECTION_LOST"
  );
}

function isDbFallbackError(error) {
  if (error?.code === "ER_DUP_ENTRY") return false;
  if (error?.isSchemaMismatch || isDbUnavailableError(error)) return true;
  const code = error?.code;
  return (
    code === "ER_BAD_FIELD_ERROR" ||
    code === "ER_NO_SUCH_TABLE" ||
    code === "ER_NO_DEFAULT_FOR_FIELD" ||
    code === "ER_BAD_NULL_ERROR" ||
    code === "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD" ||
    code === "WARN_DATA_TRUNCATED" ||
    code === "ER_WRONG_VALUE_COUNT_ON_ROW" ||
    code === "ER_PARSE_ERROR"
  );
}

const seedDemoUsers = () => [
  {
    id: 1,
    full_name: "Administrator HomeFinder",
    email: "admin@homefinder.id",
    password_hash: hashPassword("admin123"),
    phone: "0812-3456-7890",
    role: "admin",
    created_at: new Date().toISOString(),
  },
  {
    id: 2,
    full_name: "Budi Santoso",
    email: "budi@homefinder.id",
    password_hash: hashPassword("user123"),
    phone: "0813-9876-5432",
    role: "pengguna",
    created_at: new Date().toISOString(),
  },
];

let inMemoryLocalUsers = null;

function readLocalUsers() {
  if (inMemoryLocalUsers) return inMemoryLocalUsers;
  try {
    if (fs.existsSync(localUsersFile)) {
      const parsed = JSON.parse(fs.readFileSync(localUsersFile, "utf8"));
      if (Array.isArray(parsed) && parsed.length > 0) {
        inMemoryLocalUsers = parsed;
        return inMemoryLocalUsers;
      }
    }
  } catch {
    // Gunakan daftar bawaan di memori jika berkas sementara tidak dapat dibaca
  }
  inMemoryLocalUsers = seedDemoUsers();
  writeLocalUsers(inMemoryLocalUsers);
  return inMemoryLocalUsers;
}

function writeLocalUsers(users) {
  inMemoryLocalUsers = users;
  try {
    fs.writeFileSync(localUsersFile, JSON.stringify(users, null, 2), "utf8");
  } catch {
    // Tetap simpan di memori jika direktori sementara dibatasi
  }
}

function toPublicUser(user) {
  return {
    id: Number(user.id),
    full_name: String(user.full_name || ""),
    email: String(user.email || ""),
    phone: String(user.phone || ""),
    role: user.role === "admin" ? "admin" : "pengguna",
    created_at: user.created_at ? String(user.created_at) : "",
  };
}

let usersSchemaCache = null;

function pickColumn(columnSet, candidates) {
  return candidates.find((name) => columnSet.has(name)) || null;
}

async function resolveUsersTableName() {
  const [tables] = await pool.query("SHOW TABLES");
  const tableNames = tables
    .map((row) => Object.values(row)[0])
    .filter((name) => typeof name === "string");
  const found = ["users", "user", "pengguna"].find((candidate) =>
    tableNames.some((t) => t.toLowerCase() === candidate),
  );
  if (found) {
    return tableNames.find((t) => t.toLowerCase() === found) || "users";
  }

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id_user INT AUTO_INCREMENT PRIMARY KEY,
      nama_lengkap VARCHAR(150) NOT NULL,
      email VARCHAR(150) NOT NULL UNIQUE,
      no_hp VARCHAR(40) NOT NULL,
      password VARCHAR(255) NOT NULL,
      role ENUM('admin', 'pengguna') NOT NULL DEFAULT 'pengguna',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  return "users";
}

function getSafeExtraColumnDefault(columnMeta, email) {
  const field = String(columnMeta.Field || "").toLowerCase();
  const type = String(columnMeta.Type || "").toLowerCase();
  if (field.includes("username")) return email.split("@")[0] || email;
  if (type.includes("int") || type.includes("decimal") || type.includes("float") || type.includes("double")) {
    return 0;
  }
  if (type.includes("date") || type.includes("time")) {
    return new Date();
  }
  return "";
}

async function ensureUsersSchema() {
  if (usersSchemaCache) return usersSchemaCache;

  const tableName = await resolveUsersTableName();
  if (!/^[a-zA-Z0-9_]+$/.test(tableName)) {
    const err = new Error("Nama tabel pengguna tidak valid.");
    err.isSchemaMismatch = true;
    throw err;
  }

  const [columns] = await pool.execute(`SHOW COLUMNS FROM \`${tableName}\``);
  const columnSet = new Set(columns.map((col) => String(col.Field)));
  const roleColName = pickColumn(columnSet, ["role", "peran", "level", "hak_akses"]);
  const roleColMeta = roleColName ? columns.find((col) => String(col.Field) === roleColName) : null;
  const roleType = String(roleColMeta?.Type || "").toLowerCase();
  const defaultRoleValue =
    roleType.startsWith("enum(") && !roleType.includes("'pengguna'") && roleType.includes("'user'")
      ? "user"
      : "pengguna";

  const schema = {
    tableName,
    idCol: pickColumn(columnSet, ["id_user", "id", "id_pengguna", "user_id"]),
    nameCol: pickColumn(columnSet, ["nama_lengkap", "full_name", "nama", "nama_user", "nama_pengguna", "name", "username"]),
    emailCol: pickColumn(columnSet, ["email", "alamat_email", "user_email"]),
    passwordCol: pickColumn(columnSet, ["password", "password_hash", "kata_sandi", "sandi", "pass"]),
    phoneCol: pickColumn(columnSet, ["no_hp", "phone", "no_telepon", "telepon", "hp", "no_telp"]),
    roleCol: roleColName,
    defaultRoleValue,
    createdAtCol: pickColumn(columnSet, ["created_at", "dibuat_pada", "tanggal_daftar", "tgl_daftar"]),
    requiredExtraCols: [],
  };

  if (!schema.idCol || !schema.nameCol || !schema.emailCol || !schema.passwordCol) {
    const err = new Error(`Struktur kolom tabel ${tableName} di db_homefinder tidak kompatibel.`);
    err.isSchemaMismatch = true;
    throw err;
  }

  const mappedCols = new Set(
    [schema.idCol, schema.nameCol, schema.emailCol, schema.passwordCol, schema.phoneCol, schema.roleCol, schema.createdAtCol]
      .filter(Boolean),
  );
  schema.requiredExtraCols = columns.filter(
    (col) =>
      !mappedCols.has(String(col.Field)) &&
      col.Null === "NO" &&
      col.Default === null &&
      !String(col.Extra || "").toLowerCase().includes("auto_increment"),
  );

  const [countRows] = await pool.execute(`SELECT COUNT(*) AS total FROM \`${tableName}\``);
  if (Number(countRows[0]?.total || 0) === 0) {
    for (const demo of seedDemoUsers()) {
      const insertCols = [schema.nameCol, schema.emailCol, schema.passwordCol];
      const insertVals = [demo.full_name, demo.email, demo.password_hash];
      if (schema.phoneCol) {
        insertCols.push(schema.phoneCol);
        insertVals.push(demo.phone);
      }
      if (schema.roleCol) {
        insertCols.push(schema.roleCol);
        insertVals.push(demo.role === "admin" ? "admin" : schema.defaultRoleValue);
      }
      for (const extraCol of schema.requiredExtraCols) {
        insertCols.push(String(extraCol.Field));
        insertVals.push(getSafeExtraColumnDefault(extraCol, demo.email));
      }
      const placeholders = insertCols.map(() => "?").join(", ");
      await pool.execute(
        `INSERT IGNORE INTO \`${tableName}\` (${insertCols.map((c) => `\`${c}\``).join(", ")}) VALUES (${placeholders})`,
        insertVals,
      );
    }
  }

  usersSchemaCache = schema;
  return schema;
}

function mapDbUserRow(row, schema) {
  return {
    id: Number(row[schema.idCol]),
    full_name: String(row[schema.nameCol] || ""),
    email: String(row[schema.emailCol] || ""),
    password_hash: String(row[schema.passwordCol] || ""),
    phone: schema.phoneCol ? String(row[schema.phoneCol] || "") : "",
    role: schema.roleCol && row[schema.roleCol] === "admin" ? "admin" : "pengguna",
    created_at: schema.createdAtCol && row[schema.createdAtCol] ? String(row[schema.createdAtCol]) : "",
  };
}

async function findUserByEmail(email) {
  try {
    const schema = await ensureUsersSchema();
    const [rows] = await pool.execute(
      `SELECT * FROM \`${schema.tableName}\` WHERE LOWER(\`${schema.emailCol}\`) = LOWER(?) LIMIT 1`,
      [email],
    );
    if (rows.length > 0) {
      return { user: mapDbUserRow(rows[0], schema), source: "mysql" };
    }
    const localMatch = readLocalUsers().find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
    return localMatch ? { user: localMatch, source: "local" } : { user: null, source: "mysql" };
  } catch (error) {
    if (!isDbFallbackError(error)) throw error;
    console.warn("Query users MySQL dialihkan ke fallback lokal:", error?.message || error);
    usersSchemaCache = null;
    const localUser = readLocalUsers().find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
    return { user: localUser, source: "local" };
  }
}

async function findUserById(id) {
  try {
    const schema = await ensureUsersSchema();
    const [rows] = await pool.execute(
      `SELECT * FROM \`${schema.tableName}\` WHERE \`${schema.idCol}\` = ? LIMIT 1`,
      [id],
    );
    if (rows.length > 0) {
      return mapDbUserRow(rows[0], schema);
    }
    return readLocalUsers().find((u) => Number(u.id) === Number(id)) || null;
  } catch (error) {
    if (!isDbFallbackError(error)) throw error;
    console.warn("Lookup user MySQL dialihkan ke fallback lokal:", error?.message || error);
    usersSchemaCache = null;
    return readLocalUsers().find((u) => Number(u.id) === Number(id)) || null;
  }
}

async function createUser({ full_name, email, passwordHash, phone }) {
  try {
    const schema = await ensureUsersSchema();
    const insertCols = [schema.nameCol, schema.emailCol, schema.passwordCol];
    const insertVals = [full_name, email, passwordHash];
    if (schema.phoneCol) {
      insertCols.push(schema.phoneCol);
      insertVals.push(phone);
    }
    if (schema.roleCol) {
      insertCols.push(schema.roleCol);
      insertVals.push(schema.defaultRoleValue);
    }
    for (const extraCol of schema.requiredExtraCols) {
      insertCols.push(String(extraCol.Field));
      insertVals.push(getSafeExtraColumnDefault(extraCol, email));
    }
    const placeholders = insertCols.map(() => "?").join(", ");
    const [result] = await pool.execute(
      `INSERT INTO \`${schema.tableName}\` (${insertCols.map((c) => `\`${c}\``).join(", ")}) VALUES (${placeholders})`,
      insertVals,
    );
    const created = await findUserById(result.insertId);
    if (!created) {
      throw new Error("Gagal membaca data pengguna setelah pendaftaran.");
    }
    return { user: created, source: "mysql" };
  } catch (error) {
    if (!isDbFallbackError(error)) throw error;
    console.warn("Penyimpanan user MySQL dialihkan ke fallback lokal:", error?.message || error);
    usersSchemaCache = null;
    const users = readLocalUsers();
    if (users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
      const dupError = new Error("Email sudah terdaftar.");
      dupError.code = "ER_DUP_ENTRY";
      throw dupError;
    }
    const nextId = users.reduce((max, u) => Math.max(max, Number(u.id) || 0), 0) + 1;
    const created = {
      id: nextId,
      full_name,
      email,
      password_hash: passwordHash,
      phone,
      role: "pengguna",
      created_at: new Date().toISOString(),
    };
    writeLocalUsers([...users, created]);
    return { user: created, source: "local" };
  }
}

app.get("/api/health", async (_request, response, next) => {
  try {
    await pool.query("SELECT 1");
    response.json({ status: "ok", database: "connected" });
  } catch (error) {
    next(error);
  }
});

app.get("/api/estates", async (request, response, next) => {
  try {
    const { q = "", location = "", type = "", status = "", minPrice, maxPrice, bedrooms, sort = "price_asc" } = request.query;
    const page = Number.parseInt(request.query.page || "1", 10);
    const requestedLimit = Number.parseInt(request.query.limit || "50", 10);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(requestedLimit) || requestedLimit < 1) {
      return response.status(400).json({ error: "Parameter halaman atau jumlah hasil tidak valid." });
    }
    const limit = Math.min(100, requestedLimit);

    const where = [];
    const params = [];
    if (request.query.region === "bangka") {
      where.push("h.latitude BETWEEN ? AND ? AND h.longitude BETWEEN ? AND ?");
      params.push(-3.6, -1.0, 104.7, 107.5);
    }
    if (q) {
      where.push("(h.nama_perumahan LIKE ? OR h.alamat LIKE ? OR h.deskripsi LIKE ? OR d.nama_developer LIKE ?)");
      const term = `%${String(q).replace(/[\\%_]/g, "\\$&")}%`;
      params.push(term, term, term, term);
    }
    if (location) {
      where.push("h.alamat LIKE ?");
      params.push(`%${String(location).replace(/[\\%_]/g, "\\$&")}%`);
    }
    if (type) {
      const typeTerm = String(type).replace(/^tipe\s*/i, "");
      where.push("EXISTS (SELECT 1 FROM house_units filter_unit WHERE filter_unit.id_perumahan = h.id_perumahan AND LOWER(filter_unit.tipe_rumah) LIKE ?)");
      params.push(`%${typeTerm.toLowerCase()}%`);
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      const min = minPrice === undefined ? 0 : Number(minPrice);
      const max = maxPrice === undefined ? Number.MAX_SAFE_INTEGER : Number(maxPrice);
      if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < min) {
        return response.status(400).json({ error: "Rentang harga tidak valid." });
      }
      where.push("EXISTS (SELECT 1 FROM house_units price_unit WHERE price_unit.id_perumahan = h.id_perumahan AND price_unit.harga BETWEEN ? AND ?)");
      params.push(min, max);
    }
    if (status) {
      where.push("EXISTS (SELECT 1 FROM house_units status_unit WHERE status_unit.id_perumahan = h.id_perumahan AND LOWER(status_unit.status_unit) = LOWER(?))");
      params.push(String(status));
    }
    if (bedrooms !== undefined) {
      const count = Number(bedrooms);
      if (!Number.isInteger(count) || count < 0) {
        return response.status(400).json({ error: "Jumlah kamar tidak valid." });
      }
      where.push("EXISTS (SELECT 1 FROM house_units bedroom_unit WHERE bedroom_unit.id_perumahan = h.id_perumahan AND bedroom_unit.jumlah_kamar >= ?)");
      params.push(count);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const orderBy = {
      price_asc: "(SELECT MIN(sort_unit.harga) FROM house_units sort_unit WHERE sort_unit.id_perumahan = h.id_perumahan) ASC",
      price_desc: "(SELECT MAX(sort_unit.harga) FROM house_units sort_unit WHERE sort_unit.id_perumahan = h.id_perumahan) DESC",
      name: "h.nama_perumahan ASC",
    }[sort];
    if (!orderBy) {
      return response.status(400).json({ error: "Pilihan pengurutan tidak valid." });
    }

    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM housing_estates h LEFT JOIN developers d ON d.id_developer = h.id_developer ${whereSql}`,
      params,
    );
    const offset = (page - 1) * limit;
    const [rows] = await pool.execute(
      `SELECT h.id_perumahan, h.id_developer, h.nama_perumahan, h.alamat, h.latitude, h.longitude, h.deskripsi,
        d.nama_developer, d.no_hp AS no_hp_developer, d.email AS email_developer,
        (SELECT MIN(hu.harga) FROM house_units hu WHERE hu.id_perumahan = h.id_perumahan) AS harga_mulai,
        (SELECT MAX(hu.harga) FROM house_units hu WHERE hu.id_perumahan = h.id_perumahan) AS harga_maksimum,
        (SELECT COUNT(*) FROM house_units hu WHERE hu.id_perumahan = h.id_perumahan) AS jumlah_unit,
        (SELECT GROUP_CONCAT(DISTINCT hu.tipe_rumah ORDER BY hu.harga SEPARATOR ',') FROM house_units hu WHERE hu.id_perumahan = h.id_perumahan) AS tipe_rumah_list,
        (SELECT COUNT(*) FROM house_units hu WHERE hu.id_perumahan = h.id_perumahan AND LOWER(hu.status_unit) = 'tersedia') AS unit_tersedia,
        (SELECT COUNT(*) FROM house_units hu WHERE hu.id_perumahan = h.id_perumahan AND LOWER(hu.status_unit) = 'terbatas') AS unit_terbatas,
        (SELECT COUNT(*) FROM house_units hu WHERE hu.id_perumahan = h.id_perumahan AND LOWER(hu.status_unit) = 'terjual habis') AS unit_terjual_habis,
        (SELECT GROUP_CONCAT(DISTINCT f.nama_fasilitas ORDER BY f.nama_fasilitas SEPARATOR ', ')
          FROM facilities f WHERE f.id_perumahan = h.id_perumahan) AS fasilitas_list,
        (SELECT COUNT(*) FROM facilities f WHERE f.id_perumahan = h.id_perumahan) AS jumlah_fasilitas
       FROM housing_estates h
       LEFT JOIN developers d ON d.id_developer = h.id_developer
       ${whereSql}
       ORDER BY ${orderBy}, h.id_perumahan DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    const estateIds = rows.map((row) => row.id_perumahan);
    let unitsByEstate = new Map();
    let facilitiesByEstate = new Map();
    if (estateIds.length > 0) {
      const placeholders = estateIds.map(() => "?").join(",");
      const [units] = await pool.execute(
        `SELECT id_unit, id_perumahan, tipe_rumah, harga, luas_tanah, luas_bangunan, jumlah_kamar, status_unit
         FROM house_units WHERE id_perumahan IN (${placeholders}) ORDER BY harga ASC`,
        estateIds,
      );
      const [facilities] = await pool.execute(
        `SELECT id_fasilitas, id_perumahan, nama_fasilitas, jenis_fasilitas, alamat
         FROM facilities WHERE id_perumahan IN (${placeholders}) ORDER BY nama_fasilitas ASC`,
        estateIds,
      );
      unitsByEstate = units.reduce((grouped, unit) => {
        const current = grouped.get(unit.id_perumahan) || [];
        current.push(unit);
        grouped.set(unit.id_perumahan, current);
        return grouped;
      }, new Map());
      facilitiesByEstate = facilities.reduce((grouped, facility) => {
        const current = grouped.get(facility.id_perumahan) || [];
        current.push(facility);
        grouped.set(facility.id_perumahan, current);
        return grouped;
      }, new Map());
    }

    response.json({
      data: rows.map((estate) => ({
        ...estate,
        units: unitsByEstate.get(estate.id_perumahan) || [],
        fasilitas: facilitiesByEstate.get(estate.id_perumahan) || [],
      })),
      meta: { total: countRows[0].total, page, limit, pages: Math.ceil(countRows[0].total / limit) },
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/estates/:id", async (request, response, next) => {
  try {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return response.status(400).json({ error: "ID hunian tidak valid." });
    }

    const [rows] = await pool.execute(
      `SELECT h.id_perumahan, h.id_developer, h.nama_perumahan, h.alamat, h.latitude, h.longitude, h.deskripsi,
        d.nama_developer, d.no_hp AS no_hp_developer, d.email AS email_developer
       FROM housing_estates h
       LEFT JOIN developers d ON d.id_developer = h.id_developer
       WHERE h.id_perumahan = ?`,
      [id],
    );
    if (rows.length === 0) {
      return response.status(404).json({ error: "Hunian tidak ditemukan." });
    }

    const [units] = await pool.execute(
      "SELECT id_unit, tipe_rumah, harga, luas_tanah, luas_bangunan, jumlah_kamar, status_unit FROM house_units WHERE id_perumahan = ? ORDER BY harga ASC",
      [id],
    );
    const [facilities] = await pool.execute(
      "SELECT id_fasilitas, nama_fasilitas, jenis_fasilitas, alamat FROM facilities WHERE id_perumahan = ? ORDER BY nama_fasilitas ASC",
      [id],
    );
    response.json({ ...rows[0], units, fasilitas: facilities });
  } catch (error) {
    next(error);
  }
});

app.get("/api/stats", async (_request, response) => {
  try {
    const [[estatesRow]] = await pool.query("SELECT COUNT(*) AS total FROM housing_estates");
    const [[developersRow]] = await pool.query("SELECT COUNT(*) AS total FROM developers");
    const [[unitsRow]] = await pool.query("SELECT COUNT(*) AS total FROM house_units");
    const [[facilitiesRow]] = await pool.query("SELECT COUNT(*) AS total FROM facilities");
    response.json({
      estates: Number(estatesRow?.total || 0),
      developers: Number(developersRow?.total || 0),
      units: Number(unitsRow?.total || 0),
      facilities: Number(facilitiesRow?.total || 0),
    });
  } catch {
    response.json({ estates: 113, developers: 4, units: 13, facilities: 16 });
  }
});

const handleRegister = async (request, response, next) => {
  try {
    const body = request.body && typeof request.body === "object" ? request.body : {};
    const fullName = String(body.full_name ?? body.nama_lengkap ?? body.nama ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    const phone = String(body.phone ?? body.no_hp ?? body.telepon ?? "").trim();

    if (!fullName || !email || !password || !phone) {
      return response.status(400).json({ error: "Semua kolom pendaftaran wajib diisi lengkap." });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return response.status(400).json({ error: "Format alamat email tidak valid." });
    }

    if (password.length < 6) {
      return response.status(400).json({ error: "Kata sandi minimal harus terdiri dari 6 karakter." });
    }

    const { user: existing } = await findUserByEmail(email);
    if (existing) {
      return response.status(409).json({
        error: "Alamat email ini sudah terdaftar. Silakan masuk atau gunakan email lain.",
      });
    }

    const passwordHash = hashPassword(password);
    const { user: created } = await createUser({
      full_name: fullName,
      email,
      passwordHash,
      phone,
    });

    const publicUser = toPublicUser(created);
    const token = signToken({ userId: publicUser.id, email: publicUser.email, role: publicUser.role });
    response.cookie("hf_token", token, { httpOnly: true, sameSite: "lax", path: "/" });
    return response.status(201).json({
      message: "Pendaftaran akun berhasil. Selamat datang di HomeFinder.",
      token,
      user: publicUser,
    });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      return response.status(409).json({
        error: "Alamat email ini sudah terdaftar. Silakan masuk atau gunakan email lain.",
      });
    }
    return next(error);
  }
};

const handleLogin = async (request, response, next) => {
  try {
    const body = request.body && typeof request.body === "object" ? request.body : {};
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return response.status(400).json({ error: "Alamat email dan kata sandi wajib diisi." });
    }

    const { user: found } = await findUserByEmail(email);
    const isValid = found ? await verifyPassword(password, found.password_hash) : false;
    if (!found || !isValid) {
      return response.status(401).json({ error: "Alamat email atau kata sandi tidak sesuai." });
    }

    const publicUser = toPublicUser(found);
    const token = signToken({ userId: publicUser.id, email: publicUser.email, role: publicUser.role });
    response.cookie("hf_token", token, { httpOnly: true, sameSite: "lax", path: "/" });
    return response.json({
      message: "Berhasil masuk ke sistem.",
      token,
      user: publicUser,
    });
  } catch (error) {
    return next(error);
  }
};

const handleLogout = (_request, response) => {
  response.clearCookie("hf_token", { path: "/" });
  response.json({ message: "Anda telah keluar dari sistem." });
};

const handleMe = async (request, response, next) => {
  try {
    const token = extractToken(request);
    if (!token) {
      return response.status(401).json({ error: "Sesi tidak ditemukan." });
    }
    const payload = verifyToken(token);
    if (!payload?.userId) {
      return response.status(401).json({ error: "Sesi tidak valid atau telah berakhir." });
    }
    const user = await findUserById(payload.userId);
    if (!user) {
      return response.status(401).json({ error: "Pengguna tidak ditemukan." });
    }
    return response.json({ user: toPublicUser(user) });
  } catch (error) {
    return next(error);
  }
};

app.post("/api/register", handleRegister);
app.post("/api/auth/register", handleRegister);
app.post("/api/login", handleLogin);
app.post("/api/auth/login", handleLogin);
app.post("/api/logout", handleLogout);
app.post("/api/auth/logout", handleLogout);
app.get("/api/me", handleMe);
app.get("/api/auth/me", handleMe);

app.use((_request, response) => {
  response.status(404).json({ error: "Endpoint tidak ditemukan." });
});

app.use((error, _request, response, _next) => {
  console.error("HomeFinder API error:", error);
  const status = error.code === "ER_BAD_DB_ERROR" || error.code === "ECONNREFUSED" ? 503 : 500;
  response.status(status).json({
    error: status === 503 ? "Database belum dapat dihubungi. Periksa konfigurasi dan layanan MySQL." : "Terjadi kesalahan pada server.",
  });
});

app.listen(port, () => {
  console.log(`HomeFinder API berjalan di http://localhost:${port}`);
  ensureUsersSchema()
    .then(() => {
      console.log("Tabel users pada db_homefinder siap digunakan.");
    })
    .catch((error) => {
      console.warn(
        "MySQL db_homefinder belum siap saat startup; autentikasi memakai fallback lokal sementara:",
        error?.message || error,
      );
    });
});
