import { distanceInKilometers } from './spatial';

export interface BangkaLandmark {
  id: string;
  name: string;
  category: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
}

const BANGKA_LANDMARKS: Omit<BangkaLandmark, 'distanceKm'>[] = [
  {
    id: 'ubb-balunijuk',
    name: 'Universitas Bangka Belitung',
    category: 'Kampus',
    latitude: -2.0716,
    longitude: 106.0765,
  },
  {
    id: 'rsud-depati-hamzah',
    name: 'RSUD Depati Hamzah',
    category: 'Rumah sakit',
    latitude: -2.1351,
    longitude: 106.1158,
  },
  {
    id: 'rsud-depati-bahrin',
    name: 'RSUD Depati Bahrin',
    category: 'Rumah sakit',
    latitude: -1.8706,
    longitude: 106.1121,
  },
  {
    id: 'rsud-koba',
    name: 'RSUD Koba',
    category: 'Rumah sakit',
    latitude: -2.4928,
    longitude: 106.4072,
  },
  {
    id: 'rsud-sejiran-setason',
    name: 'RSUD Sejiran Setason',
    category: 'Rumah sakit',
    latitude: -2.0687,
    longitude: 105.1603,
  },
  {
    id: 'btc-pangkalpinang',
    name: 'Bangka Trade Center',
    category: 'Pusat perbelanjaan',
    latitude: -2.1282,
    longitude: 106.1156,
  },
  {
    id: 'pasar-sungailiat',
    name: 'Pasar Sungailiat',
    category: 'Pasar',
    latitude: -1.8642,
    longitude: 106.1135,
  },
  {
    id: 'pasar-koba',
    name: 'Pasar Koba',
    category: 'Pasar',
    latitude: -2.4945,
    longitude: 106.4086,
  },
  {
    id: 'pasar-mentok',
    name: 'Pasar Mentok',
    category: 'Pasar',
    latitude: -2.0674,
    longitude: 105.1592,
  },
  {
    id: 'sman-1-pangkalpinang',
    name: 'SMA Negeri 1 Pangkalpinang',
    category: 'Sekolah',
    latitude: -2.1266,
    longitude: 106.1121,
  },
  {
    id: 'jalan-merawang',
    name: 'Akses Jalan Pangkalpinang–Sungailiat (Merawang)',
    category: 'Akses jalan utama',
    latitude: -2.071,
    longitude: 106.103,
  },
  {
    id: 'bandara-depati-amir',
    name: 'Bandara Depati Amir',
    category: 'Bandara',
    latitude: -2.1622,
    longitude: 106.1391,
  },
];

export function getNearestBangkaLandmarks(
  latitude: number,
  longitude: number,
  limit = 6,
): BangkaLandmark[] {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || limit < 1) return [];

  return BANGKA_LANDMARKS
    .map((landmark) => ({
      ...landmark,
      distanceKm: distanceInKilometers(latitude, longitude, landmark.latitude, landmark.longitude),
    }))
    .sort((left, right) => left.distanceKm - right.distanceKm)
    .slice(0, limit);
}
