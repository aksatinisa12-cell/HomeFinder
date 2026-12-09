import { EstateDetail, Facility, HousingEstate, HouseUnit } from '../types';
import { bangkaPreviewEstates } from '../data/bangkaEstates';

type EstateFilters = {
  q?: string;
  location?: string;
  minPrice?: string;
  maxPrice?: string;
  type?: string;
  status?: string;
};

type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asText = (...values: unknown[]): string => {
  const value = values.find((item) => typeof item === 'string' && item.trim());
  return typeof value === 'string' ? value.trim() : '';
};

const asNumber = (...values: unknown[]): number | undefined => {
  for (const value of values) {
    if (value === null || value === undefined || value === '') continue;
    const number = Number(value);
    if (Number.isFinite(number)) return number;
  }
  return undefined;
};

export function normalizeBangkaCoordinates(
  latitudeValue: unknown,
  longitudeValue: unknown,
): { latitude: number; longitude: number } | null {
  const parseCoordinate = (value: unknown): number | undefined => {
    if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
    if (typeof value !== 'string' || value.trim() === '') return undefined;
    const number = Number(value);
    return Number.isFinite(number) ? number : undefined;
  };

  const latitude = parseCoordinate(latitudeValue);
  const longitude = parseCoordinate(longitudeValue);
  if (
    latitude === undefined ||
    longitude === undefined ||
    latitude < -3.6 ||
    latitude > -1.0 ||
    longitude < 104.7 ||
    longitude > 107.5
  ) {
    return null;
  }

  return { latitude, longitude };
}

function getCity(...values: string[]): string {
  const text = values.join(' ').toLocaleLowerCase('id');
  if (text.includes('pangkalpinang')) return 'Pangkalpinang';
  if (text.includes('sungailiat')) return 'Sungailiat';
  if (text.includes('balunijuk')) return 'Balunijuk';
  if (text.includes('pagarawan')) return 'Pagarawan';
  if (text.includes('merawang')) return 'Merawang';
  if (text.includes('koba')) return 'Koba';
  if (text.includes('muntok') || text.includes('mentok')) return 'Muntok';
  return 'Pulau Bangka';
}

function normalizeUnit(value: unknown, estateId: number, index: number): HouseUnit | null {
  if (!isRecord(value)) return null;
  const numericType = typeof value.tipe_rumah === 'number' && Number.isFinite(value.tipe_rumah)
    ? String(value.tipe_rumah)
    : typeof value.type_name === 'number' && Number.isFinite(value.type_name)
      ? String(value.type_name)
      : '';
  const rawTypeName = asText(value.type_name, value.tipe_rumah, numericType);
  if (!rawTypeName) return null;
  const typeName = /^\d+$/.test(rawTypeName) ? `Tipe ${rawTypeName}` : rawTypeName;

  const statusText = asText(value.availability_status, value.status_unit);
  const normalizedStatus = statusText.toLocaleLowerCase('id');
  const availabilityStatus: HouseUnit['availability_status'] =
    normalizedStatus === 'terbatas' || normalizedStatus === 'limited' || normalizedStatus === 'indent'
      ? 'Terbatas'
      : normalizedStatus === 'terjual habis' ||
          normalizedStatus === 'terjual' ||
          normalizedStatus === 'habis' ||
          normalizedStatus === 'sold' ||
          normalizedStatus === 'sold out'
        ? 'Terjual Habis'
        : 'Tersedia';

  return {
    id: asNumber(value.id, value.id_unit) ?? index + 1,
    estate_id: asNumber(value.estate_id, value.id_perumahan) ?? estateId,
    type_name: typeName,
    price: asNumber(value.price, value.harga) ?? 0,
    land_area: asNumber(value.land_area, value.luas_tanah) ?? 0,
    building_area: asNumber(value.building_area, value.luas_bangunan) ?? 0,
    bedrooms: asNumber(value.bedrooms, value.jumlah_kamar) ?? 0,
    bathrooms: asNumber(value.bathrooms, value.jumlah_kamar_mandi) ?? 0,
    availability_status: availabilityStatus,
    stock: asNumber(value.stock, value.stok) ?? 0,
    created_at: asText(value.created_at),
  };
}

function normalizeFacility(value: unknown, estateId: number, index: number): Facility | null {
  if (!isRecord(value)) return null;
  const name = asText(value.name, value.nama_fasilitas);
  if (!name) return null;

  return {
    id: asNumber(value.id, value.id_fasilitas) ?? index + 1,
    estate_id: asNumber(value.estate_id, value.id_perumahan) ?? estateId,
    name,
    category: asText(value.category, value.jenis_fasilitas) || 'Fasilitas',
    description: asText(value.description, value.deskripsi, value.alamat),
  };
}

function getEstateCoordinates(value: UnknownRecord): { latitude: number; longitude: number } | null {
  const coordinates = normalizeBangkaCoordinates(value.latitude, value.longitude);
  if (coordinates) return coordinates;

  const pointWkt = asText(value.lokasi_point_wkt);
  const match = pointWkt.match(
    /^POINT\s*\(\s*([-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?)\s+([-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?)\s*\)$/i,
  );
  return match
    ? normalizeBangkaCoordinates(Number(match[2]), Number(match[1]))
    : null;
}

function normalizeEstate(value: unknown): HousingEstate | null {
  if (!isRecord(value)) return null;
  const id = asNumber(value.id, value.id_perumahan);
  const coordinates = getEstateCoordinates(value);
  const name = asText(value.name, value.nama_perumahan);
  if (id === undefined || !coordinates || !name) return null;
  const { latitude, longitude } = coordinates;

  const address = asText(value.address, value.alamat);
  const city = getCity(asText(value.city, value.kota), address);
  const rawUnits = value.units ?? value.house_units;
  const units = Array.isArray(rawUnits)
    ? rawUnits
        .map((unit, index) => normalizeUnit(unit, id, index))
        .filter((unit): unit is HouseUnit => unit !== null)
    : [];
  const rawFacilities = value.facilities ?? value.fasilitas;
  const facilities = Array.isArray(rawFacilities)
    ? rawFacilities
        .map((facility, index) => normalizeFacility(facility, id, index))
        .filter((facility): facility is Facility => facility !== null)
    : [];

  const listedTypes = asText(value.unit_types, value.tipe_rumah_list)
    .split(/[·,]/)
    .map((type) => type.trim())
    .map((type) => (/^\d+$/.test(type) ? `Tipe ${type}` : type))
    .filter(Boolean);
  const unitTypes = units.map((unit) => unit.type_name);
  const facilitiesList = asText(value.facilities_list, value.fasilitas_list);
  if (facilities.length === 0 && facilitiesList) {
    facilitiesList.split(/[·,]/).forEach((facility, index) => {
      const name = facility.trim();
      if (name) facilities.push({ id: index + 1, estate_id: id, name, category: 'Fasilitas', description: '' });
    });
  }

  const minPrice = asNumber(value.min_price, value.harga_mulai, value.harga) ??
    (units.length ? Math.min(...units.map((unit) => unit.price)) : undefined);
  const maxPrice = asNumber(value.max_price, value.harga_maksimum) ??
    (units.length ? Math.max(...units.map((unit) => unit.price)) : minPrice);
  const rawStatus = asText(value.availability_summary, value.status_unit).toLocaleLowerCase('id');
  const status =
    rawStatus === 'tersedia' ? 'Tersedia' :
    rawStatus === 'terbatas' ? 'Terbatas' :
    rawStatus === 'terjual habis' ? 'Terjual Habis' : '';
  const availabilitySummary: HousingEstate['availability_summary'] =
    status ||
    (units.some((unit) => unit.availability_status === 'Tersedia') || (asNumber(value.unit_tersedia) ?? 0) > 0
      ? 'Tersedia'
      : (asNumber(value.unit_terbatas) ?? 0) > 0
        ? 'Terbatas'
        : 'Terjual Habis');
  return {
    id,
    developer_id: asNumber(value.developer_id, value.id_developer) ?? 0,
    developer_name: asText(value.developer_name, value.nama_developer) || 'Pengembang belum tersedia',
    developer_phone: asText(value.developer_phone, value.no_hp_developer, value.no_hp),
    developer_email: asText(value.developer_email, value.email_developer, value.email),
    name,
    address: address || city,
    city,
    description: asText(value.description, value.deskripsi),
    latitude,
    longitude,
    area_sekitar_geojson:
      typeof value.area_sekitar_geojson === 'string' || isRecord(value.area_sekitar_geojson)
        ? value.area_sekitar_geojson
        : null,
    lokasi_point_wkt: asText(value.lokasi_point_wkt) || null,
    image_url: asText(value.image_url, value.foto),
    is_featured: asNumber(value.is_featured) ?? 0,
    promo_label: asText(value.promo_label, value.status_promo),
    created_at: asText(value.created_at),
    min_price: minPrice,
    max_price: maxPrice,
    unit_types: [...new Set([...unitTypes, ...listedTypes])].join(' · ') || undefined,
    availability_summary: availabilitySummary,
    units_count: asNumber(value.units_count, value.jumlah_unit) ?? units.length,
    facilities_count: asNumber(value.facilities_count, value.jumlah_fasilitas) ?? facilities.length,
    units,
    facilities,
    is_fallback: false,
  };
}

export function normalizeBangkaEstates(payload: unknown): HousingEstate[] {
  const records = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.data)
      ? payload.data
      : [];
  return records
    .map(normalizeEstate)
    .filter((estate): estate is HousingEstate => estate !== null);
}

export function toEstateDetail(estate: HousingEstate, isFavorite = false): EstateDetail {
  return {
    ...estate,
    units: estate.units ?? [],
    facilities: estate.facilities ?? [],
    is_favorite: isFavorite,
  };
}

export function normalizeBangkaEstate(payload: unknown): EstateDetail | null {
  const raw =
    isRecord(payload) && isRecord(payload.data)
      ? payload.data
      : isRecord(payload) && isRecord(payload.estate)
        ? payload.estate
        : payload;
  const estate = normalizeEstate(raw);
  if (!estate) return null;

  const isFavorite =
    (isRecord(raw) && raw.is_favorite === true) ||
    (isRecord(payload) && payload.is_favorite === true);

  return toEstateDetail(estate, isFavorite);
}

export function getBangkaFallbackEstate(id: number): EstateDetail | null {
  const estate = bangkaPreviewEstates.find((item) => item.id === id);
  if (!estate) return null;

  return toEstateDetail(estate, false);
}

export function filterEstates(estates: HousingEstate[], filters: EstateFilters): HousingEstate[] {
  const normalizeSearchText = (value: string) => value.toLocaleLowerCase('id').replace(/\s+/g, '');
  const query = filters.q?.trim();
  const location = filters.location?.trim();
  const queryTokens = query?.split(/\s+/).filter(Boolean) ?? [];
  const normalizedQuery = query ? normalizeSearchText(query) : '';
  const rawType = filters.type?.trim().toLocaleLowerCase('id');
  const type = rawType?.replace(/^tipe\s*/, '') || rawType;
  const minPrice = filters.minPrice ? Number(filters.minPrice) : undefined;
  const maxPrice = filters.maxPrice ? Number(filters.maxPrice) : undefined;

  return estates.filter((estate) => {
    const searchable = [
      estate.name,
      estate.address,
      estate.city,
      estate.developer_name,
      estate.description,
      estate.unit_types,
      ...(estate.units ?? []).map((unit) => unit.type_name),
      ...(estate.facilities ?? []).map((facility) => facility.name),
    ].join(' ').toLocaleLowerCase('id');
    const compactSearchable = normalizeSearchText(searchable);
    if (
      query &&
      !compactSearchable.includes(normalizedQuery) &&
      !queryTokens.every((token) => searchable.includes(token.toLocaleLowerCase('id')))
    ) return false;
    const searchableLocation = `${estate.city} ${estate.address}`.toLocaleLowerCase('id');
    const compactLocation = normalizeSearchText(searchableLocation);
    if (
      location &&
      !compactLocation.includes(normalizeSearchText(location)) &&
      !location.split(/\s+/).filter(Boolean).every((token) => searchableLocation.includes(token.toLocaleLowerCase('id')))
    ) return false;
    if (type && !`${estate.unit_types ?? ''} ${(estate.units ?? []).map((unit) => unit.type_name).join(' ')}`
      .toLocaleLowerCase('id').includes(type)) return false;
    if (minPrice !== undefined && (estate.max_price ?? estate.min_price ?? 0) < minPrice) return false;
    if (maxPrice !== undefined && (estate.min_price ?? 0) > maxPrice) return false;
    if (filters.status && estate.availability_summary !== filters.status &&
        !(estate.units ?? []).some((unit) => unit.availability_status === filters.status)) return false;
    return true;
  });
}

export function getBangkaFallbackEstates(filters: EstateFilters = {}): HousingEstate[] {
  return filterEstates(bangkaPreviewEstates, filters);
}
