import React, { useState, useEffect, useCallback } from 'react';
import AppMap from './components/MapContainer';
import LocationSearch from './components/LocationSearch';
import { fetchRoutes } from './routing';
import { socket, joinRoom, sendLocationUpdate, sendChatMessage } from './socket';
import { Users, Send, MapPin, Trophy, MessageSquare, X, Navigation } from 'lucide-react';

const DESTINATION = { lat: 12.9716, lng: 77.5946 }; // Example: Bangalore Central
const START_MOCK = { lat: 12.9279, lng: 77.6271 }; // Example: Koramangala

function App() {
  const [joined, setJoined] = useState(false);
  const [isCreating, setIsCreating] = useState(true);
  const [name, setName] = useState(localStorage.getItem('ride_name') || '');
  const [roomId, setRoomId] = useState(localStorage.getItem('ride_room') || 'ride-101');
  const [startLat, setStartLat] = useState('12.9279');
  const [startLng, setStartLng] = useState('77.6271');
  const [destLat, setDestLat] = useState('12.9716');
  const [destLng, setDestLng] = useState('77.5946');
  const [participants, setParticipants] = useState({});
  const [activeRoute, setActiveRoute] = useState({ start: { lat: 0, lng: 0 }, dest: { lat: 0, lng: 0 }, geometry: [] });
  const [availableRoutes, setAvailableRoutes] = useState([]);
  const [selectedRouteIdx, setSelectedRouteIdx] = useState(0);
  const [selectingRoute, setSelectingRoute] = useState(false);
  const [myLoc, setMyLoc] = useState(null);
  const [gpsError, setGpsError] = useState(null);
  const [messages, setMessages] = useState([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [newMsg, setNewMsg] = useState('');

  // Auto-rejoin on refresh
  useEffect(() => {
    const wasJoined = localStorage.getItem('ride_joined') === 'true';
    if (wasJoined && name && roomId) {
      // If we were joined, we re-join as an existing participant (join-only mode)
      joinRoom(roomId, name, null, null, null);
      setJoined(true);
    }
  }, []);

  // Handle Joining
  const handleSearchConfirm = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const start = { lat: parseFloat(startLat), lng: parseFloat(startLng) };
    const dest = { lat: parseFloat(destLat), lng: parseFloat(destLng) };

    // Fetch alternatives
    const routes = await fetchRoutes(start, dest);
    setAvailableRoutes(routes);
    setSelectingRoute(true);
  };

  const handleJoin = () => {
    let start, dest, geometry;

    if (isCreating) {
      const route = availableRoutes[selectedRouteIdx];
      start = { lat: parseFloat(startLat), lng: parseFloat(startLng) };
      dest = { lat: parseFloat(destLat), lng: parseFloat(destLng) };
      geometry = route.geometry;
      setActiveRoute({ start, dest, geometry });
      setMyLoc(start);
    } else {
      // For joiners, start/dest will be received from server in init-state
      start = null;
      dest = null;
      geometry = null;
    }

    joinRoom(roomId, name, start, dest, geometry);
    setJoined(true);
    setSelectingRoute(false);

    // Persist session
    localStorage.setItem('ride_name', name);
    localStorage.setItem('ride_room', roomId);
    localStorage.setItem('ride_joined', 'true');
  };

  const handleLeave = () => {
    localStorage.removeItem('ride_joined');
    // Optional: socket.disconnect() or just reload
    window.location.reload();
  };

  // Socket Listeners
  useEffect(() => {
    socket.on('init-state', (state) => {
      setParticipants(state.users);
      if (state.startPoint && state.destination) {
        setActiveRoute({
          start: state.startPoint,
          dest: state.destination,
          geometry: state.geometry || []
        });
        // Important: center map on start point for joiners if no GPS yet
        if (!myLoc) setMyLoc(state.startPoint);
      }
    });

    socket.on('user-joined', ({ id, name }) => {
      setParticipants(prev => ({ ...prev, [id]: { name, lat: 0, lng: 0 } }));
    });

    socket.on('v', (data) => {
      const [id, lat, lng] = data;
      setParticipants(prev => ({
        ...prev,
        [id]: { ...prev[id], lat, lng }
      }));
    });

    socket.on('new-msg', (msg) => {
      setMessages(prev => [...prev, msg]);
    });

    socket.on('user-left', (id) => {
      setParticipants(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    });

    return () => {
      socket.off('init-state');
      socket.off('user-joined');
      socket.off('v');
      socket.off('new-msg');
      socket.off('user-left');
    };
  }, []);

  // Live Geolocation Tracking
  useEffect(() => {
    if (!joined) return;

    if (!navigator.geolocation) {
      setGpsError("Geolocation is not supported by your browser");
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const next = { lat: latitude, lng: longitude };

        setMyLoc(next);
        // Throttled update to server (done via socket.js logic or here)
        sendLocationUpdate(latitude, longitude);
      },
      (error) => {
        setGpsError(error.message);
        console.error("GPS Error:", error);
      },
      {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 0
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [joined]);

  const handleSendChat = (e) => {
    e.preventDefault();
    if (newMsg.trim()) {
      sendChatMessage(newMsg);
      setNewMsg('');
    }
  };

  if (selectingRoute) {
    return (
      <div className="h-full w-full relative flex flex-col">
        <div className="flex-1">
          <AppMap
            participants={{}}
            destination={{ lat: parseFloat(destLat), lng: parseFloat(destLng) }}
            startPoint={{ lat: parseFloat(startLat), lng: parseFloat(startLng) }}
            routes={availableRoutes}
            selectedRouteIndex={selectedRouteIdx}
            onSelectRoute={(idx) => setSelectedRouteIdx(idx)}
          />
        </div>
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[90%] max-w-md z-[2000] animate-slide-up">
          <div className="glass-panel p-6 flex flex-col gap-4">
            <h3 className="font-bold flex items-center gap-2">Select Your Path</h3>
            <div className="flex flex-col gap-2">
              {availableRoutes.map((r, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedRouteIdx(idx)}
                  className={`btn text-left justify-start gap-4 ${selectedRouteIdx === idx ? 'btn-primary' : 'bg-white/5 border border-white/10'}`}
                >
                  <div className={`p-2 rounded-lg ${selectedRouteIdx === idx ? 'bg-white/20' : 'bg-primary/20'}`}>
                    <Navigation size={16} />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-bold">Option {idx + 1}</span>
                    <span className="text-[10px] opacity-70">{(r.distance / 1000).toFixed(1)} km • {Math.round(r.duration / 60)} mins</span>
                  </div>
                </button>
              ))}
            </div>
            <button onClick={handleJoin} className="btn btn-primary w-full py-4 mt-2">Confirm and Ride</button>
            <button onClick={() => setSelectingRoute(false)} className="text-xs text-text-muted hover:text-white">Back to Setup</button>
          </div>
        </div>
      </div>
    );
  }

  if (!joined) {
    return (
      <div className="flex items-center justify-center h-full bg-slate-950 p-6">
        <div className="glass-panel w-full max-w-md p-8 flex flex-col gap-6 animate-slide-up">
          <div className="flex flex-col items-center gap-2">
            <div className="p-4 bg-primary/20 rounded-full">
              <MapPin className="text-primary w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold">Group Ride Tracker</h1>
            <p className="text-text-muted text-center text-sm">Track your companions and coordinate your journey together.</p>
          </div>

          <div className="flex bg-slate-900 rounded-xl p-1">
            <button
              onClick={() => setIsCreating(true)}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${isCreating ? 'bg-primary shadow-lg' : 'opacity-50'}`}
            >
              Start New Ride
            </button>
            <button
              onClick={() => setIsCreating(false)}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${!isCreating ? 'bg-primary shadow-lg' : 'opacity-50'}`}
            >
              Join Existing
            </button>
          </div>

          <form onSubmit={isCreating ? handleSearchConfirm : (e) => { e.preventDefault(); handleJoin(); }} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-text-muted">Temporary Name</label>
              <input
                className="input"
                placeholder="Ex: GhostRider"
                value={name}
                onChange={e => setName(e.target.value)}
                required
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-text-muted">Room Code</label>
              <input
                className="input"
                value={roomId}
                onChange={e => setRoomId(e.target.value)}
                required
              />
            </div>

            {isCreating && (
              <>
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-semibold uppercase tracking-wider text-text-muted">Starting Point</label>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.geolocation.getCurrentPosition((pos) => {
                          setStartLat(pos.coords.latitude.toFixed(6));
                          setStartLng(pos.coords.longitude.toFixed(6));
                        });
                      }}
                      className="text-[10px] text-primary flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <MapPin size={10} /> Use Current Location
                    </button>
                  </div>
                  <LocationSearch
                    placeholder="Search starting location..."
                    onSelect={(loc) => {
                      setStartLat(loc.lat.toString());
                      setStartLng(loc.lng.toString());
                    }}
                  />
                  <div className="flex gap-2 text-[10px] text-text-muted px-1">
                    <span>Lat: {startLat}</span>
                    <span>Lng: {startLng}</span>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-text-muted">Destination</label>
                  <LocationSearch
                    placeholder="Search destination..."
                    onSelect={(loc) => {
                      setDestLat(loc.lat.toString());
                      setDestLng(loc.lng.toString());
                    }}
                  />
                  <div className="flex gap-2 text-[10px] text-text-muted px-1">
                    <span>Lat: {destLat}</span>
                    <span>Lng: {destLng}</span>
                  </div>
                </div>
              </>
            )}

            <button className="btn btn-primary mt-4 py-4 w-full">
              {isCreating ? 'Setup Route' : 'Join the Ride'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full relative flex flex-col">
      {/* Map Background */}
      <AppMap
        participants={participants}
        destination={activeRoute.dest}
        startPoint={activeRoute.start}
        myId={socket.id}
        myLoc={myLoc}
      />

      <div className="absolute top-4 left-4 z-[1100] flex gap-2">
        <div className="glass-panel p-3 flex items-center gap-3">
          <Users className="text-primary w-5 h-5" />
          <span className="font-bold whitespace-nowrap">Group Ride In Progress</span>
        </div>
        <button
          onClick={handleLeave}
          className="glass-panel p-3 flex items-center gap-2 hover:bg-red-500/20 text-red-500 border-red-500/30 transition-colors"
          title="Leave Ride"
        >
          <X className="w-5 h-5" />
          <span className="text-xs font-bold">Leave</span>
        </button>
      </div>

      <button
        onClick={() => setChatOpen(!chatOpen)}
        className="absolute bottom-10 right-6 z-[1200] btn btn-primary rounded-full w-14 h-14 p-0 shadow-2xl"
      >
        <MessageSquare />
      </button>

      {/* Chat Sidebar/Overlay */}
      {chatOpen && (
        <div className="absolute inset-x-4 bottom-28 z-[1200] glass-panel p-4 h-96 flex flex-col animate-slide-up">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold flex items-center gap-2"><MessageSquare size={18} /> Group Chat</h3>
            <button onClick={() => setChatOpen(false)}><X size={20} /></button>
          </div>
          <div className="flex-1 overflow-y-auto flex flex-col gap-2 mb-4 scroll-smooth">
            {messages.map((m, i) => (
              <div key={i} className={`flex flex-col ${m.name === name ? 'items-end' : 'items-start'}`}>
                <span className="text-[10px] text-text-muted mb-0.5">{m.name}</span>
                <div className={`chat-bubble max-w-[80%] ${m.name === name ? 'bg-primary/20 border-primary/30' : ''}`}>
                  {m.text}
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={handleSendChat} className="flex gap-2">
            <input
              className="input text-sm"
              placeholder="Type message..."
              value={newMsg}
              onChange={e => setNewMsg(e.target.value)}
            />
            <button className="btn btn-primary p-3"><Send size={18} /></button>
          </form>
        </div>
      )}

      {/* Mobile Location Status */}
      <div className="absolute bottom-6 left-6 z-[1100] glass-panel px-4 py-2 text-xs flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${gpsError ? 'bg-red-500' : 'bg-green-500 animate-pulse'}`}></div>
        {gpsError ? `GPS Error: ${gpsError}` : 'Live GPS active'}
      </div>
    </div>
  );
}

export default App;
