<?php
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/auth.php';

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $fullName = trim($_POST['full_name'] ?? '');
  $email = trim($_POST['email'] ?? '');
  $phone = trim($_POST['phone'] ?? '');
  $password = $_POST['password'] ?? '';

  if ($fullName === '' || $email === '' || $phone === '' || strlen($password) < 6) {
    $error = 'Semua kolom wajib diisi dan kata sandi minimal 6 karakter.';
  } else {
    $cek = $pdo->prepare("SELECT id FROM users WHERE email = ?");
    $cek->execute([$email]);
    if ($cek->fetch()) {
      $error = 'Alamat email sudah terdaftar.';
    } else {
      $hash = password_hash($password, PASSWORD_BCRYPT);
      $stmt = $pdo->prepare("INSERT INTO users (full_name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, 'pengguna')");
      $stmt->execute([$fullName, $email, $hash, $phone]);
      $_SESSION['user_id'] = $pdo->lastInsertId();
      $_SESSION['full_name'] = $fullName;
      $_SESSION['email'] = $email;
      $_SESSION['role'] = 'pengguna';
      header('Location: index.php');
      exit;
    }
  }
}

include __DIR__ . '/includes/header.php';
?>
<div class="container py-5">
  <div class="card-hf p-4 p-md-5 mx-auto" style="max-width:480px;">
    <h1 class="h3 fw-bold mb-2">Pendaftaran Akun</h1>
    <p class="small text-muted mb-4">Daftar untuk menyimpan perumahan favorit dan mengirim pertanyaan ke pengembang.</p>
    <?php if ($error): ?><div class="alert alert-danger small"><?= htmlspecialchars($error) ?></div><?php endif; ?>
    <form method="POST">
      <div class="mb-3"><label class="form-label small fw-semibold">Nama Lengkap</label><input type="text" name="full_name" class="form-control" required /></div>
      <div class="mb-3"><label class="form-label small fw-semibold">Alamat Email</label><input type="email" name="email" class="form-control" required /></div>
      <div class="mb-3"><label class="form-label small fw-semibold">Nomor Telepon</label><input type="text" name="phone" class="form-control" required /></div>
      <div class="mb-4"><label class="form-label small fw-semibold">Kata Sandi</label><input type="password" name="password" class="form-control" minlength="6" required /></div>
      <button type="submit" class="btn btn-cokelat w-100">Daftar</button>
    </form>
  </div>
</div>
<?php include __DIR__ . '/includes/footer.php'; ?>
