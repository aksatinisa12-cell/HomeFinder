import "dotenv/config";
import cors from "cors";
import express from "express";
import pool from "./db.js";

const app = express();
const port = Number(process.env.PORT || 4000);

app.use(cors({ origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "32kb" }));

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
    const { q = "", location = "", type = "", minPrice, maxPrice, bedrooms, sort = "price_asc" } = request.query;
    const page = Math.max(1, Number.parseInt(request.query.page || "1", 10));
    const limit = Math.min(50, Math.max(1, Number.parseInt(request.query.limit || "12", 10)));
    if (!Number.isInteger(page) || !Number.isInteger(limit)) {
      return response.status(400).json({ error: "Parameter halaman atau jumlah hasil tidak valid." });
    }

    const where = [];
    const params = [];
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
      where.push("EXISTS (SELECT 1 FROM house_units filter_unit WHERE filter_unit.id_perumahan = h.id_perumahan AND filter_unit.tipe_rumah = ?)");
      params.push(String(type));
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
      price_desc: "(SELECT MIN(sort_unit.harga) FROM house_units sort_unit WHERE sort_unit.id_perumahan = h.id_perumahan) DESC",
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
      `SELECT h.id_perumahan, h.nama_perumahan, h.alamat, h.latitude, h.longitude, h.deskripsi,
        d.nama_developer, d.no_hp AS no_hp_developer, d.email AS email_developer,
        (SELECT MIN(hu.harga) FROM house_units hu WHERE hu.id_perumahan = h.id_perumahan) AS harga_mulai,
        (SELECT COUNT(*) FROM house_units hu WHERE hu.id_perumahan = h.id_perumahan) AS jumlah_unit,
        (SELECT GROUP_CONCAT(DISTINCT hu.tipe_rumah ORDER BY hu.harga SEPARATOR ',') FROM house_units hu WHERE hu.id_perumahan = h.id_perumahan) AS tipe_rumah_list,
        (SELECT COUNT(*) FROM house_units hu WHERE hu.id_perumahan = h.id_perumahan AND LOWER(hu.status_unit) = 'tersedia') AS unit_tersedia
       FROM housing_estates h
       LEFT JOIN developers d ON d.id_developer = h.id_developer
       ${whereSql}
       ORDER BY ${orderBy}, h.id_perumahan DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    response.json({
      data: rows,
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
      `SELECT h.id_perumahan, h.nama_perumahan, h.alamat, h.latitude, h.longitude, h.deskripsi,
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
      "SELECT id_fasilitas, nama_fasilitas, jenis_fasilitas FROM facilities WHERE id_perumahan = ? ORDER BY nama_fasilitas ASC",
      [id],
    );
    response.json({ ...rows[0], units, fasilitas: facilities });
  } catch (error) {
    next(error);
  }
});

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
});
