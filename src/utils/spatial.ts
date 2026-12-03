type Position = [longitude: number, latitude: number];
type PolygonCoordinates = Position[][];

export type BangkaAreaGeometry =
  | { type: 'Polygon'; coordinates: PolygonCoordinates }
  | { type: 'MultiPolygon'; coordinates: PolygonCoordinates[] };

function areAllPresent<T>(values: (T | null)[]): values is T[] {
  return values.every((value) => value !== null);
}

function isBangkaPosition(value: unknown): value is Position {
  if (!Array.isArray(value) || value.length < 2) return false;
  const [longitude, latitude] = value;
  return (
    typeof longitude === 'number' &&
    Number.isFinite(longitude) &&
    longitude >= 104.7 &&
    longitude <= 107.5 &&
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    latitude >= -3.6 &&
    latitude <= -1
  );
}

function parseRing(value: unknown): Position[] | null {
  if (!Array.isArray(value) || value.length < 4) return null;
  const positions = value.map((position) => (isBangkaPosition(position) ? position : null));
  return areAllPresent(positions) ? positions : null;
}

function parsePolygonCoordinates(value: unknown): PolygonCoordinates | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const rings = value.map(parseRing);
  return areAllPresent(rings) ? rings : null;
}

export function parseBangkaAreaGeometry(value: unknown): BangkaAreaGeometry | null {
  let parsed: unknown;
  if (typeof value === 'string') {
    if (value.trim() === '') return null;
    try {
      parsed = JSON.parse(value);
    } catch {
      return null;
    }
  } else {
    parsed = value;
  }
  if (typeof parsed !== 'object' || parsed === null || !('type' in parsed) || !('coordinates' in parsed)) {
    return null;
  }

  if (parsed.type === 'Polygon') {
    const coordinates = parsePolygonCoordinates(parsed.coordinates);
    return coordinates ? { type: 'Polygon', coordinates } : null;
  }
  if (parsed.type === 'MultiPolygon' && Array.isArray(parsed.coordinates)) {
    const polygons = parsed.coordinates.map(parsePolygonCoordinates);
    return polygons.length > 0 && areAllPresent(polygons)
      ? { type: 'MultiPolygon', coordinates: polygons }
      : null;
  }
  return null;
}

function isPointInRing(longitude: number, latitude: number, ring: Position[]): boolean {
  let inside = false;
  for (let current = 0, previous = ring.length - 1; current < ring.length; previous = current++) {
    const [currentLongitude, currentLatitude] = ring[current];
    const [previousLongitude, previousLatitude] = ring[previous];
    const crossesLatitude = (currentLatitude > latitude) !== (previousLatitude > latitude);
    const intersectionLongitude =
      ((previousLongitude - currentLongitude) * (latitude - currentLatitude)) /
        (previousLatitude - currentLatitude) +
      currentLongitude;
    if (crossesLatitude && longitude < intersectionLongitude) inside = !inside;
  }
  return inside;
}

function isPointInPolygon(longitude: number, latitude: number, polygon: PolygonCoordinates): boolean {
  const [outerRing, ...holes] = polygon;
  return isPointInRing(longitude, latitude, outerRing) &&
    !holes.some((hole) => isPointInRing(longitude, latitude, hole));
}

export function isPointInsideBangkaArea(
  latitude: number,
  longitude: number,
  areaGeoJson: unknown,
): boolean {
  if (!isBangkaPosition([longitude, latitude])) return false;
  const geometry = parseBangkaAreaGeometry(areaGeoJson);
  if (!geometry) return false;

  return isPointInsideBangkaGeometry(latitude, longitude, geometry);
}

export function isPointInsideBangkaGeometry(
  latitude: number,
  longitude: number,
  geometry: BangkaAreaGeometry,
): boolean {
  if (!isBangkaPosition([longitude, latitude])) return false;
  return geometry.type === 'Polygon'
    ? isPointInPolygon(longitude, latitude, geometry.coordinates)
    : geometry.coordinates.some((polygon) => isPointInPolygon(longitude, latitude, polygon));
}

export function distanceInKilometers(
  latitudeA: number,
  longitudeA: number,
  latitudeB: number,
  longitudeB: number,
): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const latitudeDelta = radians(latitudeB - latitudeA);
  const longitudeDelta = radians(longitudeB - longitudeA);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(latitudeA)) *
      Math.cos(radians(latitudeB)) *
      Math.sin(longitudeDelta / 2) ** 2;

  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}
