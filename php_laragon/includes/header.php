<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>HomeFinder — Sistem Informasi Geospasial Perumahan</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --hf-cream: #F5EFE6;
      --hf-beige: #E6D5C3;
      --hf-brown: #8B634B;
      --hf-dark-brown: #4A3025;
      --hf-accent: #B89578;
    }
    body {
      background-color: var(--hf-cream);
      color: var(--hf-dark-brown);
      font-family: 'Plus Jakarta Sans', sans-serif;
    }
    h1, h2, h3, .font-display {
      font-family: 'Playfair Display', serif;
    }
    .btn-cokelat {
      background-color: var(--hf-brown);
      color: #FFFFFF;
      border-color: var(--hf-brown);
    }
    .btn-cokelat:hover {
      background-color: var(--hf-dark-brown);
      color: #FFFFFF;
    }
    .card-hf {
      background-color: #FFFFFF;
      border: 1px solid var(--hf-beige);
      border-radius: 12px;
    }
  </style>
</head>
<body class="d-flex flex-column min-vh-100">
<nav class="navbar navbar-expand-lg border-bottom sticky-top" style="background-color:#F5EFE6;border-color:#E6D5C3;">
  <div class="container">
    <a class="navbar-brand fw-bold fs-4 font-display" style="color:#4A3025;" href="index.php">HomeFinder</a>
    <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navUtama">
      <span class="navbar-toggler-icon"></span>
    </button>
    <div class="collapse navbar-collapse" id="navUtama">
      <ul class="navbar-nav mx-auto gap-lg-3">
        <li class="nav-item"><a class="nav-link" style="color:#4A3025;" href="index.php">Beranda</a></li>
        <li class="nav-item"><a class="nav-link" style="color:#4A3025;" href="cari.php">Cari Perumahan</a></li>
        <li class="nav-item"><a class="nav-link" style="color:#4A3025;" href="peta.php">Peta Perumahan</a></li>
        <li class="nav-item"><a class="nav-link" style="color:#4A3025;" href="tentang.php">Tentang Kami</a></li>
        <?php if (isset($_SESSION['user_id']) && ($_SESSION['role'] ?? '') === 'pengguna'): ?>
          <li class="nav-item"><a class="nav-link" style="color:#4A3025;" href="favorit.php">Favorit Saya</a></li>
          <li class="nav-item"><a class="nav-link" style="color:#4A3025;" href="pertanyaan.php">Hubungi Pengembang</a></li>
        <?php endif; ?>
      </ul>
      <div class="d-flex gap-2">
        <?php if (!isset($_SESSION['user_id'])): ?>
          <a href="login.php" class="btn btn-sm btn-outline-secondary" style="color:#4A3025;border-color:#8B634B;">Masuk</a>
          <a href="register.php" class="btn btn-sm btn-cokelat">Daftar</a>
        <?php elseif (($_SESSION['role'] ?? '') === 'admin'): ?>
          <a href="admin/index.php" class="btn btn-sm btn-cokelat">Dashboard Admin</a>
          <a href="logout.php" class="btn btn-sm btn-outline-secondary">Keluar</a>
        <?php else: ?>
          <a href="logout.php" class="btn btn-sm btn-outline-secondary">Keluar</a>
        <?php endif; ?>
      </div>
    </div>
  </div>
</nav>
<main class="flex-grow-1">
