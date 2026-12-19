import { useEffect, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, MapPin } from 'lucide-react';

const DEFAULT_CENTER = [12.9716, 77.5946]; // Bengaluru fallback center

function createPinIcon(color, borderColor = '#ffffff') {
  return L.divIcon({
    className: 'ahara-map-pin',
    html: `<span style="display:block;width:18px;height:18px;border-radius:50%;background:${color};border:3px solid ${borderColor};box-shadow:0 2px 6px rgba(0,0,0,0.35);"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

const donationIcon = createPinIcon('#2E7D32', '#FFFDF5');
const orgIcon = createPinIcon('#173F32', '#D6EBDD');
const userIcon = createPinIcon('#C87442', '#FFFDF5');

function MapRecenter({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center && Number.isFinite(center[0]) && Number.isFinite(center[1])) {
      map.setView(center, map.getZoom(), { animate: true });
    }
  }, [center, map]);
  return null;
}

function ManualLocationPicker({ enabled, onPick }) {
  useMapEvents({
    click(e) {
      if (enabled && onPick) {
        onPick({
          lat: Number(e.latlng.lat.toFixed(5)),
          lng: Number(e.latlng.lng.toFixed(5)),
        });
      }
    },
  });
  return null;
}

function DiscoveryMap({
  donations = [],
  organisations = [],
  manualLocation = null,
  onSelectLocation = null,
}) {
  const [userLocation, setUserLocation] = useState(manualLocation);
  const [locStatus, setLocStatus] = useState('');
  const [pickMode, setPickMode] = useState(false);

  const donationsWithCoords = donations.filter(
    (d) =>
      d.location &&
      Number.isFinite(Number(d.location.lat)) &&
      Number.isFinite(Number(d.location.lng))
  );

  const orgsWithCoords = organisations.filter(
    (o) =>
      o.organisationDetails?.location &&
      Number.isFinite(Number(o.organisationDetails.location.lat)) &&
      Number.isFinite(Number(o.organisationDetails.location.lng))
  );

  const activeCenter = userLocation
    ? [userLocation.lat, userLocation.lng]
    : donationsWithCoords.length > 0
      ? [
          Number(donationsWithCoords[0].location.lat),
          Number(donationsWithCoords[0].location.lng),
        ]
      : orgsWithCoords.length > 0
        ? [
            Number(orgsWithCoords[0].organisationDetails.location.lat),
            Number(orgsWithCoords[0].organisationDetails.location.lng),
          ]
        : DEFAULT_CENTER;

  const requestBrowserLocation = () => {
    if (!navigator.geolocation) {
      setLocStatus('Geolocation is not supported by your browser. Pick a point on the map instead.');
      setPickMode(true);
      return;
    }

    setLocStatus('Requesting location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        };
        setUserLocation(coords);
        setPickMode(false);
        setLocStatus('Centered map on your approximate location.');
        if (onSelectLocation) onSelectLocation(coords);
      },
      () => {
        setLocStatus('Location permission denied. Click "Pick Location on Map" to choose manually.');
        setPickMode(true);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  return (
    <div
      style={{
        backgroundColor: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-lg)',
        padding: '1rem',
        marginBottom: '1.5rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '0.85rem',
        }}
      >
        <div>
          <strong style={{ color: 'var(--color-forest)' }}>
            Location Discovery Map
          </strong>
          <p style={{ margin: 0, fontSize: '0.85rem' }}>
            Showing {donationsWithCoords.length} available donation(s) and{' '}
            {orgsWithCoords.length} verified organisation(s) with coordinates.
            Private street addresses are never shown on the map.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={requestBrowserLocation}
          >
            <Crosshair size={14} /> Use My Location
          </button>
          <button
            type="button"
            className={`btn btn-sm ${pickMode ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setPickMode((prev) => !prev)}
          >
            <MapPin size={14} /> {pickMode ? 'Click Map to Set' : 'Pick Location on Map'}
          </button>
        </div>
      </div>

      {locStatus && (
        <p style={{ fontSize: '0.84rem', margin: '0 0 0.75rem', color: 'var(--color-forest)' }}>
          {locStatus}
        </p>
      )}

      <div
        style={{
          width: '100%',
          height: '320px',
          borderRadius: 'var(--radius-md)',
          overflow: 'hidden',
          border: '1px solid var(--color-border)',
        }}
      >
        <MapContainer
          center={activeCenter}
          zoom={12}
          style={{ width: '100%', height: '100%' }}
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapRecenter center={activeCenter} />
          <ManualLocationPicker
            enabled={pickMode}
            onPick={(coords) => {
              setUserLocation(coords);
              setPickMode(false);
              setLocStatus(`Selected manual location (${coords.lat}, ${coords.lng}).`);
              if (onSelectLocation) onSelectLocation(coords);
            }}
          />

          {userLocation && (
            <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon}>
              <Popup>
                <strong>Your Selected Location</strong>
                <br />
                {userLocation.lat}, {userLocation.lng}
              </Popup>
            </Marker>
          )}

          {donationsWithCoords.map((item) => (
            <Marker
              key={`don-${item._id}`}
              position={[Number(item.location.lat), Number(item.location.lng)]}
              icon={donationIcon}
            >
              <Popup>
                <strong>{item.foodName}</strong> (FREE)
                <br />
                {item.quantity} • {item.dietaryType}
                <br />
                Area: {item.areaName}
              </Popup>
            </Marker>
          ))}

          {orgsWithCoords.map((org) => (
            <Marker
              key={`org-${org._id}`}
              position={[
                Number(org.organisationDetails.location.lat),
                Number(org.organisationDetails.location.lng),
              ]}
              icon={orgIcon}
            >
              <Popup>
                <strong>
                  {org.organisationDetails?.organisationName || org.name}
                </strong>
                <br />
                {org.organisationDetails?.organisationType || 'Verified Organisation'}
                {org.organisationDetails?.capacityPortions
                  ? ` • Capacity: ${org.organisationDetails.capacityPortions} portions`
                  : ''}
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}

export default DiscoveryMap;
