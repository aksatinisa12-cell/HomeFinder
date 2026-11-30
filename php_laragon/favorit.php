<?php
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/auth.php';
requireLogin();

if (isset($_GET['hapus'])) {
  $pdo->prepare("DELETE FROM favorites WHERE user_id = ? AND estate_id = ?")->execute([$_SESSION['user_id'], (int)$_GET['hapus']]);
  header('Location: favorit.php');
  exit;
}

$stmt = $pdo->prepare("
  SELECT he.*, (SELECT MIN(price) FROM house_units hu WHERE hu.estate_id = he.id) AS min_price
  FROM favorites f
  JOIN housing_estates he ON f.estate_id = he.id
  WHERE f.user_id = ?
  ORDER BY f.created_at DESC
");
$stmt->execute([$_SESSION['user_id']]);
$items = $stmt->fetchAll();

include __DIR__ . '/includes/header.php';
?>
<div class="container py-5">
  <h1 class="fw-bold mb-4">Perumahan Favorit Saya</h1>
  <?php if (count($items) === 0): ?>
    <div class="card-hf p-5 text-center">Belum ada perumahan yang Anda simpan di daftar favorit.</div>
  <?php else: ?>
    <div class="row g-4">
      <?php foreach ($items as $row): ?>
        <div class="col-md-6 col-lg-4">
          <div class="card-hf h-100 overflow-hidden d-flex flex-column">
            <img src="<?= htmlspecialchars($row['image_url']) ?>" alt="<?= htmlspecialchars($row['name']) ?>" class="w-100" style="height:200px;object-fit:cover;" />
            <div class="p-4 flex-grow-1 d-flex flex-column justify-content-between">
              <div>
                <h2 class="h5 fw-bold"><?= htmlspecialchars($row['name']) ?></h2>
                <p class="small text-muted"><?= htmlspecialchars($row['address']) ?></p>
                <p class="fw-bold" style="color:#8B634B;">Mulai <?= formatRupiah($row['min_price']) ?></p>
              </div>
              <div class="d-flex gap-2">
                <a href="detail.php?id=<?= (int)$row['id'] ?>" class="btn btn-sm btn-cokelat flex-grow-1">Lihat Detail</a>
                <a href="favorit.php?hapus=<?= (int)$row['id'] ?>" class="btn btn-sm btn-outline-danger">Hapus dari Favorit</a>
              </div>
            </div>
          </div>
        </div>
      <?php endforeach; ?>
    </div>
  <?php endif; ?>
</div>
<?php include __DIR__ . '/includes/footer.php'; ?>
