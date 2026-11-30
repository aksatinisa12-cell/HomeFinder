<?php
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/auth.php';

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $email = trim($_POST['email'] ?? '');
  $password = $_POST['password'] ?? '';
  if ($email === '' || $password === '') {
    $error = 'Alamat email dan kata sandi wajib diisi.';
  } else {
    $stmt = $pdo->prepare("SELECT * FROM users WHERE email = ?");
    $stmt->execute([$email]);
    $user = $stmt->fetch();
    if ($user && password_verify($password, $user['password_hash'])) {
      $_SESSION['user_id'] = $user['id'];
      $_SESSION['full_name'] = $user['full_name'];
      $_SESSION['email'] = $user['email'];
      $_SESSION['role'] = $user['role'];
      header($user['role'] === 'admin' ? 'Location: admin/index.php' : 'Location: index.php');
      exit;
    } else {
      $error = 'Alamat email atau kata sandi tidak sesuai.';
    }
  }
}

include __DIR__ . '/includes/header.php';
?>
<div class="container py-5">
  <div class="card-hf p-4 p-md-5 mx-auto" style="max-width:480px;">
    <h1 class="h3 fw-bold mb-2">Masuk ke HomeFinder</h1>
    <p class="small text-muted mb-4">Gunakan alamat email dan kata sandi Anda untuk masuk sebagai Admin atau Pengguna.</p>
    <?php if ($error): ?><div class="alert alert-danger small"><?= htmlspecialchars($error) ?></div><?php endif; ?>
    <form method="POST">
      <div class="mb-3">
        <label class="form-label small fw-semibold">Alamat Email</label>
        <input type="email" name="email" class="form-control" required />
      </div>
      <div class="mb-4">
        <label class="form-label small fw-semibold">Kata Sandi</label>
        <input type="password" name="password" class="form-control" required />
      </div>
      <button type="submit" class="btn btn-cokelat w-100">Masuk</button>
    </form>
    <p class="small text-center mt-3 mb-0">Belum memiliki akun? <a href="register.php" style="color:#8B634B;">Daftar di sini</a></p>
  </div>
</div>
<?php include __DIR__ . '/includes/footer.php'; ?>
