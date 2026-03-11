// Configuration
const GEO_API_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_API_URL = "https://api.open-meteo.com/v1/forecast";

// DOM Elements
const cityInput = document.getElementById('city-input');
const suggestionsList = document.getElementById('suggestions');
const dashboard = document.getElementById('weather-dashboard');
const emptyState = document.getElementById('empty-state');
const cityNameEl = document.getElementById('city-name');
const currentDateEl = document.getElementById('current-date');
const mainTempEl = document.getElementById('main-temp');
const weatherDescEl = document.getElementById('weather-desc');
const mainIconEl = document.getElementById('main-weather-icon');
const hourlyList = document.getElementById('hourly-list');
const dailyList = document.getElementById('daily-list');

// Icons & Descriptions mapping for WMO Weather Codes
const WMO_MAP = {
    0: { desc: "Clear Sky", icon: "sun", theme: "clear" },
    1: { desc: "Mainly Clear", icon: "cloud-sun", theme: "clear" },
    2: { desc: "Partly Cloudy", icon: "cloud", theme: "cloudy" },
    3: { desc: "Overcast", icon: "clouds", theme: "cloudy" },
    45: { desc: "Foggy", icon: "cloud-fog", theme: "cloudy" },
    48: { desc: "Rime Fog", icon: "cloud-fog", theme: "cloudy" },
    51: { desc: "Light Drizzle", icon: "cloud-drizzle", theme: "rainy" },
    53: { desc: "Drizzle", icon: "cloud-drizzle", theme: "rainy" },
    55: { desc: "Dense Drizzle", icon: "cloud-rain", theme: "rainy" },
    61: { desc: "Light Rain", icon: "cloud-rain", theme: "rainy" },
    63: { desc: "Rain", icon: "cloud-rain", theme: "rainy" },
    65: { desc: "Heavy Rain", icon: "cloud-rain-wind", theme: "rainy" },
    71: { desc: "Light Snow", icon: "cloud-snow", theme: "snowy" },
    73: { desc: "Snow", icon: "snowflake", theme: "snowy" },
    75: { desc: "Heavy Snow", icon: "snowflake", theme: "snowy" },
    80: { desc: "Rain Showers", icon: "cloud-showers-heavy", theme: "rainy" },
    81: { desc: "Showers", icon: "cloud-showers", theme: "rainy" },
    82: { desc: "Violent Showers", icon: "cloud-lightning", theme: "rainy" },
    95: { desc: "Thunderstorm", icon: "cloud-lightning", theme: "rainy" },
    default: { desc: "Unknown", icon: "cloud", theme: "cloudy" }
};

// State
let debounceTimer;

// Initialize
function init() {
    lucide.createIcons();

    // Auto-detect location on start
    autoDetectLocation();

    // Input listeners
    cityInput.addEventListener('input', handleSearchDebounce);
    cityInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const query = cityInput.value.trim();
            if (query) {
                fetchSuggestions(query);
            }
        }
    });

    document.getElementById('search-btn').addEventListener('click', () => {
        const query = cityInput.value.trim();
        if (query) fetchSuggestions(query);
    });

    document.getElementById('location-btn').addEventListener('click', autoDetectLocation);

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-wrapper')) {
            suggestionsList.classList.add('hidden');
        }
    });
}

function autoDetectLocation() {
    if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const { latitude, longitude } = pos.coords;
                fetchWeather(latitude, longitude, "Current Location");
            },
            () => {
                // Default to a major city if permission denied
                console.log("Location permission denied. Defaulting to London.");
                // London: 51.5074, -0.1278
            }
        );
    }
}

// Search Logic
function handleSearchDebounce() {
    clearTimeout(debounceTimer);
    const query = cityInput.value.trim();

    if (query.length < 2) {
        suggestionsList.classList.add('hidden');
        return;
    }

    debounceTimer = setTimeout(() => {
        fetchSuggestions(query);
    }, 400);
}

async function fetchSuggestions(query) {
    try {
        const res = await fetch(`${GEO_API_URL}?name=${query}&count=5&language=en&format=json`);
        const data = await res.json();

        if (data.results) {
            renderSuggestions(data.results);
        } else {
            suggestionsList.classList.add('hidden');
        }
    } catch (err) {
        console.error("Geocoding error:", err);
    }
}

function renderSuggestions(results) {
    suggestionsList.innerHTML = '';
    results.forEach(city => {
        const item = document.createElement('div');
        item.className = 'suggestion-item';
        item.textContent = `${city.name}, ${city.country} ${city.admin1 ? '(' + city.admin1 + ')' : ''}`;
        item.addEventListener('click', () => {
            fetchWeather(city.latitude, city.longitude, city.name);
            cityInput.value = city.name;
            suggestionsList.classList.add('hidden');
        });
        suggestionsList.appendChild(item);
    });
    suggestionsList.classList.remove('hidden');
}

// Weather Data Fetching
async function fetchWeather(lat, lon, cityName) {
    try {
        const params = new URLSearchParams({
            latitude: lat,
            longitude: lon,
            current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,surface_pressure,cloud_cover',
            hourly: 'temperature_2m,weather_code',
            daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max',
            timezone: 'auto'
        });

        const res = await fetch(`${WEATHER_API_URL}?${params.toString()}`);
        const data = await res.json();

        updateUI(data, cityName);
    } catch (err) {
        console.error("Weather data error:", err);
        alert("Could not fetch weather data. Please try again.");
    }
}

// UI Updating
function updateUI(data, cityName) {
    const current = data.current;
    const daily = data.daily;
    const hourly = data.hourly;

    // Hide empty state, show dashboard
    emptyState.classList.add('hidden');
    dashboard.classList.remove('hidden');

    // Hero Section
    cityNameEl.textContent = cityName;
    currentDateEl.textContent = new Date().toLocaleDateString('en-GB', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
    mainTempEl.textContent = Math.round(current.temperature_2m);

    const weatherInfo = WMO_MAP[current.weather_code] || WMO_MAP.default;
    weatherDescEl.textContent = weatherInfo.desc;

    // Update Theme
    updateTheme(weatherInfo.theme, current.is_day);

    // Update Main Icon
    mainIconEl.setAttribute('data-lucide', current.is_day ? weatherInfo.icon : (weatherInfo.icon === 'sun' ? 'moon' : weatherInfo.icon));

    // Stats
    document.getElementById('feels-like').textContent = `${Math.round(current.apparent_temperature)}°C`;
    document.getElementById('wind-speed').textContent = `${current.wind_speed_10m} km/h`;
    document.getElementById('humidity').textContent = `${current.relative_humidity_2m}%`;
    document.getElementById('uv-index').textContent = daily.uv_index_max[0];

    // Detail items
    document.getElementById('sunrise').textContent = daily.sunrise[0].split('T')[1];
    document.getElementById('sunset').textContent = daily.sunset[0].split('T')[1];
    document.getElementById('pressure').textContent = `${Math.round(current.surface_pressure)} hPa`;
    document.getElementById('cloudiness').textContent = `${current.cloud_cover}%`;

    // Hourly List (24 hours)
    renderHourly(hourly);

    // Daily List (7 days)
    renderDaily(daily);

    // Re-initialize Lucide icons
    lucide.createIcons();
}

function renderHourly(hourly) {
    hourlyList.innerHTML = '';
    const now = new Date().getHours();

    for (let i = 0; i < 24; i++) {
        const time = (now + i) % 24;
        const temp = Math.round(hourly.temperature_2m[i]);
        const code = hourly.weather_code[i];
        const icon = WMO_MAP[code]?.icon || 'cloud';

        const card = document.createElement('div');
        card.className = 'hourly-item';
        card.innerHTML = `
            <span class="hourly-time">${time}:00</span>
            <i data-lucide="${icon}" class="hourly-icon"></i>
            <span class="hourly-temp">${temp}°C</span>
        `;
        hourlyList.appendChild(card);
    }
}

function renderDaily(daily) {
    dailyList.innerHTML = '';
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    for (let i = 0; i < 7; i++) {
        const date = new Date(daily.time[i]);
        const dayName = i === 0 ? 'Today' : days[date.getDay()];
        const code = daily.weather_code[i];
        const icon = WMO_MAP[code]?.icon || 'cloud';

        const row = document.createElement('div');
        row.className = 'daily-item';
        row.innerHTML = `
            <span class="daily-day">${dayName}</span>
            <div class="daily-condition">
                <i data-lucide="${icon}" class="daily-icon"></i>
                <span class="condition-small">${WMO_MAP[code]?.desc || 'Cloudy'}</span>
            </div>
            <div class="daily-temp-range">
                <span class="temp-max">${Math.round(daily.temperature_2m_max[i])}°</span>
                <span class="temp-min">${Math.round(daily.temperature_2m_min[i])}°</span>
            </div>
        `;
        dailyList.appendChild(row);
    }
}

function updateTheme(theme, isDay) {
    document.body.className = '';

    if (!isDay && theme === 'clear') {
        document.body.classList.add('theme-night');
    } else {
        document.body.classList.add(`theme-${theme}`);
    }

    // Background Effects
    const rainContainer = document.querySelector('.rain-container');
    rainContainer.innerHTML = '';

    if (theme === 'rainy') {
        for (let i = 0; i < 100; i++) {
            const drop = document.createElement('div');
            drop.className = 'drop';
            drop.style.left = Math.random() * 100 + 'vw';
            drop.style.animationDuration = Math.random() * 0.5 + 0.5 + 's';
            drop.style.animationDelay = Math.random() * 2 + 's';
            rainContainer.appendChild(drop);
        }
    }
}

// Start the app
init();
