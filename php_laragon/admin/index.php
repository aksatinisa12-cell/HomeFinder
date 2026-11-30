<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/auth.php';
requireAdmin();

$tab = $_GET['tab'] ?? 'beranda';
$cari = trim($_GET['cari'] ?? '');
$pesan = '';

// Aksi Hapus Data
if (isset($_GET['hapus']) && isset($_GET['tabel'])) {
  $id = (int)$_GET['hapus'];
  $tabelAman = ['developers', 'housing_estates', 'house_units', 'facilities', 'users', 'inquiries'];
  if (in_array($_GET['tabel'], $tabelAman, true)) {
    $pdo->prepare("DELETE FROM {$_GET['tabel']} WHERE id = ?")->execute([$id]);
    $pesan = 'Data berhasil dihapus.';
  }
}

// Aksi Tambah Data Cepat
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $aksi = $_POST['aksi'] ?? '';
  if ($aksi === 'tambah_pengembang') {
    $pdo->prepare("INSERT INTO developers (name, phone, email, address, description) VALUES (?, ?, ?, ?, ?)")
        ->execute([$_POST['name'], $_POST['phone'], $_POST['email'], $_POST['address'], $_POST['description'] ?? '']);
    $pesan = 'Data pengembang berhasil ditambahkan.';
  } elseif ($aksi === 'tambah_perumahan') {
    $pdo->prepare("INSERT INTO housing_estates (developer_id, name, address, city, description, latitude, longitude, image_url, is_featured) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)")
        ->execute([(int)$_POST['developer_id'], $_POST['name'], $_POST['address'], $_POST['city'], $_POST['description'], (float)$_POST['latitude'], (float)$_POST['longitude'], $_POST['image_url']]);
    $pesan = 'Data perumahan berhasil ditambahkan.';
  } elseif ($aksi === 'tambah_unit') {
    $pdo->prepare("INSERT INTO house_units (estate_id, type_name, price, land_area, building_area, bedrooms, bathrooms, availability_status, stock) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        ->execute([(int)$_POST['estate_id'], $_POST['type_name'], (int)$_POST['price'], (int)$_POST['land_area'], (int)$_POST['building_area'], (int)$_POST['bedrooms'], (int)$_POST['bathrooms'], $_POST['availability_status'], (int)$_POST['stock']]);
    $pesan = 'Data unit rumah berhasil ditambahkan.';
  } elseif ($aksi === 'tambah_fasilitas') {
    $pdo->prepare("INSERT INTO facilities (estate_id, name, category, description) VALUES (?, ?, ?, ?)")
        ->execute([(int)$_POST['estate_id'], $_POST['name'], $_POST['category'], $_POST['description'] ?? '']);
    $pesan = 'Data fasilitas berhasil ditambahkan.';
  } elseif ($aksi === 'balas_pertanyaan') {
    $pdo->prepare("UPDATE inquiries SET status = 'Dibalas', admin_reply = ? WHERE id = ?")
        ->execute([$_POST['admin_reply'], (int)$_POST['id']]);
    $pesan = 'Tanggapan pertanyaan berhasil disimpan.';
  }
}

$devs = $pdo->query("SELECT * FROM developers ORDER BY id DESC")->fetchAll();
$estates = $pdo->query("SELECT he.*, d.name AS developer_name FROM housing_estates he JOIN developers d ON he.developer_id = d.id ORDER BY he.id DESC")->fetchAll();
$units = $pdo->query("SELECT hu.*, he.name AS estate_name FROM house_units hu JOIN housing_estates he ON hu.estate_id = he.id ORDER BY hu.id DESC")->fetchAll();
$facs = $pdo->query("SELECT f.*, he.name AS estate_name FROM facilities f JOIN housing_estates he ON f.estate_id = he.id ORDER BY f.id DESC")->fetchAll();
$users = $pdo->query("SELECT id, full_name, email, phone, role, created_at FROM users ORDER BY id DESC")->fetchAll();
$inqs = $pdo->query("SELECT i.*, he.name AS estate_name FROM inquiries i JOIN housing_estates he ON i.estate_id = he.id ORDER BY i.id DESC")->fetchAll();
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Dashboard Admin — HomeFinder</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet" />
</head>
<body style="background:#F5EFE6;color:#4A3025;">
<div class="container-fluid py-4">
  <div class="row g-4">
    <div class="col-lg-3">
      <div class="bg-white p-3 rounded-3 border" style="border-color:#E6D5C3;">
        <h5 class="fw-bold mb-3">HomeFinder Admin</h5>
        <div class="list-group list-group-flush">
          <a href="?tab=beranda" class="list-group-item list-group-item-action <?= $tab==='beranda'?'active':'' ?>">Beranda Admin</a>
          <a href="?tab=pengembang" class="list-group-item list-group-item-action <?= $tab==='pengembang'?'active':'' ?>">Data Pengembang</a>
          <a href="?tab=perumahan" class="list-group-item list-group-item-action <?= $tab==='perumahan'?'active':'' ?>">Data Perumahan</a>
          <a href="?tab=unit" class="list-group-item list-group-item-action <?= $tab==='unit'?'active':'' ?>">Data Unit Rumah</a>
          <a href="?tab=fasilitas" class="list-group-item list-group-item-action <?= $tab==='fasilitas'?'active':'' ?>">Data Fasilitas</a>
          <a href="?tab=pengguna" class="list-group-item list-group-item-action <?= $tab==='pengguna'?'active':'' ?>">Data Pengguna</a>
          <a href="?tab=pertanyaan" class="list-group-item list-group-item-action <?= $tab==='pertanyaan'?'active':'' ?>">Data Pertanyaan</a>
          <a href="../logout.php" class="list-group-item list-group-item-action text-danger">Keluar</a>
        </div>
      </div>
    </div>
    <div class="col-lg-9">
      <?php if ($pesan): ?><div class="alert alert-success"><?= htmlspecialchars($pesan) ?></div><?php endif; ?>

      <?php if ($tab === 'beranda'): ?>
        <div class="bg-white p-4 rounded-3 border">
          <h2 class="h4 fw-bold mb-3">Beranda Admin</h2>
          <div class="row g-3">
            <div class="col-md-4"><div class="p-3 border rounded">Pengembang: <strong><?= count($devs) ?></strong></div></div>
            <div class="col-md-4"><div class="p-3 border rounded">Perumahan: <strong><?= count($estates) ?></strong></div></div>
            <div class="col-md-4"><div class="p-3 border rounded">Unit Rumah: <strong><?= count($units) ?></strong></div></div>
            <div class="col-md-4"><div class="p-3 border rounded">Fasilitas: <strong><?= count($facs) ?></strong></div></div>
            <div class="col-md-4"><div class="p-3 border rounded">Pengguna: <strong><?= count($users) ?></strong></div></div>
            <div class="col-md-4"><div class="p-3 border rounded">Pertanyaan: <strong><?= count($inqs) ?></strong></div></div>
          </div>
        </div>
      <?php elseif ($tab === 'pengembang'): ?>
        <div class="bg-white p-4 rounded-3 border">
          <h2 class="h4 fw-bold mb-3">Data Pengembang</h2>
          <table class="table table-sm">
            <thead><tr><th>Nama</th><th>Telepon</th><th>Email</th><th>Aksi</th></tr></thead>
            <tbody>
              <?php foreach ($devs as $d): ?>
              <tr>
                <td><?= htmlspecialchars($d['name']) ?></td>
                <td><?= htmlspecialchars($d['phone']) ?></td>
                <td><?= htmlspecialchars($d['email']) ?></td>
                <td><a href="?tab=pengembang&tabel=developers&hapus=<?= (int)$d['id'] ?>" class="btn btn-sm btn-outline-danger">Hapus</a></td>
              </tr>
              <?php endforeach; ?>
            </tbody>
          </table>
        </div>
      <?php elseif ($tab === 'perumahan'): ?>
        <div class="bg-white p-4 rounded-3 border">
          <h2 class="h4 fw-bold mb-3">Data Perumahan</h2>
          <table class="table table-sm">
            <thead><tr><th>Nama</th><th>Kota</th><th>Pengembang</th><th>Koordinat</th><th>Aksi</th></tr></thead>
            <tbody>
              <?php foreach ($estates as $e): ?>
              <tr>
                <td><?= htmlspecialchars($e['name']) ?></td>
                <td><?= htmlspecialchars($e['city']) ?></td>
                <td><?= htmlspecialchars($e['developer_name']) ?></td>
                <td><?= $e['latitude'] ?>, <?= $e['longitude'] ?></td>
                <td><a href="?tab=perumahan&tabel=housing_estates&hapus=<?= (int)$e['id'] ?>" class="btn btn-sm btn-outline-danger">Hapus</a></td>
              </tr>
              <?php endforeach; ?>
            </tbody>
          </table>
        </div>
      <?php elseif ($tab === 'unit'): ?>
        <div class="bg-white p-4 rounded-3 border">
          <h2 class="h4 fw-bold mb-3">Data Unit Rumah</h2>
          <table class="table table-sm">
            <thead><tr><th>Tipe</th><th>Perumahan</th><th>Harga</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              <?php foreach ($units as $u): ?>
              <tr>
                <td><?= htmlspecialchars($u['type_name']) ?></td>
                <td><?= htmlspecialchars($u['estate_name']) ?></td>
                <td><?= formatRupiah($u['price']) ?></td>
                <td><?= htmlspecialchars($u['availability_status']) ?></td>
                <td><a href="?tab=unit&tabel=house_units&hapus=<?= (int)$u['id'] ?>" class="btn btn-sm btn-outline-danger">Hapus</a></td>
              </tr>
              <?php endforeach; ?>
            </tbody>
          </table>
        </div>
      <?php elseif ($tab === 'fasilitas'): ?>
        <div class="bg-white p-4 rounded-3 border">
          <h2 class="h4 fw-bold mb-3">Data Fasilitas</h2>
          <table class="table table-sm">
            <thead><tr><th>Nama</th><th>Kategori</th><th>Perumahan</th><th>Aksi</th></tr></thead>
            <tbody>
              <?php foreach ($facs as $f): ?>
              <tr>
                <td><?= htmlspecialchars($f['name']) ?></td>
                <td><?= htmlspecialchars($f['category']) ?></td>
                <td><?= htmlspecialchars($f['estate_name']) ?></td>
                <td><a href="?tab=fasilitas&tabel=facilities&hapus=<?= (int)$f['id'] ?>" class="btn btn-sm btn-outline-danger">Hapus</a></td>
              </tr>
              <?php endforeach; ?>
            </tbody>
          </table>
        </div>
      <?php elseif ($tab === 'pengguna'): ?>
        <div class="bg-white p-4 rounded-3 border">
          <h2 class="h4 fw-bold mb-3">Data Pengguna</h2>
          <table class="table table-sm">
            <thead><tr><th>Nama</th><th>Email</th><th>Telepon</th><th>Peran</th><th>Aksi</th></tr></thead>
            <tbody>
              <?php foreach ($users as $u): ?>
              <tr>
                <td><?= htmlspecialchars($u['full_name']) ?></td>
                <td><?= htmlspecialchars($u['email']) ?></td>
                <td><?= htmlspecialchars($u['phone']) ?></td>
                <td><?= htmlspecialchars($u['role']) ?></td>
                <td><a href="?tab=pengguna&tabel=users&hapus=<?= (int)$u['id'] ?>" class="btn btn-sm btn-outline-danger">Hapus</a></td>
              </tr>
              <?php endforeach; ?>
            </tbody>
          </table>
        </div>
      <?php elseif ($tab === 'pertanyaan'): ?>
        <div class="bg-white p-4 rounded-3 border">
          <h2 class="h4 fw-bold mb-3">Data Pertanyaan</h2>
          <table class="table table-sm">
            <thead><tr><th>Pengirim</th><th>Perumahan</th><th>Pertanyaan</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              <?php foreach ($inqs as $i): ?>
              <tr>
                <td><?= htmlspecialchars($i['sender_name']) ?></td>
                <td><?= htmlspecialchars($i['estate_name']) ?></td>
                <td><?= htmlspecialchars($i['message']) ?></td>
                <td><?= htmlspecialchars($i['status']) ?></td>
                <td><a href="?tab=pertanyaan&tabel=inquiries&hapus=<?= (int)$i['id'] ?>" class="btn btn-sm btn-outline-danger">Hapus</a></td>
              </tr>
              <?php endforeach; ?>
            </tbody>
          </table>
        </div>
      <?php endif; ?>
    </div>
  </div>
</div>
</body>
</html>
