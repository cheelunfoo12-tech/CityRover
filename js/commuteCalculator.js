/**
 * CityRover - Commute Matrix & Total Hours Spent Calculator
 * Analyzes travel times from multiple locations (including custom Nominatim addresses),
 * weekly hours spent, traffic bypass savings, and MYR economic value reclaimed
 */

const COMMUTE_CUSTOM_ORIGINS_KEY = 'cityrover_custom_origins_v1';
const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';

class CommuteCalculator {
    constructor(trafficEngine) {
        this.traffic = trafficEngine;
        this.selectedDestinationNode = null;
        this.daysPerWeek = 5;
        this.tripsPerDay = 2; // Round-trip
        this.hourlyTimeValueMYR = 45; // Economic value of time (RM 45/hr)
        this.fuelLiterCostMYR = 2.05; // Malaysia RON95 reference price (RM 2.05/L)
        this.customLocations = []; // Legacy node-based custom entries { name, nodeId }
        this.customAddresses = this.loadCustomAddresses();
    }

    loadCustomAddresses() {
        try {
            const raw = localStorage.getItem(COMMUTE_CUSTOM_ORIGINS_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            if (!Array.isArray(parsed)) return [];
            return parsed.filter(item =>
                item && typeof item.id === 'string' && typeof item.cityId === 'string' &&
                typeof item.name === 'string' && Number.isFinite(item.lat) && Number.isFinite(item.lng)
            );
        } catch (e) {
            return [];
        }
    }

    saveCustomAddresses() {
        try {
            localStorage.setItem(COMMUTE_CUSTOM_ORIGINS_KEY, JSON.stringify(this.customAddresses));
        } catch (e) {}
    }

    addCustomLocation(name, nodeId) {
        this.customLocations.push({ name, nodeId });
    }

    setDaysPerWeek(days) {
        this.daysPerWeek = Math.max(1, Math.min(7, parseInt(days, 10) || 5));
    }

    calculateDistanceKm(lat1, lon1, lat2, lon2) {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    findNearestNodeInCity(cityId, lat, lng) {
        const city = APP_DATA.cities[cityId];
        if (!city || !city.nodes) return null;

        let nearest = null;
        let minDist = Infinity;
        Object.values(city.nodes).forEach(node => {
            const dist = this.calculateDistanceKm(lat, lng, node.coords[0], node.coords[1]);
            if (dist < minDist) {
                minDist = dist;
                nearest = { node, distanceKm: dist };
            }
        });
        return nearest;
    }

    /**
     * Geocode a Malaysian street address or landmark using OpenStreetMap Nominatim
     */
    async geocodeMalaysiaAddress(query) {
        const trimmed = (query || '').trim();
        if (!trimmed) return [];

        const url = `${NOMINATIM_SEARCH_URL}?format=jsonv2&countrycodes=my&limit=5&addressdetails=1&q=${encodeURIComponent(trimmed)}`;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);
        try {
            const res = await fetch(url, {
                headers: { 'Accept': 'application/json' },
                signal: controller.signal
            });
            if (!res.ok) {
                throw new Error(`Nominatim HTTP ${res.status}`);
            }
            const items = await res.json();
            if (!Array.isArray(items)) return [];
            return items.map(item => {
                const lat = Number(item.lat);
                const lng = Number(item.lon);
                const shortName = String(item.name || (item.display_name || '').split(',')[0] || trimmed).trim();
                return {
                    name: shortName,
                    displayName: String(item.display_name || shortName),
                    lat,
                    lng
                };
            }).filter(item => Number.isFinite(item.lat) && Number.isFinite(item.lng));
        } finally {
            clearTimeout(timeoutId);
        }
    }

    /**
     * Attach a geocoded custom Malaysian address to a target city matrix
     */
    addCustomAddressOrigin(cityId, place) {
        if (!APP_DATA.cities[cityId] || !place || !Number.isFinite(place.lat) || !Number.isFinite(place.lng)) {
            return null;
        }
        const nearest = this.findNearestNodeInCity(cityId, place.lat, place.lng);
        const approachKm = nearest ? Math.round(nearest.distanceKm * 10) / 10 : 0;
        const approachMinutes = Math.max(2, Math.round((approachKm / 34) * 60));

        const entry = {
            id: `addr_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
            cityId,
            name: String(place.name || 'Custom Address').slice(0, 60),
            displayName: String(place.displayName || place.name || ''),
            lat: place.lat,
            lng: place.lng,
            nearestNodeId: nearest ? nearest.node.id : Object.keys(APP_DATA.cities[cityId].nodes)[0],
            approachKm,
            approachMinutes
        };
        this.customAddresses.push(entry);
        this.saveCustomAddresses();
        return entry;
    }

    removeCustomAddressOrigin(id) {
        const prevLen = this.customAddresses.length;
        this.customAddresses = this.customAddresses.filter(item => item.id !== id);
        if (this.customAddresses.length !== prevLen) {
            this.saveCustomAddresses();
            return true;
        }
        return false;
    }

    getCustomAddressesForCity(cityId = this.traffic.currentCityId) {
        return this.customAddresses.filter(item => item.cityId === cityId);
    }

    buildMetricsRow({ originId, originName, destId, destName, standardMins, smartMins, isCustom = false, customId = null, customDisplayName = '' }) {
        const dailyHoursStandard = Math.round((standardMins * this.tripsPerDay / 60) * 10) / 10;
        const dailyHoursSmart = Math.round((smartMins * this.tripsPerDay / 60) * 10) / 10;

        const weeklyHoursStandard = Math.round(dailyHoursStandard * this.daysPerWeek * 10) / 10;
        const weeklyHoursSmart = Math.round(dailyHoursSmart * this.daysPerWeek * 10) / 10;
        const weeklyHoursSaved = Math.max(0, Math.round((weeklyHoursStandard - weeklyHoursSmart) * 10) / 10);

        const annualHoursStandard = Math.round(weeklyHoursStandard * 48);
        const annualHoursSmart = Math.round(weeklyHoursSmart * 48);
        const annualHoursSaved = Math.max(0, annualHoursStandard - annualHoursSmart);

        const annualMyrSaved = Math.round(annualHoursSaved * this.hourlyTimeValueMYR + (annualHoursSaved * 1.8 * this.fuelLiterCostMYR));
        const co2SavedKg = Math.round(annualHoursSaved * 2.3 * 1.2);

        return {
            originId,
            originName,
            destId,
            destName,
            standardMinutes: standardMins,
            smartMinutes: smartMins,
            minutesSavedPerTrip: Math.max(0, standardMins - smartMins),
            dailyHoursStandard,
            dailyHoursSmart,
            weeklyHoursStandard,
            weeklyHoursSmart,
            weeklyHoursSaved,
            annualHoursStandard,
            annualHoursSmart,
            annualHoursSaved,
            annualMyrSaved,
            annualDollarSaved: annualMyrSaved,
            co2SavedKg,
            isCustom,
            customId,
            customDisplayName
        };
    }

    /**
     * Calculate comprehensive commute analysis for all preset & custom locations in current city
     */
    calculateMatrix(destNodeId = null) {
        const city = APP_DATA.cities[this.traffic.currentCityId];
        if (!city) return null;

        const destId = destNodeId || Object.keys(city.nodes)[2] || Object.keys(city.nodes)[0];
        this.selectedDestinationNode = destId;
        const destNode = city.nodes[destId];

        const matrix = [];
        const nodeKeys = Object.keys(city.nodes);

        const sampleOrigins = [
            nodeKeys[0],
            nodeKeys[1] || nodeKeys[0],
            nodeKeys[Math.floor(nodeKeys.length * 0.4)],
            nodeKeys[Math.min(nodeKeys.length - 2, 7)],
            nodeKeys[nodeKeys.length - 1]
        ].filter((val, idx, self) => val && self.indexOf(val) === idx && val !== destId);

        this.customLocations.forEach(loc => {
            if (city.nodes[loc.nodeId] && !sampleOrigins.includes(loc.nodeId) && loc.nodeId !== destId) {
                sampleOrigins.push(loc.nodeId);
            }
        });

        sampleOrigins.forEach(originId => {
            const originNode = city.nodes[originId];
            if (!originNode) return;

            const comparison = this.traffic.calculateRouteComparison(originId, destId);
            if (!comparison) return;

            matrix.push(this.buildMetricsRow({
                originId,
                originName: originNode.name,
                destId,
                destName: destNode ? destNode.name : 'Central Destination',
                standardMins: comparison.standardRoute.totalMinutes,
                smartMins: comparison.smartRoute.totalMinutes
            }));
        });

        // Include custom geocoded addresses for this city
        const customForCity = this.getCustomAddressesForCity(this.traffic.currentCityId);
        customForCity.forEach(custom => {
            const nearestId = city.nodes[custom.nearestNodeId] ? custom.nearestNodeId : nodeKeys[0];
            let graphStd = 0;
            let graphSmart = 0;
            if (nearestId !== destId) {
                const comp = this.traffic.calculateRouteComparison(nearestId, destId);
                if (comp) {
                    graphStd = comp.standardRoute.totalMinutes;
                    graphSmart = comp.smartRoute.totalMinutes;
                }
            }

            const approachStd = Math.max(2, Math.round(custom.approachMinutes * 1.25));
            const approachSmart = Math.max(2, custom.approachMinutes);

            matrix.push(this.buildMetricsRow({
                originId: custom.id,
                originName: custom.name,
                destId,
                destName: destNode ? destNode.name : 'Central Destination',
                standardMins: graphStd + approachStd,
                smartMins: graphSmart + approachSmart,
                isCustom: true,
                customId: custom.id,
                customDisplayName: custom.displayName
            }));
        });

        const totalWeeklyStandard = matrix.reduce((acc, m) => acc + m.weeklyHoursStandard, 0);
        const avgWeeklyHours = matrix.length > 0 ? Math.round((totalWeeklyStandard / matrix.length) * 10) / 10 : 0;
        const totalWeeklySaved = matrix.reduce((acc, m) => acc + m.weeklyHoursSaved, 0);
        const avgWeeklyHoursSaved = matrix.length > 0 ? Math.round((totalWeeklySaved / matrix.length) * 10) / 10 : 0;
        const totalAnnualMyr = matrix.reduce((acc, m) => acc + m.annualMyrSaved, 0);
        const avgAnnualMyrSaved = matrix.length > 0 ? Math.round(totalAnnualMyr / matrix.length) : 0;

        return {
            destination: destNode ? destNode.name : 'City Center',
            destinationId: destId,
            matrix,
            summary: {
                avgWeeklyHours,
                avgWeeklyHoursSaved,
                avgAnnualHoursSpent: Math.round(avgWeeklyHours * 48),
                avgAnnualHoursReclaimed: Math.round(avgWeeklyHoursSaved * 48),
                avgAnnualMyrSaved,
                peakHourPenaltyPercent: 42
            }
        };
    }

    /**
     * Export Commute Analysis report as downloadable CSV
     */
    generateCSV(matrixResult) {
        if (!matrixResult || !matrixResult.matrix) return '';
        let csv = 'Origin Location,Destination,Standard (Mins),Smart Bypass (Mins),Saved (Mins),Weekly Standard (Hrs),Weekly Bypass (Hrs),Annual Hours Saved,Annual MYR Saved (RM)\n';
        matrixResult.matrix.forEach(m => {
            const safeOrigin = String(m.originName || '').replace(/"/g, '""');
            const safeDest = String(m.destName || '').replace(/"/g, '""');
            csv += `"${safeOrigin}","${safeDest}",${m.standardMinutes},${m.smartMinutes},${m.minutesSavedPerTrip},${m.weeklyHoursStandard},${m.weeklyHoursSmart},${m.annualHoursSaved},${m.annualMyrSaved}\n`;
        });
        return csv;
    }

    /**
     * Compute departure time recommendations to minimize weekly hours
     */
    getDepartureRecommendations(originId, destId) {
        const route = (originId && destId && originId !== destId)
            ? this.traffic.findRoute(originId, destId, true)
            : null;
        const baseMin = route ? Math.max(8, Math.round(route.totalMinutes * 0.85)) : 22;

        const timeSlots = [
            { labelKey: 'dep.early_bird', label: '6:45 AM (Early Bird)', hour: 6.75, statusKey: 'dep.status_fastest', status: 'Fastest', factor: 0.65 },
            { labelKey: 'dep.shoulder', label: '7:30 AM (Shoulder Peak)', hour: 7.5, statusKey: 'dep.status_moderate', status: 'Moderate', factor: 0.85 },
            { labelKey: 'dep.peak_am', label: '8:30 AM (Peak Rush Hour)', hour: 8.5, statusKey: 'dep.status_heaviest', status: 'Heaviest Jam', factor: 1.45 },
            { labelKey: 'dep.post_peak', label: '9:45 AM (Post-Peak)', hour: 9.75, statusKey: 'dep.status_smooth', status: 'Smooth Flow', factor: 0.75 },
            { labelKey: 'dep.midday', label: '1:00 PM (Midday)', hour: 13.0, statusKey: 'dep.status_normal', status: 'Normal Flow', factor: 0.80 },
            { labelKey: 'dep.peak_pm', label: '6:00 PM (Evening Rush)', hour: 18.0, statusKey: 'dep.status_high_delay', status: 'High Delay', factor: 1.40 },
            { labelKey: 'dep.night', label: '8:30 PM (Evening Night)', hour: 20.5, statusKey: 'dep.status_breeze', status: 'Breeze', factor: 0.60 }
        ];

        return timeSlots.map(slot => {
            const estMin = Math.round(baseMin * slot.factor);
            return {
                time: window.i18n ? window.i18n.t(slot.labelKey) : slot.label,
                labelKey: slot.labelKey,
                hour: slot.hour,
                estimatedMinutes: estMin,
                status: window.i18n ? window.i18n.t(slot.statusKey) : slot.status,
                statusKey: slot.statusKey,
                isRecommended: slot.factor <= 0.75
            };
        });
    }
}

window.CommuteCalculator = CommuteCalculator;
