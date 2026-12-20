import { useEffect, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Loader2, MapPin, Trash2 } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

const DEFAULT_VIEW_CENTER = [20.5937, 78.9629];
const DEFAULT_VIEW_ZOOM = 5;
const PINNED_ZOOM = 14;

const pickerPinIcon = L.divIcon({
  className: 'ahara-map-pin',
  html: '<span style="display:block;width:20px;height:20px;border-radius:50%;background:#2E7D32;border:3px solid #FFFDF5;box-shadow:0 2px 8px rgba(0,0,0,0.38);"></span>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function MapViewportSync({ hasCoords, coords }) {
  const map = useMap();
  useEffect(() => {
    if (hasCoords && Number.isFinite(coords[0]) && Number.isFinite(coords[1])) {
      map.setView(coords, Math.max(map.getZoom(), PINNED_ZOOM), { animate: true });
    }
  }, [hasCoords, coords, map]);
  return null;
}

function MapClickHandler({ onPick }) {
  useMapEvents({
    click(e) {
      onPick({
        lat: Number(e.latlng.lat.toFixed(5)),
        lng: Number(e.latlng.lng.toFixed(5)),
      });
    },
  });
  return null;
}

function parseCoord(val) {
  if (val === '' || val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function LocationPickerMap({
  lat,
  lng,
  onChangeCoords,
  title = 'Map Location (Optional)',
  hint = 'Click "Use My Current Location" or click/drag the pin on the map to set coordinates.',
  confirmBeforeOverwrite = false,
  hasSavedLocation = false,
}) {
  const toast = useToast();
  const [locating, setLocating] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusTone, setStatusTone] = useState('info');
  const [pendingOverwriteConfirm, setPendingOverwriteConfirm] = useState(false);

  const parsedLat = parseCoord(lat);
  const parsedLng = parseCoord(lng);
  const hasCoords =
    parsedLat !== null &&
    parsedLng !== null &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;

  const applyCoords = (coords) => {
    onChangeCoords({
      lat: String(coords.lat),
      lng: String(coords.lng),
    });
  };

  const fetchBrowserLocation = () => {
    if (!navigator.geolocation) {
      const msg =
        'Geolocation is not supported by your browser. Click on the map or enter coordinates manually.';
      setStatusTone('warning');
      setStatusMessage(msg);
      toast.warning(msg);
      return;
    }

    setLocating(true);
    setPendingOverwriteConfirm(false);
    setStatusTone('info');
    setStatusMessage('Retrieving your GPS coordinates...');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        };
        applyCoords(coords);
        setLocating(false);
        const msg = 'Location retrieved. Drag the pin or click the map if you need to adjust it.';
        setStatusTone('success');
        setStatusMessage(msg);
        toast.success('Current location retrieved.');
      },
      (err) => {
        setLocating(false);
        let msg =
          'Unable to retrieve your current location. Click on the map or enter coordinates manually.';
        if (err && err.code === 1) {
          msg =
            'Location permission was denied. Click on the map below or enter coordinates manually.';
        } else if (err && err.code === 2) {
          msg =
            'Device location is currently unavailable. Click on the map below or enter coordinates manually.';
        } else if (err && err.code === 3) {
          msg =
            'Location request timed out. Please try again or pick a location manually on the map.';
        }
        setStatusTone('warning');
        setStatusMessage(msg);
        toast.warning(msg);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleUseCurrentLocation = () => {
    if (confirmBeforeOverwrite && hasSavedLocation && hasCoords && !pendingOverwriteConfirm) {
      setPendingOverwriteConfirm(true);
      setStatusTone('warning');
      setStatusMessage(
        'You already have a saved location. Confirm below before replacing it with your current GPS coordinates.'
      );
      return;
    }
    fetchBrowserLocation();
  };

  const handleClear = () => {
    setPendingOverwriteConfirm(false);
    setStatusMessage('');
    onChangeCoords({ lat: '', lng: '' });
  };

  return (
    <div
      style={{
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        padding: '0.9rem',
        backgroundColor: 'var(--color-bg)',
        marginBottom: '1rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.6rem',
          marginBottom: '0.65rem',
        }}
      >
        <div>
          <strong style={{ fontSize: '0.92rem', color: 'var(--color-forest)', display: 'block' }}>
            <MapPin size={14} style={{ verticalAlign: '-2px', marginRight: '0.3rem' }} />
            {title}
          </strong>
          <span className="form-hint" style={{ display: 'block', marginTop: '0.15rem' }}>
            {hint}
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleUseCurrentLocation}
            disabled={locating}
          >
            {locating ? (
              <>
                <Loader2 size={14} className="spin-icon" /> Retrieving Location...
              </>
            ) : (
              <>
                <Crosshair size={14} /> Use My Current Location
              </>
            )}
          </button>

          {hasCoords && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleClear}
              disabled={locating}
            >
              <Trash2 size={14} /> Clear Pin
            </button>
          )}
        </div>
      </div>

      {pendingOverwriteConfirm && (
        <div
          className="alert alert-warning"
          role="alert"
          style={{
            marginBottom: '0.65rem',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.6rem',
          }}
        >
          <span style={{ fontSize: '0.86rem' }}>
            Replace your existing saved location with your current GPS coordinates?
          </span>
          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={fetchBrowserLocation}
            >
              Replace Saved Location
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setPendingOverwriteConfirm(false);
                setStatusMessage('');
              }}
            >
              Keep Existing
            </button>
          </div>
        </div>
      )}

      {statusMessage && !pendingOverwriteConfirm && (
        <p
          role="status"
          style={{
            margin: '0 0 0.65rem',
            fontSize: '0.84rem',
            fontWeight: 500,
            color:
              statusTone === 'warning'
                ? '#9a3412'
                : statusTone === 'success'
                  ? '#2e7d32'
                  : 'var(--color-forest)',
          }}
        >
          {statusMessage}
        </p>
      )}

      <div
        style={{
          height: '240px',
          width: '100%',
          borderRadius: 'var(--radius-md)',
          overflow: 'hidden',
          border: '1px solid var(--color-border)',
        }}
      >
        <MapContainer
          center={hasCoords ? [parsedLat, parsedLng] : DEFAULT_VIEW_CENTER}
          zoom={hasCoords ? PINNED_ZOOM : DEFAULT_VIEW_ZOOM}
          style={{ height: '100%', width: '100%' }}
          scrollWheelZoom={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapViewportSync
            hasCoords={hasCoords}
            coords={hasCoords ? [parsedLat, parsedLng] : DEFAULT_VIEW_CENTER}
          />
          <MapClickHandler
            onPick={(coords) => {
              applyCoords(coords);
              setPendingOverwriteConfirm(false);
              setStatusTone('info');
              setStatusMessage(
                `Selected ${coords.lat}, ${coords.lng}. Drag the pin or click elsewhere to adjust.`
              );
            }}
          />
          {hasCoords && (
            <Marker
              position={[parsedLat, parsedLng]}
              icon={pickerPinIcon}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  const pos = e.target.getLatLng();
                  const coords = {
                    lat: Number(pos.lat.toFixed(5)),
                    lng: Number(pos.lng.toFixed(5)),
                  };
                  applyCoords(coords);
                  setStatusTone('info');
                  setStatusMessage(`Adjusted pin to ${coords.lat}, ${coords.lng}.`);
                },
              }}
            >
              <Popup>
                <strong>Selected Location</strong>
                <br />
                {parsedLat}, {parsedLng}
              </Popup>
            </Marker>
          )}
        </MapContainer>
      </div>
    </div>
  );
}

export default LocationPickerMap;
