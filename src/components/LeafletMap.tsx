import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { HousingEstate } from '../types';
import { formatRupiah } from '../utils/format';
import { normalizeBangkaCoordinates } from '../utils/estateData';

interface LeafletMapProps {
  estates: HousingEstate[];
  selectedEstateId?: number | null;
  onSelectEstateDetail: (id: number, estate?: HousingEstate) => void;
  onMarkerClick?: (estate: HousingEstate) => void;
  heightClass?: string;
  zoom?: number;
}

function createBrownHouseIcon(isSelected: boolean): L.DivIcon {
  const bg = isSelected ? '#4A3025' : '#8B634B';
  const ring = isSelected ? '#B89578' : '#FFFFFF';
  const size = isSelected ? 42 : 36;

  return L.divIcon({
    className: 'hf-house-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
    html: `
      <div class="hf-marker-pin" style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;position:relative;">
        <svg viewBox="0 0 36 42" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M18 41C18 41 33 27.5 33 16.5C33 7.93959 26.2843 1 18 1C9.71573 1 3 7.93959 3 16.5C3 27.5 18 41 18 41Z" fill="${bg}" stroke="${ring}" stroke-width="2.2"/>
          <path d="M11 17.5L18 11.5L25 17.5V24.5C25 24.9 24.7 25.2 24.3 25.2H20.2V20.5H15.8V25.2H11.7C11.3 25.2 11 24.9 11 24.5V17.5Z" fill="#FFFFFF"/>
        </svg>
      </div>
    `,
  });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] ?? character);
}

function resolveEstateId(estate: HousingEstate): number | null {
  const candidate = Number(estate.id ?? (estate as unknown as { id_perumahan?: unknown }).id_perumahan);
  return Number.isSafeInteger(candidate) && candidate > 0 ? candidate : null;
}

function getLocatedEstates(estates: HousingEstate[]): HousingEstate[] {
  return estates.reduce<HousingEstate[]>((located, estate) => {
    if (!estate || typeof estate !== 'object') return located;
    const id = resolveEstateId(estate);
    const coordinates = normalizeBangkaCoordinates(estate.latitude, estate.longitude);
    if (id !== null && coordinates) located.push({ ...estate, id, ...coordinates });
    return located;
  }, []);
}

function buildPopupHtml(estate: HousingEstate): string {
  const estateId = resolveEstateId(estate) ?? estate.id;
  const name = escapeHtml(estate.name || 'Hunian Pulau Bangka');
  const address = escapeHtml([estate.address, estate.city].filter(Boolean).join(', ') || 'Pulau Bangka');
  const coordinates = `${estate.latitude.toFixed(5)}, ${estate.longitude.toFixed(5)}`;
  const priceText = formatRupiah(estate.min_price ?? estate.units?.[0]?.price);
  const typeText = escapeHtml(
    estate.units?.map((unit) => unit.type_name).filter(Boolean).slice(0, 2).join(', ') ||
    estate.unit_types?.split(' · ').slice(0, 2).join(', ') ||
    'Tipe belum tersedia',
  );
  const facilities = estate.facilities?.map((facility) => facility.name).filter(Boolean).slice(0, 2).join(', ');
  const units = estate.units ?? [];
  const unitRows = units.length
    ? units.map((unit) => `
        <div style="padding:6px 0;border-top:1px solid #E6D5C3;">
          <div style="display:flex;justify-content:space-between;gap:8px;font-size:11px;">
            <strong>${escapeHtml(unit.type_name || 'Tipe rumah')}</strong>
            <strong>${escapeHtml(formatRupiah(unit.price))}</strong>
          </div>
          <p style="margin:3px 0 0;font-size:10px;color:#4A3025;opacity:0.8;line-height:1.4;">
            LT ${unit.land_area || 0} m² · LB ${unit.building_area || 0} m² · ${unit.bedrooms || 0} kamar · ${escapeHtml(unit.availability_status || 'Status belum tersedia')}
          </p>
        </div>
      `).join('')
    : '';
  const imageUrl = estate.image_url && /^(https?:\/\/|\/)/i.test(estate.image_url)
    ? `<div style="width:100%;height:112px;background:#E6D5C3;overflow:hidden;"><img src="${escapeHtml(estate.image_url)}" alt="${name}" style="width:100%;height:100%;object-fit:cover;display:block;" onerror="this.parentElement.style.display='none'" /></div>`
    : '<div style="width:100%;height:4px;background:#8B634B;"></div>';

  return `
    <div style="font-family:'Plus Jakarta Sans',sans-serif;color:#4A3025;">
      ${imageUrl}
      <div style="padding:12px 14px 8px;">
        <p style="margin:0 20px 4px 0;font-family:'Playfair Display',serif;font-size:15px;font-weight:700;color:#4A3025;line-height:1.25;">${name}</p>
        <p style="margin:0 0 6px 0;font-size:12px;color:#4A3025;opacity:0.78;line-height:1.35;">${address}</p>
        <p style="margin:0 0 8px 0;font-size:10px;color:#4A3025;opacity:0.7;font-family:'JetBrains Mono',monospace;">Koordinat: ${coordinates}</p>
        <div style="border-top:1px solid #E6D5C3;padding-top:8px;max-height:150px;overflow-y:auto;">
          <p style="margin:0;font-size:11px;color:#8B634B;">Harga mulai dari</p>
          <p style="margin:2px 0 6px 0;font-size:14px;font-weight:700;color:#8B634B;">${priceText}</p>
          ${units.length ? `<p style="margin:0 0 4px;font-size:11px;color:#4A3025;font-weight:600;">Tipe unit, harga, luas, kamar &amp; status</p>${unitRows}` : `<p style="margin:0;font-size:11px;color:#4A3025;opacity:0.8;">Tipe: ${typeText}</p>`}
          ${facilities ? `<p style="margin:6px 0 0;font-size:11px;color:#4A3025;opacity:0.8;">Fasilitas: ${escapeHtml(facilities)}</p>` : ''}
        </div>
      </div>
      <div style="padding:8px 14px 12px;border-top:1px solid #E6D5C3;background:#FFFFFF;">
        <button type="button" data-estate-detail="${estateId}" style="display:block;width:100%;padding:9px 12px;background:#8B634B;color:#FFFFFF;border:none;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;position:relative;z-index:2;">
          Lihat Detail
        </button>
      </div>
    </div>
  `;
}

export function LeafletMap({
  estates,
  selectedEstateId,
  onSelectEstateDetail,
  onMarkerClick,
  heightClass = 'h-[540px]',
  zoom = 8,
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<number, L.Marker>>(new Map());
  const estatesByIdRef = useRef<Map<number, HousingEstate>>(new Map());
  const prevSelectedIdRef = useRef<number | null>(null);
  const detailHandlerRef = useRef(onSelectEstateDetail);
  const markerClickRef = useRef(onMarkerClick);
  const bangkaCenter: [number, number] = [-2.1316, 106.1169];

  detailHandlerRef.current = onSelectEstateDetail;
  markerClickRef.current = onMarkerClick;

  // Inisialisasi peta Leaflet + OpenStreetMap
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: bangkaCenter,
      zoom,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; Kontributor OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const mapContainer = map.getContainer();
    const stopMapGestureOnButton = (event: Event) => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLButtonElement>('[data-estate-detail]');
      if (!button || !mapContainer.contains(button)) return;
      event.stopPropagation();
    };
    const handlePopupDetailClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLButtonElement>('[data-estate-detail]');
      if (!button || !mapContainer.contains(button)) return;

      const id = Number(button.dataset.estateDetail);
      if (!Number.isSafeInteger(id) || id < 1) return;

      event.preventDefault();
      event.stopPropagation();
      const matchedEstate = estatesByIdRef.current.get(id);
      map.closePopup();
      detailHandlerRef.current(id, matchedEstate);
    };

    map.on('popupopen', (event) => {
      const popupEl = event.popup.getElement();
      const button = popupEl?.querySelector<HTMLButtonElement>('[data-estate-detail]');
      if (button) {
        L.DomEvent.disableClickPropagation(button);
      }
    });

    mapContainer.addEventListener('pointerdown', stopMapGestureOnButton, true);
    mapContainer.addEventListener('mousedown', stopMapGestureOnButton, true);
    mapContainer.addEventListener('touchstart', stopMapGestureOnButton, true);
    mapContainer.addEventListener('click', handlePopupDetailClick, true);

    mapRef.current = map;

    return () => {
      mapContainer.removeEventListener('pointerdown', stopMapGestureOnButton, true);
      mapContainer.removeEventListener('mousedown', stopMapGestureOnButton, true);
      mapContainer.removeEventListener('touchstart', stopMapGestureOnButton, true);
      mapContainer.removeEventListener('click', handlePopupDetailClick, true);
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
      estatesByIdRef.current.clear();
    };
  }, []);

  // Perbarui penanda ketika daftar perumahan berubah
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current.clear();
    estatesByIdRef.current.clear();

    const validEstates = Array.isArray(estates) ? getLocatedEstates(estates) : [];

    validEstates.forEach((estate) => {
      const isSelected = selectedEstateId === estate.id;
      const marker = L.marker([estate.latitude, estate.longitude], {
        icon: createBrownHouseIcon(isSelected),
      }).addTo(map);

      marker.bindPopup(buildPopupHtml(estate), {
        maxWidth: 280,
        minWidth: 240,
        autoPan: true,
        autoPanPadding: [24, 24],
      });
      marker.on('click', () => {
        if (markerClickRef.current) {
          markerClickRef.current(estate);
        }
      });

      markersRef.current.set(estate.id, marker);
      estatesByIdRef.current.set(estate.id, estate);
    });

    prevSelectedIdRef.current = selectedEstateId ?? null;

    if (validEstates.length === 1) {
      map.setView([validEstates[0].latitude, validEstates[0].longitude], 13);
    } else if (validEstates.length > 1 && !selectedEstateId) {
      const bounds = L.latLngBounds(validEstates.map((estate) => [estate.latitude, estate.longitude] as [number, number]));
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 9 });
    }
  }, [estates]);

  // Arahkan peta secara otomatis ke lokasi perumahan yang dipilih
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const prevId = prevSelectedIdRef.current;
    if (prevId && prevId !== selectedEstateId) {
      const prevMarker = markersRef.current.get(prevId);
      if (prevMarker) prevMarker.setIcon(createBrownHouseIcon(false));
    }
    prevSelectedIdRef.current = selectedEstateId ?? null;

    if (!selectedEstateId) return;

    const target = Array.isArray(estates)
      ? getLocatedEstates(estates).find((estate) => estate.id === selectedEstateId)
      : undefined;
    const targetMarker = markersRef.current.get(selectedEstateId);
    if (!target || !targetMarker) return;

    targetMarker.setIcon(createBrownHouseIcon(true));
    const alreadyOpen = targetMarker.isPopupOpen();
    if (!alreadyOpen) {
      map.flyTo([target.latitude, target.longitude], Math.max(map.getZoom(), 14), { duration: 0.7 });
      const timer = window.setTimeout(() => {
        if (mapRef.current && markersRef.current.get(selectedEstateId) === targetMarker) {
          targetMarker.openPopup();
        }
      }, 350);
      return () => window.clearTimeout(timer);
    }
  }, [selectedEstateId, estates]);

  return (
    <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-[#E6D5C3] relative z-10`}>
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
