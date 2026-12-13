/**
 * CityRover - Leaflet map controller
 * Renders simulated traffic, routes, incidents, and discovery markers.
 */

class MapController {
    constructor(mapElementId) {
        this.elementId = mapElementId;
        this.map = null;
        this.currentCityId = 'kuala_lumpur';
        this.trafficLayerGroup = null;
        this.routeLayerGroup = null;
        this.hotspotLayerGroup = null;
        this.incidentLayerGroup = null;
        this.vehicleMarker = null;
        this.animationTimer = null;
        this.activePopup = null;
        this.followVehicleEnabled = false;
        this.deviceLocationTracking = false;
        this.deviceLocationMarker = null;
        this.deviceLocationAccuracyCircle = null;
        this.hasDeviceLocationFix = false;
        this.init();
    }

    init() {
        this.tileStatus = document.getElementById('map-tile-status');
        this.followVehicleButton = document.getElementById('btn-follow-vehicle');
        if (this.followVehicleButton) {
            this.followVehicleButton.addEventListener('click', () => this.toggleVehicleTracking());
            this.updateVehicleTrackingControl();
        }
        if (!window.L) {
            this.setStatus(window.i18n.t('map.library_error'));
            return;
        }

        const city = APP_DATA.cities[this.currentCityId];
        this.map = L.map(this.elementId, {
            zoomControl: false,
            attributionControl: true
        }).setView(city.coords, city.zoom);

        this.trafficLayerGroup = L.layerGroup().addTo(this.map);
        this.routeLayerGroup = L.layerGroup().addTo(this.map);
        this.hotspotLayerGroup = L.layerGroup().addTo(this.map);
        this.incidentLayerGroup = L.layerGroup().addTo(this.map);
        L.control.zoom({ position: 'bottomright' }).addTo(this.map);

        this.loadOpenStreetMapTiles();
    }

    setStatus(message) {
        if (!this.tileStatus) return;
        this.tileStatus.textContent = message || '';
        this.tileStatus.style.display = message ? 'block' : 'none';
    }

    loadOpenStreetMapTiles() {
        this.tileLayer = L.tileLayer(
            'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
            {
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
                maxZoom: 19
            }
        ).addTo(this.map);
        this.tileLayer.on('tileerror', () => this.setStatus(window.i18n.t('map.tiles_error')));
        this.tileLayer.on('tileload', () => this.setStatus(''));
    }

    icon(html, className = '') {
        return L.divIcon({
            className: `hotspot-custom-pin ${className}`.trim(),
            html,
            iconSize: [36, 36],
            iconAnchor: [18, 18]
        });
    }

    addMarker(coords, label, color, title, group, onClick) {
        const marker = L.marker(coords, {
            title: title || '',
            icon: this.icon(`<span class="pin-bubble" style="background:${color}">${label}</span>`)
        });
        if (group) marker.addTo(group);
        if (onClick) marker.on('click', onClick);
        return marker;
    }

    setCity(cityId) {
        this.currentCityId = cityId;
        const city = APP_DATA.cities[cityId];
        if (!city) return;

        if (this.map) this.map.setView(city.coords, city.zoom);
        this.clearRoutes();
    }

    toggleVehicleTracking() {
        if (this.deviceLocationTracking) return;
        this.followVehicleEnabled = !this.followVehicleEnabled;
        this.updateVehicleTrackingControl();
        if (this.followVehicleEnabled && this.vehicleMarker && this.map) {
            this.map.panTo(this.vehicleMarker.getLatLng(), { animate: false });
        }
    }

    updateVehicleTrackingControl() {
        if (!this.followVehicleButton) return;
        const key = this.followVehicleEnabled ? 'map.stop_following' : 'map.follow_vehicle';
        this.followVehicleButton.textContent = window.i18n ? window.i18n.t(key) : key;
        this.followVehicleButton.setAttribute('aria-pressed', String(this.followVehicleEnabled));
        this.followVehicleButton.disabled = this.deviceLocationTracking;
    }

    setDeviceLocationTracking(enabled) {
        this.deviceLocationTracking = enabled;
        if (enabled && this.followVehicleEnabled) {
            this.followVehicleEnabled = false;
        }
        this.updateVehicleTrackingControl();
    }

    updateDeviceLocation(coords, accuracy = 0) {
        if (!this.map) return;

        if (!this.deviceLocationMarker) {
            this.deviceLocationAccuracyCircle = L.circle(coords, {
                radius: Math.max(accuracy || 0, 10),
                color: '#38bdf8',
                weight: 1,
                fillColor: '#38bdf8',
                fillOpacity: 0.12
            }).addTo(this.map);
            this.deviceLocationMarker = L.circleMarker(coords, {
                radius: 8,
                color: '#ffffff',
                weight: 3,
                fillColor: '#0284c7',
                fillOpacity: 1
            }).addTo(this.map);
        } else {
            this.deviceLocationAccuracyCircle.setLatLng(coords);
            this.deviceLocationAccuracyCircle.setRadius(Math.max(accuracy || 0, 10));
            this.deviceLocationMarker.setLatLng(coords);
        }

        if (!this.hasDeviceLocationFix) {
            this.map.setView(coords, Math.max(this.map.getZoom(), 16), { animate: false });
            this.hasDeviceLocationFix = true;
        } else {
            this.map.panTo(coords, { animate: false });
        }
    }

    clearDeviceLocation() {
        if (this.map && this.deviceLocationAccuracyCircle) {
            this.map.removeLayer(this.deviceLocationAccuracyCircle);
        }
        if (this.map && this.deviceLocationMarker) {
            this.map.removeLayer(this.deviceLocationMarker);
        }
        this.deviceLocationAccuracyCircle = null;
        this.deviceLocationMarker = null;
        this.hasDeviceLocationFix = false;
    }

    updateVehiclePosition(coords) {
        this.vehicleMarker.setLatLng(coords);
        if (this.followVehicleEnabled && !this.deviceLocationTracking && this.map) {
            this.map.panTo(coords, { animate: false });
        }
    }

    clearRoutes() {
        if (this.routeLayerGroup) this.routeLayerGroup.clearLayers();
        if (this.vehicleMarker && this.map) {
            this.map.removeLayer(this.vehicleMarker);
            this.vehicleMarker = null;
        }
        if (this.activePopup) {
            this.map.closePopup(this.activePopup);
            this.activePopup = null;
        }
        if (this.animationTimer) {
            cancelAnimationFrame(this.animationTimer);
            this.animationTimer = null;
        }
    }

    showPopup(content, coords) {
        if (this.activePopup) this.map.closePopup(this.activePopup);
        this.activePopup = L.popup().setLatLng(coords).setContent(content).openOn(this.map);
    }

    renderTrafficNetwork(trafficEngine) {
        if (!this.map) return;
        this.trafficLayerGroup.clearLayers();
        this.incidentLayerGroup.clearLayers();

        const city = APP_DATA.cities[this.currentCityId];
        if (!city || !city.segments) return;

        const t = (key, fallback) => (window.i18n ? window.i18n.t(key) : fallback);

        city.segments.forEach(seg => {
            const nodeFrom = city.nodes[seg.from];
            const nodeTo = city.nodes[seg.to];
            if (!nodeFrom || !nodeTo) return;

            const edgeKey = `${seg.from}_${seg.to}`;
            const congestion = trafficEngine.edgeCongestion.get(edgeKey) || {
                status: 'clear',
                speed: 50,
                effectiveMinutes: seg.baseMinutes
            };
            const color = congestion.status === 'jammed' ? '#ef4444' :
                (congestion.status === 'moderate' ? '#f59e0b' : '#10b981');
            const statusText = congestion.status === 'jammed' ? t('nav.status_jammed', 'JAMMED') :
                (congestion.status === 'moderate' ? t('nav.status_moderate', 'MODERATE') : t('nav.status_clear', 'CLEAR'));
            L.polyline([nodeFrom.coords, nodeTo.coords], {
                color,
                weight: congestion.status === 'jammed' ? 7 : 5,
                opacity: congestion.status === 'jammed' ? 0.95 : 0.82
            }).bindPopup(
                `<strong>${APP_DATA.escapeHtml(seg.street)}</strong><br>${t('map.popup_traffic', 'Traffic:')} ${statusText}<br>${t('map.popup_avg_speed', 'Avg speed:')} ${congestion.speed} km/h · ${t('map.popup_estimate', 'Estimate:')} ${congestion.effectiveMinutes} min`
            ).addTo(this.trafficLayerGroup);
        });

        trafficEngine.incidents.forEach(incident => {
            const marker = L.marker(incident.coords, {
                title: incident.street,
                icon: this.icon('<span class="pulse-incident-badge">⚠</span>', 'incident-pin')
            }).addTo(this.incidentLayerGroup);
            const desc = incident.descriptionKey ? t(incident.descriptionKey, incident.description) : incident.description;
            marker.bindPopup(
                `<strong>${t('map.popup_incident', 'Traffic Incident')}</strong><br>${APP_DATA.escapeHtml(incident.street)}<br>${APP_DATA.escapeHtml(desc)}<br>${t('map.popup_added_delay', 'Added delay:')} +${incident.addedDelayMinutes} min`
            );
        });
    }

    renderRoutes(comparison, bypassJamsEnabled, osrmData = null, originOverride = null) {
        if (!this.map) return;
        this.clearRoutes();
        if (!comparison) return;

        const t = (key, fallback) => (window.i18n ? window.i18n.t(key) : fallback);
        const lang = window.i18n ? window.i18n.getLanguage() : 'en';
        const activeRoute = bypassJamsEnabled ? comparison.smartRoute : comparison.standardRoute;
        const alternativeRoute = bypassJamsEnabled ? comparison.standardRoute : comparison.smartRoute;

        if (alternativeRoute && alternativeRoute.path) {
            const alternatePath = [
                alternativeRoute.path[0].coordsFrom,
                ...alternativeRoute.path.map(step => step.coordsTo)
            ];
            L.polyline(alternatePath, {
                color: '#94a3b8',
                opacity: 0.55,
                weight: 4,
                dashArray: '6 8'
            }).addTo(this.routeLayerGroup);
        }

        if (!activeRoute || !activeRoute.path || !activeRoute.path.length) return;

        const straightPath = [
            ...(Array.isArray(originOverride) && originOverride.length >= 2 ? [originOverride] : [activeRoute.path[0].coordsFrom]),
            ...activeRoute.path.map(step => step.coordsTo)
        ];
        const mainPath = (osrmData && Array.isArray(osrmData.geometryCoords) && osrmData.geometryCoords.length > 1)
            ? osrmData.geometryCoords
            : straightPath;

        L.polyline(mainPath, {
            color: bypassJamsEnabled ? '#00c8e8' : '#60a5fa',
            opacity: 0.35,
            weight: 11
        }).addTo(this.routeLayerGroup);
        L.polyline(mainPath, {
            color: bypassJamsEnabled ? '#0284c7' : '#2563eb',
            opacity: 0.98,
            weight: 5
        }).addTo(this.routeLayerGroup);

        const originCoords = Array.isArray(originOverride) && originOverride.length >= 2
            ? originOverride
            : activeRoute.path[0].coordsFrom;
        const localizedStart = APP_DATA.getNodeName(this.currentCityId, activeRoute.fromNodeId, lang);
        this.addMarker(originCoords, 'S', '#10b981', `${t('map.start_prefix', 'Start:')} ${localizedStart}`, this.routeLayerGroup);

        if (activeRoute.hasPitStop && Array.isArray(activeRoute.waypointStops) && activeRoute.waypointStops.length > 0) {
            activeRoute.waypointStops.forEach((stop, idx) => {
                if (!stop.coords) return;
                const stopName = APP_DATA.getNodeName(this.currentCityId, stop.nodeId, lang);
                this.addMarker(stop.coords, `🍜${idx + 1}`, '#f59e0b', `${t('map.food_stop_prefix', 'Food Stop:')} ${stopName}`, this.routeLayerGroup);
            });
        } else if (activeRoute.hasPitStop && activeRoute.leg1 && activeRoute.leg1.path.length) {
            const pitCoords = activeRoute.leg1.path[activeRoute.leg1.path.length - 1].coordsTo;
            this.addMarker(pitCoords, '🍜', '#f59e0b', `${t('map.food_stop_prefix', 'Food Stop:')} ${activeRoute.waypointName}`, this.routeLayerGroup);
        }

        const lastStep = activeRoute.path[activeRoute.path.length - 1];
        const localizedDest = APP_DATA.getNodeName(this.currentCityId, activeRoute.toNodeId, lang);
        this.addMarker(lastStep.coordsTo, 'D', '#ef4444', `${t('map.dest_prefix', 'Destination:')} ${localizedDest}`, this.routeLayerGroup);

        this.map.fitBounds(L.latLngBounds(mainPath), { padding: [50, 50] });
        this.animateVehicle(mainPath);
    }

    animateVehicle(path) {
        if (!path || path.length < 2) return;

        const routePoints = path.map(coords => L.latLng(coords));
        const segmentLengths = routePoints.slice(1).map((point, index) =>
            routePoints[index].distanceTo(point)
        );
        const totalDistance = segmentLengths.reduce((total, distance) => total + distance, 0);
        if (totalDistance === 0) return;

        this.vehicleMarker = L.marker(path[0], {
            title: window.i18n ? window.i18n.t('map.sim_vehicle') : 'Simulated vehicle',
            icon: this.icon('<span class="car-beacon">🚗</span>', 'vehicle-pin'),
            zIndexOffset: 1000
        }).addTo(this.map);

        const duration = Math.max(8000, Math.min(45000, segmentLengths.length * 2000));
        let startedAt;
        const moveAlongRoute = timestamp => {
            if (startedAt === undefined) startedAt = timestamp;
            const progress = Math.min((timestamp - startedAt) / duration, 1);
            let distanceRemaining = totalDistance * progress;
            let segmentIndex = 0;

            while (
                segmentIndex < segmentLengths.length - 1 &&
                distanceRemaining > segmentLengths[segmentIndex]
            ) {
                distanceRemaining -= segmentLengths[segmentIndex];
                segmentIndex++;
            }

            const segmentLength = segmentLengths[segmentIndex];
            const segmentProgress = segmentLength === 0 ? 1 : distanceRemaining / segmentLength;
            const from = routePoints[segmentIndex];
            const to = routePoints[segmentIndex + 1];
            this.updateVehiclePosition([
                from.lat + (to.lat - from.lat) * segmentProgress,
                from.lng + (to.lng - from.lng) * segmentProgress
            ]);

            if (progress < 1) {
                this.animationTimer = requestAnimationFrame(moveAlongRoute);
            } else {
                this.animationTimer = null;
            }
        };
        this.animationTimer = requestAnimationFrame(moveAlongRoute);
    }

    renderHotspots(hotspots, onNavigate, onPreview3D, onAddPitStop, originCoords = null) {
        if (!this.map) return;
        this.hotspotLayerGroup.clearLayers();

        hotspots.forEach(spot => {
            const lang = window.i18n.getLanguage();
            const name = APP_DATA.getHotspotField(spot, 'name', lang);
            const cuisine = APP_DATA.getHotspotField(spot, 'cuisine', lang);
            const description = APP_DATA.getHotspotField(spot, 'description', lang);
            const safeName = APP_DATA.escapeHtml(name);
            const safeCuisine = APP_DATA.escapeHtml(cuisine);
            const safeDescription = APP_DATA.escapeHtml(description.slice(0, 95));
            const safePrice = APP_DATA.escapeHtml(spot.price);
            const safeImage = APP_DATA.escapeHtml(spot.image);
            const imageStyle = safeImage
                ? `background-image: url('${safeImage}');`
                : 'background-image: linear-gradient(135deg, #0f172a, #334155);';
            const rating = Number(spot.rating);
            const ratingHtml = Number.isFinite(rating) && rating > 0 ? `★ ${rating}` : '';
            const distText = (Array.isArray(originCoords) && originCoords.length >= 2)
                ? ` · ${Math.round(this.haversineKm(originCoords[0], originCoords[1], spot.lat, spot.lng) * 10) / 10} km`
                : '';
            const halalTag = spot.halal ? `<span class="popup-halal">${window.i18n.t('disc.halal')}</span>` : '';
            const sourceLink = spot.sourceUrl
                ? `<a href="${APP_DATA.escapeHtml(spot.sourceUrl)}" target="_blank" rel="noopener noreferrer">${window.i18n.t('disc.online_source')}</a>`
                : '';
            const color = spot.category === 'street_food' ? '#f97316' :
                (spot.category === 'food' ? '#ef4444' :
                    (spot.category === 'cafe' ? '#8b5cf6' : '#06b6d4'));
            const emoji = spot.category === 'street_food' ? '🍜' :
                (spot.category === 'food' ? '🍣' :
                    (spot.category === 'cafe' ? '☕' : '🌟'));
            const popupContent = `
                <div class="hotspot-popup-card">
                    <div class="popup-thumb" style="${imageStyle}">
                        <span class="popup-tag" style="background: ${color};">${spot.category.toUpperCase().replace('_', ' ')}</span>
                        ${ratingHtml ? `<span class="popup-rating">${ratingHtml}</span>` : ''}
                    </div>
                    <div class="popup-body">
                        <h4 class="popup-title">${safeName} ${halalTag}</h4>
                        <p class="popup-cuisine">${safeCuisine} • <strong>${safePrice}</strong>${distText}</p>
                        <p class="popup-desc">${safeDescription}</p>
                        ${sourceLink ? `<p class="popup-source">${sourceLink}</p>` : ''}
                        <div class="popup-actions">
                            <button class="popup-btn btn-nav" id="pop-nav-${spot.id}">🧭 ${window.i18n.t('dyn.navigate')}</button>
                            <button class="popup-btn btn-pit" id="pop-pit-${spot.id}">➕ ${window.i18n.t('dyn.pit_stop')}</button>
                            <button class="popup-btn btn-3d" id="pop-3d-${spot.id}">👁️ 3D</button>
                        </div>
                    </div>
                </div>
            `;
            this.addMarker(
                [spot.lat, spot.lng],
                emoji,
                color,
                name,
                this.hotspotLayerGroup,
                () => {
                    if (this.activePopup) this.map.closePopup(this.activePopup);
                    const popup = L.popup({ maxWidth: 280 })
                        .setLatLng([spot.lat, spot.lng])
                        .setContent(popupContent);
                    popup.on('add', () => {
                        const container = popup.getElement();
                        if (!container) return;
                        const navButton = container.querySelector(`#pop-nav-${spot.id}`);
                        const pitButton = container.querySelector(`#pop-pit-${spot.id}`);
                        const view3dButton = container.querySelector(`#pop-3d-${spot.id}`);
                        if (navButton) navButton.onclick = () => {
                            this.map.closePopup(popup);
                            if (onNavigate) onNavigate(spot);
                        };
                        if (pitButton) pitButton.onclick = () => {
                            this.map.closePopup(popup);
                            if (onAddPitStop) onAddPitStop(spot);
                        };
                        if (view3dButton) view3dButton.onclick = () => {
                            this.map.closePopup(popup);
                            if (onPreview3D) onPreview3D(spot);
                        };
                    });
                    this.activePopup = popup;
                    popup.openOn(this.map);
                }
            );
        });
    }

    haversineKm(lat1, lon1, lat2, lon2) {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    flyTo(coords, zoom = 15) {
        if (this.map) this.map.flyTo(coords, zoom);
    }
}
