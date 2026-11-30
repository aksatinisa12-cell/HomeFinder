<?php
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/auth.php';

$q = trim($_GET['q'] ?? '');
$lokasi = trim($_GET['lokasi'] ?? '');
$minHarga = $_GET['min_harga'] ?? '';
$maxHarga = $_GET['max_harga'] ?? '';
$tipe = trim($_GET['tipe'] ?? '');
$status = trim($_GET['status'] ?? '');

$sql = "SELECT DISTINCT he.*, d.name AS developer_name,
  (SELECT MIN(price) FROM house_units hu WHERE hu.estate_id = he.id) AS min_price,
  (SELECT GROUP_CONCAT(type_name SEPARATOR ', ') FROM house_units hu WHERE hu.estate_id = he.id) AS unit_types
  FROM housing_estates he
  JOIN developers d ON he.developer_id = d.id
  LEFT JOIN house_units hu ON hu.estate_id = he.id
  WHERE 1=1";
$params = [];

if ($q !== '') {
  $sql .= " AND (he.name LIKE ? OR he.address LIKE ? OR he.city LIKE ?)";
  $params[] = "%$q%"; $params[] = "%$q%"; $params[] = "%$q%";
}
if ($lokasi !== '') {
  $sql .= " AND (he.city LIKE ? OR he.address LIKE ?)";
  $params[] = "%$lokasi%"; $params[] = "%$lokasi%";
}
if ($minHarga !== '' && is_numeric($minHarga)) {
  $sql .= " AND hu.price >= ?";
  $params[] = (int)$minHarga;
}
if ($maxHarga !== '' && is_numeric($maxHarga)) {
  $sql .= " AND hu.price <= ?";
  $params[] = (int)$maxHarga;
}
if ($tipe !== '') {
  $sql .= " AND hu.type_name LIKE ?";
  $params[] = "%$tipe%";
}
if ($status !== '') {
  $sql .= " AND hu.availability_status = ?";
  $params[] = $status;
}
$sql .= " ORDER BY he.id DESC";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$estates = $stmt->fetchAll();

include __DIR__ . '/includes/header.php';
?>
<div class="container py-5">
  <h1 class="fw-bold mb-2">Cari Perumahan</h1>
  <p class="text-muted mb-4">Temukan perumahan sesuai lokasi, anggaran, tipe rumah, dan status ketersediaan.</p>

  <form method="GET" action="cari.php" class="card-hf p-4 mb-5">
    <div class="row g-3">
      <div class="col-md-4"><label class="form-label small fw-semibold">Nama Perumahan</label><input type="text" name="q" value="<?= htmlspecialchars($q) ?>" class="form-control" /></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Lokasi</label><input type="text" name="lokasi" value="<?= htmlspecialchars($lokasi) ?>" class="form-control" /></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Tipe Rumah</label><input type="text" name="tipe" value="<?= htmlspecialchars($tipe) ?>" class="form-control" /></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Harga Minimum</label><input type="number" name="min_harga" value="<?= htmlspecialchars($minHarga) ?>" class="form-control" /></div>
      <div class="col-md-4"><label class="form-label small fw-semibold">Harga Maksimum</label><input type="number" name="max_harga" value="<?= htmlspecialchars($maxHarga) ?>" class="form-control" /></div>
      <div class="col-md-4">
        <label class="form-label small fw-semibold">Status Ketersediaan</label>
        <select name="status" class="form-select">
          <option value="">Semua Status</option>
          <option value="Tersedia" <?= $status === 'Tersedia' ? 'selected' : '' ?>>Tersedia</option>
          <option value="Terbatas" <?= $status === 'Terbatas' ? 'selected' : '' ?>>Terbatas</option>
          <option value="Terjual Habis" <?= $status === 'Terjual Habis' ? 'selected' : '' ?>>Terjual Habis</option>
        </select>
      </div>
    </div>
    <div class="mt-4 d-flex gap-2 justify-content-end">
      <a href="cari.php" class="btn btn-outline-secondary">Atur Ulang</a>
      <button type="submit" class="btn btn-cokelat">Cari Perumahan</button>
    </div>
  </form>

  <div class="row g-4">
    <?php if (count($estates) === 0): ?>
      <div class="col-12"><div class="card-hf p-5 text-center">Tidak ada data perumahan yang sesuai dengan pencarian Anda.</div></div>
    <?php else: foreach ($estates as $row): ?>
      <div class="col-md-6 col-lg-4">
        <div class="card-hf h-100 overflow-hidden d-flex flex-column">
          <img src="<?= htmlspecialchars($row['image_url']) ?>" alt="<?= htmlspecialchars($row['name']) ?>" class="w-100" style="height:200px;object-fit:cover;" />
          <div class="p-4 flex-grow-1 d-flex flex-column justify-content-between">
            <div>
              <div class="small" style="color:#8B634B;"><?= htmlspecialchars($row['city']) ?></div>
              <h2 class="h5 fw-bold mt-1"><?= htmlspecialchars($row['name']) ?></h2>
              <p class="small text-muted mb-2"><?= htmlspecialchars($row['address']) ?></p>
              <p class="small text-muted mb-0">Tipe: <?= htmlspecialchars($row['unit_types'] ?? '-') ?></p>
            </div>
            <div class="d-flex justify-content-between align-items-center pt-3 mt-3 border-top" style="border-color:#E6D5C3;">
              <strong style="color:#8B634B;"><?= formatRupiah($row['min_price']) ?></strong>
              <a href="detail.php?id=<?= (int)$row['id'] ?>" class="btn btn-sm btn-cokelat">Lihat Detail</a>
            </div>
          </div>
        </div>
      </div>
    <?php endforeach; endif; ?>
  </div>
</div>
<?php include __DIR__ . '/includes/footer.php'; ?>
