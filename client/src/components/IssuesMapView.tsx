import L from 'leaflet';
import { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { useNavigate } from 'react-router-dom';
import { ISSUE_STATUS_OPTIONS, type IssueItem } from '../types/issues';
import { formatCategoryLabel } from '../utils/formatters';
import {
  isValidLatLng,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
} from '../utils/leafletSetup';

interface IssuesMapViewProps {
  issues: IssueItem[];
  detailBasePath: '/admin/issues' | '/staff/issues';
}

interface MappableIssue {
  issue: IssueItem;
  coords: { lat: number; lng: number };
}

function getSafeIssueCoordinates(
  issue: IssueItem,
): { lat: number; lng: number } | null {
  const { location } = issue;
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
}

function getStatusLabel(status: string): string {
  return (
    ISSUE_STATUS_OPTIONS.find((item) => item.value === status)?.label ?? status
  );
}

function FitBoundsController({ points }: { points: MappableIssue[] }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView([points[0].coords.lat, points[0].coords.lng], 14);
      return;
    }
    const bounds = L.latLngBounds(
      points.map((item) => [item.coords.lat, item.coords.lng] as [number, number]),
    );
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
  }, [map, points]);

  return null;
}

export function IssuesMapView({ issues, detailBasePath }: IssuesMapViewProps) {
  const navigate = useNavigate();
  const [tileError, setTileError] = useState(false);

  const mappableIssues = useMemo<MappableIssue[]>(() => {
    const result: MappableIssue[] = [];
    for (const issue of issues) {
      const coords = getSafeIssueCoordinates(issue);
      if (coords) {
        result.push({ issue, coords });
      }
    }
    return result;
  }, [issues]);

  if (mappableIssues.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="text-sm font-semibold text-slate-800">
          No complaint coordinates available to display on the map.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Try adjusting your filters or switch back to Table View.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>
          Showing{' '}
          <strong className="text-slate-900">{mappableIssues.length}</strong>{' '}
          mapped {mappableIssues.length === 1 ? 'complaint' : 'complaints'}
        </span>
        <span>Click any marker to inspect details</span>
      </div>

      {tileError && (
        <p
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
        >
          Map tiles could not be loaded. Markers remain interactive.
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        <MapContainer
          center={[mappableIssues[0].coords.lat, mappableIssues[0].coords.lng]}
          zoom={12}
          className="h-[26rem] w-full sm:h-[32rem]"
          aria-label="Complaints map view"
        >
          <TileLayer
            url={OSM_TILE_URL}
            attribution={OSM_ATTRIBUTION}
            eventHandlers={{
              tileerror: () => setTileError(true),
            }}
          />
          <FitBoundsController points={mappableIssues} />
          {mappableIssues.map(({ issue, coords }) => (
            <Marker key={issue.id} position={[coords.lat, coords.lng]}>
              <Popup>
                <div className="max-w-[240px] space-y-1.5">
                  <p className="text-sm font-bold text-slate-900">
                    {issue.title}
                  </p>
                  <p className="text-xs text-slate-600">
                    {formatCategoryLabel(issue.category)} &middot;{' '}
                    {getStatusLabel(issue.status)}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate(`${detailBasePath}/${issue.id}`)}
                    className="text-xs font-semibold text-blue-700 hover:underline"
                  >
                    View Details
                  </button>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
