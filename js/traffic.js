/**
 * CityRover - Traffic Simulation & Smart Jam-Avoidance Pathfinding Engine
 */

class TrafficEngine {
    constructor() {
        this.currentCityId = 'kuala_lumpur';
        this.timeOfDay = 8.5; // 8:30 AM (Peak Rush Hour default)
        this.currentWeather = 'clear';
        this.avoidTrafficJam = true;
        this.incidents = new Map(); // EdgeId -> incident detail
        this.edgeCongestion = new Map(); // EdgeId -> { congestion: 0-1, delayFactor: 1-4, speed: km/h }
        this.osrmCache = new Map(); // routeKey -> { geometryCoords, distanceKm, durationMinutes, steps }
    }

    /**
     * Deterministic pseudo-random factor [0.82, 1.15] per street segment & hour
     */
    getDeterministicNoise(edgeKey) {
        const seedStr = `${this.currentCityId}_${edgeKey}_${Math.round(this.timeOfDay * 2)}`;
        let hash = 2166136261;
        for (let i = 0; i < seedStr.length; i++) {
            hash ^= seedStr.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
        }
        const normalized = ((hash >>> 0) % 1000) / 1000;
        return 0.82 + normalized * 0.33;
    }

    setCity(cityId) {
        this.currentCityId = cityId;
        this.incidents.clear();
        this.recalculateCongestion();
    }

    setTimeOfDay(hour) {
        this.timeOfDay = parseFloat(hour);
        this.recalculateCongestion();
    }

    setWeather(weatherId) {
        this.currentWeather = weatherId;
        this.recalculateCongestion();
    }

    setAvoidTrafficJam(enabled) {
        this.avoidTrafficJam = enabled;
    }

    /**
     * Compute realistic congestion factor for each road segment in the current city
     */
    recalculateCongestion() {
        const city = APP_DATA.cities[this.currentCityId];
        if (!city || !city.segments) return;

        // Peak hour multipliers:
        // Morning rush: 7.5 to 9.5 (peaks at 8.5)
        // Evening rush: 17.0 to 19.5 (peaks at 18.0)
        // Lunch rush: 12.0 to 13.5
        let rushMultiplier = 0.3;
        const h = this.timeOfDay;
        if (h >= 7.5 && h <= 9.5) {
            rushMultiplier = 0.95 - Math.abs(h - 8.5) * 0.4;
        } else if (h >= 17.0 && h <= 19.5) {
            rushMultiplier = 0.90 - Math.abs(h - 18.2) * 0.35;
        } else if (h >= 12.0 && h <= 13.5) {
            rushMultiplier = 0.65;
        } else if (h >= 22.0 || h <= 5.5) {
            rushMultiplier = 0.15; // Late night cruise
        } else {
            rushMultiplier = 0.45; // Regular daytime
        }

        const weatherConfig = APP_DATA.weatherConditions[this.currentWeather] || APP_DATA.weatherConditions.clear;
        const weatherMultiplier = 1 / weatherConfig.speedMultiplier;

        city.segments.forEach(seg => {
            const edgeKey = `${seg.from}_${seg.to}`;
            const reverseKey = `${seg.to}_${seg.from}`;

            // Deterministic congestion calculation
            let congestionScore = seg.jamRisk * rushMultiplier * this.getDeterministicNoise(edgeKey);
            congestionScore = Math.min(0.98, Math.max(0.05, congestionScore));

            // Check incident
            const hasIncident = this.incidents.has(edgeKey) || this.incidents.has(reverseKey);
            if (hasIncident) {
                congestionScore = Math.min(1.0, congestionScore + 0.45);
            }

            // Apply weather slow-down
            congestionScore = Math.min(1.0, congestionScore * (1 + (weatherMultiplier - 1) * 0.5));

            // Determine status color and actual speed
            // Base speed: 50 km/h (city arterial) or 80 km/h (bypass express)
            const isExpress = seg.street.toLowerCase().includes('express') || seg.street.toLowerCase().includes('hwy') || seg.street.toLowerCase().includes('shuto');
            const freeFlowSpeed = isExpress ? 80 : 50;
            
            // Actual speed drops drastically under high congestion
            const actualSpeed = Math.max(6, Math.round(freeFlowSpeed * (1 - congestionScore * 0.82)));
            const delayFactor = freeFlowSpeed / actualSpeed;

            const edgeData = {
                congestion: congestionScore,
                status: congestionScore > 0.75 ? 'jammed' : (congestionScore > 0.45 ? 'moderate' : 'clear'),
                speed: actualSpeed,
                freeFlowSpeed: freeFlowSpeed,
                delayFactor: delayFactor,
                effectiveMinutes: Math.round(seg.baseMinutes * delayFactor * weatherMultiplier * 10) / 10,
                street: seg.street,
                hasIncident: hasIncident
            };

            this.edgeCongestion.set(edgeKey, edgeData);
            this.edgeCongestion.set(reverseKey, edgeData);
        });
    }

    /**
     * Trigger a random incident on a major street for real-time traffic diversion demo
     */
    triggerIncident(streetName = null) {
        const city = APP_DATA.cities[this.currentCityId];
        if (!city) return null;

        const targetSegment = streetName 
            ? city.segments.find(s => s.street.toLowerCase().includes(streetName.toLowerCase()))
            : city.segments[Math.floor(Math.random() * city.segments.length)];

        if (!targetSegment) return null;

        const edgeKey = `${targetSegment.from}_${targetSegment.to}`;
        const incidentTypes = [
            { key: 'inc.water_main', fallback: 'Emergency Water Main Repair with lane diversion' },
            { key: 'inc.fender_bender', fallback: 'Minor Fender Bender undergoing investigation' },
            { key: 'inc.signal_malfunction', fallback: 'Traffic Signal Synchronization Malfunction' }
        ];
        const chosen = incidentTypes[Math.floor(Math.random() * incidentTypes.length)];
        const localizedDesc = window.i18n ? window.i18n.t(chosen.key) : chosen.fallback;

        const incident = {
            id: 'INC-' + Math.floor(1000 + Math.random() * 9000),
            edgeKey: edgeKey,
            street: targetSegment.street,
            descriptionKey: chosen.key,
            description: localizedDesc,
            addedDelayMinutes: Math.floor(12 + Math.random() * 15),
            fromNode: targetSegment.from,
            toNode: targetSegment.to,
            coords: city.nodes[targetSegment.from] ? city.nodes[targetSegment.from].coords : city.coords
        };

        this.incidents.set(edgeKey, incident);
        this.recalculateCongestion();
        return incident;
    }

    clearIncidents() {
        this.incidents.clear();
        this.recalculateCongestion();
    }

    /**
     * Build graph representation
     */
    buildAdjacency(city) {
        const adj = {};
        Object.keys(city.nodes).forEach(n => adj[n] = []);
        city.segments.forEach(seg => {
            adj[seg.from] = adj[seg.from] || [];
            adj[seg.to] = adj[seg.to] || [];
            adj[seg.from].push({ to: seg.to, seg: seg });
            adj[seg.to].push({ to: seg.from, seg: seg });
        });
        return adj;
    }

    /**
     * Find best route with or without jam avoidance
     */
    findRoute(fromNodeId, toNodeId, bypassJams = this.avoidTrafficJam) {
        const city = APP_DATA.cities[this.currentCityId];
        if (!city || !city.nodes[fromNodeId] || !city.nodes[toNodeId]) {
            return null;
        }

        const adj = this.buildAdjacency(city);
        const distances = {};
        const previous = {};
        const queue = [];

        Object.keys(city.nodes).forEach(node => {
            distances[node] = Infinity;
            previous[node] = null;
            queue.push(node);
        });

        distances[fromNodeId] = 0;

        while (queue.length > 0) {
            queue.sort((a, b) => distances[a] - distances[b]);
            const u = queue.shift();

            if (u === toNodeId) break;
            if (distances[u] === Infinity) break;

            const neighbors = adj[u] || [];
            for (const neighbor of neighbors) {
                const v = neighbor.to;
                if (!queue.includes(v)) continue;

                const edgeKey = `${u}_${v}`;
                const congInfo = this.edgeCongestion.get(edgeKey) || { effectiveMinutes: neighbor.seg.baseMinutes, congestion: 0.3 };

                // Weight formula:
                // If bypassing jams: heavily penalize congestion factor > 0.6 and incidents
                let cost = congInfo.effectiveMinutes;
                if (bypassJams) {
                    if (congInfo.congestion > 0.7) {
                        cost *= 2.8; // Heavily disincentivize severe bottlenecks
                    } else if (congInfo.congestion > 0.45) {
                        cost *= 1.4;
                    }
                    if (congInfo.hasIncident) {
                        cost += 35; // Strongly detour around closed/incident lanes
                    }
                } else {
                    // Direct topological distance preferred, even if jammed
                    cost = neighbor.seg.baseMinutes * 1.05;
                }

                const alt = distances[u] + cost;
                if (alt < distances[v]) {
                    distances[v] = alt;
                    previous[v] = { node: u, seg: neighbor.seg, congInfo: congInfo };
                }
            }
        }

        // Reconstruct path
        const path = [];
        let curr = toNodeId;
        while (curr && previous[curr]) {
            const step = previous[curr];
            path.unshift({
                from: step.node,
                to: curr,
                street: step.seg.street,
                coordsFrom: city.nodes[step.node].coords,
                coordsTo: city.nodes[curr].coords,
                congInfo: this.edgeCongestion.get(`${step.node}_${curr}`) || {
                    status: 'clear',
                    speed: 45,
                    effectiveMinutes: step.seg.baseMinutes,
                    congestion: 0.2
                }
            });
            curr = step.node;
        }

        if (path.length === 0 && fromNodeId !== toNodeId) {
            return null;
        }

        // Calculate totals
        let totalMinutes = 0;
        let totalKm = 0;
        let jammedSegmentsCount = 0;
        let bottlenecksAvoided = 0;

        path.forEach(step => {
            totalMinutes += step.congInfo.effectiveMinutes;
            const distKm = Math.round(step.congInfo.effectiveMinutes * (step.congInfo.speed / 60) * 10) / 10;
            totalKm += Math.max(0.8, distKm);
            if (step.congInfo.status === 'jammed') {
                jammedSegmentsCount++;
            }
        });

        return {
            fromNodeId: fromNodeId,
            toNodeId: toNodeId,
            fromName: city.nodes[fromNodeId].name,
            toName: city.nodes[toNodeId].name,
            path: path,
            totalMinutes: Math.round(totalMinutes),
            totalKm: Math.round(totalKm * 10) / 10,
            avgSpeed: Math.round(totalKm / (Math.max(1, totalMinutes) / 60)),
            jammedSegmentsCount: jammedSegmentsCount,
            isBypassActive: bypassJams
        };
    }

    /**
     * Compute both Standard vs Smart Route comparison
     */
    calculateRouteComparison(fromNodeId, toNodeId) {
        const standardRoute = this.findRoute(fromNodeId, toNodeId, false);
        const smartRoute = this.findRoute(fromNodeId, toNodeId, true);

        if (!standardRoute || !smartRoute) return null;

        // If standard route was evaluated with nominal costs, compute its true congestion travel time
        let standardTrueMinutes = 0;
        standardRoute.path.forEach(step => {
            const cong = this.edgeCongestion.get(`${step.from}_${step.to}`);
            standardTrueMinutes += cong ? cong.effectiveMinutes : 10;
        });
        standardRoute.totalMinutes = Math.round(standardTrueMinutes);

        const timeSaved = Math.max(0, standardRoute.totalMinutes - smartRoute.totalMinutes);
        const percentSaved = standardRoute.totalMinutes > 0 ? Math.round((timeSaved / standardRoute.totalMinutes) * 100) : 0;

        return {
            standardRoute: standardRoute,
            smartRoute: smartRoute,
            timeSavedMinutes: timeSaved,
            percentSaved: percentSaved,
            congestionAvoided: standardRoute.jammedSegmentsCount > smartRoute.jammedSegmentsCount,
            hasPitStop: false
        };
    }

    /**
     * Compute multi-waypoint route across an ordered list of pit-stop node IDs
     */
    findMultiWaypointRoute(originId, waypointIds = [], destId, bypassJams = this.avoidTrafficJam) {
        const cleanWaypoints = Array.isArray(waypointIds) ? waypointIds.filter(Boolean) : [];
        if (cleanWaypoints.length === 0) {
            return this.findRoute(originId, destId, bypassJams);
        }

        const stops = [originId, ...cleanWaypoints, destId];
        const legs = [];
        for (let i = 0; i < stops.length - 1; i++) {
            const from = stops[i];
            const to = stops[i + 1];
            if (from === to) continue;
            const leg = this.findRoute(from, to, bypassJams);
            if (!leg) return null;
            legs.push(leg);
        }

        if (legs.length === 0) {
            return this.findRoute(originId, destId, bypassJams);
        }

        const combinedPath = legs.flatMap(leg => leg.path);
        const totalMinutes = legs.reduce((sum, leg) => sum + leg.totalMinutes, 0);
        const totalKm = Math.round(legs.reduce((sum, leg) => sum + leg.totalKm, 0) * 10) / 10;
        const jammedCount = legs.reduce((sum, leg) => sum + leg.jammedSegmentsCount, 0);
        const waypointCoords = legs.slice(0, -1).map(leg => {
            const last = leg.path[leg.path.length - 1];
            return {
                nodeId: leg.toNodeId,
                name: leg.toName,
                coords: last ? last.coordsTo : null
            };
        });

        return {
            fromNodeId: originId,
            waypointNodeId: cleanWaypoints[0],
            waypointNodeIds: cleanWaypoints,
            waypointStops: waypointCoords,
            toNodeId: destId,
            fromName: legs[0].fromName,
            waypointName: legs[0].toName,
            toName: legs[legs.length - 1].toName,
            path: combinedPath,
            legs: legs,
            leg1: legs[0],
            leg2: legs[1] || null,
            totalMinutes: totalMinutes,
            totalKm: totalKm,
            avgSpeed: Math.round(totalKm / (Math.max(1, totalMinutes) / 60)),
            jammedSegmentsCount: jammedCount,
            isBypassActive: bypassJams,
            hasPitStop: true
        };
    }

    /**
     * Compute multi-stop route with a Tourist Hotspot or Food Pit Stop (backward-compatible)
     */
    findMultiStopRoute(originId, waypointId, destId, bypassJams = this.avoidTrafficJam) {
        if (!waypointId) {
            return this.findRoute(originId, destId, bypassJams);
        }
        return this.findMultiWaypointRoute(originId, [waypointId], destId, bypassJams);
    }

    /**
     * Compute comparison across one or more waypoints
     */
    calculateMultiWaypointComparison(originId, waypointIds = [], destId) {
        const cleanWaypoints = Array.isArray(waypointIds) ? waypointIds.filter(Boolean) : [];
        if (cleanWaypoints.length === 0) {
            return this.calculateRouteComparison(originId, destId);
        }

        const standard = this.findMultiWaypointRoute(originId, cleanWaypoints, destId, false);
        const smart = this.findMultiWaypointRoute(originId, cleanWaypoints, destId, true);

        if (!standard || !smart) return null;

        let standardTrueMinutes = 0;
        standard.path.forEach(step => {
            const cong = this.edgeCongestion.get(`${step.from}_${step.to}`);
            standardTrueMinutes += cong ? cong.effectiveMinutes : 10;
        });
        standard.totalMinutes = Math.round(standardTrueMinutes);

        const timeSaved = Math.max(0, standard.totalMinutes - smart.totalMinutes);
        const percentSaved = standard.totalMinutes > 0 ? Math.round((timeSaved / standard.totalMinutes) * 100) : 0;

        return {
            standardRoute: standard,
            smartRoute: smart,
            timeSavedMinutes: timeSaved,
            percentSaved: percentSaved,
            congestionAvoided: standard.jammedSegmentsCount > smart.jammedSegmentsCount,
            hasPitStop: true
        };
    }

    /**
     * Compute comparison with Pit Stop included (backward-compatible)
     */
    calculateMultiStopComparison(originId, waypointId, destId) {
        if (!waypointId) {
            return this.calculateRouteComparison(originId, destId);
        }
        return this.calculateMultiWaypointComparison(originId, [waypointId], destId);
    }

    /**
     * Fetch curved real-street geometry & steps from public OSRM API when online.
     * Falls back cleanly to null when offline or timed out.
     */
    async fetchOsrmRouteGeometry(waypointsCoords) {
        if (!Array.isArray(waypointsCoords) || waypointsCoords.length < 2) return null;
        const validPoints = waypointsCoords.filter(
            pt => Array.isArray(pt) && pt.length >= 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1])
        );
        if (validPoints.length < 2) return null;

        const cacheKey = validPoints.map(pt => `${pt[0].toFixed(4)},${pt[1].toFixed(4)}`).join(';');
        if (this.osrmCache.has(cacheKey)) {
            return this.osrmCache.get(cacheKey);
        }

        const coordParam = validPoints.map(pt => `${pt[1]},${pt[0]}`).join(';');
        const url = `https://router.project-osrm.org/route/v1/driving/${coordParam}?overview=full&geometries=geojson&steps=true`;

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 4500);
            const res = await fetch(url, { signal: controller.signal });
            clearTimeout(timeoutId);

            if (!res.ok) return null;
            const data = await res.json();
            if (!data || data.code !== 'Ok' || !Array.isArray(data.routes) || !data.routes[0]) return null;

            const route = data.routes[0];
            const geometryCoords = Array.isArray(route.geometry && route.geometry.coordinates)
                ? route.geometry.coordinates.map(c => [c[1], c[0]])
                : [];
            if (geometryCoords.length < 2) return null;

            const steps = [];
            (route.legs || []).forEach(leg => {
                (leg.steps || []).forEach(step => {
                    const coords = step.geometry && step.geometry.coordinates;
                    if (!Array.isArray(coords) || coords.length < 2) return;
                    const first = coords[0];
                    const last = coords[coords.length - 1];
                    steps.push({
                        street: step.name || step.ref || 'Local Street',
                        coordsFrom: [first[1], first[0]],
                        coordsTo: [last[1], last[0]],
                        distanceKm: Math.round((step.distance || 0) / 100) / 10,
                        durationMin: Math.max(1, Math.round((step.duration || 0) / 60))
                    });
                });
            });

            const parsed = {
                geometryCoords,
                distanceKm: Math.round(((route.distance || 0) / 1000) * 10) / 10,
                durationMinutes: Math.max(1, Math.round((route.duration || 0) / 60)),
                steps
            };
            this.osrmCache.set(cacheKey, parsed);
            return parsed;
        } catch (err) {
            return null;
        }
    }

    /**
     * Compute Overall City Congestion Index (0 to 100)
     */
    getCityCongestionIndex() {
        if (this.edgeCongestion.size === 0) return 30;
        let sum = 0;
        let count = 0;
        this.edgeCongestion.forEach(val => {
            sum += val.congestion;
            count++;
        });
        return Math.min(100, Math.round((sum / Math.max(1, count)) * 100));
    }
}

window.TrafficEngine = TrafficEngine;
