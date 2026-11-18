export interface AddressSuggestion {
  label: string;
  lat: number;
  lng: number;
}

interface NominatimAddress {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  residential?: string;
  footway?: string;
  neighbourhood?: string;
  suburb?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  hamlet?: string;
  state?: string;
  amenity?: string;
  building?: string;
}

interface NominatimPlace {
  lat?: string;
  lon?: string;
  display_name?: string;
  address?: NominatimAddress;
}

const nominatimHeaders = { 'Accept-Language': 'ru' };

export const pointInRange = (point: { lat: number; lng: number }) =>
  point.lat >= -90 && point.lat <= 90 && point.lng >= -180 && point.lng <= 180;

export const addressReady = (query: string) => query.trim().length >= 5;

const formatAddress = (place: NominatimPlace) => {
  const address = place.address;
  if (!address) return place.display_name?.trim() ?? '';
  const streetName = address.road || address.pedestrian || address.residential || address.footway;
  const street = [streetName, address.house_number].filter(Boolean).join(', ');
  const locality =
    address.city || address.town || address.village || address.municipality || address.hamlet;
  const parts = [
    street || address.amenity || address.building || address.neighbourhood || address.suburb,
    locality,
    address.state,
  ].filter((part): part is string => Boolean(part));
  const unique = parts.filter((part, index) => parts.indexOf(part) === index);
  return unique.join(', ') || place.display_name?.trim() || '';
};

const toSuggestion = (place: NominatimPlace): AddressSuggestion | null => {
  const lat = Number(place.lat);
  const lng = Number(place.lon);
  const label = formatAddress(place);
  if (!label || !Number.isFinite(lat) || !Number.isFinite(lng) || !pointInRange({ lat, lng })) return null;
  return { label, lat, lng };
};

export async function searchAddresses(query: string, signal: AbortSignal): Promise<AddressSuggestion[]> {
  const params = new URLSearchParams({
    format: 'jsonv2',
    q: query,
    limit: '5',
    addressdetails: '1',
    countrycodes: 'ru',
  });
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
    signal,
    headers: nominatimHeaders,
  });
  if (!response.ok) return [];
  const data: unknown = await response.json();
  const places = Array.isArray(data) ? (data as NominatimPlace[]) : [];
  return places
    .flatMap((place) => {
      const suggestion = toSuggestion(place);
      return suggestion ? [suggestion] : [];
    })
    .filter((suggestion, index, all) => all.findIndex((item) => item.label === suggestion.label) === index);
}

export async function reverseGeocode(
  point: { lat: number; lng: number },
  signal: AbortSignal,
): Promise<string | null> {
  const params = new URLSearchParams({
    format: 'jsonv2',
    lat: String(point.lat),
    lon: String(point.lng),
    addressdetails: '1',
  });
  const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, {
    signal,
    headers: nominatimHeaders,
  });
  if (!response.ok) return null;
  const place = (await response.json()) as NominatimPlace;
  return formatAddress(place) || null;
}
