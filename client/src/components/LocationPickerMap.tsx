import type L from 'leaflet';
import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import {
  type GeocodedLocation,
  reverseGeocodeRequest,
  searchLocationsRequest,
} from '../services/geocoding';
import {
  isValidLatLng,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
} from '../utils/leafletSetup';
import { Button } from './Button';

interface LocationSelection {
  latitude: string;
  longitude: string;
  address?: string;
  ward?: string;
}

interface LocationPickerMapProps {
  latitude: string;
  longitude: string;
  onLocationSelect: (selection: LocationSelection) => void;
}

const DEFAULT_CENTER: [number, number] = [12.9716, 77.5946];

function parseValidCoordinate(
  latStr: string,
  lngStr: string,
): { lat: number; lng: number } | null {
  if (!latStr.trim() || !lngStr.trim()) return null;
  const lat = Number(latStr);
  const lng = Number(lngStr);
  if (!isValidLatLng(lat, lng)) {
    return null;
  }
  return { lat, lng };
}

function MapInteractionHandler({
  center,
  onPick,
}: {
  center: [number, number];
  onPick: (lat: number, lng: number) => void;
}) {
  const map = useMap();

  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);

  useMapEvents({
    click(event) {
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });

  return null;
}

export function LocationPickerMap({
  latitude,
  longitude,
  onLocationSelect,
}: LocationPickerMapProps) {
  const onSelectRef = useRef(onLocationSelect);
  const markerRef = useRef<L.Marker | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodedLocation[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [tileError, setTileError] = useState<string | null>(null);

  useEffect(() => {
    onSelectRef.current = onLocationSelect;
  }, [onLocationSelect]);

  const parsedCoords = useMemo(
    () => parseValidCoordinate(latitude, longitude),
    [latitude, longitude],
  );

  const markerPosition: [number, number] = parsedCoords
    ? [parsedCoords.lat, parsedCoords.lng]
    : DEFAULT_CENTER;

  const reverseGeocodeAndEmit = useCallback(
    async (lat: number, lng: number) => {
      const formattedLat = lat.toFixed(6);
      const formattedLng = lng.toFixed(6);

      // Immediately emit coordinates so manual fallback always has exact lat/lng
      onSelectRef.current({
        latitude: formattedLat,
        longitude: formattedLng,
      });

      setIsReverseGeocoding(true);
      try {
        const result = await reverseGeocodeRequest(lat, lng);
        if (result) {
          onSelectRef.current({
            latitude: formattedLat,
            longitude: formattedLng,
            address: result.address,
            ...(result.ward ? { ward: result.ward } : {}),
          });
        }
      } catch {
        setGeoError(
          'Address lookup is temporarily unavailable. Coordinates are saved; please enter the address manually.',
        );
      } finally {
        setIsReverseGeocoding(false);
      }
    },
    [],
  );

  const handleMapOrMarkerPick = useCallback(
    (lat: number, lng: number) => {
      setGeoError(null);
      void reverseGeocodeAndEmit(lat, lng);
    },
    [reverseGeocodeAndEmit],
  );

  const handleSearch = useCallback(async () => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setGeoError('Please enter at least 2 characters to search.');
      return;
    }

    setGeoError(null);
    setIsSearching(true);
    try {
      const results = await searchLocationsRequest(trimmed);
      setSearchResults(results);
      if (results.length === 0) {
        setGeoError(
          'No matching locations found. Try a broader query or click directly on the map.',
        );
      }
    } catch {
      setSearchResults([]);
      setGeoError(
        'Location search is temporarily unavailable. You can click on the map or enter the address manually.',
      );
    } finally {
      setIsSearching(false);
    }
  }, [searchQuery]);

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void handleSearch();
    }
  };

  const handleSelectSearchResult = (item: GeocodedLocation) => {
    setGeoError(null);
    setSearchResults([]);
    onSelectRef.current({
      latitude: item.latitude.toFixed(6),
      longitude: item.longitude.toFixed(6),
      address: item.address,
      ...(item.ward ? { ward: item.ward } : {}),
    });
  };

  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError(
        'Geolocation is not supported by your browser. Please enter the location manually.',
      );
      return;
    }

    setGeoError(null);
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setIsLocating(false);
        void reverseGeocodeAndEmit(lat, lng);
      },
      (error) => {
        setIsLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          setGeoError(
            'Location permission was denied. You can search, click the map, or enter coordinates manually.',
          );
        } else if (error.code === error.TIMEOUT) {
          setGeoError(
            'Location request timed out. Please try again or enter the address manually.',
          );
        } else {
          setGeoError(
            'Unable to determine your current location. Please select on the map or enter manually.',
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            Interactive Location Picker
          </p>
          <p className="text-xs text-slate-500">
            Search an address, click the map, drag the marker, or use your
            current location.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={handleUseCurrentLocation}
          isLoading={isLocating}
          className="shrink-0"
        >
          Use My Current Location
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <label htmlFor="location-search-input" className="sr-only">
            Search location
          </label>
          <input
            id="location-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search street, landmark, or neighborhood"
            className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-200"
          />
        </div>
        <Button
          type="button"
          variant="secondary"
          onClick={() => void handleSearch()}
          isLoading={isSearching}
          className="shrink-0"
        >
          Search
        </Button>
      </div>

      {searchResults.length > 0 && (
        <ul
          aria-label="Location search results"
          className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white shadow-xs"
        >
          {searchResults.map((result, idx) => (
            <li key={`${result.latitude}-${result.longitude}-${idx}`}>
              <button
                type="button"
                onClick={() => handleSelectSearchResult(result)}
                className="w-full px-3.5 py-2.5 text-left text-xs text-slate-700 transition hover:bg-blue-50 hover:text-blue-900"
              >
                <span className="font-medium">{result.address}</span>
                {result.ward && (
                  <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                    {result.ward}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {isReverseGeocoding && (
        <p className="text-xs font-medium text-sky-700">
          Looking up address for selected coordinates...
        </p>
      )}

      {geoError && (
        <p
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
        >
          {geoError}
        </p>
      )}

      {tileError && (
        <p
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
        >
          {tileError}
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        <MapContainer
          center={markerPosition}
          zoom={14}
          className="h-64 w-full sm:h-72"
          aria-label="Interactive OpenStreetMap location picker"
        >
          <TileLayer
            url={OSM_TILE_URL}
            attribution={OSM_ATTRIBUTION}
            eventHandlers={{
              tileerror: () => {
                setTileError(
                  'Map tiles could not be loaded. You can still enter address and coordinates manually.',
                );
              },
            }}
          />
          <MapInteractionHandler
            center={markerPosition}
            onPick={handleMapOrMarkerPick}
          />
          <Marker
            ref={markerRef}
            position={markerPosition}
            draggable
            eventHandlers={{
              dragend: () => {
                const marker = markerRef.current;
                if (!marker) return;
                const pos = marker.getLatLng();
                handleMapOrMarkerPick(pos.lat, pos.lng);
              },
            }}
          />
        </MapContainer>
      </div>
    </div>
  );
}
