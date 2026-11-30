<?php
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/auth.php';

$estates = $pdo->query("SELECT id, name, city FROM housing_estates ORDER BY name ASC")->fetchAll();
$selectedEstate = (int)($_GET['estate_id'] ?? 0);
$success = '';
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $senderName = trim($_POST['sender_name'] ?? '');
  $senderEmail = trim($_POST['sender_email'] ?? ($_SESSION['email'] ?? 'pengunjung@homefinder.id'));
  $estateId = (int)($_POST['estate_id'] ?? 0);
  $message = trim($_POST['message'] ?? '');

  if ($senderName === '' || $estateId === 0 || $message === '') {
    $error = 'Nama pengguna, pilihan perumahan, dan isi pertanyaan wajib diisi.';
  } else {
    $stmt = $pdo->prepare("INSERT INTO inquiries (user_id, estate_id, sender_name, sender_email, message) VALUES (?, ?, ?, ?, ?)");
    $stmt->execute([$_SESSION['user_id'] ?? null, $estateId, $senderName, $senderEmail, $message]);
    $success = 'Pertanyaan Anda telah berhasil dikirim dan disimpan ke dalam basis data.';
  }
}

include __DIR__ . '/includes/header.php';
?>
<div class="container py-5">
  <div class="card-hf p-4 p-md-5 mx-auto" style="max-width:640px;">
    <h1 class="h3 fw-bold mb-2">Hubungi Pengembang</h1>
    <p class="small text-muted mb-4">Kirimkan pertanyaan Anda mengenai ketersediaan unit, harga, atau jadwal kunjungan.</p>
    <?php if ($error): ?><div class="alert alert-danger small"><?= htmlspecialchars($error) ?></div><?php endif; ?>
    <?php if ($success): ?><div class="alert alert-success small"><?= htmlspecialchars($success) ?></div><?php endif; ?>
    <form method="POST">
      <div class="mb-3">
        <label class="form-label small fw-semibold">Nama Pengguna</label>
        <input type="text" name="sender_name" value="<?= htmlspecialchars($_SESSION['full_name'] ?? '') ?>" class="form-control" required />
      </div>
      <div class="mb-3">
        <label class="form-label small fw-semibold">Pilih Perumahan</label>
        <select name="estate_id" class="form-select" required>
          <option value="">-- Pilih Perumahan --</option>
          <?php foreach ($estates as $e): ?>
            <option value="<?= (int)$e['id'] ?>" <?= $selectedEstate === (int)$e['id'] ? 'selected' : '' ?>>
              <?= htmlspecialchars($e['name']) ?> (<?= htmlspecialchars($e['city']) ?>)
            </option>
          <?php endforeach; ?>
        </select>
      </div>
      <div class="mb-4">
        <label class="form-label small fw-semibold">Isi Pertanyaan</label>
        <textarea name="message" rows="4" class="form-control" required></textarea>
      </div>
      <button type="submit" class="btn btn-cokelat w-100">Kirim Pertanyaan</button>
    </form>
  </div>
</div>
<?php include __DIR__ . '/includes/footer.php'; ?>
