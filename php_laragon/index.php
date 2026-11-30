<?php
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/auth.php';

$statsEstates = (int)$pdo->query("SELECT COUNT(*) FROM housing_estates")->fetchColumn();
$statsDevs = (int)$pdo->query("SELECT COUNT(*) FROM developers")->fetchColumn();
$statsUnits = (int)$pdo->query("SELECT COUNT(*) FROM house_units")->fetchColumn();
$statsFacs = (int)$pdo->query("SELECT COUNT(*) FROM facilities")->fetchColumn();

$featured = $pdo->query("
  SELECT he.*, d.name AS developer_name,
    (SELECT MIN(price) FROM house_units hu WHERE hu.estate_id = he.id) AS min_price
  FROM housing_estates he
  JOIN developers d ON he.developer_id = d.id
  WHERE he.is_featured = 1
  ORDER BY he.id DESC LIMIT 6
")->fetchAll();

include __DIR__ . '/includes/header.php';
?>
<section class="py-5 border-bottom" style="border-color:#E6D5C3;">
  <div class="container">
    <div class="row align-items-center g-4">
      <div class="col-lg-6">
        <p class="small fw-semibold" style="color:#8B634B;">Sistem Informasi Geospasial Perumahan</p>
        <h1 class="display-5 fw-bold mb-3">Temukan Rumah Impian Anda Bersama HomeFinder</h1>
        <p class="mb-4" style="color:#4A3025;">Jelajahi persebaran lokasi perumahan secara interaktif, bandingkan tipe unit rumah, cek fasilitas kawasan, dan hubungi pengembang terpercaya.</p>
        <form action="cari.php" method="GET" class="d-flex gap-2 bg-white p-2 rounded border" style="border-color:#E6D5C3;">
          <input type="text" name="q" class="form-control border-0" placeholder="Cari nama perumahan atau kota..." />
          <button type="submit" class="btn btn-cokelat text-nowrap px-4">Cari Sekarang</button>
        </form>
      </div>
      <div class="col-lg-6">
        <img src="../src/assets/images/hero_modern_residence_1796052075630.jpg" alt="Perumahan HomeFinder" class="img-fluid rounded-4 border" style="border-color:#E6D5C3;" />
      </div>
    </div>

    <div class="row g-3 mt-4">
      <div class="col-6 col-lg-3"><div class="card-hf p-3"><div class="small text-muted">Jumlah Perumahan</div><div class="fs-3 fw-bold" style="color:#8B634B;"><?= $statsEstates ?></div></div></div>
      <div class="col-6 col-lg-3"><div class="card-hf p-3"><div class="small text-muted">Jumlah Pengembang</div><div class="fs-3 fw-bold" style="color:#8B634B;"><?= $statsDevs ?></div></div></div>
      <div class="col-6 col-lg-3"><div class="card-hf p-3"><div class="small text-muted">Jumlah Unit Rumah</div><div class="fs-3 fw-bold" style="color:#8B634B;"><?= $statsUnits ?></div></div></div>
      <div class="col-6 col-lg-3"><div class="card-hf p-3"><div class="small text-muted">Jumlah Fasilitas</div><div class="fs-3 fw-bold" style="color:#8B634B;"><?= $statsFacs ?></div></div></div>
    </div>
  </div>
</section>

<section class="container py-5">
  <div class="d-flex justify-content-between align-items-end mb-4">
    <h2 class="fw-bold mb-0">Daftar Rekomendasi Perumahan</h2>
    <a href="cari.php" class="text-decoration-none fw-semibold" style="color:#8B634B;">Lihat Semua &rarr;</a>
  </div>
  <div class="row g-4">
    <?php foreach ($featured as $row): ?>
      <div class="col-md-6 col-lg-4">
        <div class="card-hf h-100 overflow-hidden d-flex flex-column">
          <img src="<?= htmlspecialchars($row['image_url']) ?>" alt="<?= htmlspecialchars($row['name']) ?>" class="w-100" style="height:210px;object-fit:cover;" />
          <div class="p-4 flex-grow-1 d-flex flex-column justify-content-between">
            <div>
              <div class="small mb-1" style="color:#8B634B;"><?= htmlspecialchars($row['city']) ?> · <?= htmlspecialchars($row['developer_name']) ?></div>
              <h3 class="h5 fw-bold"><?= htmlspecialchars($row['name']) ?></h3>
              <p class="small text-muted mb-3"><?= htmlspecialchars($row['address']) ?></p>
            </div>
            <div class="d-flex justify-content-between align-items-center pt-3 border-top" style="border-color:#E6D5C3;">
              <div>
                <div class="small text-muted">Mulai dari</div>
                <div class="fw-bold" style="color:#8B634B;"><?= formatRupiah($row['min_price']) ?></div>
              </div>
              <a href="detail.php?id=<?= (int)$row['id'] ?>" class="btn btn-sm btn-cokelat">Lihat Detail</a>
            </div>
          </div>
        </div>
      </div>
    <?php endforeach; ?>
  </div>
</section>
<?php include __DIR__ . '/includes/footer.php'; ?>
