/**
 * CityRover - Tourist Hotspots & Food Discovery Engine
 * Core feature: finding landmarks, famous street food, dining, and cafes with 3D previews,
 * food roulette generator, custom hidden gem additions, and seamless route pit-stop integration
 */

const ONLINE_HOTSPOTS_STORAGE_KEY = 'cityrover_online_hotspots_v1';
const LOCAL_SERVER_ORIGIN = window.location.protocol === 'http:' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname)
    ? window.location.origin
    : '';
const OVERPASS_API_URL = LOCAL_SERVER_ORIGIN
    ? `${LOCAL_SERVER_ORIGIN}/api/overpass`
    : 'https://overpass-api.de/api/interpreter';
const DIRECT_OVERPASS_MIRRORS = [
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter'
];

class DiscoveryEngine {
    constructor() {
        this.currentCityId = 'kuala_lumpur';
        this.selectedCategory = 'all';
        this.searchQuery = '';
        this.priceFilter = 'all';
        this.dietaryFilter = 'all';
        this.alongRouteOnly = false;
        this.savedHotspots = new Set();
        this.customUserHotspots = [];
        this.onlineHotspotsByCity = {};
        this.activePitStop = null;

        // Load saved favorites from local storage
        try {
            const saved = localStorage.getItem('cityrover_saved_hotspots');
            if (saved) {
                JSON.parse(saved).forEach(id => this.savedHotspots.add(id));
            }
            const customSpots = localStorage.getItem('cityrover_custom_hotspots');
            if (customSpots) {
                this.customUserHotspots = JSON.parse(customSpots);
            }
        } catch (e) {
            console.warn('LocalStorage unavailable');
        }

        try {
            const cached = JSON.parse(localStorage.getItem(ONLINE_HOTSPOTS_STORAGE_KEY) || '{}');
            Object.keys(cached).forEach(cityId => {
                if (!APP_DATA.cities[cityId] || !Array.isArray(cached[cityId])) return;
                this.onlineHotspotsByCity[cityId] = cached[cityId].filter(spot => this.isValidOnlineHotspot(spot, cityId));
            });
        } catch (error) {
            console.warn('Could not read cached online places.', error);
        }
    }

    setCity(cityId) {
        this.currentCityId = cityId;
        this.activePitStop = null;
    }

    setCategory(category) {
        this.selectedCategory = category;
    }

    setSearch(query) {
        this.searchQuery = (query || '').toLowerCase().trim();
    }

    setPriceFilter(price) {
        this.priceFilter = price;
    }

    setDietaryFilter(diet) {
        this.dietaryFilter = diet;
    }

    setAlongRouteOnly(enabled) {
        this.alongRouteOnly = enabled;
    }

    setPitStop(hotspot) {
        this.activePitStop = hotspot;
    }

    clearPitStop() {
        this.activePitStop = null;
    }

    toggleFavorite(hotspotId) {
        if (this.savedHotspots.has(hotspotId)) {
            this.savedHotspots.delete(hotspotId);
        } else {
            this.savedHotspots.add(hotspotId);
        }
        try {
            localStorage.setItem('cityrover_saved_hotspots', JSON.stringify(Array.from(this.savedHotspots)));
        } catch (e) {}
    }

    isFavorite(hotspotId) {
        return this.savedHotspots.has(hotspotId);
    }

    getOnlineHotspots(cityId = this.currentCityId) {
        return this.onlineHotspotsByCity[cityId] || [];
    }

    getCityHotspots(cityId = this.currentCityId) {
        const city = APP_DATA.cities[cityId];
        if (!city || !city.hotspots) return [];
        return [...city.hotspots, ...this.getOnlineHotspots(cityId)];
    }

    normalizeOnlineElements(cityId, elements) {
        const city = APP_DATA.cities[cityId];
        if (!city || !Array.isArray(elements)) return [];

        const seen = new Set();
        return elements.reduce((spots, element) => {
            const tags = element && element.tags;
            const type = element && element.type;
            const id = element && Number(element.id);
            if (!tags || !['node', 'way', 'relation'].includes(type) || !Number.isSafeInteger(id) || id <= 0) return spots;

            const name = String(tags['name:en'] || tags.name || tags['name:ms'] || '').trim();
            if (!name) return spots;

            const center = element.center || {};
            const lat = Number(element.lat != null ? element.lat : center.lat);
            const lng = Number(element.lon != null ? element.lon : center.lon);
            if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return spots;

            const uniqueId = `${type}_${id}`;
            if (seen.has(uniqueId)) return spots;
            seen.add(uniqueId);

            const tourismType = tags.tourism || tags.historic || tags.leisure;
            const amenity = tags.amenity || '';
            const shop = tags.shop || '';
            const category = tourismType ? 'attraction' :
                (amenity === 'cafe' || ['bakery', 'coffee', 'tea', 'confectionery', 'pastry'].includes(shop) ? 'cafe' :
                    (['fast_food', 'food_court', 'ice_cream'].includes(amenity) ? 'street_food' : 'food'));
            const cuisine = String(tags.cuisine || '');
            const displayType = tourismType || amenity || shop;
            const description = String(
                tags['description:en'] || tags.description || tags['description:ms'] ||
                `OpenStreetMap listing${displayType ? `: ${displayType.replace(/_/g, ' ')}` : ''}.`
            );
            const isDuplicate = (city.hotspots || []).some(spot =>
                spot.name && spot.name.trim().toLowerCase() === name.toLowerCase() &&
                this.calculateDistanceKm(lat, lng, spot.lat, spot.lng) < 0.15
            );
            if (isDuplicate) return spots;

            const nameZh = tags['name:zh-Hans'] || tags['name:zh'];
            const nameZhTw = tags['name:zh-Hant'] || tags['name:zh'];
            const sourceUrl = `https://www.openstreetmap.org/${type}/${id}`;
            const rawWebsite = typeof tags.website === 'string' && /^https?:\/\//i.test(tags.website.trim())
                ? tags.website.trim()
                : '';
            const rawWikipedia = typeof tags.wikipedia === 'string' ? tags.wikipedia.trim() : '';
            const wikipediaUrl = rawWikipedia && rawWikipedia.includes(':')
                ? `https://en.wikipedia.org/wiki/${encodeURIComponent(rawWikipedia.split(':').slice(1).join(':').replace(/ /g, '_'))}`
                : '';

            spots.push({
                id: `osm_${cityId}_${type}_${id}`,
                name,
                name_zh: nameZh || '',
                name_zh_tw: nameZhTw || '',
                category,
                cuisine,
                lat,
                lng,
                rating: null,
                reviews: null,
                price: tags.price || '—',
                hours: tags.opening_hours || 'Not listed',
                crowd: 'Unknown',
                halal: tags['diet:halal'] === 'yes' || tags.halal === 'yes',
                vegetarian: tags['diet:vegetarian'] === 'yes' || tags['diet:vegan'] === 'yes',
                outdoorSeating: tags.outdoor_seating === 'yes',
                wheelchair: tags.wheelchair === 'yes',
                streetAddress: tags['addr:street'] || '',
                website: rawWebsite,
                wikipediaUrl,
                wikidata: tags.wikidata || '',
                specialties: cuisine ? cuisine.split(/[;,]/).map(value => value.trim()).filter(Boolean).slice(0, 3) : [],
                description,
                description_zh: tags['description:zh-Hans'] || tags['description:zh'] || '',
                description_zh_tw: tags['description:zh-Hant'] || tags['description:zh'] || '',
                image: '',
                source: 'OpenStreetMap',
                sourceUrl
            });
            return spots;
        }, []);
    }

    isValidOnlineHotspot(spot, cityId) {
        return Boolean(
            spot &&
            typeof spot.id === 'string' &&
            spot.id.startsWith(`osm_${cityId}_`) &&
            spot.source === 'OpenStreetMap' &&
            /^https:\/\/www\.openstreetmap\.org\/(?:node|way|relation)\/\d+$/.test(spot.sourceUrl) &&
            typeof spot.name === 'string' &&
            typeof spot.description === 'string' &&
            typeof spot.price === 'string' &&
            typeof spot.hours === 'string' &&
            typeof spot.crowd === 'string' &&
            Array.isArray(spot.specialties) &&
            spot.specialties.every(specialty => typeof specialty === 'string') &&
            typeof spot.image === 'string' &&
            (!spot.image || spot.image.startsWith('https://')) &&
            ['attraction', 'street_food', 'food', 'cafe'].includes(spot.category) &&
            Number.isFinite(spot.lat) &&
            Number.isFinite(spot.lng)
        );
    }

    replaceOnlineHotspots(cityId, spots, persist = true) {
        if (!APP_DATA.cities[cityId] || !Array.isArray(spots)) {
            throw new Error(`Cannot save online places for unknown city: ${cityId}`);
        }
        this.onlineHotspotsByCity[cityId] = spots.filter(spot => this.isValidOnlineHotspot(spot, cityId));
        if (!persist) return true;

        try {
            localStorage.setItem(ONLINE_HOTSPOTS_STORAGE_KEY, JSON.stringify(this.onlineHotspotsByCity));
            return true;
        } catch (error) {
            console.error('Could not save online places in this browser.', error);
            return false;
        }
    }

    async fetchOverpassJson(url, query, timeoutMs = 35000) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        let response;
        try {
            response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8'
                },
                body: `data=${encodeURIComponent(query)}`,
                signal: controller.signal
            });
        } catch (error) {
            if (error.name === 'AbortError') {
                throw new Error('The OpenStreetMap search timed out. Please try again later.');
            }
            throw new Error(`Could not reach OpenStreetMap: ${error.message}`);
        } finally {
            clearTimeout(timeoutId);
        }

        if (!response.ok) {
            if (response.status === 406 && window.location.protocol === 'file:') {
                const message = window.i18n
                    ? window.i18n.t('disc.proxy_required')
                    : 'Start CityRover with launch.bat or launch.ps1 to enable online place search.';
                const proxyError = new Error(message);
                proxyError.isProxyRequired = true;
                throw proxyError;
            }
            const contentType = response.headers.get('content-type') || '';
            if (contentType.includes('application/json')) {
                const errorPayload = await response.json();
                if (errorPayload && typeof errorPayload.error === 'string') {
                    throw new Error(errorPayload.error);
                }
            }
            throw new Error(`OpenStreetMap returned HTTP ${response.status}. Please try again later.`);
        }

        let payload;
        try {
            payload = await response.json();
        } catch (error) {
            throw new Error(`OpenStreetMap returned invalid data: ${error.message}`);
        }
        if (!payload || !Array.isArray(payload.elements)) {
            throw new Error('OpenStreetMap response did not contain a places list.');
        }
        return payload;
    }

    async fetchLocalFallbackPlaces(lat, lng, cityName) {
        if (!LOCAL_SERVER_ORIGIN) return null;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 20000);
        try {
            const url = `${LOCAL_SERVER_ORIGIN}/api/places?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&city=${encodeURIComponent(cityName || '')}`;
            const response = await fetch(url, {
                headers: { 'Accept': 'application/json' },
                signal: controller.signal
            });
            if (!response.ok) return null;
            const payload = await response.json();
            return payload && Array.isArray(payload.elements) ? payload : null;
        } catch {
            return null;
        } finally {
            clearTimeout(timeoutId);
        }
    }

    async loadOnlineHotspots(cityId = this.currentCityId) {
        const city = APP_DATA.cities[cityId];
        if (!city || !Array.isArray(city.coords)) {
            throw new Error(`Cannot search for places in unknown city: ${cityId}`);
        }

        const [lat, lng] = city.coords;
        const radius = 2500;
        const query = `[out:json][timeout:14];
(
  node(around:${radius},${lat},${lng})["tourism"~"^(attraction|museum|gallery|zoo|aquarium|theme_park|viewpoint|artwork)$"];
  node(around:${radius},${lat},${lng})["historic"~"^(monument|memorial|castle|ruins|archaeological_site|heritage)$"];
  node(around:${radius},${lat},${lng})["leisure"~"^(park|garden|water_park|nature_reserve)$"];
  node(around:${radius},${lat},${lng})["amenity"~"^(restaurant|cafe|fast_food|food_court|ice_cream)$"];
  node(around:${radius},${lat},${lng})["shop"~"^(bakery|coffee|tea|confectionery|pastry)$"];
);
out body 120;`;

        let payload = null;
        let lastError = null;
        const urls = LOCAL_SERVER_ORIGIN ? [OVERPASS_API_URL] : DIRECT_OVERPASS_MIRRORS;

        for (const url of urls) {
            try {
                const candidate = await this.fetchOverpassJson(url, query, LOCAL_SERVER_ORIGIN ? 35000 : 18000);
                if (candidate && Array.isArray(candidate.elements) && candidate.elements.length > 0) {
                    payload = candidate;
                    break;
                }
                if (!payload) payload = candidate;
            } catch (error) {
                lastError = error;
                if (error && error.isProxyRequired) {
                    throw error;
                }
            }
        }

        if ((!payload || !Array.isArray(payload.elements) || payload.elements.length === 0) && LOCAL_SERVER_ORIGIN) {
            const fallbackPayload = await this.fetchLocalFallbackPlaces(lat, lng, city.name);
            if (fallbackPayload && fallbackPayload.elements.length > 0) {
                payload = fallbackPayload;
            }
        }

        if (!payload) {
            throw lastError || new Error('Could not reach OpenStreetMap right now. Please try again later.');
        }

        const spots = this.normalizeOnlineElements(cityId, payload.elements);
        return {
            count: spots.length,
            persisted: this.replaceOnlineHotspots(cityId, spots)
        };
    }

    addCustomHotspot(spotData) {
        const spot = {
            id: 'custom_' + Date.now(),
            name: spotData.name || 'My Hidden Gem',
            category: spotData.category || 'street_food',
            cuisine: spotData.cuisine || 'Local Specialty',
            lat: spotData.lat,
            lng: spotData.lng,
            rating: 5.0,
            reviews: 1,
            price: spotData.price || '$$',
            hours: '10:00 AM - 10:00 PM',
            crowd: 'Moderate',
            specialties: spotData.specialties || ['Signature Dish'],
            description: spotData.description || 'Custom user-saved hotspot.',
            image: spotData.image || 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=600&q=80',
            isMustVisit: true,
            isUserCreated: true
        };
        this.customUserHotspots.push(spot);
        try {
            localStorage.setItem('cityrover_custom_hotspots', JSON.stringify(this.customUserHotspots));
        } catch (e) {}
        return spot;
    }

    /**
     * Spin the Food Roulette: randomly picks an authentic food or tourist spot
     */
    spinFoodRoulette(currentRoute = null) {
        const spots = this.getFilteredHotspots(currentRoute);
        const foodSpots = spots.filter(s => s.category === 'food' || s.category === 'street_food' || s.category === 'cafe');
        const pool = foodSpots.length > 0 ? foodSpots : spots;
        if (pool.length === 0) return null;
        return pool[Math.floor(Math.random() * pool.length)];
    }

    /**
     * Filter hotspots for the current city
     */
    getFilteredHotspots(currentRoute = null) {
        const city = APP_DATA.cities[this.currentCityId];
        if (!city || !city.hotspots) return [];

        const allCitySpots = [...this.getCityHotspots(), ...this.customUserHotspots.filter(s => {
            // Check if coordinates roughly match city bounding
            return Math.abs(s.lat - city.coords[0]) < 0.5 && Math.abs(s.lng - city.coords[1]) < 0.5;
        })];

        return allCitySpots.filter(spot => {
            // Category check
            if (this.selectedCategory === 'favorites') {
                if (!this.savedHotspots.has(spot.id)) return false;
            } else if (this.selectedCategory !== 'all') {
                if (this.selectedCategory === 'food_all') {
                    if (spot.category !== 'food' && spot.category !== 'street_food') return false;
                } else if (spot.category !== this.selectedCategory) {
                    return false;
                }
            }

            // Price filter
            if (this.priceFilter !== 'all' && spot.price !== this.priceFilter) {
                return false;
            }

            // Search query check (bilingual EN + ZH + specialties + street)
            if (this.searchQuery) {
                const query = this.searchQuery;
                const zhEntry = (APP_DATA.ZH_LOCALIZATIONS && APP_DATA.ZH_LOCALIZATIONS.hotspots && APP_DATA.ZH_LOCALIZATIONS.hotspots[spot.id]) || {};
                const zhCn = zhEntry['zh-CN'] || {};
                const zhTw = zhEntry['zh-TW'] || {};
                const searchableFields = [
                    spot.name,
                    spot.name_zh,
                    spot.name_zh_tw,
                    zhCn.name,
                    zhTw.name,
                    spot.cuisine,
                    zhCn.cuisine,
                    zhTw.cuisine,
                    spot.description,
                    zhCn.description,
                    zhTw.description,
                    spot.streetAddress,
                    ...(Array.isArray(spot.specialties) ? spot.specialties : []),
                    ...(Array.isArray(zhCn.specialties) ? zhCn.specialties : []),
                    ...(Array.isArray(zhTw.specialties) ? zhTw.specialties : [])
                ];
                const matched = searchableFields.some(val =>
                    typeof val === 'string' && val.toLowerCase().includes(query)
                );
                if (!matched) {
                    return false;
                }
            }

            // Along route check
            if (this.alongRouteOnly && currentRoute && currentRoute.path) {
                const isNear = this.isNearRoute(spot.lat, spot.lng, currentRoute.path);
                if (!isNear) return false;
            }

            return true;
        });
    }

    /**
     * Compute if a point is within roughly 1.4 km of any route node
     */
    isNearRoute(lat, lng, routePath) {
        for (const step of routePath) {
            const d1 = this.calculateDistanceKm(lat, lng, step.coordsFrom[0], step.coordsFrom[1]);
            const d2 = this.calculateDistanceKm(lat, lng, step.coordsTo[0], step.coordsTo[1]);
            if (d1 < 1.4 || d2 < 1.4) return true;
        }
        return false;
    }

    calculateDistanceKm(lat1, lon1, lat2, lon2) {
        const R = 6371; // Earth radius in km
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                  Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                  Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    }

    /**
     * Evaluate whether a venue is currently open from curated or OSM opening_hours strings
     * Returns 'open' | 'closed' | 'unknown'
     */
    isOpenNow(hoursStr, now = new Date()) {
        if (!hoursStr || typeof hoursStr !== 'string') return 'unknown';
        const trimmed = hoursStr.trim();
        if (!trimmed || /not listed/i.test(trimmed)) return 'unknown';
        if (/^24\/7$/i.test(trimmed)) return 'open';

        // Match 12-hour format like "10:00 AM - 10:00 PM" or "5:00 PM - 2:00 AM"
        const match12 = trimmed.match(/(\d{1,2}):(\d{2})\s*(AM|PM)\s*-\s*(\d{1,2}):(\d{2})\s*(AM|PM)/i);
        // Match 24-hour format like "08:30-22:00" or "Mo-Su 10:00-22:00"
        const match24 = !match12 ? trimmed.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/) : null;

        let openMins = null;
        let closeMins = null;

        if (match12) {
            let h1 = parseInt(match12[1], 10) % 12;
            if (match12[3].toUpperCase() === 'PM') h1 += 12;
            const m1 = parseInt(match12[2], 10);

            let h2 = parseInt(match12[4], 10) % 12;
            if (match12[6].toUpperCase() === 'PM') h2 += 12;
            const m2 = parseInt(match12[5], 10);

            openMins = h1 * 60 + m1;
            closeMins = h2 * 60 + m2;
        } else if (match24) {
            openMins = parseInt(match24[1], 10) * 60 + parseInt(match24[2], 10);
            closeMins = parseInt(match24[3], 10) * 60 + parseInt(match24[4], 10);
        }

        if (openMins === null || closeMins === null) return 'unknown';

        const nowMins = now.getHours() * 60 + now.getMinutes();
        if (closeMins < openMins) {
            // Spans past midnight (e.g. 5:00 PM - 2:00 AM)
            return (nowMins >= openMins || nowMins <= closeMins) ? 'open' : 'closed';
        }
        return (nowMins >= openMins && nowMins <= closeMins) ? 'open' : 'closed';
    }

    /**
     * Find nearest street graph node to this hotspot for route planning
     */
    findNearestNode(hotspot) {
        const city = APP_DATA.cities[this.currentCityId];
        if (!city || !city.nodes) return null;

        let nearestNode = null;
        let minDistance = Infinity;

        Object.values(city.nodes).forEach(node => {
            const dist = this.calculateDistanceKm(hotspot.lat, hotspot.lng, node.coords[0], node.coords[1]);
            if (dist < minDistance) {
                minDistance = dist;
                nearestNode = node;
            }
        });

        return nearestNode;
    }
}

window.DiscoveryEngine = DiscoveryEngine;
