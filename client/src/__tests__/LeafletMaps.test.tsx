import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IssueLocationMap } from '../components/IssueLocationMap';
import { IssuesMapView } from '../components/IssuesMapView';
import { LocationPickerMap } from '../components/LocationPickerMap';
import * as geocodingService from '../services/geocoding';
import type { IssueItem } from '../types/issues';
import { OSM_ATTRIBUTION, OSM_TILE_URL } from '../utils/leafletSetup';

const mapMocks = vi.hoisted(() => ({
  fitBounds: vi.fn(),
  setView: vi.fn(),
  clickHandler: null as null | ((e: { latlng: { lat: number; lng: number } }) => void),
}));

vi.mock('react-leaflet', () => {
  const MapContainer = ({
    center,
    zoom,
    children,
    'aria-label': ariaLabel,
  }: {
    center: [number, number];
    zoom: number;
    children: ReactNode;
    'aria-label'?: string;
  }) => (
    <div
      data-testid="leaflet-map"
      aria-label={ariaLabel}
      data-center={`${center[0]},${center[1]}`}
      data-zoom={zoom}
      onClick={() => {
        mapMocks.clickHandler?.({ latlng: { lat: 12.975, lng: 77.605 } });
      }}
    >
      {children}
    </div>
  );

  const TileLayer = ({
    url,
    attribution,
  }: {
    url: string;
    attribution: string;
  }) => (
    <div
      data-testid="osm-tile-layer"
      data-url={url}
      data-attribution={attribution}
    />
  );

  const Marker = ({
    position,
    draggable,
    eventHandlers,
    children,
  }: {
    position: [number, number];
    draggable?: boolean;
    eventHandlers?: { dragend?: () => void };
    children?: ReactNode;
  }) => (
    <div
      data-testid="leaflet-marker"
      data-lat={position[0]}
      data-lng={position[1]}
      data-draggable={draggable ? 'true' : 'false'}
      onMouseUp={() => eventHandlers?.dragend?.()}
    >
      {children}
    </div>
  );

  const Popup = ({ children }: { children: ReactNode }) => (
    <div data-testid="leaflet-popup">{children}</div>
  );

  const useMap = () => ({
    fitBounds: mapMocks.fitBounds,
    setView: mapMocks.setView,
    getZoom: () => 14,
  });

  const useMapEvents = (handlers: {
    click?: (e: { latlng: { lat: number; lng: number } }) => void;
  }) => {
    mapMocks.clickHandler = handlers.click ?? null;
    return null;
  };

  return {
    MapContainer,
    TileLayer,
    Marker,
    Popup,
    useMap,
    useMapEvents,
  };
});

function makeIssue(overrides: Partial<IssueItem> = {}): IssueItem {
  return {
    id: 'issue-1',
    title: 'Broken street lamp',
    description: 'Light pole is dark at night.',
    category: 'electricity',
    status: 'open',
    priority: 'medium',
    voteCount: 3,
    images: [],
    location: {
      address: '100 Main St',
      ward: 'Ward 4',
      latitude: 12.9716,
      longitude: 77.5946,
      coordinates: { lat: 12.9716, lng: 77.5946 },
      googleMapsUrl: null,
    },
    creator: { name: 'Citizen One' },
    department: null,
    assignee: null,
    createdAt: '2026-04-10T10:00:00.000Z',
    updatedAt: '2026-04-10T10:00:00.000Z',
    ...overrides,
  };
}

describe('Leaflet + OpenStreetMap Integration Components', () => {
  beforeEach(() => {
    mapMocks.fitBounds.mockClear();
    mapMocks.setView.mockClear();
    mapMocks.clickHandler = null;
    geocodingService.resetClientGeocodingStateForTesting();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('IssueLocationMap', () => {
    it('renders exact coordinates and OpenStreetMap link for authorized responses', () => {
      render(
        <IssueLocationMap
          title="Street lamp"
          location={{
            ward: 'Ward 4',
            coordinates: { lat: 12.9716, lng: 77.5946 },
            googleMapsUrl: null,
          }}
        />,
      );

      const tileLayer = screen.getByTestId('osm-tile-layer');
      expect(tileLayer).toHaveAttribute('data-url', OSM_TILE_URL);
      expect(tileLayer).toHaveAttribute('data-attribution', OSM_ATTRIBUTION);

      const marker = screen.getByTestId('leaflet-marker');
      expect(marker).toHaveAttribute('data-lat', '12.9716');
      expect(marker).toHaveAttribute('data-lng', '77.5946');
      expect(
        screen.queryByText(/approximate public area/i),
      ).not.toBeInTheDocument();

      const link = screen.getByRole('link', { name: /Open in OpenStreetMap/i });
      expect(link).toHaveAttribute(
        'href',
        'https://www.openstreetmap.org/?mlat=12.9716&mlon=77.5946#map=16/12.9716/77.5946',
      );
    });

    it('renders approximate coordinates with privacy notice when exact coordinates are omitted', () => {
      render(
        <IssueLocationMap
          title="Water leak"
          location={{
            ward: 'Ward 7',
            approximateCoordinates: { lat: 12.97, lng: 77.59 },
            googleMapsUrl: null,
          }}
        />,
      );

      expect(
        screen.getByText(/Showing approximate public area/i),
      ).toBeInTheDocument();
      const marker = screen.getByTestId('leaflet-marker');
      expect(marker).toHaveAttribute('data-lat', '12.97');
      expect(marker).toHaveAttribute('data-lng', '77.59');
    });

    it('handles missing or invalid coordinates safely', () => {
      const { rerender } = render(
        <IssueLocationMap
          title="No coords"
          location={{ ward: 'Ward 1', googleMapsUrl: null }}
        />,
      );

      expect(
        screen.getByText(/Map coordinates are unavailable/i),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('link', { name: /Open in OpenStreetMap/i }),
      ).not.toBeInTheDocument();

      rerender(
        <IssueLocationMap
          title="Invalid coords"
          location={{
            ward: 'Ward 1',
            latitude: 145,
            longitude: 300,
            googleMapsUrl: null,
          }}
        />,
      );
      expect(
        screen.getByText(/Map coordinates are unavailable/i),
      ).toBeInTheDocument();
    });
  });

  describe('LocationPickerMap', () => {
    it('supports map click reverse geocoding, explicit search selection, and draggable markers', async () => {
      const onLocationSelect = vi.fn();
      vi.spyOn(geocodingService, 'reverseGeocodeRequest').mockResolvedValue({
        latitude: 12.975,
        longitude: 77.605,
        address: '42 Residency Rd, Bengaluru',
        ward: 'Shanthala Nagar',
      });
      const searchSpy = vi
        .spyOn(geocodingService, 'searchLocationsRequest')
        .mockResolvedValue([
          {
            latitude: 12.9352,
            longitude: 77.6245,
            address: 'Koramangala 4th Block, Bengaluru',
            ward: 'Koramangala',
          },
        ]);

      render(
        <LocationPickerMap
          latitude=""
          longitude=""
          onLocationSelect={onLocationSelect}
        />,
      );

      expect(screen.getByTestId('osm-tile-layer')).toHaveAttribute(
        'data-url',
        OSM_TILE_URL,
      );

      // Map click -> reverse geocoding
      fireEvent.click(screen.getByTestId('leaflet-map'));
      await waitFor(() => {
        expect(onLocationSelect).toHaveBeenCalledWith({
          latitude: '12.975000',
          longitude: '77.605000',
          address: '42 Residency Rd, Bengaluru',
          ward: 'Shanthala Nagar',
        });
      });

      // Typing into search must NOT trigger autocomplete requests
      const searchInput = screen.getByLabelText(/Search location/i);
      fireEvent.change(searchInput, { target: { value: 'Koramangala' } });
      expect(searchSpy).not.toHaveBeenCalled();

      // Explicit Search button triggers Nominatim search and displays selectable results
      fireEvent.click(screen.getByRole('button', { name: 'Search' }));
      await waitFor(() => {
        expect(
          screen.getByText('Koramangala 4th Block, Bengaluru'),
        ).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('Koramangala 4th Block, Bengaluru'));
      expect(onLocationSelect).toHaveBeenCalledWith({
        latitude: '12.935200',
        longitude: '77.624500',
        address: 'Koramangala 4th Block, Bengaluru',
        ward: 'Koramangala',
      });
    });

    it('handles geolocation permission granted, permission denied, and geocoding failure fallback', async () => {
      const onLocationSelect = vi.fn();
      vi.spyOn(geocodingService, 'reverseGeocodeRequest').mockRejectedValue(
        new Error('Nominatim unavailable'),
      );

      const getCurrentPosition = vi
        .fn()
        .mockImplementationOnce((success: PositionCallback) => {
          success({
            coords: { latitude: 12.99, longitude: 77.61 } as GeolocationCoordinates,
            timestamp: Date.now(),
          } as GeolocationPosition);
        })
        .mockImplementationOnce(
          (_success: PositionCallback, error: PositionErrorCallback) => {
            error({
              code: 1,
              PERMISSION_DENIED: 1,
              POSITION_UNAVAILABLE: 2,
              TIMEOUT: 3,
              message: 'User denied Geolocation',
            });
          },
        );

      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: { getCurrentPosition },
      });

      render(
        <LocationPickerMap
          latitude=""
          longitude=""
          onLocationSelect={onLocationSelect}
        />,
      );

      // Granted -> emits coordinates even if reverse geocoding fails, and shows manual fallback message
      fireEvent.click(
        screen.getByRole('button', { name: /Use My Current Location/i }),
      );
      await waitFor(() => {
        expect(onLocationSelect).toHaveBeenCalledWith({
          latitude: '12.990000',
          longitude: '77.610000',
        });
      });
      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          /enter the address manually/i,
        );
      });

      // Denied -> shows permission error
      fireEvent.click(
        screen.getByRole('button', { name: /Use My Current Location/i }),
      );
      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          /permission was denied/i,
        );
      });
    });
  });

  describe('IssuesMapView', () => {
    it('renders multiple valid markers, excludes invalid coordinates, uses approximate coords, and navigates for Admin & Staff', () => {
      const issues: IssueItem[] = [
        makeIssue({ id: 'issue-1', title: 'Pothole on 1st' }),
        makeIssue({
          id: 'issue-2',
          title: 'Public area complaint',
          location: {
            ward: 'Ward 9',
            approximateCoordinates: { lat: 12.98, lng: 77.6 },
            googleMapsUrl: null,
          },
        }),
        makeIssue({
          id: 'issue-invalid',
          title: 'Invalid coordinates issue',
          location: {
            ward: 'Ward X',
            latitude: 999,
            longitude: 999,
            googleMapsUrl: null,
          },
        }),
      ];

      render(
        <MemoryRouter initialEntries={['/admin/issues']}>
          <Routes>
            <Route
              path="/admin/issues"
              element={
                <IssuesMapView issues={issues} detailBasePath="/admin/issues" />
              }
            />
            <Route
              path="/admin/issues/:id"
              element={<div>Admin Issue Detail Target</div>}
            />
          </Routes>
        </MemoryRouter>,
      );

      const markers = screen.getAllByTestId('leaflet-marker');
      expect(markers).toHaveLength(2);
      expect(markers[1]).toHaveAttribute('data-lat', '12.98');
      expect(markers[1]).toHaveAttribute('data-lng', '77.6');
      expect(mapMocks.fitBounds).toHaveBeenCalledTimes(1);

      expect(screen.getByText('Pothole on 1st')).toBeInTheDocument();
      const viewButtons = screen.getAllByRole('button', {
        name: 'View Details',
      });
      fireEvent.click(viewButtons[0]);
      expect(screen.getByText('Admin Issue Detail Target')).toBeInTheDocument();

      // Staff navigation
      render(
        <MemoryRouter initialEntries={['/staff/issues']}>
          <Routes>
            <Route
              path="/staff/issues"
              element={
                <IssuesMapView issues={[issues[0]]} detailBasePath="/staff/issues" />
              }
            />
            <Route
              path="/staff/issues/:id"
              element={<div>Staff Issue Detail Target</div>}
            />
          </Routes>
        </MemoryRouter>,
      );
      fireEvent.click(screen.getByRole('button', { name: 'View Details' }));
      expect(screen.getByText('Staff Issue Detail Target')).toBeInTheDocument();
    });

    it('renders empty state when no issues have valid coordinates', () => {
      render(
        <MemoryRouter>
          <IssuesMapView
            issues={[
              makeIssue({
                location: { ward: 'Ward 2', googleMapsUrl: null },
              }),
            ]}
            detailBasePath="/admin/issues"
          />
        </MemoryRouter>,
      );

      expect(
        screen.getByText(/No complaint coordinates available/i),
      ).toBeInTheDocument();
    });
  });
});
