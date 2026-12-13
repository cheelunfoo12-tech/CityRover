/**
 * CityRover - Main Application Controller & UI State Orchestrator
 * Full Feature Suite: Street Traffic Navigation, Jam Avoidance, 3D Street View,
 * Commute Matrix & Hours Spent Calculator, Weather Impact Advisory, and Tourist & Food Discovery
 */

const LOCATION_ROUTE_SNAP_LIMIT_KM = 30;

class CityRoverApp {
    constructor() {
        this.traffic = new TrafficEngine();
        this.discovery = new DiscoveryEngine();
        this.commute = new CommuteCalculator(this.traffic);
        this.mapCtrl = null;
        this.streetView = null;
        this.real3d = null;
        this.view3dMode = 'real'; // 'real' (MapLibre 3D buildings) | 'arcade' (Three.js)
        this.weather = null;

        // Navigation state
        this.currentCityId = 'kuala_lumpur';
        this.originNodeId = 'N1';
        this.destNodeId = 'N12';
        this.activePitStops = []; // [{ spot, nearestNodeId }]
        this.activeComparison = null;
        this.activeOsrmData = null;
        this.navRenderToken = 0;
        this.commuteChart = null;
        this.deviceLocationWatchId = null;
        this.deviceLocationStatusKey = 'nav.location_idle';
        this.deviceLocationOriginActive = false;
        this.locationRouteInitialized = false;
        this.deviceLocationCoords = null;

        document.addEventListener('DOMContentLoaded', () => this.init());
    }

    async init() {
        console.log('Initializing CityRover Web App...');

        const langSelect = document.getElementById('lang-select');
        if (langSelect) {
            langSelect.value = window.i18n.getLanguage();
            langSelect.addEventListener('change', (e) => {
                window.i18n.setLanguage(e.target.value);
            });
        }
        window.i18n.applyToDOM();
        this.updateDeviceLocationControls();
        window.i18n.onLanguageChange(() => this.refreshLocalizedUI());

        // Initialize Map
        this.mapCtrl = new MapController('leaflet-map');

        // Initialize 3D Street View (Arcade Three.js + Real 3D MapLibre Buildings)
        this.streetView = new StreetView3D('streetview-canvas-container');
        this.real3d = typeof Real3DBuildingsView !== 'undefined'
            ? new Real3DBuildingsView('real3d-canvas-container')
            : null;
        if (!this.real3d || typeof maplibregl === 'undefined') {
            this.view3dMode = 'arcade';
        }

        // Initialize Weather
        this.weather = new WeatherModule(this.traffic, this.streetView);

        // Bind UI Elements
        this.bindEvents();

        // Load Initial City Data
        this.loadCity(this.currentCityId);

        // Fetch Live Weather for initial city
        this.weather.fetchLiveWeather(this.currentCityId);

        // Render initial route, discovery & commute
        this.calculateAndRenderNavigation();
        this.renderDiscoveryList();
        this.renderCommuteMatrix();
        this.updateWeatherUI();

        console.log('CityRover initialized successfully.');
    }

    bindEvents() {
        // City Selector
        const citySelect = document.getElementById('city-select');
        if (citySelect) {
            citySelect.addEventListener('change', (e) => {
                this.loadCity(e.target.value);
            });
        }

        // Navigation Origin & Destination selects
        const originSelect = document.getElementById('nav-origin-select');
        const destSelect = document.getElementById('nav-dest-select');
        
        if (originSelect) {
            originSelect.addEventListener('change', (e) => {
                this.originNodeId = e.target.value;
                this.deviceLocationOriginActive = false;
                this.locationRouteInitialized = false;
                this.calculateAndRenderNavigation();
                this.renderDiscoveryList();
                this.renderMapHotspots();
            });
        }
        if (destSelect) {
            destSelect.addEventListener('change', (e) => {
                this.destNodeId = e.target.value;
                this.calculateAndRenderNavigation();
                this.renderCommuteMatrix();
            });
        }
        const deviceLocationButton = document.getElementById('btn-use-device-location');
        if (deviceLocationButton) {
            deviceLocationButton.addEventListener('click', () => this.toggleDeviceLocation());
        }

        // Clear All Pit Stops Button
        const clearPitBtn = document.getElementById('btn-clear-pitstop');
        if (clearPitBtn) {
            clearPitBtn.addEventListener('click', () => {
                this.activePitStops = [];
                this.renderPitStopsBanner();
                this.calculateAndRenderNavigation();
                this.showToast(window.i18n.t('dyn.pitstops_cleared'), 'info');
            });
        }

        // Avoid Traffic Jam Toggle Switch
        const bypassToggle = document.getElementById('toggle-avoid-jams');
        if (bypassToggle) {
            bypassToggle.addEventListener('change', (e) => {
                this.traffic.setAvoidTrafficJam(e.target.checked);
                this.calculateAndRenderNavigation();
            });
        }

        // Time of Day Slider (Rush Hour Simulation)
        const timeSlider = document.getElementById('time-of-day-slider');
        const timeDisplay = document.getElementById('time-display-label');
        if (timeSlider) {
            timeSlider.addEventListener('input', (e) => {
                const hour = parseFloat(e.target.value);
                const hrs = Math.floor(hour);
                const mins = Math.round((hour - hrs) * 60);
                const ampm = hrs >= 12 ? 'PM' : 'AM';
                const formattedHrs = hrs % 12 === 0 ? 12 : hrs % 12;
                const formattedMins = mins < 10 ? '0' + mins : mins;
                
                if (timeDisplay) {
                    if (window.i18n.getLanguage() === 'zh-CN') {
                        timeDisplay.textContent = `${hrs}:${formattedMins}`;
                    } else {
                        timeDisplay.textContent = `${formattedHrs}:${formattedMins} ${ampm}`;
                    }
                }

                this.traffic.setTimeOfDay(hour);
                this.mapCtrl.renderTrafficNetwork(this.traffic);
                this.calculateAndRenderNavigation();
                this.renderCommuteMatrix();
            });
        }

        // Incident Generator Button
        const incidentBtn = document.getElementById('btn-trigger-incident');
        if (incidentBtn) {
            incidentBtn.addEventListener('click', () => {
                const inc = this.traffic.triggerIncident();
                if (inc) {
                    this.mapCtrl.renderTrafficNetwork(this.traffic);
                    this.calculateAndRenderNavigation();
                    this.showToast(window.i18n.t('dyn.incident_reported', { street: inc.street }), 'warning');
                }
            });
        }

        const clearIncidentsBtn = document.getElementById('btn-clear-incidents');
        if (clearIncidentsBtn) {
            clearIncidentsBtn.addEventListener('click', () => {
                this.traffic.clearIncidents();
                this.mapCtrl.renderTrafficNetwork(this.traffic);
                this.calculateAndRenderNavigation();
                this.showToast(window.i18n.t('dyn.incidents_cleared'), 'info');
            });
        }

        // Main Tab Switching
        const tabBtns = document.querySelectorAll('.nav-tab-btn');
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                tabBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                const targetTab = btn.getAttribute('data-tab');
                document.querySelectorAll('.tab-panel').forEach(panel => {
                    panel.classList.remove('active');
                });
                const activePanel = document.getElementById(`panel-${targetTab}`);
                if (activePanel) activePanel.classList.add('active');

                if (targetTab === 'commute') {
                    this.renderCommuteMatrix();
                } else if (targetTab === 'discovery') {
                    this.renderDiscoveryList();
                }
            });
        });

        // 3D Street View Modal Controls
        const open3dBtn = document.getElementById('btn-open-3d-view');
        const modal3d = document.getElementById('streetview-modal');
        const close3dBtn = document.getElementById('btn-close-3d');
        const toggle3dModeBtn = document.getElementById('btn-toggle-3d-mode');

        if (open3dBtn && modal3d) {
            open3dBtn.addEventListener('click', () => {
                this.open3DModal(null);
            });
        }

        if (close3dBtn && modal3d) {
            close3dBtn.addEventListener('click', () => {
                modal3d.classList.remove('open');
                if (this.real3d) this.real3d.stopCruiseDrive();
                if (this.streetView) this.streetView.stopCruiseDrive();
            });
        }

        if (toggle3dModeBtn) {
            toggle3dModeBtn.addEventListener('click', () => {
                if (this.view3dMode === 'real') {
                    this.view3dMode = 'arcade';
                } else if (this.real3d && typeof maplibregl !== 'undefined') {
                    this.view3dMode = 'real';
                } else {
                    this.showToast(window.i18n.t('hud.real3d_offline'), 'warning');
                    return;
                }
                const currentHotspot = (this.real3d && this.real3d.activeHotspot) || (this.streetView && this.streetView.activeHotspot) || null;
                this.open3DModal(currentHotspot);
            });
        }

        const realStreetViewBtn = document.getElementById('btn-open-real-streetview');
        if (realStreetViewBtn) {
            realStreetViewBtn.addEventListener('click', () => {
                const coords = (this.view3dMode === 'real' && this.real3d)
                    ? this.real3d.getActiveGeoCoords(this.currentCityId)
                    : this.streetView.getActiveGeoCoords(this.currentCityId);
                const url = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${coords.lat},${coords.lng}`;
                window.open(url, '_blank', 'noopener,noreferrer');
            });
        }

        // 3D Audio Mute Button
        const audioMuteBtn = document.getElementById('btn-audio-mute');
        if (audioMuteBtn) {
            audioMuteBtn.addEventListener('click', () => {
                const isMuted = this.streetView.toggleMute();
                audioMuteBtn.textContent = isMuted
                    ? `🔇 ${window.i18n.t('dyn.sound_off')}`
                    : `🔊 ${window.i18n.t('dyn.sound_on')}`;
                audioMuteBtn.style.color = isMuted ? '#fca5a5' : '#ffffff';
            });
        }

        // 3D Drive Simulation Speed Controls
        const drivePlayBtn = document.getElementById('btn-drive-play');
        const driveSpeedBtn = document.getElementById('btn-drive-speed');
        if (drivePlayBtn) {
            drivePlayBtn.addEventListener('click', () => {
                if (this.view3dMode === 'real' && this.real3d) {
                    if (this.real3d.isDriving) {
                        this.real3d.pauseCruiseDrive();
                        drivePlayBtn.innerHTML = `▶️ ${window.i18n.t('dyn.drive_cruise')}`;
                    } else {
                        if (this.real3d.activeHotspot || !this.real3d.trackPoints.length) {
                            const routeToDrive = this.getActive3DRoute();
                            const hotspots = this.discovery.getCityHotspots(this.currentCityId);
                            if (routeToDrive) this.real3d.startCruiseDrive(routeToDrive, this.activeOsrmData, hotspots);
                        } else {
                            this.real3d.resumeCruiseDrive();
                        }
                        drivePlayBtn.innerHTML = `⏸️ ${window.i18n.t('dyn.pause')}`;
                    }
                    return;
                }

                if (this.streetView.isDriving) {
                    this.streetView.stopCruiseDrive();
                    drivePlayBtn.innerHTML = `▶️ ${window.i18n.t('dyn.drive_cruise')}`;
                } else {
                    const routeToDrive = this.getActive3DRoute();
                    const hotspots = this.discovery.getCityHotspots(this.currentCityId);
                    if (routeToDrive) this.streetView.startCruiseDrive(routeToDrive, hotspots);
                    drivePlayBtn.innerHTML = `⏸️ ${window.i18n.t('dyn.pause')}`;
                }
            });
        }
        if (driveSpeedBtn) {
            let speedIdx = 0;
            const speeds = [1.0, 2.0, 4.0];
            driveSpeedBtn.addEventListener('click', () => {
                speedIdx = (speedIdx + 1) % speeds.length;
                const spd = speeds[speedIdx];
                if (this.streetView) this.streetView.setDriveSpeed(spd);
                if (this.real3d) this.real3d.setDriveSpeed(spd);
                driveSpeedBtn.textContent = window.i18n.t('dyn.speed_mult', { speed: spd.toFixed(1) });
            });
        }

        const driveCamBtn = document.getElementById('btn-drive-camera');
        if (driveCamBtn) {
            driveCamBtn.addEventListener('click', () => {
                if (this.streetView) this.streetView.toggleCameraMode();
            });
        }

        const spotStopBtn = document.getElementById('btn-hud-spot-stop');
        if (spotStopBtn) {
            spotStopBtn.addEventListener('click', () => {
                if (this.streetView && this.streetView.nearbyHotspot) {
                    const spot = this.streetView.nearbyHotspot;
                    this.streetView.focusHotspot(spot);
                    if (drivePlayBtn) drivePlayBtn.innerHTML = `▶️ ${window.i18n.t('dyn.drive_cruise')}`;
                }
            });
        }

        const replayBtn = document.getElementById('btn-hud-replay');
        if (replayBtn) {
            replayBtn.addEventListener('click', () => {
                const routeToDrive = this.getActive3DRoute();
                const hotspots = this.discovery.getCityHotspots(this.currentCityId);
                if (this.streetView && routeToDrive) {
                    this.streetView.startCruiseDrive(routeToDrive, hotspots);
                    if (drivePlayBtn) drivePlayBtn.innerHTML = `⏸️ ${window.i18n.t('dyn.pause')}`;
                }
            });
        }

        // Weather Simulator Buttons
        const weatherChips = document.querySelectorAll('.weather-chip-btn');
        weatherChips.forEach(chip => {
            chip.addEventListener('click', () => {
                weatherChips.forEach(c => c.classList.remove('active'));
                chip.classList.add('active');

                const condition = chip.getAttribute('data-weather');
                this.weather.setCondition(condition);
                if (this.real3d) this.real3d.setWeatherEffects(condition);
                this.mapCtrl.renderTrafficNetwork(this.traffic);
                this.calculateAndRenderNavigation();
                this.updateWeatherUI();
            });
        });

        // Food Roulette Generator
        const rouletteBtn = document.getElementById('btn-food-roulette');
        if (rouletteBtn) {
            rouletteBtn.addEventListener('click', () => {
                const currentRoute = this.traffic.avoidTrafficJam && this.activeComparison 
                    ? this.activeComparison.smartRoute 
                    : (this.activeComparison ? this.activeComparison.standardRoute : null);
                
                const chosen = this.discovery.spinFoodRoulette(currentRoute);
                if (chosen) {
                    const lang = window.i18n.getLanguage();
                    const chosenName = APP_DATA.getHotspotField(chosen, 'name', lang);
                    const chosenCuisine = APP_DATA.getHotspotField(chosen, 'cuisine', lang);
                    this.mapCtrl.flyTo([chosen.lat, chosen.lng], 16);
                    this.showToast(`🎰 ${window.i18n.t('dyn.roulette_pick', { name: chosenName, cuisine: chosenCuisine })}`, 'warning');
                    
                    // Flash card in list
                    setTimeout(() => {
                        const targetCard = document.querySelector(`.discovery-card[data-id="${chosen.id}"]`);
                        if (targetCard) {
                            targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            targetCard.style.boxShadow = '0 0 20px #f59e0b';
                            setTimeout(() => {
                                targetCard.style.boxShadow = '';
                            }, 3000);
                        }
                    }, 400);
                }
            });
        }

        // Tourist & Food Discovery Controls
        const searchInput = document.getElementById('discovery-search-input');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.discovery.setSearch(e.target.value);
                this.renderDiscoveryList();
            });
        }

        const categoryChips = document.querySelectorAll('.discovery-cat-chip');
        categoryChips.forEach(chip => {
            chip.addEventListener('click', () => {
                categoryChips.forEach(c => c.classList.remove('active'));
                chip.classList.add('active');

                this.discovery.setCategory(chip.getAttribute('data-category'));
                this.renderDiscoveryList();
            });
        });

        const alongRouteToggle = document.getElementById('toggle-along-route');
        if (alongRouteToggle) {
            alongRouteToggle.addEventListener('change', (e) => {
                this.discovery.setAlongRouteOnly(e.target.checked);
                this.renderDiscoveryList();
            });
        }

        const onlinePlacesButton = document.getElementById('btn-load-online-spots');
        if (onlinePlacesButton) {
            onlinePlacesButton.addEventListener('click', async () => {
                const cityId = this.currentCityId;
                onlinePlacesButton.disabled = true;
                onlinePlacesButton.textContent = window.i18n.t('disc.online_loading');
                this.updateOnlinePlacesStatus(window.i18n.t('disc.online_loading'));
                try {
                    const result = await this.discovery.loadOnlineHotspots(cityId);
                    if (cityId !== this.currentCityId) return;
                    this.renderDiscoveryList();
                    this.renderMapHotspots();
                    const statusKey = result.count === 0 ? 'disc.online_none' :
                        (result.persisted ? 'disc.online_loaded' : 'disc.online_not_saved');
                    const status = window.i18n.t(statusKey, {
                        count: result.count,
                        total: this.discovery.getCityHotspots(cityId).length
                    });
                    this.updateOnlinePlacesStatus(status);
                    this.showToast(status, result.persisted ? 'success' : 'warning');
                } catch (error) {
                    console.error(`Online place search failed for ${cityId}.`, error);
                    if (cityId === this.currentCityId) {
                        const message = error && error.message ? error.message : String(error);
                        const status = window.i18n.t('disc.online_error', { message });
                        this.updateOnlinePlacesStatus(status);
                        this.showToast(status, 'warning');
                    }
                } finally {
                    onlinePlacesButton.disabled = false;
                    onlinePlacesButton.textContent = window.i18n.t('disc.online_button');
                }
            });
        }

        // Commute Days Selector
        const daysSelect = document.getElementById('commute-days-select');
        if (daysSelect) {
            daysSelect.addEventListener('change', (e) => {
                this.commute.setDaysPerWeek(e.target.value);
                this.renderCommuteMatrix();
            });
        }

        // Custom Nominatim Address Lookup in Commute Calculator
        const addrInput = document.getElementById('commute-address-input');
        const addrBtn = document.getElementById('btn-add-commute-address');
        const addrStatus = document.getElementById('commute-address-status');
        const handleAddressSearch = async () => {
            if (!addrInput || !addrBtn) return;
            const query = addrInput.value.trim();
            if (!query) return;
            addrBtn.disabled = true;
            addrBtn.textContent = window.i18n.t('commute.searching_addr');
            if (addrStatus) addrStatus.textContent = window.i18n.t('commute.searching_addr');
            try {
                const results = await this.commute.geocodeMalaysiaAddress(query);
                if (results.length === 0) {
                    const msg = window.i18n.t('commute.addr_not_found');
                    if (addrStatus) addrStatus.textContent = msg;
                    this.showToast(msg, 'warning');
                } else {
                    const added = this.commute.addCustomAddressOrigin(this.currentCityId, results[0]);
                    addrInput.value = '';
                    const msg = window.i18n.t('commute.addr_added', { name: added.name });
                    if (addrStatus) addrStatus.textContent = msg;
                    this.renderCommuteMatrix();
                    this.showToast(msg, 'success');
                }
            } catch (err) {
                const msg = window.i18n.t('commute.addr_error', { message: err && err.message ? err.message : String(err) });
                if (addrStatus) addrStatus.textContent = msg;
                this.showToast(msg, 'warning');
            } finally {
                addrBtn.disabled = false;
                addrBtn.textContent = window.i18n.t('commute.btn_search_addr');
            }
        };
        if (addrBtn) addrBtn.addEventListener('click', handleAddressSearch);
        if (addrInput) {
            addrInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddressSearch();
                }
            });
        }

        // Export Commute CSV
        const exportCsvBtn = document.getElementById('btn-export-commute-csv');
        if (exportCsvBtn) {
            exportCsvBtn.addEventListener('click', () => {
                const matrixResult = this.commute.calculateMatrix(this.destNodeId);
                const csvData = this.commute.generateCSV(matrixResult);
                if (!csvData) return;

                const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `CityRover_Commute_Report_${this.currentCityId}.csv`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                this.showToast(`📥 ${window.i18n.t('dyn.csv_downloaded')}`, 'success');
            });
        }
    }

    refreshLocalizedUI() {
        const lang = window.i18n.getLanguage();
        const langSelect = document.getElementById('lang-select');
        if (langSelect) langSelect.value = lang;

        const citySelect = document.getElementById('city-select');
        if (citySelect) {
            Array.from(citySelect.options).forEach(option => {
                option.textContent = APP_DATA.getCityName(option.value, lang);
            });
        }

        window.i18n.applyToDOM();
        this.updateDeviceLocationControls();
        this.mapCtrl.updateVehicleTrackingControl();
        this.updateOnlinePlacesStatus();
        this.populateCityRouteSelects();
        this.renderPitStopsBanner();
        this.updateRouteEngineBadge(Boolean(this.activeOsrmData));
        this.mapCtrl.renderTrafficNetwork(this.traffic);
        this.renderMapHotspots();
        this.calculateAndRenderNavigation();
        this.renderDiscoveryList();
        this.renderCommuteMatrix();
        this.updateWeatherUI();
        this.sync3DModeToggleLabel();
        if (this.view3dMode === 'real' && this.real3d && this.real3d.isActive) {
            this.real3d.updateHUD();
        } else if (this.streetView) {
            this.streetView.updateHUD();
        }
    }

    sync3DModeToggleLabel() {
        const btn = document.getElementById('btn-toggle-3d-mode');
        if (!btn) return;
        const isReal = this.view3dMode === 'real';
        btn.classList.toggle('active-mode', isReal);
        btn.textContent = window.i18n.t(isReal ? 'hud.mode_real3d' : 'hud.mode_arcade3d');
    }

    open3DModal(hotspot = null) {
        const modal3d = document.getElementById('streetview-modal');
        const realEl = document.getElementById('real3d-canvas-container');
        const tintEl = document.getElementById('real3d-weather-tint');
        const arcadeEl = document.getElementById('streetview-canvas-container');
        const playBtn = document.getElementById('btn-drive-play');
        const camBtn = document.getElementById('btn-drive-camera');
        const turnBanner = document.getElementById('hud-turn-banner');
        const spotPrompt = document.getElementById('hud-nearby-spot');
        const arrivalCard = document.getElementById('hud-arrival-card');
        if (!modal3d) return;

        modal3d.classList.add('open');

        if (this.view3dMode === 'real' && this.real3d && typeof maplibregl !== 'undefined' && !this.real3d.hasLoadError) {
            if (realEl) realEl.style.display = 'block';
            if (tintEl) tintEl.style.display = 'block';
            if (arcadeEl) arcadeEl.style.display = 'none';
            if (camBtn) camBtn.style.display = 'none';
            if (turnBanner) turnBanner.style.display = 'none';
            if (spotPrompt) spotPrompt.style.display = 'none';
            if (arrivalCard) arrivalCard.style.display = 'none';
            if (this.streetView) this.streetView.stopCruiseDrive();

            this.real3d.setWeatherEffects(this.weather ? this.weather.currentCondition : 'clear');
            let started = false;
            if (hotspot) {
                started = this.real3d.focusHotspot(hotspot);
            } else {
                const routeToDrive = this.getActive3DRoute();
                const hotspots = this.discovery.getCityHotspots(this.currentCityId);
                if (routeToDrive) {
                    started = this.real3d.startCruiseDrive(routeToDrive, this.activeOsrmData, hotspots);
                }
            }
            if (started) {
                this.sync3DModeToggleLabel();
                if (playBtn) {
                    playBtn.innerHTML = this.real3d.isDriving
                        ? `⏸️ ${window.i18n.t('dyn.pause')}`
                        : `▶️ ${window.i18n.t('dyn.drive_cruise')}`;
                }
                return;
            }
            // Fallback seamlessly to Arcade Three.js if MapLibre fails
            this.view3dMode = 'arcade';
        }

        if (realEl) realEl.style.display = 'none';
        if (tintEl) tintEl.style.display = 'none';
        if (arcadeEl) arcadeEl.style.display = 'block';
        if (camBtn) camBtn.style.display = 'inline-block';
        if (this.real3d) this.real3d.stopCruiseDrive();
        this.sync3DModeToggleLabel();

        if (this.streetView) {
            this.streetView.onWindowResize();
            this.streetView.setWeatherEffects(this.weather ? this.weather.currentCondition : 'clear');
            if (hotspot) {
                this.streetView.focusHotspot(hotspot);
            } else {
                const routeToDrive = this.getActive3DRoute();
                const hotspots = this.discovery.getCityHotspots(this.currentCityId);
                if (routeToDrive) this.streetView.startCruiseDrive(routeToDrive, hotspots);
            }
            if (playBtn) {
                playBtn.innerHTML = this.streetView.isDriving
                    ? `⏸️ ${window.i18n.t('dyn.pause')}`
                    : `▶️ ${window.i18n.t('dyn.drive_cruise')}`;
            }
        }
    }

    populateCityRouteSelects() {
        const city = APP_DATA.cities[this.currentCityId];
        const originSelect = document.getElementById('nav-origin-select');
        const destSelect = document.getElementById('nav-dest-select');
        if (!city || !originSelect || !destSelect) return;

        const lang = window.i18n.getLanguage();
        const originValue = originSelect.value || this.originNodeId;
        const destValue = destSelect.value || this.destNodeId;
        originSelect.innerHTML = '';
        destSelect.innerHTML = '';

        Object.keys(city.nodes).forEach(key => {
            const name = APP_DATA.getNodeName(this.currentCityId, key, lang);
            const originOption = document.createElement('option');
            originOption.value = key;
            originOption.textContent = name;
            originSelect.appendChild(originOption);

            const destOption = document.createElement('option');
            destOption.value = key;
            destOption.textContent = name;
            destSelect.appendChild(destOption);
        });

        originSelect.value = originValue;
        destSelect.value = destValue;
    }

    loadCity(cityId) {
        this.currentCityId = cityId;
        const city = APP_DATA.cities[cityId];
        if (!city) return;
        const citySelect = document.getElementById('city-select');
        if (citySelect) citySelect.value = cityId;
        this.updateGoogleMapsSearchLinks(city);

        this.activePitStops = [];
        this.activeOsrmData = null;
        this.renderPitStopsBanner();

        this.traffic.setCity(cityId);
        this.discovery.setCity(cityId);
        this.mapCtrl.setCity(cityId);
        this.updateOnlinePlacesStatus();

        // Populate Origin and Destination dropdowns
        const originSelect = document.getElementById('nav-origin-select');
        const destSelect = document.getElementById('nav-dest-select');
        const nodeKeys = Object.keys(city.nodes);

        if (originSelect && destSelect) {
            originSelect.innerHTML = '';
            destSelect.innerHTML = '';

            nodeKeys.forEach((key) => {
                const optOrigin = document.createElement('option');
                optOrigin.value = key;
                optOrigin.textContent = APP_DATA.getNodeName(cityId, key, window.i18n.getLanguage());
                originSelect.appendChild(optOrigin);

                const optDest = document.createElement('option');
                optDest.value = key;
                optDest.textContent = APP_DATA.getNodeName(cityId, key, window.i18n.getLanguage());
                destSelect.appendChild(optDest);
            });

            // Set sensible defaults
            this.originNodeId = nodeKeys[0];
            this.destNodeId = nodeKeys[Math.min(nodeKeys.length - 2, 8)];
            originSelect.value = this.originNodeId;
            destSelect.value = this.destNodeId;
        }

        // Render traffic network on map
        this.mapCtrl.renderTrafficNetwork(this.traffic);

        // Render Hotspots on map
        this.renderMapHotspots();

        // Calculate Route
        this.calculateAndRenderNavigation();
        this.renderDiscoveryList();
        this.renderCommuteMatrix();
        this.weather.fetchLiveWeather(cityId).then(() => this.updateWeatherUI());
    }

    updateDeviceLocationControls() {
        const button = document.getElementById('btn-use-device-location');
        const status = document.getElementById('device-location-status');
        const isTracking = this.deviceLocationWatchId !== null;

        if (button) {
            button.textContent = window.i18n.t(isTracking ? 'nav.location_stop' : 'nav.location_use');
            button.setAttribute('aria-pressed', String(isTracking));
        }
        if (status) {
            status.textContent = window.i18n.t(this.deviceLocationStatusKey);
        }
    }

    setDeviceLocationStatus(key) {
        this.deviceLocationStatusKey = key;
        this.updateDeviceLocationControls();
    }

    toggleDeviceLocation() {
        if (this.deviceLocationWatchId !== null) {
            this.stopDeviceLocationTracking();
            return;
        }

        if (!window.isSecureContext) {
            this.setDeviceLocationStatus('nav.location_secure');
            return;
        }
        if (!navigator.geolocation) {
            this.setDeviceLocationStatus('nav.location_unsupported');
            return;
        }

        this.mapCtrl.setDeviceLocationTracking(true);
        this.setDeviceLocationStatus('nav.location_waiting');
        try {
            this.deviceLocationWatchId = navigator.geolocation.watchPosition(
                position => this.handleDeviceLocation(position),
                error => this.handleDeviceLocationError(error),
                { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
            );
            this.updateDeviceLocationControls();
        } catch (error) {
            this.mapCtrl.setDeviceLocationTracking(false);
            this.setDeviceLocationStatus('nav.location_error');
            console.error('Unable to start device location tracking.', error);
        }
    }

    stopDeviceLocationTracking(showStatus = true) {
        if (this.deviceLocationWatchId !== null && navigator.geolocation) {
            navigator.geolocation.clearWatch(this.deviceLocationWatchId);
        }
        this.deviceLocationWatchId = null;
        this.deviceLocationOriginActive = false;
        this.locationRouteInitialized = false;
        this.deviceLocationCoords = null;
        this.mapCtrl.setDeviceLocationTracking(false);
        this.mapCtrl.clearDeviceLocation();
        this.updateDeviceLocationControls();
        if (showStatus) this.setDeviceLocationStatus('nav.location_stopped');
        this.calculateAndRenderNavigation();
    }

    handleDeviceLocationError(error) {
        const errorKeys = {
            1: 'nav.location_denied',
            2: 'nav.location_unavailable',
            3: 'nav.location_timeout'
        };
        const statusKey = errorKeys[error.code] || 'nav.location_error';
        if (error.code === 1) {
            this.stopDeviceLocationTracking(false);
        }
        this.setDeviceLocationStatus(statusKey);
    }

    findNearestRouteNode(coords) {
        let nearest = null;
        Object.entries(APP_DATA.cities).forEach(([cityId, city]) => {
            Object.entries(city.nodes || {}).forEach(([nodeId, node]) => {
                const distanceKm = this.discovery.calculateDistanceKm(
                    coords[0],
                    coords[1],
                    node.coords[0],
                    node.coords[1]
                );
                if (!nearest || distanceKm < nearest.distanceKm) {
                    nearest = { cityId, nodeId, distanceKm };
                }
            });
        });
        return nearest;
    }

    handleDeviceLocation(position) {
        const coords = [position.coords.latitude, position.coords.longitude];
        const accuracy = Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : 0;
        this.deviceLocationCoords = coords;
        const nearest = this.findNearestRouteNode(coords);

        if (!nearest || nearest.distanceKm > LOCATION_ROUTE_SNAP_LIMIT_KM) {
            this.mapCtrl.updateDeviceLocation(coords, accuracy);
            this.setDeviceLocationStatus('nav.location_outside_network');
            return;
        }

        const cityChanged = this.currentCityId !== nearest.cityId;
        if (cityChanged) this.loadCity(nearest.cityId);

        const city = APP_DATA.cities[nearest.cityId];
        const currentOrigin = city.nodes[this.originNodeId];
        const currentOriginDistance = currentOrigin
            ? this.discovery.calculateDistanceKm(coords[0], coords[1], currentOrigin.coords[0], currentOrigin.coords[1])
            : Infinity;
        const switchMarginKm = Math.max(accuracy / 1000, 0.15);
        const shouldUpdateOrigin = cityChanged ||
            !this.locationRouteInitialized ||
            (nearest.nodeId !== this.originNodeId && nearest.distanceKm + switchMarginKm < currentOriginDistance);

        if (shouldUpdateOrigin) {
            this.originNodeId = nearest.nodeId;
            this.deviceLocationOriginActive = true;
            this.locationRouteInitialized = true;
            const originSelect = document.getElementById('nav-origin-select');
            if (originSelect) originSelect.value = nearest.nodeId;
        }

        this.calculateAndRenderNavigation();
        this.renderDiscoveryList();
        this.renderMapHotspots();
        this.mapCtrl.updateDeviceLocation(coords, accuracy);
        this.setDeviceLocationStatus('nav.location_active');
    }

    updateGoogleMapsSearchLinks(city) {
        const searchLinks = [
            {
                id: 'google-maps-food-search',
                query: `top rated restaurants and local food in ${city.name}`
            },
            {
                id: 'google-maps-attraction-search',
                query: `top attractions and photo spots in ${city.name}`
            }
        ];
        searchLinks.forEach(({ id, query }) => {
            const link = document.getElementById(id);
            if (link) {
                link.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
            }
        });
    }

    getActive3DRoute() {
        if (!this.activeComparison) return null;
        const baseRoute = this.traffic.avoidTrafficJam
            ? this.activeComparison.smartRoute
            : this.activeComparison.standardRoute;
        if (!baseRoute) return null;

        if (this.activeOsrmData && Array.isArray(this.activeOsrmData.steps) && this.activeOsrmData.steps.length > 0) {
            return {
                ...baseRoute,
                geometryCoords: Array.isArray(this.activeOsrmData.geometryCoords)
                    ? this.activeOsrmData.geometryCoords
                    : undefined,
                path: this.activeOsrmData.steps.map(step => ({
                    street: step.street,
                    coordsFrom: step.coordsFrom,
                    coordsTo: step.coordsTo
                }))
            };
        }
        return baseRoute;
    }

    calculateAndRenderNavigation() {
        const token = ++this.navRenderToken;
        if (!this.originNodeId || !this.destNodeId || this.originNodeId === this.destNodeId) {
            return;
        }

        const waypointNodeIds = this.activePitStops.map(stop => stop.nearestNodeId).filter(Boolean);
        let comparison;
        if (waypointNodeIds.length > 0) {
            comparison = this.traffic.calculateMultiWaypointComparison(
                this.originNodeId,
                waypointNodeIds,
                this.destNodeId
            );
        } else {
            comparison = this.traffic.calculateRouteComparison(this.originNodeId, this.destNodeId);
        }

        if (!comparison) return;
        this.activeComparison = comparison;
        this.activeOsrmData = null;

        // Render offline topological routes immediately
        this.mapCtrl.renderRoutes(comparison, this.traffic.avoidTrafficJam, null, this.deviceLocationCoords);
        this.updateRouteEngineBadge(false);
        this.updateNavigationCard(comparison);

        // Enhance asynchronously with real OSRM street geometry when online
        const city = APP_DATA.cities[this.currentCityId];
        const originNode = city && city.nodes[this.originNodeId];
        const destNode = city && city.nodes[this.destNodeId];
        if (!originNode || !destNode) return;

        const waypointCoords = [
            this.deviceLocationCoords || originNode.coords,
            ...this.activePitStops.map(stop => [stop.spot.lat, stop.spot.lng]),
            destNode.coords
        ];

        this.traffic.fetchOsrmRouteGeometry(waypointCoords).then(osrmData => {
            if (token !== this.navRenderToken || !osrmData) return;
            this.activeOsrmData = osrmData;
            this.mapCtrl.renderRoutes(this.activeComparison, this.traffic.avoidTrafficJam, osrmData, this.deviceLocationCoords);
            this.updateRouteEngineBadge(true);
        });
    }

    updateRouteEngineBadge(isLiveOsrm) {
        const badge = document.getElementById('route-engine-badge');
        if (!badge) return;
        badge.className = isLiveOsrm ? 'route-engine-badge live' : 'route-engine-badge';
        badge.textContent = window.i18n.t(isLiveOsrm ? 'nav.osrm_live' : 'nav.osrm_sim');
    }

    updateNavigationCard(comp) {
        const activeRoute = this.traffic.avoidTrafficJam ? comp.smartRoute : comp.standardRoute;

        const timeElem = document.getElementById('route-travel-time');
        const distElem = document.getElementById('route-distance');
        const speedElem = document.getElementById('route-avg-speed');
        const savingsBanner = document.getElementById('jam-savings-banner');
        const directionsList = document.getElementById('turn-by-turn-list');

        if (timeElem) timeElem.textContent = window.i18n.t('dyn.minutes', { count: activeRoute.totalMinutes });
        if (distElem) distElem.textContent = `${activeRoute.totalKm} km`;
        if (speedElem) speedElem.textContent = window.i18n.t('dyn.speed', { count: activeRoute.avgSpeed });

        if (savingsBanner) {
            if (this.traffic.avoidTrafficJam && comp.timeSavedMinutes > 0) {
                savingsBanner.style.display = 'flex';
                savingsBanner.className = 'jam-savings-banner';
                savingsBanner.innerHTML = `
                    <div class="savings-badge-icon">⚡</div>
                    <div>
                        <strong>${window.i18n.t('dyn.jam_bypassed')}</strong>
                        ${window.i18n.t('dyn.jam_saved', { time: comp.timeSavedMinutes, percent: comp.percentSaved })}
                    </div>
                `;
            } else if (!this.traffic.avoidTrafficJam && comp.timeSavedMinutes > 0) {
                savingsBanner.style.display = 'flex';
                savingsBanner.className = 'jam-savings-banner warning';
                savingsBanner.innerHTML = `
                    <div class="savings-badge-icon">⚠️</div>
                    <div>
                        <strong>${window.i18n.t('dyn.jam_warning')}</strong>
                        ${window.i18n.t('dyn.jam_advice', { time: comp.timeSavedMinutes })}
                    </div>
                `;
            } else {
                savingsBanner.style.display = 'none';
            }
        }

        // Turn-by-turn list
        if (directionsList) {
            directionsList.innerHTML = '';
            activeRoute.path.forEach((step, idx) => {
                const statusKey = step.congInfo.status === 'jammed'
                    ? 'nav.status_jammed'
                    : (step.congInfo.status === 'moderate' ? 'nav.status_moderate' : 'nav.status_clear');
                const li = document.createElement('li');
                li.className = `turn-item ${step.congInfo.status}`;
                li.innerHTML = `
                    <div class="turn-num">${idx + 1}</div>
                    <div class="turn-info">
                        <div class="turn-street">${APP_DATA.escapeHtml(step.street)}</div>
                        <div class="turn-meta">
                            <span>${window.i18n.t('nav.speed_prefix')} <strong>${step.congInfo.speed} km/h</strong></span>
                            <span>•</span>
                            <span class="status-tag ${step.congInfo.status}">${window.i18n.t(statusKey)}</span>
                            <span>•</span>
                            <span>${window.i18n.t('dyn.minutes', { count: step.congInfo.effectiveMinutes })}</span>
                        </div>
                    </div>
                `;
                directionsList.appendChild(li);
            });
        }
    }

    renderMapHotspots() {
        const city = APP_DATA.cities[this.currentCityId];
        if (!city || !city.hotspots) return;
        const originNode = city.nodes && city.nodes[this.originNodeId];
        const originCoords = originNode ? originNode.coords : city.coords;

        this.mapCtrl.renderHotspots(
            this.discovery.getCityHotspots(),
            // onNavigate
            (spot) => {
                const nearestNode = this.discovery.findNearestNode(spot);
                if (nearestNode) {
                    this.destNodeId = nearestNode.id;
                    const destSelect = document.getElementById('nav-dest-select');
                    if (destSelect) destSelect.value = nearestNode.id;
                    this.calculateAndRenderNavigation();
                    const lang = window.i18n.getLanguage();
                    const spotName = APP_DATA.getHotspotField(spot, 'name', lang);
                    this.showToast(`🧭 ${window.i18n.t('dyn.route_calculated', { name: spotName })}`, 'success');
                }
            },
            // onPreview3D
            (spot) => {
                this.open3DModal(spot);
            },
            // onAddPitStop
            (spot) => {
                this.addPitStopToRoute(spot);
            },
            originCoords
        );
    }

    renderPitStopsBanner() {
        const banner = document.getElementById('pitstop-active-banner');
        const listWrap = document.getElementById('pitstops-list-wrap');
        const titleElem = document.getElementById('pitstop-banner-title');
        if (!banner || !listWrap) return;

        if (this.activePitStops.length === 0) {
            banner.style.display = 'none';
            listWrap.innerHTML = '';
            return;
        }

        const lang = window.i18n.getLanguage();
        banner.style.display = 'flex';
        if (titleElem) {
            titleElem.textContent = window.i18n.t('nav.pitstops_title', { count: this.activePitStops.length });
        }

        listWrap.innerHTML = '';
        this.activePitStops.forEach((stop, index) => {
            const chip = document.createElement('div');
            chip.className = 'pitstop-chip';
            const stopName = APP_DATA.escapeHtml(APP_DATA.getHotspotField(stop.spot, 'name', lang));
            chip.innerHTML = `
                <span>🍜 ${index + 1}. ${stopName}</span>
                <button class="pitstop-chip-remove" data-idx="${index}" title="${window.i18n.t('nav.btn_remove_pitstop')}">✕</button>
            `;
            const rmBtn = chip.querySelector('.pitstop-chip-remove');
            if (rmBtn) {
                rmBtn.addEventListener('click', () => {
                    this.activePitStops.splice(index, 1);
                    this.renderPitStopsBanner();
                    this.calculateAndRenderNavigation();
                    this.showToast(window.i18n.t('dyn.pitstop_removed'), 'info');
                });
            }
            listWrap.appendChild(chip);
        });
    }

    addPitStopToRoute(spot) {
        const nearestNode = this.discovery.findNearestNode(spot);
        if (!nearestNode) return;

        const lang = window.i18n.getLanguage();
        const spotName = APP_DATA.getHotspotField(spot, 'name', lang);
        const alreadyAdded = this.activePitStops.some(p => p.spot.id === spot.id);
        if (alreadyAdded) {
            this.showToast(window.i18n.t('dyn.waypoint_exists', { name: spotName }), 'info');
            return;
        }

        this.activePitStops.push({
            spot: spot,
            nearestNodeId: nearestNode.id
        });
        this.renderPitStopsBanner();

        // Switch to navigation tab
        const navTabBtn = document.querySelector('.nav-tab-btn[data-tab="navigation"]');
        if (navTabBtn) navTabBtn.click();

        this.calculateAndRenderNavigation();
        this.showToast(`🍜 ${window.i18n.t('dyn.waypoint_added', { count: this.activePitStops.length, name: spotName })}`, 'warning');
    }

    updateOnlinePlacesStatus(message = null) {
        const status = document.getElementById('online-spots-status');
        if (!status) return;
        if (message) {
            status.textContent = message;
            return;
        }

        const count = this.discovery.getOnlineHotspots().length;
        status.textContent = window.i18n.t(count > 0 ? 'disc.online_cached' : 'disc.online_idle', { count });
    }

    /**
     * Render the Tourist Hotspot & Food Discovery Drawer / Grid
     */
    renderDiscoveryList() {
        const grid = document.getElementById('discovery-cards-grid');
        const countLabel = document.getElementById('discovery-count-label');
        if (!grid) return;

        const currentRoute = this.traffic.avoidTrafficJam && this.activeComparison 
            ? this.activeComparison.smartRoute 
            : (this.activeComparison ? this.activeComparison.standardRoute : null);

        const filtered = this.discovery.getFilteredHotspots(currentRoute);

        if (countLabel) {
            countLabel.textContent = window.i18n.t('dyn.spots_found', { count: filtered.length });
        }

        grid.innerHTML = '';

        if (filtered.length === 0) {
            grid.innerHTML = `
                <div class="empty-discovery">
                    <p style="color: #94a3b8; font-size: 13px; text-align: center; padding: 20px 0;">${window.i18n.t('dyn.no_spots')}</p>
                    <button class="btn-reset-filters btn-secondary" id="btn-reset-discovery" style="margin: 0 auto; display: block;">${window.i18n.t('dyn.reset_filters')}</button>
                </div>
            `;
            const resetBtn = document.getElementById('btn-reset-discovery');
            if (resetBtn) {
                resetBtn.onclick = () => {
                    this.discovery.setCategory('all');
                    this.discovery.setSearch('');
                    const input = document.getElementById('discovery-search-input');
                    if (input) input.value = '';
                    document.querySelectorAll('.discovery-cat-chip').forEach(c => c.classList.remove('active'));
                    const allChip = document.querySelector('.discovery-cat-chip[data-category="all"]');
                    if (allChip) allChip.classList.add('active');
                    this.renderDiscoveryList();
                };
            }
            return;
        }

        filtered.forEach(spot => {
            const isFav = this.discovery.isFavorite(spot.id);
            const card = document.createElement('div');
            card.className = 'discovery-card';
            card.setAttribute('data-id', spot.id);

            let categoryBadge = `🏛️ ${window.i18n.t('dyn.attraction')}`;
            let catClass = 'badge-attraction';
            if (spot.category === 'street_food') {
                categoryBadge = `🍜 ${window.i18n.t('dyn.street_food')}`;
                catClass = 'badge-street-food';
            } else if (spot.category === 'food') {
                categoryBadge = `🍣 ${window.i18n.t('dyn.local_dining')}`;
                catClass = 'badge-food';
            } else if (spot.category === 'cafe') {
                categoryBadge = `☕ ${window.i18n.t('dyn.cafe')}`;
                catClass = 'badge-cafe';
            }

            const lang = window.i18n.getLanguage();
            const localizedName = APP_DATA.escapeHtml(APP_DATA.getHotspotField(spot, 'name', lang));
            const localizedCuisine = APP_DATA.escapeHtml(APP_DATA.getHotspotField(spot, 'cuisine', lang));
            const localizedDescription = APP_DATA.escapeHtml(APP_DATA.getHotspotField(spot, 'description', lang));
            const localizedSpecialties = APP_DATA.getHotspotField(spot, 'specialties', lang);
            const specialtiesHtml = (Array.isArray(localizedSpecialties) ? localizedSpecialties : (spot.specialties || [])).slice(0, 3).map(s => `<span class="dish-tag">${APP_DATA.escapeHtml(s)}</span>`).join('');
            const rating = Number(spot.rating);
            const reviewCount = Number(spot.reviews);
            const reviewLabel = Number.isFinite(reviewCount) && reviewCount > 0
                ? ` <span class="card-reviews">(${reviewCount > 1000 ? Math.round(reviewCount / 1000) + 'k' : reviewCount})</span>`
                : '';
            const ratingHtml = Number.isFinite(rating) && rating > 0
                ? `★ ${rating}${reviewLabel}`
                : `<span class="card-no-rating">${window.i18n.t('disc.no_rating')}</span>`;
            const imageStyle = spot.image
                ? `background-image: url('${APP_DATA.escapeHtml(spot.image)}');`
                : 'background-image: linear-gradient(135deg, rgba(15, 23, 42, 0.9), rgba(30, 41, 59, 0.7));';
            const sourceLink = spot.sourceUrl
                ? `<a href="${APP_DATA.escapeHtml(spot.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="card-source-link">${window.i18n.t('disc.online_source')}</a>`
                : '';
            const wikiLink = spot.wikipediaUrl
                ? `<a href="${APP_DATA.escapeHtml(spot.wikipediaUrl)}" target="_blank" rel="noopener noreferrer" class="card-source-link">${window.i18n.t('disc.wikipedia')}</a>`
                : '';

            const city = APP_DATA.cities[this.currentCityId];
            const googleMapsQuery = `${APP_DATA.getHotspotField(spot, 'name', lang)} ${city.name}`;
            const googleMapsLink = `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(googleMapsQuery)}" target="_blank" rel="noopener noreferrer" class="card-source-link">${window.i18n.t('disc.google_place')}</a>`;
            const originNode = city && city.nodes && city.nodes[this.originNodeId];
            const originCoords = originNode ? originNode.coords : (city ? city.coords : null);
            const distKm = originCoords
                ? Math.round(this.discovery.calculateDistanceKm(originCoords[0], originCoords[1], spot.lat, spot.lng) * 10) / 10
                : null;
            const openState = this.discovery.isOpenNow(spot.hours);
            const displayedHours = spot.hours === 'Check current hours'
                ? window.i18n.t('disc.check_hours')
                : spot.hours;
            const openBadge = openState === 'open'
                ? `<span class="meta-pill open-now">● ${window.i18n.t('disc.open_now')}</span>`
                : (openState === 'closed' ? `<span class="meta-pill closed-now">● ${window.i18n.t('disc.closed_now')}</span>` : '');
            const halalBadge = spot.halal ? `<span class="meta-pill halal">✓ ${window.i18n.t('disc.halal')}</span>` : '';
            const vegBadge = spot.vegetarian ? `<span class="meta-pill">🥗 ${window.i18n.t('disc.vegetarian')}</span>` : '';
            const outdoorBadge = spot.outdoorSeating ? `<span class="meta-pill">🪑 ${window.i18n.t('disc.outdoor')}</span>` : '';
            const distBadge = distKm !== null ? `<span class="meta-pill dist">📏 ${window.i18n.t('disc.away_km', { km: distKm })}</span>` : '';
            const metaBadgesHtml = [openBadge, distBadge, halalBadge, vegBadge, outdoorBadge].filter(Boolean).join('');

            card.innerHTML = `
                <div class="card-img-wrapper" style="${imageStyle}">
                    <span class="card-category-badge ${catClass}">${categoryBadge}</span>
                    <button class="card-fav-btn ${isFav ? 'favorited' : ''}" data-id="${APP_DATA.escapeHtml(spot.id)}">
                        ${isFav ? '★' : '☆'}
                    </button>
                    <div class="card-crowd-meter crowd-${APP_DATA.escapeHtml(spot.crowd.toLowerCase())}">
                        ${window.i18n.t('dyn.crowd', { crowd: APP_DATA.escapeHtml(spot.crowd) })}
                    </div>
                </div>
                <div class="card-content">
                    <div class="card-header-row">
                        <h3 class="card-name">${localizedName}</h3>
                        <div class="card-rating">${ratingHtml}</div>
                    </div>
                    <div class="card-sub-row">
                        <span class="card-cuisine">${localizedCuisine}</span>
                        <span class="card-price">${APP_DATA.escapeHtml(spot.price)}</span>
                        <span class="card-hours">🕒 ${APP_DATA.escapeHtml(displayedHours)}</span>
                    </div>
                    ${metaBadgesHtml ? `<div class="card-badges-row">${metaBadgesHtml}</div>` : ''}
                    <p class="card-desc">${localizedDescription}</p>
                    <div class="card-dishes">
                        ${specialtiesHtml}
                    </div>
                    <div class="card-source" style="display:flex;gap:10px;">${sourceLink}${wikiLink}${googleMapsLink}</div>
                    <div class="card-actions-row">
                        <button class="btn-card-action btn-card-nav" data-id="${APP_DATA.escapeHtml(spot.id)}">
                            🧭 ${window.i18n.t('dyn.navigate')}
                        </button>
                        <button class="btn-card-action btn-card-pit" data-id="${APP_DATA.escapeHtml(spot.id)}">
                            ➕ ${window.i18n.t('dyn.pit_stop')}
                        </button>
                        <button class="btn-card-action btn-card-3d" data-id="${APP_DATA.escapeHtml(spot.id)}">
                            👁️ ${window.i18n.t('dyn.view_3d')}
                        </button>
                    </div>
                </div>
            `;

            // Card click events
            const navBtn = card.querySelector('.btn-card-nav');
            const pitBtn = card.querySelector('.btn-card-pit');
            const view3dBtn = card.querySelector('.btn-card-3d');
            const favBtn = card.querySelector('.card-fav-btn');

            navBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const nearestNode = this.discovery.findNearestNode(spot);
                if (nearestNode) {
                    this.destNodeId = nearestNode.id;
                    const destSelect = document.getElementById('nav-dest-select');
                    if (destSelect) destSelect.value = nearestNode.id;
                    this.calculateAndRenderNavigation();
                    this.mapCtrl.flyTo([spot.lat, spot.lng], 15);
                    this.showToast(`🧭 ${window.i18n.t('dyn.route_calculated', { name: APP_DATA.getHotspotField(spot, 'name', lang) })}`, 'success');
                }
            });

            pitBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.addPitStopToRoute(spot);
            });

            view3dBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.open3DModal(spot);
            });

            favBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.discovery.toggleFavorite(spot.id);
                this.renderDiscoveryList();
            });

            card.addEventListener('click', () => {
                this.mapCtrl.flyTo([spot.lat, spot.lng], 16);
            });
            card.querySelectorAll('.card-source-link').forEach(link => {
                link.addEventListener('click', event => event.stopPropagation());
            });

            grid.appendChild(card);
        });
    }

    /**
     * Render the Commute & Total Hours Spent Matrix & Analytics
     */
    renderCommuteMatrix() {
        const matrixResult = this.commute.calculateMatrix(this.destNodeId);
        if (!matrixResult) return;

        const tableBody = document.getElementById('commute-matrix-tbody');
        const summaryHours = document.getElementById('commute-weekly-hours-total');
        const summarySaved = document.getElementById('commute-weekly-hours-saved');
        const summaryAnnualDollars = document.getElementById('commute-annual-dollars-saved');
        const recList = document.getElementById('departure-window-recommendations');

        if (summaryHours) summaryHours.textContent = window.i18n.t('dyn.hours', { count: matrixResult.summary.avgWeeklyHours });
        if (summarySaved) summarySaved.textContent = window.i18n.t('dyn.hours', { count: matrixResult.summary.avgWeeklyHoursSaved });
        if (summaryAnnualDollars) {
            const annualAvg = matrixResult.summary.avgAnnualMyrSaved || 0;
            summaryAnnualDollars.textContent = `RM ${annualAvg}`;
        }

        const lang = window.i18n.getLanguage();
        if (tableBody) {
            tableBody.innerHTML = '';
            matrixResult.matrix.forEach(m => {
                const tr = document.createElement('tr');
                const originName = m.isCustom
                    ? APP_DATA.escapeHtml(m.originName)
                    : APP_DATA.escapeHtml(APP_DATA.getNodeName(this.currentCityId, m.originId, lang));
                const destName = APP_DATA.escapeHtml(APP_DATA.getNodeName(this.currentCityId, m.destId, lang));
                const customActions = m.isCustom
                    ? `<button class="btn-remove-custom-origin" data-custom-id="${APP_DATA.escapeHtml(m.customId)}">${window.i18n.t('commute.remove_custom')}</button>`
                    : '';
                const customBadge = m.isCustom
                    ? `<span class="meta-pill" style="margin-left:4px;">${window.i18n.t('commute.custom_badge')}</span>`
                    : '';

                tr.innerHTML = `
                    <td class="td-origin">
                        <strong>${originName}</strong>${customBadge}${customActions}
                        <div class="sub-dest">${window.i18n.t('dyn.to')} ${destName}</div>
                    </td>
                    <td>
                        <span class="badge-time standard">${m.standardMinutes}m</span>
                    </td>
                    <td>
                        <span class="badge-time smart">${m.smartMinutes}m</span>
                    </td>
                    <td>
                        <strong class="text-saved">-${window.i18n.t('dyn.minutes', { count: m.minutesSavedPerTrip })}</strong>
                    </td>
                    <td>
                        <span class="hours-val">${m.weeklyHoursStandard} ${window.i18n.t('dyn.per_week')}</span>
                    </td>
                    <td>
                        <span class="hours-val text-green">${m.weeklyHoursSmart} ${window.i18n.t('dyn.per_week')}</span>
                    </td>
                    <td>
                        <strong class="text-reclaim">+${m.annualHoursSaved} ${window.i18n.t('dyn.per_year')}</strong>
                        <div class="sub-eco">${window.i18n.t('commute.saved_rm', { amount: m.annualMyrSaved })}</div>
                    </td>
                `;
                const removeBtn = tr.querySelector('.btn-remove-custom-origin');
                if (removeBtn) {
                    removeBtn.addEventListener('click', () => {
                        this.commute.removeCustomAddressOrigin(m.customId);
                        this.renderCommuteMatrix();
                    });
                }
                tableBody.appendChild(tr);
            });
        }

        // Render Departure Recommendations
        if (recList) {
            recList.innerHTML = '';
            const recs = this.commute.getDepartureRecommendations(this.originNodeId, this.destNodeId);
            recs.forEach(rec => {
                const item = document.createElement('div');
                item.className = `rec-window-item ${rec.isRecommended ? 'recommended' : ''}`;
                item.innerHTML = `
                    <div class="rec-time">${rec.time}</div>
                    <div class="rec-flow">${rec.status}</div>
                    <div class="rec-mins">~${window.i18n.t('dyn.minutes', { count: rec.estimatedMinutes })}</div>
                    ${rec.isRecommended ? `<div class="rec-badge">${window.i18n.t('dyn.recommended')}</div>` : ''}
                `;
                recList.appendChild(item);
            });
        }

        // Render Chart.js
        this.renderCommuteChart(matrixResult);
    }

    renderCommuteChart(matrixResult) {
        const canvas = document.getElementById('commute-comparison-chart');
        if (!canvas || typeof Chart === 'undefined') return;

        const lang = window.i18n.getLanguage();
        const labels = matrixResult.matrix.map(m => {
            const fullName = m.isCustom ? m.originName : APP_DATA.getNodeName(this.currentCityId, m.originId, lang);
            return fullName.split('(')[0].trim();
        });
        const standardHours = matrixResult.matrix.map(m => m.weeklyHoursStandard);
        const smartHours = matrixResult.matrix.map(m => m.weeklyHoursSmart);

        if (this.commuteChart) {
            this.commuteChart.destroy();
        }

        const ctx = canvas.getContext('2d');
        this.commuteChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: window.i18n.t('commute.chart_std_label'),
                        data: standardHours,
                        backgroundColor: 'rgba(239, 68, 68, 0.75)',
                        borderColor: '#ef4444',
                        borderWidth: 1.5,
                        borderRadius: 6
                    },
                    {
                        label: window.i18n.t('commute.chart_smart_label'),
                        data: smartHours,
                        backgroundColor: 'rgba(16, 185, 129, 0.75)',
                        borderColor: '#10b981',
                        borderWidth: 1.5,
                        borderRadius: 6
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: '#94a3b8', font: { family: 'sans-serif', size: 12 } }
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => `${context.dataset.label}: ${context.raw} ${window.i18n.t('dyn.per_week')}`
                        }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: '#94a3b8' },
                        grid: { display: false }
                    },
                    y: {
                        ticks: { color: '#94a3b8' },
                        grid: { color: 'rgba(255, 255, 255, 0.05)' },
                        title: { display: true, text: window.i18n.t('commute.chart_y_title'), color: '#64748b' }
                    }
                }
            }
        });
    }

    updateWeatherUI() {
        const assessment = this.weather.getRoadSafetyAssessment();
        const localizedCondition = APP_DATA.getWeatherCondition(
            this.weather.currentCondition,
            window.i18n.getLanguage()
        );
        const localizedAssessment = {
            ...assessment,
            conditionName: localizedCondition.name,
            safetyAdvice: localizedCondition.safetyAdvice
        };

        const nameElem = document.getElementById('weather-cond-name');
        const adviceElem = document.getElementById('weather-road-advice');
        const brakeElem = document.getElementById('weather-brake-dist');
        const visElem = document.getElementById('weather-visibility');
        const penaltyElem = document.getElementById('weather-time-penalty');
        const gripElem = document.getElementById('weather-road-grip');

        if (nameElem) nameElem.textContent = localizedAssessment.conditionName;
        if (adviceElem) adviceElem.textContent = localizedAssessment.safetyAdvice;
        if (brakeElem) brakeElem.textContent = assessment.brakingDistanceIncrease;
        if (visElem) visElem.textContent = assessment.visibilityText;
        if (penaltyElem) penaltyElem.textContent = assessment.travelTimePenalty;
        if (gripElem) gripElem.textContent = assessment.roadGripScore;

        // Live current weather snapshot
        const snapElem = document.getElementById('weather-live-snapshot');
        const snapshot = this.weather.getCurrentSnapshot();
        if (snapElem) {
            if (snapshot) {
                snapElem.style.display = 'block';
                snapElem.textContent = window.i18n.t('weather.current_snapshot', {
                    temp: snapshot.tempC,
                    rain: snapshot.rainProb,
                    wind: snapshot.windKmh
                });
            } else {
                snapElem.style.display = 'none';
            }
        }

        // 24-hour forecast strip
        const stripElem = document.getElementById('weather-hourly-strip');
        if (stripElem) {
            const forecast = this.weather.getHourlyForecast(24);
            if (forecast.length === 0) {
                stripElem.innerHTML = `<div class="weather-hourly-empty">${window.i18n.t('weather.hourly_offline')}</div>`;
            } else {
                stripElem.innerHTML = '';
                forecast.forEach(slot => {
                    const card = document.createElement('div');
                    card.className = 'weather-hourly-item';
                    card.innerHTML = `
                        <span class="weather-hourly-time">${slot.hourLabel}</span>
                        <span class="weather-hourly-icon">${slot.icon}</span>
                        <span class="weather-hourly-temp">${slot.tempC !== null ? `${slot.tempC}°C` : '--'}</span>
                        <span class="weather-hourly-rain">💧 ${slot.rainProb}%</span>
                    `;
                    card.addEventListener('click', () => {
                        this.weather.setCondition(slot.conditionKey);
                        document.querySelectorAll('.weather-chip-btn').forEach(btn => {
                            btn.classList.toggle('active', btn.getAttribute('data-weather') === slot.conditionKey);
                        });
                        this.mapCtrl.renderTrafficNetwork(this.traffic);
                        this.calculateAndRenderNavigation();
                        this.updateWeatherUI();
                    });
                    stripElem.appendChild(card);
                });
            }
        }
    }

    showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        container.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('fade-out');
            setTimeout(() => toast.remove(), 400);
        }, 3200);
    }
}

window.app = new CityRoverApp();
