import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownUp,
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Building2,
  ChevronDown,
  Heart,
  Home,
  MapPin,
  Menu,
  Search,
  SlidersHorizontal,
  Trees,
  X,
} from "lucide-react";
import { fetchEstate, fetchEstates } from "./api.js";
import { previewEstates } from "./data.js";

const coverImage =
  "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1400&q=85";

const currency = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

function filterPreview(items, filters) {
  const search = (filters.q || "").trim().toLocaleLowerCase("id");
  const place = (filters.location || "").trim().toLocaleLowerCase("id");
  return items.filter((estate) => {
    const text = `${estate.nama_perumahan} ${estate.alamat} ${estate.nama_developer}`.toLocaleLowerCase("id");
    const units = estate.units || [];
    const matchesSearch = !search || text.includes(search);
    const matchesLocation = !place || estate.alamat.toLocaleLowerCase("id").includes(place);
    const matchesType = !filters.type || units.some((unit) => unit.tipe_rumah === filters.type);
    const matchesPrice = units.some((unit) => {
      const price = Number(unit.harga);
      return (
        (!filters.minPrice || price >= Number(filters.minPrice)) &&
        (!filters.maxPrice || price <= Number(filters.maxPrice))
      );
    });
    const matchesBeds =
      !filters.bedrooms ||
      units.some((unit) => Number(unit.jumlah_kamar) >= Number(filters.bedrooms));
    const matchesSaved =
      filters.savedOnly !== "true" || (filters.savedIds || []).includes(estate.id_perumahan);
    return matchesSearch && matchesLocation && matchesType && matchesPrice && matchesBeds && matchesSaved;
  });
}

function App() {
  const [estates, setEstates] = useState([]);
  const [previewMode, setPreviewMode] = useState(false);
  const [serviceMessage, setServiceMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [location, setLocation] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [bedrooms, setBedrooms] = useState("");
  const [sort, setSort] = useState("price_asc");
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("ruma-favorites") || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch (error) {
      console.error("Daftar hunian tersimpan tidak dapat dibaca.", error);
      return [];
    }
  });
  const [showFavorites, setShowFavorites] = useState(false);
  const [selectedEstate, setSelectedEstate] = useState(null);
  const [mobileMenu, setMobileMenu] = useState(false);

  const filters = useMemo(
    () => ({
      q: search,
      location: location,
      type,
      maxPrice,
      bedrooms,
      sort,
      savedOnly: showFavorites ? "true" : "",
      savedIds: favorites,
    }),
    [search, location, type, maxPrice, bedrooms, sort, showFavorites, favorites],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchEstates(filters)
      .then((result) => {
        if (!active) return;
        const results = Array.isArray(result) ? result : result.data;
        const visibleResults = filters.savedOnly === "true"
          ? results.filter((estate) => filters.savedIds.includes(estate.id_perumahan))
          : results;
        setEstates(visibleResults);
        setPreviewMode(false);
        setServiceMessage("");
      })
      .catch((error) => {
        if (!active) return;
        console.error("API HomeFinder tidak tersedia; mode pratinjau diaktifkan.", error);
        setPreviewMode(true);
        setServiceMessage(error.message);
        setEstates(filterPreview(previewEstates, filters));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters]);

  useEffect(() => {
    if (!selectedEstate) return;
    let active = true;
    fetchEstate(selectedEstate.id_perumahan)
      .then((estate) => {
        if (active) setSelectedEstate(estate);
      })
      .catch((error) => {
        if (!active) console.error("Detail hunian tidak dapat diperbarui.", error);
      });
    return () => {
      active = false;
    };
  }, [selectedEstate?.id_perumahan]);

  useEffect(() => {
    try {
      localStorage.setItem("ruma-favorites", JSON.stringify(favorites));
    } catch (error) {
      console.error("Daftar hunian tersimpan tidak dapat disimpan.", error);
    }
  }, [favorites]);

  function toggleFavorite(id) {
    setFavorites((current) =>
      current.includes(id) ? current.filter((savedId) => savedId !== id) : [...current, id],
    );
  }

  function handleSearch(event) {
    event.preventDefault();
    setLocation(location.trim());
    setSearch(search.trim());
    document.getElementById("results")?.scrollIntoView({ behavior: "smooth" });
  }

  function resetFilters() {
    setLocation("");
    setSearch("");
    setType("");
    setMaxPrice("");
    setBedrooms("");
    setShowFavorites(false);
  }

  const mainEstate = estates[0];
  const mapUrl = mainEstate
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${Number(mainEstate.longitude) - 0.018}%2C${Number(mainEstate.latitude) - 0.012}%2C${Number(mainEstate.longitude) + 0.018}%2C${Number(mainEstate.latitude) + 0.012}&layer=mapnik&marker=${mainEstate.latitude}%2C${mainEstate.longitude}`
    : "";
  const phoneDigits = (mainEstate?.no_hp_developer || "").replace(/\D/g, "");
  const waNumber = phoneDigits.startsWith("0") ? `62${phoneDigits.slice(1)}` : phoneDigits;

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#" aria-label="Ruma, beranda" onClick={resetFilters}>
          <span className="brand-mark"><Home size={18} strokeWidth={2.2} /></span>
          <span>ruma<span className="brand-period">.</span></span>
        </a>
        <nav className={`main-nav ${mobileMenu ? "is-open" : ""}`}>
          <a className="nav-link active" href="#results" onClick={() => setMobileMenu(false)}>Temukan rumah</a>
          <a className="nav-link" href="#about" onClick={() => setMobileMenu(false)}>Tentang Ruma</a>
          <button
            className={`nav-link favorites-link ${showFavorites ? "active" : ""}`}
            onClick={() => { setShowFavorites((value) => !value); setMobileMenu(false); }}
          >
            Favorit <span className="favorite-count">{favorites.length}</span>
          </button>
        </nav>
        <div className="header-actions">
          <a className="text-button" href="mailto:hunian@email.com">Hubungi kami</a>
          <a className="header-cta" href="#results">Jelajahi hunian <ArrowUpRight size={15} /></a>
        </div>
        <button className="mobile-menu-button" onClick={() => setMobileMenu((open) => !open)} aria-label="Buka menu">
          {mobileMenu ? <X size={21} /> : <Menu size={21} />}
        </button>
      </header>

      <main>
        <section className="hero">
          <div className="hero-image" />
          <div className="hero-shade" />
          <div className="hero-content">
            <div className="eyebrow hero-eyebrow"><span className="eyebrow-dot" /> RUANG UNTUK CERITA BARUMU</div>
            <h1>Temukan tempat<br />pulang yang <em>tepat.</em></h1>
            <p className="hero-copy">Hunian impianmu mungkin lebih dekat dari yang kamu kira.<br className="desktop-break" /> Mulai pencarian kecilmu di sini.</p>
            <form className="search-panel" onSubmit={handleSearch}>
              <label className="search-field">
                <MapPin size={19} />
                <span className="field-content">
                  <span className="field-label">Lokasi</span>
                  <input
                    value={location}
                    onChange={(event) => setLocation(event.target.value)}
                    placeholder="Kota atau area pilihan"
                    aria-label="Cari lokasi"
                  />
                </span>
              </label>
              <span className="search-divider" />
              <label className="search-field search-query-field">
                <Search size={19} />
                <span className="field-content">
                  <span className="field-label">Nama perumahan</span>
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Cari nama perumahan"
                    aria-label="Cari nama perumahan"
                  />
                </span>
              </label>
              <button className="search-submit" type="submit"><Search size={17} /><span>Cari hunian</span></button>
            </form>
            <div className="hero-caption"><span className="caption-line" /> PILIHAN HUNIAN YANG LEBIH PERSONAL</div>
          </div>
          <div className="hero-note">
            <span className="note-star">✳</span>
            <span>Dibuat untuk menemukan<br /><strong>tempat pulangmu.</strong></span>
          </div>
        </section>

        <section className="discovery" id="results">
          <div className="discovery-heading">
            <div>
              <div className="eyebrow section-eyebrow">JELAJAHI PILIHANMU</div>
              <h2>{showFavorites ? "Rumah yang kamu simpan." : "Hunian pilihan, dekat di hati."}</h2>
              <p className="section-description">Setiap rumah punya cerita. Mungkin salah satunya akan jadi ceritamu.</p>
            </div>
            <a href="#results" className="area-chip"><span className="chip-pin"><MapPin size={14} /></span> Pangkalpinang <ChevronDown size={15} /></a>
          </div>

          <div className="discovery-tools">
            <div className="filter-pills" aria-label="Filter tipe rumah">
              <button className={`filter-pill ${!type ? "selected" : ""}`} onClick={() => setType("")}>Semua hunian</button>
              <button className={`filter-pill ${type === "36" ? "selected" : ""}`} onClick={() => setType(type === "36" ? "" : "36")}>Tipe 36</button>
              <button className={`filter-pill ${type === "45" ? "selected" : ""}`} onClick={() => setType(type === "45" ? "" : "45")}>Tipe 45</button>
              <button className={`filter-pill saved-pill ${showFavorites ? "selected" : ""}`} onClick={() => setShowFavorites((value) => !value)}>
                <Heart size={14} fill={showFavorites ? "currentColor" : "none"} /> Tersimpan
              </button>
            </div>
            <div className="advanced-filters">
              <label className="compact-filter"><SlidersHorizontal size={15} />
                <select aria-label="Filter harga maksimal" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)}>
                  <option value="">Semua harga</option>
                  <option value="300000000">Maks. Rp300 jt</option>
                  <option value="400000000">Maks. Rp400 jt</option>
                </select>
                <ChevronDown size={14} />
              </label>
              <label className="compact-filter">
                <BedDouble size={15} />
                <select aria-label="Filter jumlah kamar tidur" value={bedrooms} onChange={(event) => setBedrooms(event.target.value)}>
                  <option value="">Kamar tidur</option>
                  <option value="2">2+ kamar</option>
                  <option value="3">3+ kamar</option>
                </select>
                <ChevronDown size={14} />
              </label>
              <label className="compact-filter sort-filter">
                <ArrowDownUp size={15} />
                <select aria-label="Urutkan hunian" value={sort} onChange={(event) => setSort(event.target.value)}>
                  <option value="price_asc">Harga terendah</option>
                  <option value="price_desc">Harga tertinggi</option>
                  <option value="name">Nama A–Z</option>
                </select>
                <ChevronDown size={14} />
              </label>
            </div>
          </div>

          {previewMode && (
            <div className="preview-notice" role="status">
              <span className="notice-indicator" />
              <span><strong>Mode pratinjau</strong> — API/database belum tersambung. Data contoh mengikuti isi SQL.</span>
              <span className="notice-detail" title={serviceMessage}>API belum tersedia</span>
            </div>
          )}

          <div className="result-count">
            <span>{loading ? "Memuat hunian..." : <><strong>{estates.length} hunian</strong> ditemukan di Pangkalpinang</>}</span>
            {(location || search || type || maxPrice || bedrooms || showFavorites) && (
              <button className="clear-filters" onClick={resetFilters}>Hapus filter <X size={13} /></button>
            )}
          </div>

          <div className="results-layout">
            <div className="estate-list">
              {!loading && estates.length === 0 && (
                <div className="empty-state">
                  <span className="empty-icon"><Search size={22} /></span>
                  <h3>Belum ada yang cocok.</h3>
                  <p>Coba ubah lokasi atau rentang harga untuk melihat pilihan lainnya.</p>
                  <button className="empty-reset" onClick={resetFilters}>Lihat semua hunian <ArrowRight size={15} /></button>
                </div>
              )}
              {estates.map((estate) => (
                <article className="estate-card" key={estate.id_perumahan}>
                  <button className="card-image-button" onClick={() => setSelectedEstate(estate)} aria-label={`Lihat ${estate.nama_perumahan}`}>
                    <img className="card-image" src={coverImage} alt={`Ilustrasi hunian ${estate.nama_perumahan}`} />
                    <span className="card-status"><span /> {Number(estate.unit_tersedia) ? "Unit tersedia" : "Lihat detail"}</span>
                    <span className="card-image-count"><Building2 size={13} /> {estate.jumlah_unit || estate.units?.length || 0} tipe rumah</span>
                  </button>
                  <button
                    className={`card-favorite ${favorites.includes(estate.id_perumahan) ? "is-favorite" : ""}`}
                    onClick={() => toggleFavorite(estate.id_perumahan)}
                    aria-label={favorites.includes(estate.id_perumahan) ? "Hapus dari favorit" : "Simpan ke favorit"}
                  >
                    <Heart size={17} fill={favorites.includes(estate.id_perumahan) ? "currentColor" : "none"} />
                  </button>
                  <div className="card-content">
                    <div className="card-title-row">
                      <div>
                        <div className="card-kicker">{estate.nama_developer || "Hunian pilihan"}</div>
                        <button className="estate-title" onClick={() => setSelectedEstate(estate)}>{estate.nama_perumahan}</button>
                      </div>
                      <button className="card-open" aria-label="Buka detail" onClick={() => setSelectedEstate(estate)}><ArrowUpRight size={17} /></button>
                    </div>
                    <div className="estate-location"><MapPin size={14} /> {estate.alamat}</div>
                    <div className="card-bottom">
                      <div>
                        <span className="price-label">Harga mulai</span>
                        <strong className="estate-price">{currency(estate.harga_mulai)}</strong>
                      </div>
                      <div className="unit-tags">
                        {(estate.units || []).slice(0, 2).map((unit) => (
                          <span key={unit.id_unit}>Tipe {unit.tipe_rumah}</span>
                        ))}
                        {estate.tipe_rumah_list?.split(",").filter(Boolean).slice(0, 2).map((houseType) => (
                          <span key={houseType}>Tipe {houseType}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
              <div className="coming-soon-card">
                <span className="coming-icon"><Trees size={18} /></span>
                <span><strong>Lebih banyak rumah, segera.</strong><small>Pilihan baru sedang disiapkan untukmu.</small></span>
                <ArrowRight size={17} className="coming-arrow" />
              </div>
            </div>

            <aside className="map-column">
              <div className="map-card">
                {mapUrl ? (
                  <iframe
                    className="map-iframe"
                    title="Peta lokasi perumahan"
                    src={mapUrl}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                ) : <div className="map-placeholder"><MapPin size={24} /><span>Peta lokasi hunian</span></div>}
                <div className="map-caption">
                  <span className="map-caption-icon"><MapPin size={15} /></span>
                  <span><strong>Temukan sekitar</strong><small>{mainEstate?.alamat || "Pilih hunian untuk melihat lokasi"}</small></span>
                  {mainEstate && (
                    <a
                      className="map-external-link"
                      href={`https://www.openstreetmap.org/?mlat=${mainEstate.latitude}&mlon=${mainEstate.longitude}#map=15/${mainEstate.latitude}/${mainEstate.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Buka peta di tab baru"
                    ><ArrowUpRight size={16} /></a>
                  )}
                </div>
              </div>
              <div className="help-card" id="about">
                <div className="help-icon"><span>✳</span></div>
                <div><div className="help-kicker">MASIH BINGUNG?</div><h3>Rumah yang tepat<br />dimulai dari obrolan.</h3></div>
                <p>Ceritakan sedikit tentang yang kamu cari. Kami senang membantu.</p>
                <a className="help-link" href="mailto:hunian@email.com">Tanya tim Ruma <ArrowRight size={15} /></a>
                <div className="help-decoration">r.</div>
              </div>
            </aside>
          </div>

          <div className="bottom-note"><span className="bottom-note-mark">r.</span> Ruang untuk cerita barumu <span className="note-separator">·</span> Dibuat dengan hati di Indonesia</div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#"><span className="brand-mark"><Home size={17} /></span><span>ruma<span className="brand-period">.</span></span></a>
        <span>Mencari rumah, terasa lebih seperti pulang.</span>
        <span>© 2026 Ruma Homefinder</span>
      </footer>

      {selectedEstate && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedEstate(null);
        }}>
          <section className="estate-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <button className="modal-close" onClick={() => setSelectedEstate(null)} aria-label="Tutup detail"><X size={20} /></button>
            <img className="modal-cover" src={coverImage} alt={`Ilustrasi ${selectedEstate.nama_perumahan}`} />
            <div className="modal-body">
              <div className="eyebrow section-eyebrow">MUNGKIN INI TEMPATNYA</div>
              <h2 id="modal-title">{selectedEstate.nama_perumahan}</h2>
              <div className="estate-location modal-location"><MapPin size={15} /> {selectedEstate.alamat}</div>
              <p className="modal-description">{selectedEstate.deskripsi || "Hunian nyaman untuk cerita barumu."}</p>
              <div className="modal-section-title">Pilih tipe rumah</div>
              <div className="unit-list">
                {(selectedEstate.units || []).map((unit) => (
                  <div className="unit-row" key={unit.id_unit}>
                    <div className="unit-type"><span className="unit-icon"><Home size={16} /></span><span><strong>Tipe {unit.tipe_rumah}</strong><small>LT {unit.luas_tanah} m² · LB {unit.luas_bangunan} m²</small></span></div>
                    <div className="unit-price"><strong>{currency(unit.harga)}</strong><small><span className="availability-dot" /> {unit.status_unit || "Hubungi developer"}</small></div>
                  </div>
                ))}
              </div>
              {(selectedEstate.fasilitas || []).length > 0 && (
                <div className="facility-row"><span className="facility-icon"><Trees size={17} /></span><span><strong>Fasilitas</strong><small>{selectedEstate.fasilitas.map((item) => item.nama_fasilitas).join(" · ")}</small></span></div>
              )}
              <div className="modal-actions">
                <button className="modal-save" onClick={() => toggleFavorite(selectedEstate.id_perumahan)}>
                  <Heart size={16} fill={favorites.includes(selectedEstate.id_perumahan) ? "currentColor" : "none"} />
                  {favorites.includes(selectedEstate.id_perumahan) ? "Tersimpan" : "Simpan"}
                </button>
                {waNumber ? (
                  <a
                    className="modal-contact"
                    href={`https://wa.me/${waNumber}?text=${encodeURIComponent(`Halo, saya tertarik dengan ${selectedEstate.nama_perumahan}. Boleh minta informasi lebih lanjut?`)}`}
                    target="_blank"
                    rel="noreferrer"
                  >Tanya developer <ArrowUpRight size={16} /></a>
                ) : (
                  <a className="modal-contact" href="mailto:hunian@email.com">Tanya developer <ArrowUpRight size={16} /></a>
                )}
              </div>
              <p className="developer-note">Dikelola oleh {selectedEstate.nama_developer || "developer hunian"}</p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
