<?php
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/auth.php';

$estates = $pdo->query("
  SELECT he.*,
    (SELECT MIN(price) FROM house_units hu WHERE hu.estate_id = he.id) AS min_price,
    (SELECT GROUP_CONCAT(type_name SEPARATOR ', ') FROM house_units hu WHERE hu.estate_id = he.id) AS unit_types
  FROM housing_estates he
  ORDER BY he.id DESC
")->fetchAll();

include __DIR__ . '/includes/header.php';
?>
<div class="container py-4">
  <h1 class="fw-bold mb-2">Peta Persebaran Perumahan</h1>
  <p class="text-muted mb-4">Klik penanda rumah cokelat pada peta atau pilih lokasi perumahan di sebelah kiri.</p>

  <div class="row g-4">
    <div class="col-lg-4">
      <div class="card-hf p-3">
        <input type="text" id="cariPeta" class="form-control mb-3" placeholder="Cari nama atau kota perumahan..." />
        <div id="daftarLokasi" class="list-group list-group-flush" style="max-height:480px;overflow-y:auto;"></div>
      </div>
    </div>
    <div class="col-lg-8">
      <div id="petaHomeFinder" class="rounded-4 border" style="height:560px;border-color:#E6D5C3;"></div>
    </div>
  </div>
</div>

<script>
document.addEventListener('DOMContentLoaded', function() {
  const dataPerumahan = <?= json_encode($estates, JSON_UNESCAPED_UNICODE) ?>;
  const peta = L.map('petaHomeFinder').setView([-6.95, 109.1], 6);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap'
  }).addTo(peta);

  const ikonRumah = L.divIcon({
    className: '',
    iconSize: [36, 40],
    iconAnchor: [18, 40],
    html: '<svg viewBox="0 0 36 40" width="36" height="40"><path d="M18 39C18 39 33 26 33 15.5C33 7.5 26.3 1 18 1C9.7 1 3 7.5 3 15.5C3 26 18 39 18 39Z" fill="#8B634B" stroke="#FFFFFF" stroke-width="2"/><path d="M11 17L18 11L25 17V24H20V19.5H16V24H11V17Z" fill="#FFFFFF"/></svg>'
  });

  const markers = {};
  const daftarEl = document.getElementById('daftarLokasi');

  function renderDaftar(filter) {
    daftarEl.innerHTML = '';
    dataPerumahan
      .filter(e => !filter || (e.name + ' ' + e.city + ' ' + e.address).toLowerCase().includes(filter.toLowerCase()))
      .forEach(e => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'list-group-item list-group-item-action text-start';
        item.innerHTML = '<strong>' + e.name + '</strong><br><small class="text-muted">' + e.city + '</small>';
        item.onclick = function() {
          peta.flyTo([parseFloat(e.latitude), parseFloat(e.longitude)], 14);
          markers[e.id].openPopup();
        };
        daftarEl.appendChild(item);
      });
  }

  dataPerumahan.forEach(e => {
    const marker = L.marker([parseFloat(e.latitude), parseFloat(e.longitude)], { icon: ikonRumah }).addTo(peta);
    const harga = e.min_price ? 'Rp ' + Number(e.min_price).toLocaleString('id-ID') : 'Hubungi Pengembang';
    marker.bindPopup(
      '<div style="width:230px">' +
      '<img src="' + e.image_url + '" style="width:100%;height:110px;object-fit:cover;border-radius:6px;margin-bottom:8px;" />' +
      '<h6 style="margin:0;font-weight:700;">' + e.name + '</h6>' +
      '<p style="margin:4px 0;font-size:12px;">' + e.address + '</p>' +
      '<p style="margin:4px 0;font-weight:700;color:#8B634B;">Mulai ' + harga + '</p>' +
      '<p style="margin:0 0 8px 0;font-size:11px;">Tipe: ' + (e.unit_types || '-') + '</p>' +
      '<a href="detail.php?id=' + e.id + '" class="btn btn-sm btn-cokelat w-100">Lihat Detail</a>' +
      '</div>'
    );
    markers[e.id] = marker;
  });

  renderDaftar('');
  document.getElementById('cariPeta').addEventListener('input', function(ev) {
    renderDaftar(ev.target.value);
  });
});
</script>
<?php include __DIR__ . '/includes/footer.php'; ?>
