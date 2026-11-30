<?php
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/auth.php';
include __DIR__ . '/includes/header.php';
?>
<div class="container py-5">
  <div class="card-hf p-4 p-md-5">
    <h1 class="fw-bold mb-3">Tentang Kami</h1>
    <p>HomeFinder adalah Sistem Informasi Geospasial Perumahan Berbasis Website yang membantu masyarakat mencari informasi lokasi perumahan secara interaktif melalui peta digital Leaflet.js dan OpenStreetMap.</p>
    <p class="mb-0">Sistem ini dibangun dengan PHP, MySQL, HTML, CSS, JavaScript, dan Bootstrap 5 serta terintegrasi langsung dengan basis data relasional <code>db_homefinder</code>.</p>
  </div>
</div>
<?php include __DIR__ . '/includes/footer.php'; ?>
