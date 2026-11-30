import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import db, { initDatabase } from './server/db.ts';

initDatabase();

const app = express();
const PORT = 3000;
const TOKEN_SECRET = process.env.SESSION_SECRET || 'homefinder-geospatial-secret-2026';

app.use(express.json());

interface TokenPayload {
  userId: number;
  email: string;
  role: 'admin' | 'pengguna';
  exp: number;
}

function signToken(payload: Omit<TokenPayload, 'exp'>): string {
  const fullPayload: TokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 hari
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

function verifyToken(token: string): TokenPayload | null {
  try {
    const [encoded, signature] = token.split('.');
    if (!encoded || !signature) return null;
    const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const [key, ...val] = part.trim().split('=');
    if (key) cookies[key] = decodeURIComponent(val.join('='));
  }
  return cookies;
}

interface AuthRequest extends Request {
  authUser?: {
    id: number;
    full_name: string;
    email: string;
    phone: string;
    role: 'admin' | 'pengguna';
    created_at: string;
  };
}

function attachUser(req: AuthRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  let token = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7);
  } else {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies.hf_token || '';
  }

  if (token) {
    const payload = verifyToken(token);
    if (payload) {
      const user = db
        .prepare('SELECT id, full_name, email, phone, role, created_at FROM users WHERE id = ?')
        .get(payload.userId) as AuthRequest['authUser'];
      if (user) {
        req.authUser = user;
      }
    }
  }
  next();
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.authUser) {
    res.status(401).json({ error: 'Silakan masuk terlebih dahulu untuk mengakses fitur ini.' });
    return;
  }
  next();
}

function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.authUser) {
    res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
    return;
  }
  if (req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Akses ditolak. Halaman ini khusus untuk Administrator.' });
    return;
  }
  next();
}

app.use(attachUser);

// Statistik Beranda
app.get('/api/stats', (_req, res) => {
  const estates = (db.prepare('SELECT COUNT(*) as c FROM housing_estates').get() as { c: number }).c;
  const developers = (db.prepare('SELECT COUNT(*) as c FROM developers').get() as { c: number }).c;
  const units = (db.prepare('SELECT COUNT(*) as c FROM house_units').get() as { c: number }).c;
  const facilities = (db.prepare('SELECT COUNT(*) as c FROM facilities').get() as { c: number }).c;
  res.json({ estates, developers, units, facilities });
});

// Daftar Pengembang (Publik)
app.get('/api/developers', (_req, res) => {
  const rows = db.prepare('SELECT * FROM developers ORDER BY name ASC').all();
  res.json(rows);
});

// Pencarian & Daftar Perumahan
app.get('/api/estates', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const location = typeof req.query.location === 'string' ? req.query.location.trim() : '';
  const minPrice = req.query.minPrice ? Number(req.query.minPrice) : null;
  const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;
  const houseType = typeof req.query.type === 'string' ? req.query.type.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const featured = req.query.featured === '1';

  const baseRows = db
    .prepare(`
      SELECT
        he.*,
        d.name as developer_name,
        d.phone as developer_phone,
        d.email as developer_email,
        (SELECT MIN(hu.price) FROM house_units hu WHERE hu.estate_id = he.id) as min_price,
        (SELECT MAX(hu.price) FROM house_units hu WHERE hu.estate_id = he.id) as max_price,
        (SELECT GROUP_CONCAT(hu.type_name, ' · ') FROM house_units hu WHERE hu.estate_id = he.id) as unit_types,
        (SELECT COUNT(*) FROM house_units hu WHERE hu.estate_id = he.id) as units_count,
        (SELECT COUNT(*) FROM facilities f WHERE f.estate_id = he.id) as facilities_count
      FROM housing_estates he
      JOIN developers d ON he.developer_id = d.id
      ORDER BY he.is_featured DESC, he.id DESC
    `)
    .all() as Array<Record<string, unknown>>;

  const unitsByEstate = new Map<number, Array<{ type_name: string; price: number; availability_status: string }>>();
  const allUnits = db.prepare('SELECT estate_id, type_name, price, availability_status FROM house_units').all() as Array<{
    estate_id: number;
    type_name: string;
    price: number;
    availability_status: string;
  }>;
  for (const u of allUnits) {
    const arr = unitsByEstate.get(u.estate_id) || [];
    arr.push(u);
    unitsByEstate.set(u.estate_id, arr);
  }

  const enriched = baseRows
    .map((row) => {
      const units = unitsByEstate.get(Number(row.id)) || [];
      let availability_summary = 'Tersedia';
      if (units.length === 0) {
        availability_summary = 'Segera Hadir';
      } else if (units.some((u) => u.availability_status === 'Tersedia')) {
        availability_summary = 'Tersedia';
      } else if (units.some((u) => u.availability_status === 'Terbatas')) {
        availability_summary = 'Terbatas';
      } else {
        availability_summary = 'Terjual Habis';
      }
      return { ...row, availability_summary, _units: units };
    })
    .filter((item: Record<string, unknown>) => {
      if (featured && Number(item.is_featured) !== 1) return false;

      if (q) {
        const lower = q.toLowerCase();
        const matchesName = String(item.name || '').toLowerCase().includes(lower);
        const matchesAddr = String(item.address || '').toLowerCase().includes(lower);
        const matchesCity = String(item.city || '').toLowerCase().includes(lower);
        const matchesDev = String(item.developer_name || '').toLowerCase().includes(lower);
        if (!matchesName && !matchesAddr && !matchesCity && !matchesDev) return false;
      }

      if (location) {
        const lowerLoc = location.toLowerCase();
        const matchesLoc =
          String(item.city || '').toLowerCase().includes(lowerLoc) ||
          String(item.address || '').toLowerCase().includes(lowerLoc);
        if (!matchesLoc) return false;
      }

      const units = item._units as Array<{ type_name: string; price: number; availability_status: string }>;
      if (minPrice !== null && !Number.isNaN(minPrice)) {
        const hasUnitAboveMin = units.some((u) => u.price >= minPrice);
        if (!hasUnitAboveMin) return false;
      }
      if (maxPrice !== null && !Number.isNaN(maxPrice)) {
        const hasUnitBelowMax = units.some((u) => u.price <= maxPrice);
        if (!hasUnitBelowMax) return false;
      }
      if (houseType) {
        const lowerType = houseType.toLowerCase();
        const hasMatchingType = units.some((u) => u.type_name.toLowerCase().includes(lowerType));
        if (!hasMatchingType) return false;
      }
      if (status) {
        const hasMatchingStatus = units.some((u) => u.availability_status === status);
        if (!hasMatchingStatus) return false;
      }

      return true;
    })
    .map(({ _units, ...rest }) => rest);

  res.json(enriched);
});

// Detail Perumahan
app.get('/api/estates/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const estate = db
    .prepare(`
      SELECT
        he.*,
        d.name as developer_name,
        d.phone as developer_phone,
        d.email as developer_email
      FROM housing_estates he
      JOIN developers d ON he.developer_id = d.id
      WHERE he.id = ?
    `)
    .get(id) as Record<string, unknown> | undefined;

  if (!estate) {
    res.status(404).json({ error: 'Data perumahan tidak ditemukan.' });
    return;
  }

  const units = db.prepare('SELECT * FROM house_units WHERE estate_id = ? ORDER BY price ASC').all(id);
  const facilities = db.prepare('SELECT * FROM facilities WHERE estate_id = ? ORDER BY category ASC, name ASC').all(id);

  let is_favorite = false;
  if (req.authUser) {
    const fav = db
      .prepare('SELECT id FROM favorites WHERE user_id = ? AND estate_id = ?')
      .get(req.authUser.id, id);
    is_favorite = Boolean(fav);
  }

  res.json({
    ...estate,
    units,
    facilities,
    is_favorite,
  });
});

// Autentikasi: Daftar
app.post('/api/auth/register', (req, res) => {
  const { full_name, email, password, phone } = req.body as {
    full_name?: string;
    email?: string;
    password?: string;
    phone?: string;
  };

  if (!full_name?.trim() || !email?.trim() || !password || !phone?.trim()) {
    res.status(400).json({ error: 'Semua kolom pendaftaran wajib diisi lengkap.' });
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) {
    res.status(400).json({ error: 'Format alamat email tidak valid.' });
    return;
  }

  if (password.length < 6) {
    res.status(400).json({ error: 'Kata sandi minimal harus terdiri dari 6 karakter.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.trim().toLowerCase());
  if (existing) {
    res.status(409).json({ error: 'Alamat email ini sudah terdaftar. Silakan masuk atau gunakan email lain.' });
    return;
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare('INSERT INTO users (full_name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)')
    .run(full_name.trim(), email.trim().toLowerCase(), passwordHash, phone.trim(), 'pengguna');

  const user = db
    .prepare('SELECT id, full_name, email, phone, role, created_at FROM users WHERE id = ?')
    .get(result.lastInsertRowid) as AuthRequest['authUser'];

  if (!user) {
    res.status(500).json({ error: 'Gagal membuat akun pengguna.' });
    return;
  }

  const token = signToken({ userId: user.id, email: user.email, role: user.role });
  res.cookie('hf_token', token, { httpOnly: true, sameSite: 'lax', path: '/' });
  res.status(201).json({
    message: 'Pendaftaran akun berhasil. Selamat datang di HomeFinder.',
    token,
    user,
  });
});

// Autentikasi: Masuk
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };

  if (!email?.trim() || !password) {
    res.status(400).json({ error: 'Alamat email dan kata sandi wajib diisi.' });
    return;
  }

  const row = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(email.trim().toLowerCase()) as
    | {
        id: number;
        full_name: string;
        email: string;
        password_hash: string;
        phone: string;
        role: 'admin' | 'pengguna';
        created_at: string;
      }
    | undefined;

  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    res.status(401).json({ error: 'Alamat email atau kata sandi tidak sesuai.' });
    return;
  }

  const user = {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    created_at: row.created_at,
  };

  const token = signToken({ userId: user.id, email: user.email, role: user.role });
  res.cookie('hf_token', token, { httpOnly: true, sameSite: 'lax', path: '/' });
  res.json({
    message: 'Berhasil masuk ke sistem.',
    token,
    user,
  });
});

// Autentikasi: Keluar
app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie('hf_token', { path: '/' });
  res.json({ message: 'Anda telah keluar dari sistem.' });
});

// Autentikasi: Profil Saat Ini
app.get('/api/auth/me', (req: AuthRequest, res) => {
  if (!req.authUser) {
    res.status(401).json({ error: 'Sesi tidak ditemukan.' });
    return;
  }
  res.json({ user: req.authUser });
});

// Favorit Pengguna
app.get('/api/favorites', requireAuth, (req: AuthRequest, res) => {
  const rows = db
    .prepare(`
      SELECT
        f.id,
        f.user_id,
        f.estate_id,
        f.created_at,
        he.name,
        he.address,
        he.city,
        he.description,
        he.latitude,
        he.longitude,
        he.image_url,
        he.developer_id,
        d.name as developer_name,
        (SELECT MIN(hu.price) FROM house_units hu WHERE hu.estate_id = he.id) as min_price,
        (SELECT GROUP_CONCAT(hu.type_name, ' · ') FROM house_units hu WHERE hu.estate_id = he.id) as unit_types
      FROM favorites f
      JOIN housing_estates he ON f.estate_id = he.id
      JOIN developers d ON he.developer_id = d.id
      WHERE f.user_id = ?
      ORDER BY f.created_at DESC
    `)
    .all(req.authUser!.id) as Array<Record<string, unknown>>;

  const formatted = rows.map((r) => ({
    id: r.id,
    user_id: r.user_id,
    estate_id: r.estate_id,
    created_at: r.created_at,
    estate: {
      id: r.estate_id,
      developer_id: r.developer_id,
      developer_name: r.developer_name,
      name: r.name,
      address: r.address,
      city: r.city,
      description: r.description,
      latitude: r.latitude,
      longitude: r.longitude,
      image_url: r.image_url,
      min_price: r.min_price,
      unit_types: r.unit_types,
    },
  }));

  res.json(formatted);
});

app.post('/api/favorites', requireAuth, (req: AuthRequest, res) => {
  const estateId = Number(req.body?.estate_id);
  if (!estateId) {
    res.status(400).json({ error: 'ID perumahan tidak valid.' });
    return;
  }
  const estateExists = db.prepare('SELECT id FROM housing_estates WHERE id = ?').get(estateId);
  if (!estateExists) {
    res.status(404).json({ error: 'Perumahan tidak ditemukan.' });
    return;
  }

  db.prepare('INSERT OR IGNORE INTO favorites (user_id, estate_id) VALUES (?, ?)').run(
    req.authUser!.id,
    estateId
  );
  res.status(201).json({ message: 'Perumahan berhasil ditambahkan ke daftar favorit.' });
});

app.delete('/api/favorites/:estateId', requireAuth, (req: AuthRequest, res) => {
  const estateId = Number(req.params.estateId);
  db.prepare('DELETE FROM favorites WHERE user_id = ? AND estate_id = ?').run(req.authUser!.id, estateId);
  res.json({ message: 'Perumahan berhasil dihapus dari daftar favorit.' });
});

// Pertanyaan Pengguna (Hubungi Pengembang)
app.get('/api/inquiries', requireAuth, (req: AuthRequest, res) => {
  if (req.authUser!.role === 'admin') {
    const rows = db
      .prepare(`
        SELECT i.*, he.name as estate_name
        FROM inquiries i
        JOIN housing_estates he ON i.estate_id = he.id
        ORDER BY i.created_at DESC
      `)
      .all();
    res.json(rows);
    return;
  }
  const rows = db
    .prepare(`
      SELECT i.*, he.name as estate_name
      FROM inquiries i
      JOIN housing_estates he ON i.estate_id = he.id
      WHERE i.user_id = ?
      ORDER BY i.created_at DESC
    `)
    .all(req.authUser!.id);
  res.json(rows);
});

app.post('/api/inquiries', (req: AuthRequest, res) => {
  const { estate_id, sender_name, sender_email, message } = req.body as {
    estate_id?: number;
    sender_name?: string;
    sender_email?: string;
    message?: string;
  };

  if (!estate_id || !sender_name?.trim() || !message?.trim()) {
    res.status(400).json({ error: 'Nama pengguna, pilihan perumahan, dan isi pertanyaan wajib diisi.' });
    return;
  }

  const estateExists = db.prepare('SELECT id FROM housing_estates WHERE id = ?').get(Number(estate_id));
  if (!estateExists) {
    res.status(404).json({ error: 'Perumahan yang dipilih tidak ditemukan.' });
    return;
  }

  const emailToSave = (sender_email || req.authUser?.email || 'tamu@homefinder.id').trim();
  const result = db
    .prepare(
      'INSERT INTO inquiries (user_id, estate_id, sender_name, sender_email, message, status) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(
      req.authUser ? req.authUser.id : null,
      Number(estate_id),
      sender_name.trim(),
      emailToSave,
      message.trim(),
      'Menunggu'
    );

  const created = db
    .prepare(`
      SELECT i.*, he.name as estate_name
      FROM inquiries i
      JOIN housing_estates he ON i.estate_id = he.id
      WHERE i.id = ?
    `)
    .get(result.lastInsertRowid);

  res.status(201).json({
    message: 'Pertanyaan Anda telah berhasil dikirim dan tersimpan.',
    inquiry: created,
  });
});

// ========================
// ADMIN CRUD ENDPOINTS
// ========================

// Admin: Pengembang
app.get('/api/admin/developers', requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT * FROM developers ORDER BY id DESC').all());
});

app.post('/api/admin/developers', requireAdmin, (req, res) => {
  const { name, phone, email, address, description } = req.body;
  if (!name?.trim() || !phone?.trim() || !email?.trim() || !address?.trim()) {
    res.status(400).json({ error: 'Nama, telepon, email, dan alamat pengembang wajib diisi.' });
    return;
  }
  const result = db
    .prepare('INSERT INTO developers (name, phone, email, address, description) VALUES (?, ?, ?, ?, ?)')
    .run(name.trim(), phone.trim(), email.trim(), address.trim(), (description || '').trim());
  res.status(201).json({
    message: 'Data pengembang berhasil ditambahkan.',
    data: db.prepare('SELECT * FROM developers WHERE id = ?').get(result.lastInsertRowid),
  });
});

app.put('/api/admin/developers/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { name, phone, email, address, description } = req.body;
  if (!name?.trim() || !phone?.trim() || !email?.trim() || !address?.trim()) {
    res.status(400).json({ error: 'Nama, telepon, email, dan alamat pengembang wajib diisi.' });
    return;
  }
  db.prepare('UPDATE developers SET name = ?, phone = ?, email = ?, address = ?, description = ? WHERE id = ?').run(
    name.trim(),
    phone.trim(),
    email.trim(),
    address.trim(),
    (description || '').trim(),
    id
  );
  res.json({
    message: 'Data pengembang berhasil diperbarui.',
    data: db.prepare('SELECT * FROM developers WHERE id = ?').get(id),
  });
});

app.delete('/api/admin/developers/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM developers WHERE id = ?').run(Number(req.params.id));
  res.json({ message: 'Data pengembang berhasil dihapus.' });
});

// Admin: Perumahan
app.get('/api/admin/estates', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(`
      SELECT he.*, d.name as developer_name
      FROM housing_estates he
      JOIN developers d ON he.developer_id = d.id
      ORDER BY he.id DESC
    `)
    .all();
  res.json(rows);
});

app.post('/api/admin/estates', requireAdmin, (req, res) => {
  const { developer_id, name, address, city, description, latitude, longitude, image_url, is_featured } = req.body;
  if (!developer_id || !name?.trim() || !address?.trim() || !city?.trim() || latitude === undefined || longitude === undefined) {
    res.status(400).json({ error: 'Seluruh kolom utama perumahan dan koordinat wajib diisi.' });
    return;
  }
  const defaultImg = '/src/assets/images/hero_modern_residence_1796052075630.jpg';
  const result = db
    .prepare(`
      INSERT INTO housing_estates (developer_id, name, address, city, description, latitude, longitude, image_url, is_featured)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      Number(developer_id),
      name.trim(),
      address.trim(),
      city.trim(),
      (description || '').trim(),
      Number(latitude),
      Number(longitude),
      image_url?.trim() || defaultImg,
      is_featured ? 1 : 0
    );
  res.status(201).json({
    message: 'Data perumahan berhasil ditambahkan.',
    data: db.prepare('SELECT * FROM housing_estates WHERE id = ?').get(result.lastInsertRowid),
  });
});

app.put('/api/admin/estates/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { developer_id, name, address, city, description, latitude, longitude, image_url, is_featured } = req.body;
  if (!developer_id || !name?.trim() || !address?.trim() || !city?.trim()) {
    res.status(400).json({ error: 'Data perumahan tidak lengkap.' });
    return;
  }
  db.prepare(`
    UPDATE housing_estates
    SET developer_id = ?, name = ?, address = ?, city = ?, description = ?, latitude = ?, longitude = ?, image_url = ?, is_featured = ?
    WHERE id = ?
  `).run(
    Number(developer_id),
    name.trim(),
    address.trim(),
    city.trim(),
    (description || '').trim(),
    Number(latitude),
    Number(longitude),
    image_url?.trim() || '/src/assets/images/hero_modern_residence_1796052075630.jpg',
    is_featured ? 1 : 0,
    id
  );
  res.json({ message: 'Data perumahan berhasil diperbarui.' });
});

app.delete('/api/admin/estates/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM housing_estates WHERE id = ?').run(Number(req.params.id));
  res.json({ message: 'Data perumahan berhasil dihapus.' });
});

// Admin: Unit Rumah
app.get('/api/admin/units', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(`
      SELECT hu.*, he.name as estate_name
      FROM house_units hu
      JOIN housing_estates he ON hu.estate_id = he.id
      ORDER BY hu.id DESC
    `)
    .all();
  res.json(rows);
});

app.post('/api/admin/units', requireAdmin, (req, res) => {
  const { estate_id, type_name, price, land_area, building_area, bedrooms, bathrooms, availability_status, stock } =
    req.body;
  if (!estate_id || !type_name?.trim() || !price) {
    res.status(400).json({ error: 'Perumahan, nama tipe unit, dan harga wajib diisi.' });
    return;
  }
  const result = db
    .prepare(`
      INSERT INTO house_units (estate_id, type_name, price, land_area, building_area, bedrooms, bathrooms, availability_status, stock)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      Number(estate_id),
      type_name.trim(),
      Number(price),
      Number(land_area || 72),
      Number(building_area || 45),
      Number(bedrooms || 2),
      Number(bathrooms || 1),
      availability_status || 'Tersedia',
      Number(stock ?? 1)
    );
  res.status(201).json({
    message: 'Data unit rumah berhasil ditambahkan.',
    data: db.prepare('SELECT * FROM house_units WHERE id = ?').get(result.lastInsertRowid),
  });
});

app.put('/api/admin/units/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { estate_id, type_name, price, land_area, building_area, bedrooms, bathrooms, availability_status, stock } =
    req.body;
  db.prepare(`
    UPDATE house_units
    SET estate_id = ?, type_name = ?, price = ?, land_area = ?, building_area = ?, bedrooms = ?, bathrooms = ?, availability_status = ?, stock = ?
    WHERE id = ?
  `).run(
    Number(estate_id),
    type_name.trim(),
    Number(price),
    Number(land_area),
    Number(building_area),
    Number(bedrooms),
    Number(bathrooms),
    availability_status,
    Number(stock),
    id
  );
  res.json({ message: 'Data unit rumah berhasil diperbarui.' });
});

app.delete('/api/admin/units/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM house_units WHERE id = ?').run(Number(req.params.id));
  res.json({ message: 'Data unit rumah berhasil dihapus.' });
});

// Admin: Fasilitas
app.get('/api/admin/facilities', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(`
      SELECT f.*, he.name as estate_name
      FROM facilities f
      JOIN housing_estates he ON f.estate_id = he.id
      ORDER BY f.id DESC
    `)
    .all();
  res.json(rows);
});

app.post('/api/admin/facilities', requireAdmin, (req, res) => {
  const { estate_id, name, category, description } = req.body;
  if (!estate_id || !name?.trim() || !category?.trim()) {
    res.status(400).json({ error: 'Perumahan, nama fasilitas, dan kategori wajib diisi.' });
    return;
  }
  const result = db
    .prepare('INSERT INTO facilities (estate_id, name, category, description) VALUES (?, ?, ?, ?)')
    .run(Number(estate_id), name.trim(), category.trim(), (description || '').trim());
  res.status(201).json({
    message: 'Data fasilitas berhasil ditambahkan.',
    data: db.prepare('SELECT * FROM facilities WHERE id = ?').get(result.lastInsertRowid),
  });
});

app.put('/api/admin/facilities/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { estate_id, name, category, description } = req.body;
  db.prepare('UPDATE facilities SET estate_id = ?, name = ?, category = ?, description = ? WHERE id = ?').run(
    Number(estate_id),
    name.trim(),
    category.trim(),
    (description || '').trim(),
    id
  );
  res.json({ message: 'Data fasilitas berhasil diperbarui.' });
});

app.delete('/api/admin/facilities/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM facilities WHERE id = ?').run(Number(req.params.id));
  res.json({ message: 'Data fasilitas berhasil dihapus.' });
});

// Admin: Pengguna
app.get('/api/admin/users', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT id, full_name, email, phone, role, created_at FROM users ORDER BY id DESC').all();
  res.json(rows);
});

app.post('/api/admin/users', requireAdmin, (req, res) => {
  const { full_name, email, phone, password, role } = req.body;
  if (!full_name?.trim() || !email?.trim() || !phone?.trim() || !password) {
    res.status(400).json({ error: 'Semua kolom pengguna wajib diisi.' });
    return;
  }
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.trim().toLowerCase());
  if (existing) {
    res.status(409).json({ error: 'Email sudah digunakan oleh pengguna lain.' });
    return;
  }
  const hash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare('INSERT INTO users (full_name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)')
    .run(full_name.trim(), email.trim().toLowerCase(), hash, phone.trim(), role === 'admin' ? 'admin' : 'pengguna');
  res.status(201).json({
    message: 'Data pengguna berhasil ditambahkan.',
    data: db
      .prepare('SELECT id, full_name, email, phone, role, created_at FROM users WHERE id = ?')
      .get(result.lastInsertRowid),
  });
});

app.put('/api/admin/users/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { full_name, email, phone, role, password } = req.body;
  if (!full_name?.trim() || !email?.trim() || !phone?.trim()) {
    res.status(400).json({ error: 'Nama, email, dan nomor telepon wajib diisi.' });
    return;
  }
  if (password && password.length >= 6) {
    const hash = bcrypt.hashSync(password, 10);
    db.prepare('UPDATE users SET full_name = ?, email = ?, phone = ?, role = ?, password_hash = ? WHERE id = ?').run(
      full_name.trim(),
      email.trim().toLowerCase(),
      phone.trim(),
      role === 'admin' ? 'admin' : 'pengguna',
      hash,
      id
    );
  } else {
    db.prepare('UPDATE users SET full_name = ?, email = ?, phone = ?, role = ? WHERE id = ?').run(
      full_name.trim(),
      email.trim().toLowerCase(),
      phone.trim(),
      role === 'admin' ? 'admin' : 'pengguna',
      id
    );
  }
  res.json({ message: 'Data pengguna berhasil diperbarui.' });
});

app.delete('/api/admin/users/:id', requireAdmin, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (req.authUser?.id === id) {
    res.status(400).json({ error: 'Anda tidak dapat menghapus akun yang sedang digunakan.' });
    return;
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  res.json({ message: 'Data pengguna berhasil dihapus.' });
});

// Admin: Pertanyaan
app.get('/api/admin/inquiries', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(`
      SELECT i.*, he.name as estate_name
      FROM inquiries i
      JOIN housing_estates he ON i.estate_id = he.id
      ORDER BY i.id DESC
    `)
    .all();
  res.json(rows);
});

app.put('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { status, admin_reply } = req.body;
  db.prepare('UPDATE inquiries SET status = ?, admin_reply = ? WHERE id = ?').run(
    status === 'Dibalas' ? 'Dibalas' : 'Menunggu',
    admin_reply?.trim() || null,
    id
  );
  res.json({ message: 'Tanggapan pertanyaan berhasil disimpan.' });
});

app.delete('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM inquiries WHERE id = ?').run(Number(req.params.id));
  res.json({ message: 'Data pertanyaan berhasil dihapus.' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server HomeFinder berjalan di http://localhost:${PORT}`);
  });
}

startServer();
