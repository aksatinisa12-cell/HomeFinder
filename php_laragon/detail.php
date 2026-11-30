<?php
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/auth.php';

$id = (int)($_GET['id'] ?? 0);
$stmt = $pdo->prepare("SELECT he.*, d.name AS developer_name, d.phone AS developer_phone FROM housing_estates he JOIN developers d ON he.developer_id = d.id WHERE he.id = ?");
$stmt->execute([$id]);
$estate = $stmt->fetch();

if (!$estate) {
  die('Data perumahan tidak ditemukan.');
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['toggle_favorit'])) {
  requireLogin();
  $cek = $pdo->prepare("SELECT id FROM favorites WHERE user_id = ? AND estate_id = ?");
  $cek->execute([$_SESSION['user_id'], $id]);
  if ($cek->fetch()) {
    $pdo->prepare("DELETE FROM favorites WHERE user_id = ? AND estate_id = ?")->execute([$_SESSION['user_id'], $id]);
  } else {
    $pdo->prepare("INSERT INTO favorites (user_id, estate_id) VALUES (?, ?)")->execute([$_SESSION['user_id'], $id]);
  }
  header("Location: detail.php?id=$id");
  exit;
}

$units = $pdo->prepare("SELECT * FROM house_units WHERE estate_id = ? ORDER BY price ASC");
$units->execute([$id]);
$unitList = $units->fetchAll();

$facs = $pdo->prepare("SELECT * FROM facilities WHERE estate_id = ?");
$facs->execute([$id]);
$facList = $facs->fetchAll();

$isFav = false;
if (isLoggedIn()) {
  $fStmt = $pdo->prepare("SELECT id FROM favorites WHERE user_id = ? AND estate_id = ?");
  $fStmt->execute([$_SESSION['user_id'], $id]);
  $isFav = (bool)$fStmt->fetch();
}

include __DIR__ . '/includes/header.php';
?>
<div class="container py-5">
  <a href="cari.php" class="btn btn-sm btn-outline-secondary mb-4">&larr; Kembali ke Daftar Perumahan</a>

  <div class="card-hf overflow-hidden mb-5">
    <div class="row g-0">
      <div class="col-lg-7">
        <img src="<?= htmlspecialchars($estate['image_url']) ?>" alt="<?= htmlspecialchars($estate['name']) ?>" class="w-100 h-100" style="min-height:320px;object-fit:cover;" />
      </div>
      <div class="col-lg-5 p-4 d-flex flex-column justify-content-between">
        <div>
          <div class="small fw-semibold mb-1" style="color:#8B634B;"><?= htmlspecialchars($estate['city']) ?> · <?= htmlspecialchars($estate['developer_name']) ?></div>
          <h1 class="h2 fw-bold mb-2"><?= htmlspecialchars($estate['name']) ?></h1>
          <p class="small text-muted mb-3"><?= htmlspecialchars($estate['address']) ?></p>
          <p class="small"><?= nl2br(htmlspecialchars($estate['description'])) ?></p>
        </div>
        <div class="d-grid gap-2 mt-4">
          <form method="POST">
            <button type="submit" name="toggle_favorit" class="btn btn-outline-secondary w-100">
              <?= $isFav ? 'Hapus dari Favorit' : 'Tambahkan ke Favorit' ?>
            </button>
          </form>
          <a href="pertanyaan.php?estate_id=<?= $id ?>" class="btn btn-cokelat">Hubungi Pengembang</a>
        </div>
      </div>
    </div>
  </div>

  <h2 class="h4 fw-bold mb-3">Daftar Tipe Rumah</h2>
  <div class="row g-3 mb-5">
    <?php foreach ($unitList as $u): ?>
      <div class="col-md-4">
        <div class="card-hf p-3">
          <h3 class="h6 fw-bold"><?= htmlspecialchars($u['type_name']) ?></h3>
          <div class="fw-bold mb-2" style="color:#8B634B;"><?= formatRupiah($u['price']) ?></div>
          <div class="small text-muted">Luas Tanah: <?= (int)$u['land_area'] ?> m² · Bangunan: <?= (int)$u['building_area'] ?> m²</div>
          <div class="small text-muted">Kamar: <?= (int)$u['bedrooms'] ?> KT / <?= (int)$u['bathrooms'] ?> KM · <?= htmlspecialchars($u['availability_status']) ?></div>
        </div>
      </div>
    <?php endforeach; ?>
  </div>

  <div class="row g-4">
    <div class="col-lg-5">
      <h2 class="h4 fw-bold mb-3">Daftar Fasilitas</h2>
      <ul class="list-group">
        <?php foreach ($facList as $f): ?>
          <li class="list-group-item">
            <strong><?= htmlspecialchars($f['name']) ?></strong> <span class="small text-muted">(<?= htmlspecialchars($f['category']) ?>)</span>
            <div class="small text-muted"><?= htmlspecialchars($f['description']) ?></div>
          </li>
        <?php endforeach; ?>
      </ul>
    </div>
    <div class="col-lg-7">
      <h2 class="h4 fw-bold mb-3">Lokasi pada Peta</h2>
      <div id="petaDetail" class="rounded-4 border" style="height:320px;border-color:#E6D5C3;"></div>
    </div>
  </div>
</div>
<script>
document.addEventListener('DOMContentLoaded', function() {
  const lat = <?= (float)$estate['latitude'] ?>;
  const lng = <?= (float)$estate['longitude'] ?>;
  const peta = L.map('petaDetail').setView([lat, lng], 15);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(peta);
  L.marker([lat, lng]).addTo(peta).bindPopup(<?= json_encode($estate['name']) ?>).openPopup();
});
</script>
<?php include __DIR__ . '/includes/footer.php'; ?>
