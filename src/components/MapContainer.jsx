import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useState } from 'react';
import { Navigation, Flag, User } from 'lucide-react';

// Fix for default marker icons in Leaflet + React
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconUrl: markerIcon,
    iconRetinaUrl: markerIcon2x,
    shadowUrl: markerShadow,
});

const createCustomIcon = (color, name) => {
    return L.divIcon({
        html: `
      <div class="custom-marker">
        <div class="marker-pin" style="background: ${color}"></div>
        <div class="marker-label">${name}</div>
      </div>
    `,
        className: '',
        iconSize: [30, 42],
        iconAnchor: [15, 42],
    });
};

const MapControl = ({ center }) => {
    const map = useMap();
    useEffect(() => {
        if (center) map.flyTo(center, 15);
    }, [center, map]);
    return null;
};

export default function AppMap({ participants, destination, startPoint, myId, myLoc, routes, selectedRouteIndex, onSelectRoute }) {
    const [activePath, setActivePath] = useState([]);

    useEffect(() => {
        if (routes && routes.length > 0) {
            setActivePath(routes[selectedRouteIndex || 0].geometry);
        } else if (startPoint && destination) {
            setActivePath([[startPoint.lat, startPoint.lng], [destination.lat, destination.lng]]);
        }
    }, [routes, selectedRouteIndex, startPoint, destination]);

    const mapCenter = myLoc ? [myLoc.lat, myLoc.lng] : (startPoint ? [startPoint.lat, startPoint.lng] : [12.9716, 77.5946]);

    return (
        <div style={{ height: '100%', width: '100%', position: 'relative' }}>
            <MapContainer
                center={mapCenter}
                zoom={13}
                zoomControl={false}
                scrollWheelZoom={true}
            >
                <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; OSM'
                />

                {/* Start Point Marker */}
                {startPoint && (
                    <Marker
                        position={[startPoint.lat, startPoint.lng]}
                        icon={L.icon({ iconUrl: 'https://cdn-icons-png.flaticon.com/512/1673/1673221.png', iconSize: [32, 32], iconAnchor: [16, 32] })}
                    >
                        <Popup>Starting Point</Popup>
                    </Marker>
                )}

                {/* Destination Marker */}
                {destination && (
                    <Marker
                        position={[destination.lat, destination.lng]}
                        icon={L.icon({ iconUrl: 'https://cdn-icons-png.flaticon.com/512/1483/1483155.png', iconSize: [32, 32], iconAnchor: [16, 32] })}
                    >
                        <Popup>Destination</Popup>
                    </Marker>
                )}

                {/* Participant Markers */}
                {Object.entries(participants).map(([id, user]) => {
                    if (user.lat === 0 && user.lng === 0) return null;
                    return (
                        <Marker
                            key={id}
                            position={[user.lat, user.lng]}
                            icon={createCustomIcon(id === myId ? '#6366f1' : '#f43f5e', user.name)}
                        />
                    );
                })}

                {/* Render Multiple Routes if in selection mode */}
                {routes && routes.map((r, idx) => (
                    <Polyline
                        key={idx}
                        positions={r.geometry}
                        color={idx === selectedRouteIndex ? "#6366f1" : "#94a3b8"}
                        weight={idx === selectedRouteIndex ? 6 : 4}
                        opacity={idx === selectedRouteIndex ? 1 : 0.4}
                        eventHandlers={{
                            click: () => onSelectRoute && onSelectRoute(idx)
                        }}
                    />
                ))}

                {!routes && activePath.length > 0 && (
                    <Polyline positions={activePath} color="#6366f1" weight={3} dashArray="10, 10" opacity={0.6} />
                )}

                <MapControl center={myLoc ? [myLoc.lat, myLoc.lng] : (startPoint ? [startPoint.lat, startPoint.lng] : null)} />
            </MapContainer>

            {/* Companion Status Overlay */}
            <div className="absolute top-4 right-4 z-[1100] flex flex-col gap-2">
                {Object.entries(participants).map(([id, user]) => {
                    // Simple distance calculation
                    const dist = destination ? Math.sqrt(Math.pow(user.lat - destination.lat, 2) + Math.pow(user.lng - destination.lng, 2)) : 0;
                    return (
                        <div key={id} className="glass-panel px-4 py-2 flex items-center gap-3 backdrop-blur-md">
                            <div className="w-2 h-2 rounded-full" style={{ background: id === myId ? '#6366f1' : '#f43f5e' }}></div>
                            <span className="text-sm font-medium">{user.name}</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
