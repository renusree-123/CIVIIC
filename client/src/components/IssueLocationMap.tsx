import { useMemo, useState } from 'react';
import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import type { IssueLocation } from '../types/issues';
import {
  buildOpenStreetMapUrl,
  isValidLatLng,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
} from '../utils/leafletSetup';

interface IssueLocationMapProps {
  location: IssueLocation;
  title: string;
}

export function IssueLocationMap({ location, title }: IssueLocationMapProps) {
  const [tileError, setTileError] = useState(false);

  const exactCoords = useMemo(() => {
    if (
      location.coordinates &&
      isValidLatLng(location.coordinates.lat, location.coordinates.lng)
    ) {
      return location.coordinates;
    }
    if (isValidLatLng(location.latitude, location.longitude)) {
      return {
        lat: location.latitude as number,
        lng: location.longitude as number,
      };
    }
    return null;
  }, [location.coordinates, location.latitude, location.longitude]);

  const approxCoords = useMemo(() => {
    if (
      location.approximateCoordinates &&
      isValidLatLng(
        location.approximateCoordinates.lat,
        location.approximateCoordinates.lng,
      )
    ) {
      return location.approximateCoordinates;
    }
    return null;
  }, [location.approximateCoordinates]);

  const displayCoords = exactCoords ?? approxCoords;
  const isApproximate = !exactCoords && Boolean(approxCoords);

  const osmUrl = displayCoords
    ? buildOpenStreetMapUrl(
        displayCoords.lat,
        displayCoords.lng,
        isApproximate ? 13 : 16,
      )
    : null;

  return (
    <div className="space-y-2.5">
      {!displayCoords ? (
        <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3.5 py-4 text-xs text-slate-500">
          Map coordinates are unavailable for this complaint.
        </p>
      ) : (
        <div className="space-y-1.5">
          {isApproximate && (
            <p className="text-xs font-medium text-slate-500">
              Showing approximate public area to protect reporter privacy.
            </p>
          )}
          {tileError && (
            <p
              role="status"
              className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
            >
              Map tiles could not be loaded. Use the OpenStreetMap link below.
            </p>
          )}
          <div
            aria-label={`Complaint location map for ${title}`}
            className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
          >
            <MapContainer
              center={[displayCoords.lat, displayCoords.lng]}
              zoom={isApproximate ? 13 : 15}
              dragging={false}
              scrollWheelZoom={false}
              className="h-56 w-full sm:h-64"
            >
              <TileLayer
                url={OSM_TILE_URL}
                attribution={OSM_ATTRIBUTION}
                eventHandlers={{
                  tileerror: () => setTileError(true),
                }}
              />
              <Marker position={[displayCoords.lat, displayCoords.lng]} />
            </MapContainer>
          </div>
        </div>
      )}

      {osmUrl && (
        <a
          href={osmUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center text-xs font-semibold text-sky-700 hover:text-sky-800 hover:underline"
        >
          Open in OpenStreetMap &rarr;
        </a>
      )}
    </div>
  );
}
