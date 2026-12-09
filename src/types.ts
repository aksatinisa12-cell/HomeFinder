export type UserRole = 'admin' | 'pengguna' | 'user';

export interface User {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  created_at: string;
}

export interface Developer {
  id: number;
  name: string;
  phone: string;
  email: string;
  address: string;
  description: string;
  created_at: string;
}

export interface HouseUnit {
  id: number;
  estate_id: number;
  estate_name?: string;
  type_name: string;
  price: number;
  land_area: number;
  building_area: number;
  bedrooms: number;
  bathrooms: number;
  availability_status: 'Tersedia' | 'Terbatas' | 'Terjual Habis';
  stock: number;
  created_at: string;
}

export interface Facility {
  id: number;
  estate_id: number;
  estate_name?: string;
  name: string;
  category: string;
  description: string;
}

export interface HousingEstate {
  id: number;
  developer_id: number;
  developer_name?: string;
  developer_phone?: string;
  developer_email?: string;
  name: string;
  address: string;
  city: string;
  description: string;
  latitude: number;
  longitude: number;
  area_sekitar_geojson?: string | Record<string, unknown> | null;
  lokasi_point_wkt?: string | null;
  image_url: string;
  is_featured: number;
  promo_label?: string;
  created_at: string;
  min_price?: number;
  max_price?: number;
  unit_types?: string;
  availability_summary?: string;
  units_count?: number;
  facilities_count?: number;
  units?: HouseUnit[];
  facilities?: Facility[];
  is_fallback?: boolean;
}

export interface EstateDetail extends HousingEstate {
  units: HouseUnit[];
  facilities: Facility[];
  is_favorite: boolean;
}

export interface FavoriteItem {
  id: number;
  user_id: number;
  estate_id: number;
  created_at: string;
  estate: HousingEstate;
}

export interface Inquiry {
  id: number;
  user_id: number | null;
  estate_id: number;
  estate_name?: string;
  sender_name: string;
  sender_email: string;
  message: string;
  status: 'Menunggu' | 'Dibalas';
  admin_reply: string | null;
  created_at: string;
}

export interface SiteVisit {
  id: number;
  id_user: number;
  id_perumahan: number;
  tanggal_survei: string;
  jam_survei: string;
  catatan: string;
  status: string;
  created_at: string;
  nama_perumahan: string;
  alamat: string;
  latitude: number | null;
  longitude: number | null;
}

export interface PlatformStats {
  estates: number;
  developers: number;
  units: number;
  facilities: number;
}

export interface GeoPoint {
  latitude: number;
  longitude: number;
}
