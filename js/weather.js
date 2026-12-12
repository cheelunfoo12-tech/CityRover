/**
 * CityRover - Weather Module & Road Impact Advisory
 * Integrates Open-Meteo free live API with road condition analysis and simulation controls
 */

class WeatherModule {
    constructor(trafficEngine, streetView3D) {
        this.traffic = trafficEngine;
        this.streetView = streetView3D;
        this.currentCondition = 'clear';
        this.weatherData = null;
        this.isLive = false;
        this.listeners = [];
    }

    onWeatherChange(callback) {
        this.listeners.push(callback);
    }

    notifyListeners() {
        this.listeners.forEach(cb => cb({
            condition: this.currentCondition,
            config: APP_DATA.weatherConditions[this.currentCondition],
            liveData: this.weatherData,
            isLive: this.isLive
        }));
    }

    /**
     * Fetch real live forecast from Open-Meteo for the active city
     */
    async fetchLiveWeather(cityId) {
        const city = APP_DATA.cities[cityId];
        if (!city) return;

        const [lat, lng] = city.coords;
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code&forecast_days=2`;

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 4000);

            const res = await fetch(url, { signal: controller.signal });
            clearTimeout(timeoutId);

            if (!res.ok) throw new Error('Live weather fetch failed');
            const data = await res.json();
            
            this.weatherData = data;
            this.isLive = true;

            // Map WMO weather code to internal condition
            const code = data.current ? data.current.weather_code : 0;
            let mappedCondition = 'clear';
            if (code >= 51 && code <= 65) {
                mappedCondition = 'rain';
            } else if (code >= 80 && code <= 99) {
                mappedCondition = 'heavy_rain';
            } else if (code === 45 || code === 48) {
                mappedCondition = 'fog';
            } else if (code === 0 || code === 1) {
                const hour = new Date().getHours();
                mappedCondition = (hour >= 20 || hour < 6) ? 'night' : 'clear';
            }

            this.setCondition(mappedCondition, false);
            return data;
        } catch (err) {
            console.log('Using simulated weather engine (offline or fast mode):', err.message);
            this.isLive = false;
            return null;
        }
    }

    /**
     * Switch condition manually or programmatically
     */
    setCondition(conditionId, notifyEngine = true) {
        if (!APP_DATA.weatherConditions[conditionId]) return;
        this.currentCondition = conditionId;

        if (this.traffic) {
            this.traffic.setWeather(conditionId);
        }

        if (this.streetView) {
            this.streetView.setWeatherEffects(conditionId);
        }

        this.notifyListeners();
    }

    mapWmoToCondition(code, hour = new Date().getHours()) {
        if (code >= 51 && code <= 65) return 'rain';
        if (code >= 80 && code <= 99) return 'heavy_rain';
        if (code === 45 || code === 48) return 'fog';
        if (code >= 2 && code <= 3) return (hour >= 20 || hour < 6) ? 'night' : 'clear';
        return (hour >= 20 || hour < 6) ? 'night' : 'clear';
    }

    getConditionIcon(condKey) {
        const icons = {
            clear: '☀️',
            rain: '🌧️',
            heavy_rain: '⛈️',
            fog: '🌫️',
            night: '🌙'
        };
        return icons[condKey] || '☀️';
    }

    getCurrentSnapshot() {
        if (!this.weatherData || !this.weatherData.current) return null;
        const c = this.weatherData.current;
        const hourly = this.getHourlyForecast(1);
        const rainProb = hourly.length > 0 ? hourly[0].rainProb : (c.rain > 0 ? 80 : 10);
        return {
            tempC: Math.round(c.temperature_2m),
            feelsLikeC: Math.round(c.apparent_temperature != null ? c.apparent_temperature : c.temperature_2m),
            humidity: Math.round(c.relative_humidity_2m || 0),
            windKmh: Math.round(c.wind_speed_10m || 0),
            rainMm: Number(c.rain || 0),
            rainProb,
            conditionKey: this.mapWmoToCondition(c.weather_code || 0)
        };
    }

    getHourlyForecast(hoursCount = 24) {
        const hourly = this.weatherData && this.weatherData.hourly;
        if (!hourly || !Array.isArray(hourly.time) || hourly.time.length === 0) {
            return [];
        }

        const nowMs = Date.now();
        let startIndex = hourly.time.findIndex(t => {
            const parsed = Date.parse(t);
            return Number.isFinite(parsed) && parsed >= nowMs - 3600000;
        });
        if (startIndex < 0) startIndex = 0;

        const items = [];
        for (let i = startIndex; i < Math.min(hourly.time.length, startIndex + hoursCount); i++) {
            const rawTime = hourly.time[i];
            const dateObj = new Date(rawTime);
            const hour = Number.isNaN(dateObj.getTime()) ? (i % 24) : dateObj.getHours();
            const hourLabel = `${hour < 10 ? '0' + hour : hour}:00`;
            const code = Array.isArray(hourly.weather_code) ? hourly.weather_code[i] : 0;
            const condKey = this.mapWmoToCondition(code, hour);
            const tempC = Array.isArray(hourly.temperature_2m) ? Math.round(hourly.temperature_2m[i]) : null;
            const rainProb = Array.isArray(hourly.precipitation_probability)
                ? Math.round(hourly.precipitation_probability[i] || 0)
                : 0;

            items.push({
                time: rawTime,
                hour,
                hourLabel,
                tempC,
                rainProb,
                weatherCode: code,
                conditionKey: condKey,
                icon: this.getConditionIcon(condKey)
            });
        }
        return items;
    }

    /**
     * Get safety statistics and road delay estimates
     */
    getRoadSafetyAssessment() {
        const lang = window.i18n ? window.i18n.getLanguage() : 'en';
        const conf = APP_DATA.getWeatherCondition
            ? APP_DATA.getWeatherCondition(this.currentCondition, lang)
            : (APP_DATA.weatherConditions[this.currentCondition] || APP_DATA.weatherConditions.clear);
        const t = (key, fallback, params = {}) => (window.i18n ? window.i18n.t(key, params) : fallback);

        let brakingDistanceIncrease = t('weather.braking_0', '0%');
        let visibilityText = t('weather.vis_clear', 'Optimal (> 10 km)');
        let roadGripScore = t('weather.grip_clear', '100% (High Grip)');
        let travelTimePenalty = t('weather.delay_clear', '+0 min');

        switch (this.currentCondition) {
            case 'rain':
                brakingDistanceIncrease = t('weather.braking_val', '+25%', { val: '+25%' });
                visibilityText = t('weather.vis_rain', 'Moderate (4 - 6 km)');
                roadGripScore = t('weather.grip_rain', '75% (Wet Asphalt)');
                travelTimePenalty = t('weather.delay_rain', '+8 to +14 mins');
                break;
            case 'heavy_rain':
                brakingDistanceIncrease = t('weather.braking_val', '+55%', { val: '+55%' });
                visibilityText = t('weather.vis_heavy_rain', 'Poor (< 1.5 km)');
                roadGripScore = t('weather.grip_heavy_rain', '45% (Hydroplaning Hazard)');
                travelTimePenalty = t('weather.delay_heavy_rain', '+18 to +32 mins');
                break;
            case 'fog':
                brakingDistanceIncrease = t('weather.braking_val', '+15%', { val: '+15%' });
                visibilityText = t('weather.vis_fog', 'Very Low (< 300 m)');
                roadGripScore = t('weather.grip_fog', '85% (Damp surface)');
                travelTimePenalty = t('weather.delay_fog', '+12 to +20 mins');
                break;
            case 'night':
                brakingDistanceIncrease = t('weather.braking_val', '+5%', { val: '+5%' });
                visibilityText = t('weather.vis_night', 'Restricted to Headlight Cone');
                roadGripScore = t('weather.grip_night', '95% (Dry Night Road)');
                travelTimePenalty = t('weather.delay_night', 'Normal (Clear Flow)');
                break;
            default:
                brakingDistanceIncrease = t('weather.braking_0', '0%');
                visibilityText = t('weather.vis_clear', 'Optimal (> 10 km)');
                roadGripScore = t('weather.grip_clear', '100% (High Grip)');
                travelTimePenalty = t('weather.delay_clear', 'Normal Flow');
        }

        return {
            conditionName: conf.name,
            speedMultiplier: conf.speedMultiplier,
            safetyAdvice: conf.safetyAdvice,
            brakingDistanceIncrease,
            visibilityText,
            roadGripScore,
            travelTimePenalty
        };
    }
}

window.WeatherModule = WeatherModule;
