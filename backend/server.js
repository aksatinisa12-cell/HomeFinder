import "dotenv/config";
import crypto from "node:crypto";
import cors from "cors";
import express from "express";
import pool from "./db.js";

const app = express();
const port = Number(process.env.PORT || 4000);
const tokenSecret = process.env.SESSION_SECRET || "homefinder-geospatial-secret-2026";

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

  const supplied = Buffer.from(password);
  const stored = Buffer.from(storedHash);
  return supplied.length === stored.length && crypto.timingSafeEqual(supplied, stored);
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

function toPublicUser(user) {
  const id = Number(user.id);
  const fullName = String(user.full_name || "");
  const phone = String(user.phone || "");
  return {
    id,
    id_user: id,
    full_name: fullName,
    nama: fullName,
    email: String(user.email || ""),
    phone,
    no_hp: phone,
    role: user.role === "admin" ? "admin" : "user",
    created_at: user.created_at ? String(user.created_at) : "",
  };
}

function mapDbUserRow(row) {
  return {
    id: Number(row.id_user),
    full_name: String(row.nama || ""),
    email: String(row.email || ""),
    password_hash: String(row.password || ""),
    phone: String(row.no_hp || ""),
    role: row.role === "admin" ? "admin" : "user",
    created_at: row.created_at ? String(row.created_at) : "",
  };
}

async function findUserByEmail(email) {
  const [rows] = await pool.execute(
    "SELECT id_user, nama, email, password, no_hp, role FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1",
    [email],
  );
  return rows.length > 0 ? mapDbUserRow(rows[0]) : null;
}

async function findUserById(id) {
  const [rows] = await pool.execute(
    "SELECT id_user, nama, email, password, no_hp, role FROM users WHERE id_user = ? LIMIT 1",
    [id],
  );
  return rows.length > 0 ? mapDbUserRow(rows[0]) : null;
}

async function getAuthenticatedDatabaseUser(request) {
  const token = extractToken(request);
  const payload = verifyToken(token);
  if (!payload?.userId || !payload?.email) return null;

  const user = await findUserById(payload.userId);
  if (!user) return null;
  return user.email.toLowerCase() === String(payload.email).toLowerCase() ? user : null;
}

async function requireAuthenticatedUser(request, response, next) {
  try {
    const user = await getAuthenticatedDatabaseUser(request);
    if (!user) {
      return response.status(401).json({ error: "Silakan masuk untuk menggunakan fitur ini." });
    }
    request.authUser = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireAdmin(request, response, next) {
  if (request.authUser?.role !== "admin") {
    return response.status(403).json({ error: "Akses ini hanya tersedia untuk admin." });
  }
  return next();
}

async function requireDeveloper(request, response, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT id_developer, nama_developer
       FROM developers WHERE id_user = ? LIMIT 1`,
      [request.authUser.id],
    );
    if (rows.length === 0) {
      return response.status(403).json({
        error: "Akun ini belum ditautkan ke mitra pengembang. Minta administrator mengaitkan akun Anda.",
      });
    }
    request.authDeveloper = {
      id: Number(rows[0].id_developer),
      name: String(rows[0].nama_developer || ""),
    };
    return next();
  } catch (error) {
    return next(error);
  }
}

async function ensureMarketingDeveloper(user) {
  const [existingRows] = await pool.execute(
    "SELECT id_developer, nama_developer FROM developers WHERE id_user = ? LIMIT 1",
    [user.id],
  );
  if (existingRows.length > 0) {
    return {
      id: Number(existingRows[0].id_developer),
      name: String(existingRows[0].nama_developer || ""),
    };
  }

  const name = String(user.full_name || "").trim();
  const email = String(user.email || "").trim().toLowerCase();
  const phone = String(user.phone || "").trim();
  if (!name || !email || name.length > 100 || email.length > 100) {
    throw Object.assign(new Error("Nama atau email akun tidak memenuhi batas data mitra."), {
      status: 400,
    });
  }

  try {
    const [result] = await pool.execute(
      `INSERT INTO developers (nama_developer, alamat, no_hp, email, id_user)
       VALUES (?, NULL, ?, ?, ?)`,
      [name, phone.length <= 20 ? phone || null : null, email, user.id],
    );
    return { id: Number(result.insertId), name };
  } catch (error) {
    if (error?.code !== "ER_DUP_ENTRY") throw error;
    const [racedRows] = await pool.execute(
      "SELECT id_developer, nama_developer FROM developers WHERE id_user = ? LIMIT 1",
      [user.id],
    );
    if (racedRows.length === 0) throw error;
    return {
      id: Number(racedRows[0].id_developer),
      name: String(racedRows[0].nama_developer || ""),
    };
  }
}

async function createUser({ full_name, email, passwordHash, phone }) {
  const [result] = await pool.execute(
    "INSERT INTO users (nama, email, password, no_hp) VALUES (?, ?, ?, ?)",
    [full_name, email, passwordHash, phone],
  );
  const created = await findUserById(result.insertId);
  if (!created) {
    throw new Error("Gagal membaca data pengguna setelah pendaftaran.");
  }
  return { user: created, source: "mysql" };
}

function hasAreaPolygon(value) {
  let geometry = value;
  if (typeof geometry === "string") {
    try {
      geometry = JSON.parse(geometry);
    } catch {
      return false;
    }
  }
  return Boolean(
    geometry &&
      typeof geometry === "object" &&
      ["Polygon", "MultiPolygon"].includes(geometry.type) &&
      Array.isArray(geometry.coordinates) &&
      geometry.coordinates.length > 0,
  );
}

function createDefaultAreaPolygon(latitude, longitude, radiusMeters = 2000) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null;
  }

  const latitudeRadius = radiusMeters / 111320;
  const longitudeRadius = radiusMeters / (111320 * Math.cos((lat * Math.PI) / 180));
  const ring = Array.from({ length: 33 }, (_unused, index) => {
    const angle = (index / 32) * Math.PI * 2;
    return [
      lng + longitudeRadius * Math.cos(angle),
      lat + latitudeRadius * Math.sin(angle),
    ];
  });
  ring[ring.length - 1] = [...ring[0]];
  return { type: "Polygon", coordinates: [ring] };
}

function includeAreaPolygon(estate) {
  return {
    ...estate,
    area_sekitar_geojson: hasAreaPolygon(estate.area_sekitar_geojson)
      ? estate.area_sekitar_geojson
      : createDefaultAreaPolygon(estate.latitude, estate.longitude),
  };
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
      const tokens = String(q).trim().split(/\s+/).filter(Boolean);
      for (const token of tokens) {
        where.push("(h.nama_perumahan LIKE ? OR h.alamat LIKE ? OR h.deskripsi LIKE ? OR d.nama_developer LIKE ?)");
        const term = `%${token.replace(/[\\%_]/g, "\\$&")}%`;
        params.push(term, term, term, term);
      }
    }
    if (location) {
      const tokens = String(location).trim().split(/\s+/).filter(Boolean);
      for (const token of tokens) {
        where.push("(h.alamat LIKE ? OR h.nama_perumahan LIKE ?)");
        const term = `%${token.replace(/[\\%_]/g, "\\$&")}%`;
        params.push(term, term);
      }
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
        h.status_promo, h.is_featured,
        ST_AsGeoJSON(h.area_sekitar) AS area_sekitar_geojson,
        ST_AsText(h.lokasi_point) AS lokasi_point_wkt,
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
      data: rows.map((row) => {
        const estate = includeAreaPolygon(row);
        return {
        ...estate,
        units: unitsByEstate.get(estate.id_perumahan) || [],
        fasilitas: facilitiesByEstate.get(estate.id_perumahan) || [],
        };
      }),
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
        h.status_promo, h.is_featured,
        ST_AsGeoJSON(h.area_sekitar) AS area_sekitar_geojson,
        ST_AsText(h.lokasi_point) AS lokasi_point_wkt,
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
    response.json({
      ...includeAreaPolygon(rows[0]),
      units,
      house_units: units,
      facilities,
      fasilitas: facilities,
    });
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

    const existing = await findUserByEmail(email);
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

    const found = await findUserByEmail(email);
    const isValid = found ? await verifyPassword(password, found.password_hash) : false;
    if (!found || !isValid) {
      return response.status(401).json({ error: "Alamat email atau kata sandi tidak sesuai." });
    }

    if (!found.password_hash.startsWith("scrypt$") && !/^\$2[aby]\$/.test(found.password_hash)) {
      await pool.execute(
        "UPDATE users SET password = ? WHERE id_user = ?",
        [hashPassword(password), found.id],
      );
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
    if (user.email.toLowerCase() !== String(payload.email || "").toLowerCase()) {
      return response.status(401).json({ error: "Sesi tidak valid atau telah berakhir." });
    }
    return response.json({ user: toPublicUser(user) });
  } catch (error) {
    return next(error);
  }
};

function positiveId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function getOwnProfileId(request, response) {
  const userId = positiveId(request.params.id);
  if (!userId) {
    response.status(400).json({ error: "ID pengguna tidak valid." });
    return null;
  }
  if (userId !== request.authUser.id) {
    response.status(403).json({ error: "Anda hanya dapat mengakses profil akun sendiri." });
    return null;
  }
  return userId;
}

function mapProfileUser(row) {
  return {
    id_user: Number(row.id_user),
    nama: String(row.nama || ""),
    email: String(row.email || ""),
    no_hp: String(row.no_hp || ""),
    role: row.role === "admin" ? "admin" : "user",
  };
}

app.get("/api/users/:id", requireAuthenticatedUser, async (request, response, next) => {
  const userId = getOwnProfileId(request, response);
  if (!userId) return;

  try {
    const [rows] = await pool.execute(
      `SELECT u.id_user, u.nama, u.email, u.no_hp, u.role,
        (SELECT COUNT(*) FROM favorites f WHERE f.id_user = u.id_user) AS favorites_count,
        (SELECT COUNT(*) FROM inquiries i WHERE i.id_user = u.id_user) AS inquiries_count
       FROM users u WHERE u.id_user = ? LIMIT 1`,
      [userId],
    );
    if (rows.length === 0) {
      return response.status(404).json({ error: "Pengguna tidak ditemukan." });
    }

    return response.json({
      user: mapProfileUser(rows[0]),
      summary: {
        favorites: Number(rows[0].favorites_count || 0),
        inquiries: Number(rows[0].inquiries_count || 0),
      },
    });
  } catch (error) {
    return next(error);
  }
});

app.put("/api/users/:id", requireAuthenticatedUser, async (request, response, next) => {
  const userId = getOwnProfileId(request, response);
  if (!userId) return;

  try {
    const body = request.body && typeof request.body === "object" ? request.body : {};
    const name = typeof body.nama === "string" ? body.nama.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const phone = typeof body.no_hp === "string" ? body.no_hp.trim() : "";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!name || !email || !phone) {
      return response.status(400).json({ error: "Nama, email, dan nomor HP wajib diisi." });
    }
    if (name.length > 255 || phone.length > 32 || email.length > 255 || !emailRegex.test(email)) {
      return response.status(400).json({ error: "Data profil tidak valid atau melebihi batas panjang." });
    }

    const [existingRows] = await pool.execute(
      "SELECT id_user FROM users WHERE LOWER(email) = LOWER(?) AND id_user <> ? LIMIT 1",
      [email, userId],
    );
    if (existingRows.length > 0) {
      return response.status(409).json({ error: "Email tersebut sudah digunakan akun lain." });
    }

    await pool.execute(
      "UPDATE users SET nama = ?, email = ?, no_hp = ? WHERE id_user = ?",
      [name, email, phone, userId],
    );
    const [updatedRows] = await pool.execute(
      "SELECT id_user, nama, email, no_hp, role FROM users WHERE id_user = ? LIMIT 1",
      [userId],
    );
    if (updatedRows.length === 0) {
      return response.status(404).json({ error: "Pengguna tidak ditemukan." });
    }

    const profileUser = mapProfileUser(updatedRows[0]);
    const token = signToken({ userId, email: profileUser.email, role: profileUser.role });
    response.cookie("hf_token", token, { httpOnly: true, sameSite: "lax", path: "/" });
    return response.json({
      message: "Profil berhasil diperbarui.",
      token,
      user: profileUser,
    });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      return response.status(409).json({ error: "Email tersebut sudah digunakan akun lain." });
    }
    return next(error);
  }
});

app.put("/api/users/:id/password", requireAuthenticatedUser, async (request, response, next) => {
  const userId = getOwnProfileId(request, response);
  if (!userId) return;

  try {
    const body = request.body && typeof request.body === "object" ? request.body : {};
    const currentPassword = typeof body.current_password === "string"
      ? body.current_password
      : typeof body.password_lama === "string"
        ? body.password_lama
        : "";
    const newPassword = typeof body.new_password === "string"
      ? body.new_password
      : typeof body.password_baru === "string"
        ? body.password_baru
        : "";
    if (!currentPassword || !newPassword) {
      return response.status(400).json({ error: "Password lama dan password baru wajib diisi." });
    }
    if (newPassword.length < 6) {
      return response.status(400).json({ error: "Password baru minimal harus terdiri dari 6 karakter." });
    }
    if (currentPassword === newPassword) {
      return response.status(400).json({ error: "Password baru harus berbeda dari password lama." });
    }

    const profile = await findUserById(userId);
    if (!profile) {
      return response.status(404).json({ error: "Pengguna tidak ditemukan." });
    }
    if (!(await verifyPassword(currentPassword, profile.password_hash))) {
      return response.status(401).json({ error: "Password lama tidak sesuai." });
    }

    await pool.execute(
      "UPDATE users SET password = ? WHERE id_user = ?",
      [hashPassword(newPassword), userId],
    );
    return response.json({ message: "Password berhasil diperbarui." });
  } catch (error) {
    return next(error);
  }
});

function mapFavoriteRow(row) {
  return {
    id: Number(row.id_favorit),
    user_id: Number(row.id_user),
    estate_id: Number(row.id_perumahan),
    created_at: row.tanggal_favorit ? String(row.tanggal_favorit) : "",
    estate: {
      id: Number(row.estate_id),
      developer_id: Number(row.developer_id || 0),
      developer_name: String(row.developer_name || "Pengembang belum tersedia"),
      developer_phone: String(row.developer_phone || ""),
      developer_email: String(row.developer_email || ""),
      name: String(row.name || ""),
      address: String(row.address || ""),
      city: "Pulau Bangka",
      description: String(row.description || ""),
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      image_url: "",
      is_featured: 0,
      created_at: "",
      min_price: row.min_price === null ? undefined : Number(row.min_price),
    },
  };
}

const favoriteSelect = `
  SELECT f.id_favorit, f.id_user, f.id_perumahan, f.tanggal_favorit,
    e.id_perumahan AS estate_id, e.id_developer AS developer_id,
    e.nama_perumahan AS name, e.alamat AS address, e.latitude, e.longitude,
    e.deskripsi AS description, d.nama_developer AS developer_name,
    d.no_hp AS developer_phone, d.email AS developer_email,
    (SELECT MIN(hu.harga) FROM house_units hu WHERE hu.id_perumahan = e.id_perumahan) AS min_price
  FROM favorites f
  JOIN housing_estates e ON e.id_perumahan = f.id_perumahan
  LEFT JOIN developers d ON d.id_developer = e.id_developer
`;

async function getInquiriesForUser(userId, includeAll = false) {
  const params = [];
  let whereSql = "";
  if (!includeAll) {
    whereSql = "WHERE i.id_user = ?";
    params.push(userId);
  }
  const [rows] = await pool.execute(
    `SELECT i.id_inquiry AS id, i.id_user AS user_id, i.id_perumahan AS estate_id,
      e.nama_perumahan AS estate_name, u.nama AS sender_name,
      u.email AS sender_email, i.pesan AS message, i.status,
      NULL AS admin_reply, i.tanggal_inquiry AS created_at
     FROM inquiries i
     JOIN users u ON u.id_user = i.id_user
     JOIN housing_estates e ON e.id_perumahan = i.id_perumahan
     ${whereSql}
     ORDER BY i.tanggal_inquiry DESC, i.id_inquiry DESC`,
    params,
  );
  return rows.map((row) => ({
    ...row,
    id: Number(row.id),
    user_id: Number(row.user_id),
    estate_id: Number(row.estate_id),
    sender_name: String(row.sender_name || ""),
    sender_email: String(row.sender_email || ""),
    message: String(row.message || ""),
    status: String(row.status || "Menunggu"),
    admin_reply: null,
    created_at: row.created_at ? String(row.created_at) : "",
  }));
}

app.post("/api/register", handleRegister);
app.post("/api/auth/register", handleRegister);
app.post("/api/login", handleLogin);
app.post("/api/auth/login", handleLogin);
app.post("/api/logout", handleLogout);
app.post("/api/auth/logout", handleLogout);
app.get("/api/me", handleMe);
app.get("/api/auth/me", handleMe);

app.get("/api/favorites", requireAuthenticatedUser, async (request, response, next) => {
  try {
    const [rows] = await pool.execute(
      `${favoriteSelect} WHERE f.id_user = ? ORDER BY f.tanggal_favorit DESC, f.id_favorit DESC`,
      [request.authUser.id],
    );
    return response.json(rows.map(mapFavoriteRow));
  } catch (error) {
    return next(error);
  }
});

app.get("/api/favorites/:estateId", requireAuthenticatedUser, async (request, response, next) => {
  try {
    const estateId = positiveId(request.params.estateId);
    if (!estateId) return response.status(400).json({ error: "ID perumahan tidak valid." });
    const [rows] = await pool.execute(
      "SELECT 1 FROM favorites WHERE id_user = ? AND id_perumahan = ? LIMIT 1",
      [request.authUser.id, estateId],
    );
    return response.json({ is_favorite: rows.length > 0 });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/favorites", requireAuthenticatedUser, async (request, response, next) => {
  const estateId = positiveId(request.body?.estate_id ?? request.body?.id_perumahan);
  if (!estateId) return response.status(400).json({ error: "ID perumahan tidak valid." });

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [userRows] = await connection.execute(
      "SELECT id_user FROM users WHERE id_user = ? FOR UPDATE",
      [request.authUser.id],
    );
    if (userRows.length === 0) {
      await connection.rollback();
      return response.status(401).json({ error: "Pengguna tidak ditemukan." });
    }

    const [estateRows] = await connection.execute(
      "SELECT id_perumahan FROM housing_estates WHERE id_perumahan = ? LIMIT 1",
      [estateId],
    );
    if (estateRows.length === 0) {
      await connection.rollback();
      return response.status(404).json({ error: "Perumahan tidak ditemukan." });
    }

    const [existingRows] = await connection.execute(
      "SELECT id_favorit FROM favorites WHERE id_user = ? AND id_perumahan = ? LIMIT 1",
      [request.authUser.id, estateId],
    );
    if (existingRows.length > 0) {
      await connection.commit();
      return response.json({ message: "Perumahan sudah tersimpan di daftar favorit." });
    }

    await connection.execute(
      "INSERT INTO favorites (id_user, id_perumahan, tanggal_favorit) VALUES (?, ?, CURRENT_DATE)",
      [request.authUser.id, estateId],
    );
    await connection.commit();
    return response.status(201).json({ message: "Perumahan berhasil ditambahkan ke favorit." });
  } catch (error) {
    if (connection) await connection.rollback();
    return next(error);
  } finally {
    connection?.release();
  }
});

app.delete("/api/favorites/:estateId", requireAuthenticatedUser, async (request, response, next) => {
  try {
    const estateId = positiveId(request.params.estateId);
    if (!estateId) return response.status(400).json({ error: "ID perumahan tidak valid." });
    await pool.execute(
      "DELETE FROM favorites WHERE id_user = ? AND id_perumahan = ?",
      [request.authUser.id, estateId],
    );
    return response.json({ message: "Perumahan dihapus dari daftar favorit." });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/inquiries", requireAuthenticatedUser, async (request, response, next) => {
  try {
    return response.json(await getInquiriesForUser(request.authUser.id));
  } catch (error) {
    return next(error);
  }
});

app.post("/api/site-visits", requireAuthenticatedUser, async (request, response, next) => {
  try {
    const submittedUserId = positiveId(request.body?.id_user);
    if (!submittedUserId || submittedUserId !== request.authUser.id) {
      return response.status(403).json({ error: "Pengajuan survei harus menggunakan akun yang sedang masuk." });
    }
    const estateId = positiveId(request.body?.id_perumahan ?? request.body?.estate_id);
    const date = typeof request.body?.tanggal_survei === "string" ? request.body.tanggal_survei.trim() : "";
    const time = typeof request.body?.jam_survei === "string" ? request.body.jam_survei.trim() : "";
    const note = typeof request.body?.catatan === "string" ? request.body.catatan.trim() : "";
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
    const validDate = parsedDate && !Number.isNaN(parsedDate.getTime()) &&
      parsedDate.toISOString().slice(0, 10) === date;
    if (!estateId || !validDate || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      return response.status(400).json({ error: "Perumahan, tanggal survei, atau jam kunjungan tidak valid." });
    }
    if (note.length > 2000) {
      return response.status(400).json({ error: "Catatan tambahan maksimal 2.000 karakter." });
    }

    const [estateRows] = await pool.execute(
      "SELECT id_perumahan FROM housing_estates WHERE id_perumahan = ? LIMIT 1",
      [estateId],
    );
    if (estateRows.length === 0) {
      return response.status(404).json({ error: "Perumahan tidak ditemukan." });
    }

    const [insertResult] = await pool.execute(
      "INSERT INTO site_visits (id_user, id_perumahan, tanggal_survei, jam_survei, catatan) VALUES (?, ?, ?, ?, ?)",
      [request.authUser.id, estateId, date, time, note || null],
    );
    const [visitRows] = await pool.execute(
      `SELECT sv.id_visit AS id, sv.id_user, sv.id_perumahan,
        DATE_FORMAT(sv.tanggal_survei, '%Y-%m-%d') AS tanggal_survei,
        sv.jam_survei, sv.catatan, sv.status, sv.created_at,
        h.nama_perumahan, h.alamat, h.latitude, h.longitude
       FROM site_visits sv
       JOIN housing_estates h ON h.id_perumahan = sv.id_perumahan
       WHERE sv.id_visit = ? AND sv.id_user = ? LIMIT 1`,
      [insertResult.insertId, request.authUser.id],
    );
    if (visitRows.length === 0) {
      throw new Error("Jadwal survei tersimpan tetapi tidak dapat dimuat kembali.");
    }

    const row = visitRows[0];
    return response.status(201).json({
      message: "Jadwal survei berhasil diajukan.",
      visit: {
        id: Number(row.id),
        id_user: Number(row.id_user),
        id_perumahan: Number(row.id_perumahan),
        tanggal_survei: String(row.tanggal_survei),
        jam_survei: String(row.jam_survei),
        catatan: String(row.catatan || ""),
        status: String(row.status || "Menunggu Konfirmasi"),
        created_at: row.created_at ? String(row.created_at) : "",
        nama_perumahan: String(row.nama_perumahan || ""),
        alamat: String(row.alamat || ""),
        latitude: row.latitude === null ? null : Number(row.latitude),
        longitude: row.longitude === null ? null : Number(row.longitude),
      },
    });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/site-visits/user/:id", requireAuthenticatedUser, async (request, response, next) => {
  const userId = positiveId(request.params.id);
  if (!userId) {
    return response.status(400).json({ error: "ID pengguna tidak valid." });
  }
  if (userId !== request.authUser.id) {
    return response.status(403).json({ error: "Anda hanya dapat melihat jadwal survei akun sendiri." });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT sv.id_visit AS id, sv.id_user, sv.id_perumahan,
        DATE_FORMAT(sv.tanggal_survei, '%Y-%m-%d') AS tanggal_survei,
        sv.jam_survei, sv.catatan, sv.status, sv.created_at,
        h.nama_perumahan, h.alamat, h.latitude, h.longitude
       FROM site_visits sv
       JOIN housing_estates h ON h.id_perumahan = sv.id_perumahan
       WHERE sv.id_user = ?
       ORDER BY sv.tanggal_survei DESC, sv.jam_survei DESC, sv.id_visit DESC`,
      [userId],
    );
    return response.json(rows.map((row) => ({
      id: Number(row.id),
      id_user: Number(row.id_user),
      id_perumahan: Number(row.id_perumahan),
      tanggal_survei: String(row.tanggal_survei),
      jam_survei: String(row.jam_survei),
      catatan: String(row.catatan || ""),
      status: String(row.status || "Menunggu Konfirmasi"),
      created_at: row.created_at ? String(row.created_at) : "",
      nama_perumahan: String(row.nama_perumahan || ""),
      alamat: String(row.alamat || ""),
      latitude: row.latitude === null ? null : Number(row.latitude),
      longitude: row.longitude === null ? null : Number(row.longitude),
    })));
  } catch (error) {
    return next(error);
  }
});

app.get("/api/admin/inquiries", requireAuthenticatedUser, requireAdmin, async (_request, response, next) => {
  try {
    return response.json(await getInquiriesForUser(null, true));
  } catch (error) {
    return next(error);
  }
});

app.post("/api/inquiries", requireAuthenticatedUser, async (request, response, next) => {
  try {
    const estateId = positiveId(request.body?.id_perumahan ?? request.body?.estate_id);
    const message = typeof (request.body?.pesan ?? request.body?.message) === "string"
      ? String(request.body.pesan ?? request.body.message).trim()
      : "";
    if (!estateId || !message) {
      return response.status(400).json({ error: "Perumahan dan isi pertanyaan wajib dipilih." });
    }
    if (message.length > 5000) {
      return response.status(400).json({ error: "Isi pertanyaan maksimal 5.000 karakter." });
    }

    const [estateRows] = await pool.execute(
      "SELECT id_perumahan FROM housing_estates WHERE id_perumahan = ? LIMIT 1",
      [estateId],
    );
    if (estateRows.length === 0) {
      return response.status(404).json({ error: "Perumahan tidak ditemukan." });
    }

    const [result] = await pool.execute(
      "INSERT INTO inquiries (id_user, id_perumahan, pesan, tanggal_inquiry, status) VALUES (?, ?, ?, CURRENT_TIMESTAMP, 'Menunggu')",
      [request.authUser.id, estateId, message],
    );
    const [rows] = await pool.execute(
      `SELECT i.id_inquiry AS id, i.id_user AS user_id, i.id_perumahan AS estate_id,
        e.nama_perumahan AS estate_name, u.nama AS sender_name,
        u.email AS sender_email, i.pesan AS message, i.status,
        NULL AS admin_reply, i.tanggal_inquiry AS created_at
       FROM inquiries i
       JOIN users u ON u.id_user = i.id_user
       JOIN housing_estates e ON e.id_perumahan = i.id_perumahan
       WHERE i.id_inquiry = ?`,
      [result.insertId],
    );
    if (rows.length === 0) {
      throw new Error("Pertanyaan tersimpan tetapi tidak dapat dimuat kembali.");
    }
    const inquiry = {
      ...rows[0],
      id: Number(rows[0].id),
      user_id: Number(rows[0].user_id),
      estate_id: Number(rows[0].estate_id),
      sender_name: String(rows[0].sender_name || ""),
      sender_email: String(rows[0].sender_email || ""),
      message: String(rows[0].message || ""),
      status: String(rows[0].status || "Menunggu"),
      admin_reply: null,
      created_at: rows[0].created_at ? String(rows[0].created_at) : "",
    };
    return response.status(201).json({
      message: "Pertanyaan berhasil dikirim ke pengembang.",
      inquiry,
    });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/admin/developer-accounts", requireAuthenticatedUser, requireAdmin, async (_request, response, next) => {
  try {
    const [developers] = await pool.execute(
      `SELECT d.id_developer AS id, d.nama_developer AS name, d.email,
        d.id_user AS user_id, u.nama AS user_name, u.email AS user_email
       FROM developers d
       LEFT JOIN users u ON u.id_user = d.id_user
       ORDER BY d.nama_developer ASC`,
    );
    const [users] = await pool.execute(
      "SELECT id_user AS id, nama AS name, email, role FROM users ORDER BY nama ASC",
    );
    return response.json({ developers, users });
  } catch (error) {
    return next(error);
  }
});

app.put("/api/admin/developers/:id/account", requireAuthenticatedUser, requireAdmin, async (request, response, next) => {
  const developerId = positiveId(request.params.id);
  if (!developerId) {
    return response.status(400).json({ error: "ID pengembang tidak valid." });
  }
  const userId = request.body?.id_user === null || request.body?.id_user === ""
    ? null
    : positiveId(request.body?.id_user);
  if (request.body?.id_user !== null && request.body?.id_user !== "" && !userId) {
    return response.status(400).json({ error: "ID akun pengguna tidak valid." });
  }

  try {
    const [developerRows] = await pool.execute(
      "SELECT id_developer FROM developers WHERE id_developer = ? LIMIT 1",
      [developerId],
    );
    if (developerRows.length === 0) {
      return response.status(404).json({ error: "Mitra pengembang tidak ditemukan." });
    }
    if (userId) {
      const [userRows] = await pool.execute(
        "SELECT id_user FROM users WHERE id_user = ? LIMIT 1",
        [userId],
      );
      if (userRows.length === 0) {
        return response.status(404).json({ error: "Akun pengguna tidak ditemukan." });
      }
    }
    await pool.execute(
      "UPDATE developers SET id_user = ? WHERE id_developer = ?",
      [userId, developerId],
    );
    return response.json({ message: userId ? "Akun portal berhasil ditautkan." : "Tautan akun portal berhasil dilepas." });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      return response.status(409).json({ error: "Akun ini sudah ditautkan ke mitra pengembang lain." });
    }
    return next(error);
  }
});

app.post("/api/developer/activate", requireAuthenticatedUser, async (request, response, next) => {
  const user = request.authUser;
  const name = String(user.full_name || "").trim();
  const email = String(user.email || "").trim().toLowerCase();
  const phone = String(user.phone || "").trim();

  if (!name || name.length > 100 || !email || email.length > 100 || phone.length > 20) {
    return response.status(400).json({
      error: "Nama atau email akun tidak sesuai batas data mitra. Perbarui profil terlebih dahulu.",
    });
  }

  try {
    const [existingRows] = await pool.execute(
      "SELECT id_developer, nama_developer FROM developers WHERE id_user = ? LIMIT 1",
      [user.id],
    );
    if (existingRows.length > 0) {
      return response.json({
        message: "Akun Anda sudah aktif sebagai mitra pengembang.",
        developer: {
          id: Number(existingRows[0].id_developer),
          name: String(existingRows[0].nama_developer || ""),
        },
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO developers (nama_developer, alamat, no_hp, email, id_user)
       VALUES (?, NULL, ?, ?, ?)`,
      [name, phone || null, email, user.id],
    );
    return response.status(201).json({
      message: "Profil Mitra Pengembang berhasil diaktifkan.",
      developer: { id: Number(result.insertId), name },
    });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      try {
        const [existingRows] = await pool.execute(
          "SELECT id_developer, nama_developer FROM developers WHERE id_user = ? LIMIT 1",
          [user.id],
        );
        if (existingRows.length > 0) {
          return response.json({
            message: "Akun Anda sudah aktif sebagai mitra pengembang.",
            developer: {
              id: Number(existingRows[0].id_developer),
              name: String(existingRows[0].nama_developer || ""),
            },
          });
        }
      } catch (lookupError) {
        return next(lookupError);
      }
    }
    return next(error);
  }
});

app.get("/api/developer/overview", requireAuthenticatedUser, requireDeveloper, async (request, response, next) => {
  try {
    const developerId = request.authDeveloper.id;
    const [estateRows] = await pool.execute(
      `SELECT h.id_perumahan, h.nama_perumahan, h.alamat, h.latitude, h.longitude,
        h.deskripsi, h.status_promo, h.is_featured, d.id_developer,
        d.nama_developer, d.no_hp AS no_hp_developer, d.email AS email_developer
       FROM housing_estates h
       JOIN developers d ON d.id_developer = h.id_developer
       WHERE h.id_developer = ?
       ORDER BY h.id_perumahan DESC`,
      [developerId],
    );
    const estateIds = estateRows.map((row) => row.id_perumahan);
    let units = [];
    if (estateIds.length > 0) {
      const placeholders = estateIds.map(() => "?").join(",");
      const [unitRows] = await pool.execute(
        `SELECT id_unit, id_perumahan, tipe_rumah, harga, luas_tanah,
          luas_bangunan, jumlah_kamar, status_unit
         FROM house_units WHERE id_perumahan IN (${placeholders}) ORDER BY harga ASC`,
        estateIds,
      );
      units = unitRows;
    }

    const [inquiries] = await pool.execute(
      `SELECT i.id_inquiry AS id, i.id_user, i.id_perumahan, i.pesan,
        i.tanggal_inquiry, i.status, u.nama AS nama_pembeli, u.email AS email_pembeli,
        u.no_hp AS no_hp_pembeli, h.nama_perumahan, h.alamat
       FROM inquiries i
       JOIN housing_estates h ON h.id_perumahan = i.id_perumahan
       JOIN users u ON u.id_user = i.id_user
       WHERE h.id_developer = ?
       ORDER BY i.tanggal_inquiry DESC, i.id_inquiry DESC`,
      [developerId],
    );
    const [siteVisits] = await pool.execute(
      `SELECT sv.id_visit AS id, sv.id_user, sv.id_perumahan,
        DATE_FORMAT(sv.tanggal_survei, '%Y-%m-%d') AS tanggal_survei,
        sv.jam_survei, sv.catatan, sv.status, sv.created_at,
        u.nama AS nama_pembeli, u.email AS email_pembeli, u.no_hp AS no_hp_pembeli,
        h.nama_perumahan, h.alamat
       FROM site_visits sv
       JOIN housing_estates h ON h.id_perumahan = sv.id_perumahan
       JOIN users u ON u.id_user = sv.id_user
       WHERE h.id_developer = ?
       ORDER BY sv.tanggal_survei DESC, sv.jam_survei DESC, sv.id_visit DESC`,
      [developerId],
    );

    const unitsByEstate = new Map();
    for (const unit of units) {
      const group = unitsByEstate.get(Number(unit.id_perumahan)) || [];
      group.push(unit);
      unitsByEstate.set(Number(unit.id_perumahan), group);
    }
    const estates = estateRows.map((row) => ({
      ...includeAreaPolygon(row),
      id_perumahan: Number(row.id_perumahan),
      id_developer: Number(row.id_developer),
      units: unitsByEstate.get(Number(row.id_perumahan)) || [],
    }));

    return response.json({
      developer: {
        id: developerId,
        name: request.authDeveloper.name,
      },
      summary: {
        projects: estates.length,
        units: units.length,
        inquiries: inquiries.length,
        site_visits: siteVisits.length,
      },
      estates,
      inquiries,
      site_visits: siteVisits,
    });
  } catch (error) {
    return next(error);
  }
});

const DEVELOPER_PROMO_LABELS = new Set([
  "Tersedia",
  "Promo DP 0%",
  "Unit Terbatas",
  "Unggulan",
  "Featured / Unggulan",
]);

function normalizeDeveloperPromo(value) {
  const label = typeof value === "string" ? value.trim() : "";
  if (!DEVELOPER_PROMO_LABELS.has(label)) return null;
  return label === "Featured / Unggulan" ? "Unggulan" : label;
}

app.post("/api/developer/estates", requireAuthenticatedUser, requireDeveloper, async (request, response, next) => {
  const body = request.body && typeof request.body === "object" ? request.body : {};
  const name = typeof body.nama_perumahan === "string" ? body.nama_perumahan.trim() : "";
  const area = typeof body.wilayah === "string" ? body.wilayah.trim() : "";
  const address = typeof body.alamat === "string" ? body.alamat.trim() : "";
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  const typeName = typeof body.tipe_rumah === "string" ? body.tipe_rumah.trim() : "";
  const price = Number(body.harga);
  const promo = normalizeDeveloperPromo(body.status_promo);
  const allowedAreas = new Set([
    "Pangkalpinang", "Sungailiat", "Merawang", "Balunijuk", "Pagarawan",
  ]);
  if (!name || name.length > 150 || !allowedAreas.has(area) || !address ||
      !Number.isFinite(latitude) || latitude < -3.6 || latitude > -1 ||
      !Number.isFinite(longitude) || longitude < 104.7 || longitude > 107.5 ||
      !typeName || typeName.length > 50 || !Number.isFinite(price) || price <= 0 ||
      price > 1000000000000 || !promo) {
    return response.status(400).json({ error: "Lengkapi nama, wilayah, alamat, koordinat Bangka, tipe unit, harga, dan status pemasaran yang valid." });
  }

  const fullAddress = address.toLocaleLowerCase("id").includes(area.toLocaleLowerCase("id"))
    ? address
    : `${address}, ${area}`;
  const isFeatured = promo === "Unggulan" ? 1 : 0;
  const polygonLatOffset = 0.005;
  const polygonLngOffset = 0.006;
  const defaultAreaWkt = `POLYGON((${longitude - polygonLngOffset} ${latitude - polygonLatOffset},${longitude + polygonLngOffset} ${latitude - polygonLatOffset},${longitude + polygonLngOffset} ${latitude + polygonLatOffset},${longitude - polygonLngOffset} ${latitude + polygonLatOffset},${longitude - polygonLngOffset} ${latitude - polygonLatOffset}))`;
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [estateResult] = await connection.execute(
      `INSERT INTO housing_estates
        (id_developer, nama_perumahan, alamat, latitude, longitude, deskripsi,
         lokasi_point, area_sekitar, status_promo, is_featured)
       VALUES (?, ?, ?, ?, ?, ?, ST_GeomFromText(?), ST_GeomFromText(?), ?, ?)`,
      [
        request.authDeveloper.id,
        name,
        fullAddress,
        latitude,
        longitude,
        `Perumahan baru di wilayah ${area}.`,
        `POINT(${longitude} ${latitude})`,
        defaultAreaWkt,
        promo,
        isFeatured,
      ],
    );
    await connection.execute(
      `INSERT INTO house_units
        (id_perumahan, tipe_rumah, harga, luas_tanah, luas_bangunan, jumlah_kamar, status_unit)
       VALUES (?, ?, ?, 0, 0, 0, ?)`,
      [estateResult.insertId, typeName, price, promo === "Unit Terbatas" ? "Terbatas" : "Tersedia"],
    );
    await connection.commit();
    return response.status(201).json({
      message: "Listing perumahan berhasil ditambahkan dan akan tampil pada peta publik.",
      id_perumahan: Number(estateResult.insertId),
    });
  } catch (error) {
    if (connection) await connection.rollback();
    return next(error);
  } finally {
    if (connection) connection.release();
  }
});

app.put("/api/developer/estates/:id/promo", requireAuthenticatedUser, requireDeveloper, async (request, response, next) => {
  const estateId = positiveId(request.params.id);
  const promo = normalizeDeveloperPromo(request.body?.status_promo);
  if (!estateId || !promo) {
    return response.status(400).json({ error: "ID perumahan atau label pemasaran tidak valid." });
  }
  try {
    const [result] = await pool.execute(
      `UPDATE housing_estates
       SET status_promo = ?, is_featured = ?
       WHERE id_perumahan = ? AND id_developer = ?`,
      [promo, promo === "Unggulan" ? 1 : 0, estateId, request.authDeveloper.id],
    );
    if (result.affectedRows === 0) {
      const [rows] = await pool.execute(
        "SELECT id_perumahan FROM housing_estates WHERE id_perumahan = ? AND id_developer = ? LIMIT 1",
        [estateId, request.authDeveloper.id],
      );
      if (rows.length === 0) return response.status(404).json({ error: "Listing perumahan tidak ditemukan." });
    }
    return response.json({ message: "Status pemasaran berhasil diperbarui.", status_promo: promo });
  } catch (error) {
    return next(error);
  }
});

app.put("/api/developer/inquiries/:id", requireAuthenticatedUser, requireDeveloper, async (request, response, next) => {
  const inquiryId = positiveId(request.params.id);
  const status = request.body?.status;
  if (!inquiryId || !["Dikonfirmasi", "Selesai"].includes(status)) {
    return response.status(400).json({ error: "ID inquiry atau status tindak lanjut tidak valid." });
  }
  try {
    const [result] = await pool.execute(
      `UPDATE inquiries i
       JOIN housing_estates h ON h.id_perumahan = i.id_perumahan
       SET i.status = ?
       WHERE i.id_inquiry = ? AND h.id_developer = ?`,
      [status, inquiryId, request.authDeveloper.id],
    );
    if (result.affectedRows === 0) {
      const [rows] = await pool.execute(
        `SELECT i.id_inquiry FROM inquiries i
         JOIN housing_estates h ON h.id_perumahan = i.id_perumahan
         WHERE i.id_inquiry = ? AND h.id_developer = ? LIMIT 1`,
        [inquiryId, request.authDeveloper.id],
      );
      if (rows.length === 0) return response.status(404).json({ error: "Inquiry tidak ditemukan." });
    }
    return response.json({ message: "Status inquiry berhasil diperbarui.", status });
  } catch (error) {
    return next(error);
  }
});

app.put("/api/developer/site-visits/:id", requireAuthenticatedUser, requireDeveloper, async (request, response, next) => {
  const visitId = positiveId(request.params.id);
  const status = request.body?.status;
  if (!visitId || !["Dikonfirmasi", "Selesai"].includes(status)) {
    return response.status(400).json({ error: "ID jadwal atau status tindak lanjut tidak valid." });
  }
  try {
    const [result] = await pool.execute(
      `UPDATE site_visits sv
       JOIN housing_estates h ON h.id_perumahan = sv.id_perumahan
       SET sv.status = ?
       WHERE sv.id_visit = ? AND h.id_developer = ?`,
      [status, visitId, request.authDeveloper.id],
    );
    if (result.affectedRows === 0) {
      const [rows] = await pool.execute(
        `SELECT sv.id_visit FROM site_visits sv
         JOIN housing_estates h ON h.id_perumahan = sv.id_perumahan
         WHERE sv.id_visit = ? AND h.id_developer = ? LIMIT 1`,
        [visitId, request.authDeveloper.id],
      );
      if (rows.length === 0) return response.status(404).json({ error: "Jadwal survei tidak ditemukan." });
    }
    return response.json({ message: "Status jadwal survei berhasil diperbarui.", status });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/marketing/overview", requireAuthenticatedUser, async (request, response, next) => {
  try {
    const developer = await ensureMarketingDeveloper(request.authUser);
    const [estates] = await pool.execute(
      `SELECT h.id_perumahan, h.id_developer, h.nama_perumahan, h.alamat,
        h.latitude, h.longitude, h.status_promo, h.is_featured,
        (SELECT MIN(hu.harga) FROM house_units hu WHERE hu.id_perumahan = h.id_perumahan) AS harga_mulai,
        (SELECT COUNT(*) FROM house_units hu WHERE hu.id_perumahan = h.id_perumahan) AS jumlah_unit,
        (SELECT GROUP_CONCAT(DISTINCT hu.tipe_rumah ORDER BY hu.harga SEPARATOR ', ')
         FROM house_units hu WHERE hu.id_perumahan = h.id_perumahan) AS tipe_rumah_list,
        CASE WHEN h.id_developer = ? THEN 1 ELSE 0 END AS is_mine
       FROM housing_estates h
       ORDER BY h.id_perumahan DESC`,
      [developer.id],
    );
    const [inquiries] = await pool.execute(
      `SELECT i.id_inquiry AS id, i.pesan, i.status, i.tanggal_inquiry,
        u.nama AS nama_pembeli, u.email AS email_pembeli,
        h.id_perumahan, h.nama_perumahan
       FROM inquiries i
       JOIN housing_estates h ON h.id_perumahan = i.id_perumahan
       JOIN users u ON u.id_user = i.id_user
       WHERE h.id_developer = ?
       ORDER BY i.tanggal_inquiry DESC, i.id_inquiry DESC`,
      [developer.id],
    );
    const [siteVisits] = await pool.execute(
      `SELECT sv.id_visit AS id, sv.tanggal_survei, sv.jam_survei,
        sv.catatan, sv.status, u.nama AS nama_pembeli,
        u.email AS email_pembeli, h.id_perumahan, h.nama_perumahan
       FROM site_visits sv
       JOIN housing_estates h ON h.id_perumahan = sv.id_perumahan
       JOIN users u ON u.id_user = sv.id_user
       WHERE h.id_developer = ?
       ORDER BY sv.tanggal_survei DESC, sv.jam_survei DESC, sv.id_visit DESC`,
      [developer.id],
    );
    const [[summary]] = await pool.query(
      `SELECT COUNT(*) AS total_estates,
        COALESCE(SUM(CASE WHEN status_promo IS NOT NULL AND status_promo <> 'Tersedia' THEN 1 ELSE 0 END), 0) AS active_promos
       FROM housing_estates`,
    );

    return response.json({
      developer,
      summary: {
        total_estates: Number(summary.total_estates || 0),
        active_promos: Number(summary.active_promos || 0),
        leads_and_visits: inquiries.length + siteVisits.length,
      },
      estates: estates.map((estate) => ({
        ...estate,
        id_perumahan: Number(estate.id_perumahan),
        id_developer: estate.id_developer === null ? null : Number(estate.id_developer),
        is_featured: Number(estate.is_featured || 0),
        is_mine: Number(estate.is_mine) === 1,
        harga_mulai: estate.harga_mulai === null ? null : Number(estate.harga_mulai),
        jumlah_unit: Number(estate.jumlah_unit || 0),
      })),
      inquiries,
      site_visits: siteVisits,
    });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/marketing/estates", requireAuthenticatedUser, async (request, response, next) => {
  const body = request.body && typeof request.body === "object" ? request.body : {};
  const name = typeof body.nama_perumahan === "string" ? body.nama_perumahan.trim() : "";
  const area = typeof body.wilayah === "string" ? body.wilayah.trim() : "";
  const address = typeof body.alamat === "string" ? body.alamat.trim() : "";
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  const typeName = typeof body.tipe_rumah === "string" ? body.tipe_rumah.trim() : "";
  const price = Number(body.harga);
  const promo = normalizeDeveloperPromo(body.status_promo);
  const allowedAreas = new Set([
    "Pangkalpinang", "Sungailiat", "Merawang", "Balunijuk", "Pagarawan",
  ]);
  if (!name || name.length > 150 || !allowedAreas.has(area) || !address ||
      !Number.isFinite(latitude) || latitude < -3.6 || latitude > -1 ||
      !Number.isFinite(longitude) || longitude < 104.7 || longitude > 107.5 ||
      !typeName || typeName.length > 50 || !Number.isFinite(price) || price <= 0 ||
      price > 1000000000000 || !promo) {
    return response.status(400).json({ error: "Lengkapi nama, wilayah, alamat, koordinat Bangka, tipe unit, harga, dan status pemasaran yang valid." });
  }

  try {
    const developer = await ensureMarketingDeveloper(request.authUser);
    const fullAddress = address.toLocaleLowerCase("id").includes(area.toLocaleLowerCase("id"))
      ? address
      : `${address}, ${area}`;
    const polygonLatOffset = 0.005;
    const polygonLngOffset = 0.006;
    const areaWkt = `POLYGON((${longitude - polygonLngOffset} ${latitude - polygonLatOffset},${longitude + polygonLngOffset} ${latitude - polygonLatOffset},${longitude + polygonLngOffset} ${latitude + polygonLatOffset},${longitude - polygonLngOffset} ${latitude + polygonLatOffset},${longitude - polygonLngOffset} ${latitude - polygonLatOffset}))`;
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [estateResult] = await connection.execute(
        `INSERT INTO housing_estates
          (id_developer, nama_perumahan, alamat, latitude, longitude, deskripsi,
           lokasi_point, area_sekitar, status_promo, is_featured)
         VALUES (?, ?, ?, ?, ?, ?, ST_GeomFromText(?), ST_GeomFromText(?), ?, ?)`,
        [
          developer.id,
          name,
          fullAddress,
          latitude,
          longitude,
          `Perumahan baru di wilayah ${area}.`,
          `POINT(${longitude} ${latitude})`,
          areaWkt,
          promo,
          promo === "Unggulan" ? 1 : 0,
        ],
      );
      await connection.execute(
        `INSERT INTO house_units
          (id_perumahan, tipe_rumah, harga, status_unit)
         VALUES (?, ?, ?, ?)`,
        [estateResult.insertId, typeName, price, promo === "Unit Terbatas" ? "Terbatas" : "Tersedia"],
      );
      await connection.commit();
      return response.status(201).json({
        message: "Perumahan berhasil dipublikasikan ke peta.",
        id_perumahan: Number(estateResult.insertId),
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    return next(error);
  }
});

app.put("/api/marketing/estates/:id/promo", requireAuthenticatedUser, async (request, response, next) => {
  const estateId = positiveId(request.params.id);
  const promo = normalizeDeveloperPromo(request.body?.status_promo);
  if (!estateId || !promo) {
    return response.status(400).json({ error: "ID perumahan atau label pemasaran tidak valid." });
  }
  try {
    const developer = await ensureMarketingDeveloper(request.authUser);
    const [result] = await pool.execute(
      `UPDATE housing_estates SET status_promo = ?, is_featured = ?
       WHERE id_perumahan = ? AND id_developer = ?`,
      [promo, promo === "Unggulan" ? 1 : 0, estateId, developer.id],
    );
    if (result.affectedRows === 0) {
      const [ownedRows] = await pool.execute(
        "SELECT id_perumahan FROM housing_estates WHERE id_perumahan = ? AND id_developer = ? LIMIT 1",
        [estateId, developer.id],
      );
      if (ownedRows.length === 0) {
        return response.status(404).json({ error: "Perumahan tidak ditemukan atau bukan milik akun Anda." });
      }
    }
    return response.json({ message: "Status pemasaran berhasil diperbarui.", status_promo: promo });
  } catch (error) {
    return next(error);
  }
});

app.put("/api/marketing/inquiries/:id", requireAuthenticatedUser, async (request, response, next) => {
  const inquiryId = positiveId(request.params.id);
  const status = request.body?.status;
  if (!inquiryId || !["Dikonfirmasi", "Selesai"].includes(status)) {
    return response.status(400).json({ error: "ID inquiry atau status tidak valid." });
  }
  try {
    const developer = await ensureMarketingDeveloper(request.authUser);
    const [result] = await pool.execute(
      `UPDATE inquiries i
       JOIN housing_estates h ON h.id_perumahan = i.id_perumahan
       SET i.status = ?
       WHERE i.id_inquiry = ? AND h.id_developer = ?`,
      [status, inquiryId, developer.id],
    );
    if (result.affectedRows === 0) {
      const [ownedRows] = await pool.execute(
        `SELECT i.id_inquiry FROM inquiries i
         JOIN housing_estates h ON h.id_perumahan = i.id_perumahan
         WHERE i.id_inquiry = ? AND h.id_developer = ? LIMIT 1`,
        [inquiryId, developer.id],
      );
      if (ownedRows.length === 0) {
        return response.status(404).json({ error: "Inquiry tidak ditemukan atau bukan milik akun Anda." });
      }
    }
    return response.json({ message: "Status inquiry berhasil diperbarui.", status });
  } catch (error) {
    return next(error);
  }
});

app.put("/api/marketing/site-visits/:id", requireAuthenticatedUser, async (request, response, next) => {
  const visitId = positiveId(request.params.id);
  const status = request.body?.status;
  if (!visitId || !["Dikonfirmasi", "Selesai"].includes(status)) {
    return response.status(400).json({ error: "ID jadwal survei atau status tidak valid." });
  }
  try {
    const developer = await ensureMarketingDeveloper(request.authUser);
    const [result] = await pool.execute(
      `UPDATE site_visits sv
       JOIN housing_estates h ON h.id_perumahan = sv.id_perumahan
       SET sv.status = ?
       WHERE sv.id_visit = ? AND h.id_developer = ?`,
      [status, visitId, developer.id],
    );
    if (result.affectedRows === 0) {
      const [ownedRows] = await pool.execute(
        `SELECT sv.id_visit FROM site_visits sv
         JOIN housing_estates h ON h.id_perumahan = sv.id_perumahan
         WHERE sv.id_visit = ? AND h.id_developer = ? LIMIT 1`,
        [visitId, developer.id],
      );
      if (ownedRows.length === 0) {
        return response.status(404).json({ error: "Jadwal survei tidak ditemukan atau bukan milik akun Anda." });
      }
    }
    return response.json({ message: "Status jadwal survei berhasil diperbarui.", status });
  } catch (error) {
    return next(error);
  }
});

app.use((_request, response) => {
  response.status(404).json({ error: "Endpoint tidak ditemukan." });
});

app.use((error, _request, response, _next) => {
  console.error("HomeFinder API error:", error);
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500
    ? error.status
    : error.code === "ER_BAD_DB_ERROR" || error.code === "ECONNREFUSED"
      ? 503
      : 500;
  response.status(status).json({
    error: status < 500
      ? error.message
      : status === 503
        ? "Database belum dapat dihubungi. Periksa konfigurasi dan layanan MySQL."
        : "Terjadi kesalahan pada server.",
  });
});

app.listen(port, () => {
  console.log(`HomeFinder API berjalan di http://localhost:${port}`);
});
