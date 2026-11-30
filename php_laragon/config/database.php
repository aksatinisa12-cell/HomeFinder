<?php
// Konfigurasi Koneksi Database MySQL Laragon untuk HomeFinder
$host = 'localhost';
$dbname = 'db_homefinder';
$username = 'root';
$password = '';

try {
    $pdo = new PDO(
        "mysql:host={$host};dbname={$dbname};charset=utf8mb4",
        $username,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
} catch (PDOException $e) {
    die('Koneksi ke basis data MySQL gagal: ' . htmlspecialchars($e->getMessage()));
}

function formatRupiah($nominal): string {
    if (!$nominal) return 'Hubungi Pengembang';
    return 'Rp ' . number_format((float)$nominal, 0, ',', '.');
}
?>
