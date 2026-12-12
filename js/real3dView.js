/**
 * CityRover - Real 3D Buildings Street Fly-Through (MapLibre GL JS + OpenFreeMap OSM)
 * Renders actual extruded OpenStreetMap 3D buildings along the recommended route,
 * allowing users to cruise past buildings, pause & orbit 360° around structures,
 * and inspect any location in Google Street View.
 */

class Real3DBuildingsView {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.map = null;
        this.styleLoaded = false;
        this.hasLoadError = false;
        this.isActive = false;
        this.isDriving = false;
        this.driveSpeed = 1.0;
        this.driveProgress = 0;
        this.userYawOffset = 0;
        this.userPitch = 72;
        this.currentBearing = 0;
        this.currentStreetName = 'City Road';
        this.activeHotspot = null;
        this.activeRoute = null;
        this.activeOsrmData = null;
        this.trackPoints = [];
        this.totalMeters = 0;
        this.hotspotMarkers = [];
        this.carMarker = null;
        this.animationFrameId = null;
        this.lastTimestamp = null;
        this.keysPressed = new Set();
        this.weatherCondition = 'clear';

        this.setupKeyboardControls();
    }

    initMap(centerCoords = [3.1492, 101.7130]) {
        if (!this.container || typeof maplibregl === 'undefined') {
            this.hasLoadError = true;
            return false;
        }
        if (this.map) return true;

        try {
            this.map = new maplibregl.Map({
                container: this.container,
                style: 'https://tiles.openfreemap.org/styles/liberty',
                center: [centerCoords[1], centerCoords[0]], // [lng, lat]
                zoom: 17.6,
                pitch: this.userPitch,
                bearing: 0,
                maxPitch: 85,
                antialias: true
            });

            this.map.on('load', () => {
                this.styleLoaded = true;
                this.hasLoadError = false;
                this.ensure3DBuildingsLayer();
                this.syncRouteOverlay();
                this.syncHotspotsOverlay(this.pendingHotspots || []);
            });

            this.map.on('error', () => {
                if (!this.styleLoaded) {
                    this.hasLoadError = true;
                }
            });

            // Sync compass/bearing if user manually drags to inspect surrounding buildings
            this.map.on('rotate', () => {
                if (!this.isDriving && this.map) {
                    this.currentBearing = this.map.getBearing();
                    this.drawMinimap(this.currentBearing);
                }
            });

            return true;
        } catch (err) {
            console.warn('Real3DBuildingsView failed to initialize MapLibre:', err);
            this.hasLoadError = true;
            return false;
        }
    }

    /**
     * Ensure an extruded 3D buildings layer is visible even if style defaults differ
     */
    ensure3DBuildingsLayer() {
        if (!this.map || !this.styleLoaded) return;
        const layers = this.map.getStyle() && this.map.getStyle().layers ? this.map.getStyle().layers : [];
        const has3D = layers.some(layer => layer.type === 'fill-extrusion');
        if (has3D) return;

        // Fallback: add fill-extrusion layer if source 'openmaptiles' exists
        if (this.map.getSource('openmaptiles')) {
            try {
                this.map.addLayer({
                    id: 'cityrover-3d-buildings',
                    source: 'openmaptiles',
                    'source-layer': 'building',
                    type: 'fill-extrusion',
                    minzoom: 14.5,
                    paint: {
                        'fill-extrusion-color': '#334155',
                        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 12],
                        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
                        'fill-extrusion-opacity': 0.88
                    }
                });
            } catch (e) {
                console.warn('Could not append custom 3D building extrusion layer:', e);
            }
        }
    }

    haversineMeters(lat1, lon1, lat2, lon2) {
        const R = 6371000;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    computeBearing(lat1, lon1, lat2, lon2) {
        const phi1 = lat1 * Math.PI / 180;
        const phi2 = lat2 * Math.PI / 180;
        const dLambda = (lon2 - lon1) * Math.PI / 180;
        const y = Math.sin(dLambda) * Math.cos(phi2);
        const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
        const theta = Math.atan2(y, x);
        return ((theta * 180 / Math.PI) + 360) % 360;
    }

    /**
     * Build a distance-indexed geo track from OSRM curved geometry or topological route path
     */
    buildGeoTrack(route, osrmData = null) {
        const rawPoints = [];

        if (osrmData && Array.isArray(osrmData.geometryCoords) && osrmData.geometryCoords.length >= 2) {
            const steps = Array.isArray(osrmData.steps) ? osrmData.steps : [];
            osrmData.geometryCoords.forEach((coord, idx) => {
                if (!Array.isArray(coord) || coord.length < 2 || !Number.isFinite(coord[0]) || !Number.isFinite(coord[1])) return;
                let street = (route && route.path && route.path[0] && route.path[0].street) || 'City Road';
                if (steps.length > 0) {
                    const stepIdx = Math.min(steps.length - 1, Math.floor((idx / osrmData.geometryCoords.length) * steps.length));
                    if (steps[stepIdx] && steps[stepIdx].street) {
                        street = steps[stepIdx].street;
                    }
                }
                rawPoints.push({ lat: coord[0], lng: coord[1], street });
            });
        } else if (route && Array.isArray(route.path) && route.path.length > 0) {
            route.path.forEach((step, idx) => {
                if (!Array.isArray(step.coordsFrom) || !Array.isArray(step.coordsTo)) return;
                if (!Number.isFinite(step.coordsFrom[0]) || !Number.isFinite(step.coordsFrom[1])) return;
                if (!Number.isFinite(step.coordsTo[0]) || !Number.isFinite(step.coordsTo[1])) return;

                if (idx === 0) {
                    rawPoints.push({ lat: step.coordsFrom[0], lng: step.coordsFrom[1], street: step.street || 'City Road' });
                }
                rawPoints.push({ lat: step.coordsTo[0], lng: step.coordsTo[1], street: step.street || 'City Road' });
            });
        }

        if (rawPoints.length < 2) {
            return { points: [], totalMeters: 0 };
        }

        const track = [];
        let cumulative = 0;
        for (let i = 0; i < rawPoints.length; i++) {
            const curr = rawPoints[i];
            if (i > 0) {
                const prev = rawPoints[i - 1];
                const dist = this.haversineMeters(prev.lat, prev.lng, curr.lat, curr.lng);
                if (dist < 1) continue;
                cumulative += dist;
            }
            const next = rawPoints[Math.min(rawPoints.length - 1, i + 1)];
            const prevForBearing = i < rawPoints.length - 1 ? curr : rawPoints[i - 1];
            const bearing = this.computeBearing(prevForBearing.lat, prevForBearing.lng, next.lat, next.lng);

            track.push({
                lat: curr.lat,
                lng: curr.lng,
                street: curr.street,
                distMeters: cumulative,
                bearing
            });
        }

        if (track.length < 2) {
            return { points: [], totalMeters: 0 };
        }

        return {
            points: track,
            totalMeters: track[track.length - 1].distMeters
        };
    }

    /**
     * Interpolate exact geo coordinate, bearing, and street name at normalized progress [0, 1]
     */
    getStateAtProgress(progress) {
        if (!this.trackPoints || this.trackPoints.length < 2 || this.totalMeters <= 0) {
            return null;
        }
        const clamped = Math.max(0, Math.min(1, progress));
        const targetMeters = clamped * this.totalMeters;

        let idx = 0;
        while (idx < this.trackPoints.length - 2 && this.trackPoints[idx + 1].distMeters < targetMeters) {
            idx++;
        }

        const p0 = this.trackPoints[idx];
        const p1 = this.trackPoints[idx + 1];
        const span = Math.max(0.001, p1.distMeters - p0.distMeters);
        const t = Math.max(0, Math.min(1, (targetMeters - p0.distMeters) / span));

        // Smooth shortest-path angular interpolation
        let deltaBearing = ((p1.bearing - p0.bearing + 540) % 360) - 180;
        const bearing = (p0.bearing + deltaBearing * t + 360) % 360;

        return {
            lat: p0.lat + (p1.lat - p0.lat) * t,
            lng: p0.lng + (p1.lng - p0.lng) * t,
            bearing,
            street: p1.street || p0.street
        };
    }

    syncRouteOverlay() {
        if (!this.map || !this.styleLoaded || this.trackPoints.length < 2) return;

        const geojson = {
            type: 'Feature',
            geometry: {
                type: 'LineString',
                coordinates: this.trackPoints.map(pt => [pt.lng, pt.lat])
            }
        };

        const existingSource = this.map.getSource('cityrover-3d-route');
        if (existingSource) {
            existingSource.setData(geojson);
        } else {
            this.map.addSource('cityrover-3d-route', { type: 'geojson', data: geojson });
            this.map.addLayer({
                id: 'cityrover-3d-route-casing',
                type: 'line',
                source: 'cityrover-3d-route',
                layout: { 'line-join': 'round', 'line-cap': 'round' },
                paint: { 'line-color': '#38bdf8', 'line-width': 12, 'line-opacity': 0.38 }
            });
            this.map.addLayer({
                id: 'cityrover-3d-route-line',
                type: 'line',
                source: 'cityrover-3d-route',
                layout: { 'line-join': 'round', 'line-cap': 'round' },
                paint: { 'line-color': '#0284c7', 'line-width': 6, 'line-opacity': 0.95 }
            });
        }

        if (!this.carMarker) {
            const el = document.createElement('div');
            el.className = 'real3d-car-marker';
            el.textContent = '🚗';
            this.carMarker = new maplibregl.Marker({ element: el })
                .setLngLat([this.trackPoints[0].lng, this.trackPoints[0].lat])
                .addTo(this.map);
        } else {
            this.carMarker.setLngLat([this.trackPoints[0].lng, this.trackPoints[0].lat]);
        }
    }

    syncHotspotsOverlay(hotspots = []) {
        this.pendingHotspots = hotspots;
        if (!this.map || !this.styleLoaded) return;

        this.hotspotMarkers.forEach(m => m.remove());
        this.hotspotMarkers = [];

        const lang = window.i18n ? window.i18n.getLanguage() : 'en';
        hotspots.slice(0, 20).forEach(spot => {
            if (!spot || !Number.isFinite(spot.lat) || !Number.isFinite(spot.lng)) return;
            const isFood = spot.category === 'food' || spot.category === 'street_food' || spot.category === 'cafe';
            const el = document.createElement('div');
            el.className = `real3d-hotspot-pin ${isFood ? 'food' : 'attr'}`;
            el.textContent = isFood ? '🍜' : '🏛️';

            const spotName = (window.APP_DATA && APP_DATA.getHotspotField)
                ? APP_DATA.getHotspotField(spot, 'name', lang)
                : spot.name;
            const safeName = (window.APP_DATA && APP_DATA.escapeHtml) ? APP_DATA.escapeHtml(spotName) : spotName;

            const popup = new maplibregl.Popup({ offset: 18 }).setHTML(
                `<div style="color:#0f172a;font-weight:700;font-size:12px;">${safeName}</div>`
            );
            const marker = new maplibregl.Marker({ element: el })
                .setLngLat([spot.lng, spot.lat])
                .setPopup(popup)
                .addTo(this.map);
            this.hotspotMarkers.push(marker);
        });
    }

    startCruiseDrive(route, osrmData = null, hotspots = []) {
        this.activeHotspot = null;
        this.activeRoute = route;
        this.activeOsrmData = osrmData;
        const built = this.buildGeoTrack(route, osrmData);
        this.trackPoints = built.points;
        this.totalMeters = built.totalMeters;

        const startCoords = this.trackPoints.length > 0
            ? [this.trackPoints[0].lat, this.trackPoints[0].lng]
            : [3.1492, 101.7130];

        if (!this.initMap(startCoords)) {
            return false;
        }

        this.isActive = true;
        this.isDriving = true;
        this.driveProgress = 0;
        this.userYawOffset = 0;
        this.currentStreetName = this.trackPoints[0] ? this.trackPoints[0].street : 'City Road';

        this.map.resize();
        this.syncRouteOverlay();
        this.syncHotspotsOverlay(hotspots);

        const state = this.getStateAtProgress(0);
        if (state) {
            this.currentBearing = state.bearing;
            this.map.jumpTo({
                center: [state.lng, state.lat],
                zoom: 17.6,
                pitch: this.userPitch,
                bearing: state.bearing
            });
        }

        this.updateHUD();
        this.startLoop();
        return true;
    }

    pauseCruiseDrive() {
        this.isDriving = false;
        this.updateHUD();
    }

    resumeCruiseDrive() {
        if (!this.map) return;
        this.isDriving = true;
        this.lastTimestamp = null;
        this.updateHUD();
        this.startLoop();
    }

    stopCruiseDrive() {
        this.isDriving = false;
        this.isActive = false;
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }

    setDriveSpeed(multiplier) {
        this.driveSpeed = multiplier;
        this.updateHUD();
    }

    focusHotspot(hotspot) {
        if (!hotspot || !Number.isFinite(hotspot.lat) || !Number.isFinite(hotspot.lng)) return false;
        this.activeHotspot = hotspot;
        this.isDriving = false;
        const lang = window.i18n ? window.i18n.getLanguage() : 'en';
        this.currentStreetName = (window.APP_DATA && APP_DATA.getHotspotField)
            ? APP_DATA.getHotspotField(hotspot, 'name', lang)
            : hotspot.name;

        if (!this.initMap([hotspot.lat, hotspot.lng])) return false;
        this.isActive = true;
        this.map.resize();
        this.map.flyTo({
            center: [hotspot.lng, hotspot.lat],
            zoom: 18.0,
            pitch: 70,
            bearing: 25,
            duration: 900
        });
        this.syncHotspotsOverlay([hotspot]);
        this.updateHUD();
        return true;
    }

    setWeatherEffects(conditionId) {
        this.weatherCondition = conditionId;
        const tint = document.getElementById('real3d-weather-tint');
        if (!tint) return;
        tint.className = `real3d-weather-tint weather-${conditionId || 'clear'}`;
    }

    getActiveGeoCoords(cityId = 'kuala_lumpur') {
        if (this.activeHotspot && Number.isFinite(this.activeHotspot.lat) && Number.isFinite(this.activeHotspot.lng)) {
            return { lat: this.activeHotspot.lat, lng: this.activeHotspot.lng };
        }
        const state = this.getStateAtProgress(this.driveProgress);
        if (state) {
            return { lat: state.lat, lng: state.lng };
        }
        if (this.map) {
            const c = this.map.getCenter();
            return { lat: c.lat, lng: c.lng };
        }
        const city = window.APP_DATA && window.APP_DATA.cities[cityId];
        if (city && Array.isArray(city.coords)) {
            return { lat: city.coords[0], lng: city.coords[1] };
        }
        return { lat: 3.1492, lng: 101.7130 };
    }

    startLoop() {
        if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
        this.lastTimestamp = null;

        const tick = (timestamp) => {
            if (!this.isActive) return;

            const deltaSeconds = this.lastTimestamp === null
                ? 0
                : Math.min((timestamp - this.lastTimestamp) / 1000, 0.1);
            this.lastTimestamp = timestamp;

            if (this.keysPressed.has('a') || this.keysPressed.has('arrowleft')) {
                this.userYawOffset -= 80 * deltaSeconds;
            }
            if (this.keysPressed.has('d') || this.keysPressed.has('arrowright')) {
                this.userYawOffset += 80 * deltaSeconds;
            }

            if (this.isDriving && this.totalMeters > 0) {
                // Base cruise speed: ~22 m/s (~80 km/h effective fly-through pace) scaled by driveSpeed
                const stepMeters = 28 * this.driveSpeed * deltaSeconds;
                this.driveProgress = (this.driveProgress + stepMeters / this.totalMeters) % 1;

                const state = this.getStateAtProgress(this.driveProgress);
                if (state && this.map) {
                    const effectiveBearing = (state.bearing + this.userYawOffset + 360) % 360;
                    this.currentBearing = effectiveBearing;

                    this.map.jumpTo({
                        center: [state.lng, state.lat],
                        bearing: effectiveBearing,
                        pitch: this.userPitch,
                        zoom: 17.6
                    });

                    if (this.carMarker) {
                        this.carMarker.setLngLat([state.lng, state.lat]);
                    }

                    if (state.street !== this.currentStreetName) {
                        this.currentStreetName = state.street;
                        this.updateHUD();
                    } else {
                        this.drawMinimap(effectiveBearing);
                    }
                }
            } else if ((this.keysPressed.has('a') || this.keysPressed.has('arrowleft') || this.keysPressed.has('d') || this.keysPressed.has('arrowright')) && this.map) {
                // Allow keyboard 360° look around buildings while paused
                const nextBearing = (this.map.getBearing() + ((this.keysPressed.has('d') || this.keysPressed.has('arrowright')) ? 80 : -80) * deltaSeconds + 360) % 360;
                this.currentBearing = nextBearing;
                this.map.setBearing(nextBearing);
                this.drawMinimap(nextBearing);
            }

            this.animationFrameId = requestAnimationFrame(tick);
        };

        this.animationFrameId = requestAnimationFrame(tick);
    }

    setupKeyboardControls() {
        window.addEventListener('keydown', (e) => {
            if (!this.isActive) return;
            const modal = document.getElementById('streetview-modal');
            if (!modal || !modal.classList.contains('open')) return;
            const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
            if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

            this.keysPressed.add(e.key.toLowerCase());
            if (e.code === 'Space') {
                e.preventDefault();
                const playBtn = document.getElementById('btn-drive-play');
                if (playBtn) playBtn.click();
            } else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
                const next = Math.min(4.0, Math.round((this.driveSpeed + 0.5) * 10) / 10);
                this.setDriveSpeed(next);
            } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
                const next = Math.max(0.5, Math.round((this.driveSpeed - 0.5) * 10) / 10);
                this.setDriveSpeed(next);
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keysPressed.delete(e.key.toLowerCase());
        });
    }

    onWindowResize() {
        if (this.map) this.map.resize();
    }

    updateHUD() {
        if (!this.isActive) return;
        const hudStreet = document.getElementById('hud-street-name');
        const hudSpeed = document.getElementById('hud-current-speed');
        const hudStatus = document.getElementById('hud-cruise-status');
        const driveSpeedBtn = document.getElementById('btn-drive-speed');

        if (hudStreet) hudStreet.textContent = this.currentStreetName;
        if (hudSpeed) {
            const speed = this.isDriving ? Math.round(48 * this.driveSpeed) : 0;
            hudSpeed.textContent = window.i18n ? window.i18n.t('dyn.speed', { count: speed }) : `${speed} km/h`;
        }
        if (driveSpeedBtn) {
            driveSpeedBtn.textContent = window.i18n
                ? window.i18n.t('dyn.speed_mult', { speed: this.driveSpeed.toFixed(1) })
                : `${this.driveSpeed.toFixed(1)}x Speed`;
        }
        if (hudStatus) {
            hudStatus.textContent = window.i18n ? (
                this.isDriving ? window.i18n.t('hud.real3d_active') :
                (this.activeHotspot ? window.i18n.t('dyn.hotspot_mode') : window.i18n.t('hud.real3d_inspect'))
            ) : (this.isDriving ? 'Real 3D Buildings Drive' : 'Inspect Surrounding Buildings');
        }
        this.drawMinimap(this.currentBearing);
    }

    drawMinimap(bearingDeg = 0) {
        const canvas = document.getElementById('hud-minimap-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;

        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 25, 0, Math.PI * 2);
        ctx.arc(w / 2, h / 2, 45, 0, Math.PI * 2);
        ctx.stroke();

        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate((bearingDeg * Math.PI) / 180);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(7, 8);
        ctx.lineTo(-7, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#f87171';
        ctx.font = 'bold 9px monospace';
        ctx.fillText('N', w / 2 - 3, 14);
    }
}

window.Real3DBuildingsView = Real3DBuildingsView;
