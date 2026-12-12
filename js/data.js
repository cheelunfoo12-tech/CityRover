/**
 * CityRover - Urban Traffic, 3D Street View, Weather & Discovery Navigator
 * Comprehensive Data Registry: Cities, Road Networks, Tourist Hotspots, and Famous Food Venues
 */

const APP_DATA = {
    cities: {
        kuala_lumpur: {
            id: 'kuala_lumpur',
            name: 'Kuala Lumpur (KLCC & Bukit Bintang)',
            country: 'Malaysia',
            coords: [3.1492, 101.7130],
            zoom: 13,
            presetLocations: [
                { id: 'kl_home', name: 'Bangsar (Home)', coords: [3.1290, 101.6710], type: 'home' },
                { id: 'kl_work', name: 'KLCC (Office)', coords: [3.1579, 101.7116], type: 'work' },
                { id: 'kl_airport', name: 'KLIA Gateway', coords: [2.7456, 101.7072], type: 'airport' }
            ],
            nodes: {
                'MYKL1': { id: 'MYKL1', name: 'KL Sentral', coords: [3.1340, 101.6869] },
                'MYKL2': { id: 'MYKL2', name: 'Merdeka Square', coords: [3.1488, 101.6936] },
                'MYKL3': { id: 'MYKL3', name: 'Bukit Bintang', coords: [3.1466, 101.7113] },
                'MYKL4': { id: 'MYKL4', name: 'KLCC & Petronas Towers', coords: [3.1579, 101.7116] },
                'MYKL5': { id: 'MYKL5', name: 'Kampung Baru', coords: [3.1631, 101.7058] },
                'MYKL6': { id: 'MYKL6', name: 'Bangsar', coords: [3.1290, 101.6710] }
            },
            segments: [
                { from: 'MYKL1', to: 'MYKL2', street: 'Jalan Damansara', baseMinutes: 8, jamRisk: 0.65 },
                { from: 'MYKL2', to: 'MYKL3', street: 'Jalan Tun Perak', baseMinutes: 9, jamRisk: 0.8 },
                { from: 'MYKL3', to: 'MYKL4', street: 'Jalan Bukit Bintang', baseMinutes: 8, jamRisk: 0.9 },
                { from: 'MYKL4', to: 'MYKL5', street: 'Jalan Ampang', baseMinutes: 6, jamRisk: 0.65 },
                { from: 'MYKL1', to: 'MYKL6', street: 'Federal Highway', baseMinutes: 7, jamRisk: 0.35 },
                { from: 'MYKL6', to: 'MYKL3', street: 'Jalan Bangsar', baseMinutes: 10, jamRisk: 0.5 },
                { from: 'MYKL2', to: 'MYKL5', street: 'Duke Expressway', baseMinutes: 8, jamRisk: 0.25 }
            ],
            hotspots: [
                { id: 'mykl_petronas', name: 'Petronas Twin Towers & KLCC Park', category: 'attraction', cuisine: 'City landmark and park', lat: 3.1579, lng: 101.7116, rating: 4.8, reviews: 84000, price: '$$', hours: '10:00 AM - 10:00 PM', crowd: 'High', specialties: ['Skybridge', 'Observation deck', 'KLCC Park'], description: 'Visit Kuala Lumpur’s iconic twin towers, city views, and landscaped park.', image: 'https://images.unsplash.com/photo-1596422846543-75c6fc197f07?auto=format&fit=crop&w=600&q=80', isMustVisit: true },
                { id: 'mykl_jalan_alor', name: 'Jalan Alor Night Food Street', category: 'street_food', cuisine: 'Malaysian street food', lat: 3.1458, lng: 101.7110, rating: 4.6, reviews: 21000, price: '$', hours: '5:00 PM - 2:00 AM', crowd: 'Peak', specialties: ['Satay', 'Char kway teow', 'Grilled seafood'], description: 'A lively Bukit Bintang street known for Malaysian hawker favourites and late-night food.', image: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=600&q=80', isMustVisit: true },
                { id: 'mykl_central_market', name: 'Central Market Kuala Lumpur', category: 'attraction', cuisine: 'Arts, crafts and local culture', lat: 3.1457, lng: 101.6958, rating: 4.4, reviews: 18000, price: '$', hours: '10:00 AM - 10:00 PM', crowd: 'Moderate', specialties: ['Local crafts', 'Batik', 'Malaysian souvenirs'], description: 'A heritage market for local crafts, food, and Malaysian cultural gifts.', image: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=600&q=80', isMustVisit: true }
            ]
        },

        penang: {
            id: 'penang',
            name: 'George Town, Penang',
            country: 'Malaysia',
            coords: [5.4141, 100.3288],
            zoom: 14,
            presetLocations: [
                { id: 'pg_home', name: 'Tanjung Tokong', coords: [5.4600, 100.3070], type: 'home' },
                { id: 'pg_work', name: 'George Town Centre', coords: [5.4141, 100.3288], type: 'work' },
                { id: 'pg_airport', name: 'Penang International Airport', coords: [5.2971, 100.2769], type: 'airport' }
            ],
            nodes: {
                'MYPG1': { id: 'MYPG1', name: 'Gurney Drive', coords: [5.4377, 100.3095] },
                'MYPG2': { id: 'MYPG2', name: 'KOMTAR', coords: [5.4148, 100.3298] },
                'MYPG3': { id: 'MYPG3', name: 'Armenian Street', coords: [5.4177, 100.3368] },
                'MYPG4': { id: 'MYPG4', name: 'Clan Jetties', coords: [5.4115, 100.3400] },
                'MYPG5': { id: 'MYPG5', name: 'Bayan Lepas', coords: [5.2971, 100.2769] },
                'MYPG6': { id: 'MYPG6', name: 'Batu Ferringhi', coords: [5.4697, 100.2445] }
            },
            segments: [
                { from: 'MYPG1', to: 'MYPG2', street: 'Jalan Burma', baseMinutes: 10, jamRisk: 0.6 },
                { from: 'MYPG2', to: 'MYPG3', street: 'Jalan Penang', baseMinutes: 6, jamRisk: 0.8 },
                { from: 'MYPG3', to: 'MYPG4', street: 'Lebuh Armenian', baseMinutes: 5, jamRisk: 0.65 },
                { from: 'MYPG1', to: 'MYPG6', street: 'Jalan Tanjung Bungah', baseMinutes: 14, jamRisk: 0.3 },
                { from: 'MYPG6', to: 'MYPG5', street: 'Tun Dr Lim Chong Eu Expressway', baseMinutes: 25, jamRisk: 0.35 },
                { from: 'MYPG5', to: 'MYPG2', street: 'Jalan Sultan Azlan Shah', baseMinutes: 18, jamRisk: 0.6 },
                { from: 'MYPG1', to: 'MYPG3', street: 'Jalan Kelawai', baseMinutes: 9, jamRisk: 0.4 }
            ],
            hotspots: [
                { id: 'mypg_kekloksi', name: 'Kek Lok Si Temple', category: 'attraction', cuisine: 'Buddhist temple and hilltop views', lat: 5.3993, lng: 100.2731, rating: 4.7, reviews: 27000, price: '$', hours: '8:30 AM - 5:30 PM', crowd: 'High', specialties: ['Pagoda of Rama VI', 'Goddess of Mercy statue', 'Hilltop views'], description: 'One of Southeast Asia’s best-known temples, with a pagoda, gardens, and views over Penang.', image: 'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=600&q=80', isMustVisit: true },
                { id: 'mypg_chendul', name: 'Penang Road Famous Teochew Chendul', category: 'street_food', cuisine: 'Penang dessert and hawker food', lat: 5.4182, lng: 100.3330, rating: 4.5, reviews: 14000, price: '$', hours: '10:00 AM - 7:00 PM', crowd: 'Peak', specialties: ['Chendul', 'Penang laksa', 'Hokkien mee'], description: 'A popular stop for icy chendul and classic Penang street-food flavours.', image: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=600&q=80', isMustVisit: true },
                { id: 'mypg_blue_mansion', name: 'Cheong Fatt Tze Blue Mansion', category: 'attraction', cuisine: 'Heritage architecture', lat: 5.4209, lng: 100.3340, rating: 4.6, reviews: 11000, price: '$$', hours: '11:00 AM - 6:00 PM', crowd: 'Moderate', specialties: ['Indigo facade', 'Guided heritage tour', 'Historic courtyard'], description: 'A restored indigo-blue heritage mansion in the heart of George Town.', image: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=600&q=80', isMustVisit: true }
            ]
        },

        johor_bahru: {
            id: 'johor_bahru',
            name: 'Johor Bahru (City Centre)',
            country: 'Malaysia',
            coords: [1.4637, 103.7637],
            zoom: 13,
            presetLocations: [
                { id: 'jb_home', name: 'Mount Austin', coords: [1.5535, 103.7800], type: 'home' },
                { id: 'jb_work', name: 'Johor Bahru City Centre', coords: [1.4927, 103.7414], type: 'work' },
                { id: 'jb_airport', name: 'Senai International Airport', coords: [1.6413, 103.6696], type: 'airport' }
            ],
            nodes: {
                'MYJB1': { id: 'MYJB1', name: 'JB Sentral', coords: [1.4635, 103.7641] },
                'MYJB2': { id: 'MYJB2', name: 'City Square', coords: [1.4637, 103.7637] },
                'MYJB3': { id: 'MYJB3', name: 'Danga Bay', coords: [1.4750, 103.7150] },
                'MYJB4': { id: 'MYJB4', name: 'Mount Austin', coords: [1.5535, 103.7800] },
                'MYJB5': { id: 'MYJB5', name: 'Legoland Malaysia', coords: [1.4260, 103.6290] },
                'MYJB6': { id: 'MYJB6', name: 'Senai Airport', coords: [1.6413, 103.6696] }
            },
            segments: [
                { from: 'MYJB1', to: 'MYJB2', street: 'Jalan Wong Ah Fook', baseMinutes: 4, jamRisk: 0.8 },
                { from: 'MYJB1', to: 'MYJB3', street: 'Jalan Skudai', baseMinutes: 12, jamRisk: 0.55 },
                { from: 'MYJB2', to: 'MYJB4', street: 'Tebrau Highway', baseMinutes: 18, jamRisk: 0.7 },
                { from: 'MYJB3', to: 'MYJB5', street: 'Iskandar Coastal Highway', baseMinutes: 20, jamRisk: 0.3 },
                { from: 'MYJB4', to: 'MYJB6', street: 'North-South Expressway', baseMinutes: 18, jamRisk: 0.3 },
                { from: 'MYJB3', to: 'MYJB2', street: 'Jalan Lingkaran Dalam', baseMinutes: 10, jamRisk: 0.4 },
                { from: 'MYJB5', to: 'MYJB1', street: 'Second Link Expressway', baseMinutes: 22, jamRisk: 0.35 }
            ],
            hotspots: [
                { id: 'myjb_legoland', name: 'LEGOLAND Malaysia Resort', category: 'attraction', cuisine: 'Theme park and family resort', lat: 1.4260, lng: 103.6290, rating: 4.4, reviews: 26000, price: '$$$', hours: '10:00 AM - 6:00 PM', crowd: 'High', specialties: ['Theme park', 'Water park', 'SEA LIFE aquarium'], description: 'A family destination in Iskandar Puteri with theme-park rides, a water park, and an aquarium.', image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=600&q=80', isMustVisit: true },
                { id: 'myjb_heritage', name: 'Johor Bahru Old Chinese Temple', category: 'attraction', cuisine: 'Historic city temple', lat: 1.4617, lng: 103.7633, rating: 4.5, reviews: 4300, price: '$', hours: '7:00 AM - 5:00 PM', crowd: 'Moderate', specialties: ['Heritage architecture', 'Temple history', 'City centre'], description: 'A historic Chinese temple and landmark close to the old city centre.', image: 'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=600&q=80', isMustVisit: true },
                { id: 'myjb_kacang_pool', name: 'Kacang Pool Haji', category: 'food', cuisine: 'Johor breakfast favourite', lat: 1.4660, lng: 103.7580, rating: 4.4, reviews: 6200, price: '$', hours: '7:00 AM - 1:00 PM', crowd: 'High', specialties: ['Kacang pool', 'Roti bakar', 'Local breakfast'], description: 'A well-loved local breakfast spot serving Johor-style kacang pool with bread.', image: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=600&q=80', isMustVisit: true }
            ]
        },

        kota_kinabalu: {
            id: 'kota_kinabalu',
            name: 'Kota Kinabalu (Waterfront & Likas)',
            country: 'Malaysia',
            coords: [5.9804, 116.0735],
            zoom: 13,
            presetLocations: [
                { id: 'kk_home', name: 'Likas', coords: [6.0000, 116.1010], type: 'home' },
                { id: 'kk_work', name: 'Kota Kinabalu City Centre', coords: [5.9804, 116.0735], type: 'work' },
                { id: 'kk_airport', name: 'Kota Kinabalu International Airport', coords: [5.9372, 116.0512], type: 'airport' }
            ],
            nodes: {
                'MYKK1': { id: 'MYKK1', name: 'City Waterfront', coords: [5.9780, 116.0730] },
                'MYKK2': { id: 'MYKK2', name: 'Gaya Street', coords: [5.9840, 116.0760] },
                'MYKK3': { id: 'MYKK3', name: 'Suria Sabah', coords: [5.9890, 116.0770] },
                'MYKK4': { id: 'MYKK4', name: 'Likas Bay', coords: [6.0000, 116.1010] },
                'MYKK5': { id: 'MYKK5', name: 'Tanjung Aru', coords: [5.9580, 116.0430] },
                'MYKK6': { id: 'MYKK6', name: 'Kota Kinabalu Airport', coords: [5.9372, 116.0512] }
            },
            segments: [
                { from: 'MYKK1', to: 'MYKK2', street: 'Jalan Gaya', baseMinutes: 5, jamRisk: 0.55 },
                { from: 'MYKK2', to: 'MYKK3', street: 'Jalan Tun Fuad Stephens', baseMinutes: 6, jamRisk: 0.6 },
                { from: 'MYKK3', to: 'MYKK4', street: 'Jalan Tun Fuad Stephens North', baseMinutes: 12, jamRisk: 0.35 },
                { from: 'MYKK1', to: 'MYKK5', street: 'Jalan Coastal', baseMinutes: 10, jamRisk: 0.4 },
                { from: 'MYKK5', to: 'MYKK6', street: 'Jalan Mat Salleh', baseMinutes: 8, jamRisk: 0.45 },
                { from: 'MYKK6', to: 'MYKK1', street: 'Kota Kinabalu Coastal Highway', baseMinutes: 14, jamRisk: 0.5 },
                { from: 'MYKK2', to: 'MYKK4', street: 'Likas Bypass', baseMinutes: 10, jamRisk: 0.25 }
            ],
            hotspots: [
                { id: 'mykk_tunku', name: 'Tunku Abdul Rahman Marine Park', category: 'attraction', cuisine: 'Island and marine park', lat: 5.9700, lng: 116.0000, rating: 4.8, reviews: 12000, price: '$$', hours: 'Day trips', crowd: 'High', specialties: ['Island hopping', 'Snorkelling', 'Coral reefs'], description: 'A marine park of islands off Kota Kinabalu, popular for boat trips and snorkelling.', image: 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=600&q=80', isMustVisit: true },
                { id: 'mykk_gaya', name: 'Gaya Street Sunday Market', category: 'street_food', cuisine: 'Sabah market and local snacks', lat: 5.9840, lng: 116.0760, rating: 4.5, reviews: 5600, price: '$', hours: 'Sunday mornings', crowd: 'Peak', specialties: ['Sabah snacks', 'Handicrafts', 'Local coffee'], description: 'A busy weekly market in the historic city centre with local food, crafts, and coffee.', image: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=600&q=80', isMustVisit: true },
                { id: 'mykk_seafood', name: 'Kota Kinabalu Waterfront Seafood', category: 'food', cuisine: 'Sabah seafood', lat: 5.9780, lng: 116.0730, rating: 4.5, reviews: 8400, price: '$$', hours: '5:00 PM - 11:00 PM', crowd: 'High', specialties: ['Grilled seafood', 'Sabah prawns', 'Fresh fish'], description: 'Waterfront restaurants serving fresh seafood and sunset views over the South China Sea.', image: 'https://images.unsplash.com/photo-1559737558-2f5a35f4523b?auto=format&fit=crop&w=600&q=80', isMustVisit: true }
            ]
        }
    },

    // Weather impact multipliers on speed & safety
    weatherConditions: {
        clear: {
            id: 'clear',
            name: 'Clear & Sunny',
            name_zh: '晴朗无云',
            name_zh_tw: '晴朗無雲',
            icon: 'sun',
            speedMultiplier: 1.0,
            accidentMultiplier: 1.0,
            safetyAdvice: 'Optimal driving conditions. Standard braking distance and clear visibility on all street lanes.',
            safetyAdvice_zh: '极佳驾驶路况。全线路段视线清晰，保持标准安全车距即可。',
            safetyAdvice_zh_tw: '極佳駕駛路況。全線路段視線清晰，保持標準安全車距即可。'
        },
        rain: {
            id: 'rain',
            name: 'Moderate Rain',
            name_zh: '中雨路面湿滑',
            name_zh_tw: '中雨路面濕滑',
            icon: 'cloud-rain',
            speedMultiplier: 0.85,
            accidentMultiplier: 1.45,
            safetyAdvice: 'Wet asphalt increases braking distance by 20%. Recommended: maintain 3-second following distance and reduce speed on elevated turns.',
            safetyAdvice_zh: '湿滑沥青路面刹车距离增加20%。建议保持3秒以上跟车距离，高架与立交弯道注意减速。',
            safetyAdvice_zh_tw: '濕滑瀝青路面煞車距離增加20%。建議保持3秒以上跟車距離，高架與立交彎道注意減速。'
        },
        heavy_rain: {
            id: 'heavy_rain',
            name: 'Heavy Downpour & Thunderstorm',
            name_zh: '强雷暴雨积水',
            name_zh_tw: '強雷暴雨積水',
            icon: 'cloud-lightning',
            speedMultiplier: 0.70,
            accidentMultiplier: 2.10,
            safetyAdvice: 'Hydroplaning danger! Standing water reported on low-lying avenues. Expect +15 to +25 minutes delay across standard routes.',
            safetyAdvice_zh: '路面水滑严重危险！低洼地段已出现局部积水，常规路线预计延误15至25分钟，请开启雾灯慢行。',
            safetyAdvice_zh_tw: '路面水滑嚴重危險！低窪地段已出現局部積水，常規路線預計延誤15至25分鐘，請開啟霧燈慢行。'
        },
        fog: {
            id: 'fog',
            name: 'Dense Mist & Fog',
            name_zh: '浓雾低能见度',
            name_zh_tw: '濃霧低能見度',
            icon: 'cloud-fog',
            speedMultiplier: 0.75,
            accidentMultiplier: 1.80,
            safetyAdvice: 'Visibility down to 150m. Low-beam headlights required. Bridge and river crossings experiencing crawl speeds.',
            safetyAdvice_zh: '能见度不足150米。请务必开启近光灯与示廓灯，桥梁与跨河高架通行缓慢。',
            safetyAdvice_zh_tw: '能見度不足150米。請務必開啟近光燈與示廓燈，橋樑與跨河高架通行緩慢。'
        },
        night: {
            id: 'night',
            name: 'Clear Night Cruise',
            name_zh: '晴朗夜间巡航',
            name_zh_tw: '晴朗夜間巡航',
            icon: 'moon',
            speedMultiplier: 0.95,
            accidentMultiplier: 1.15,
            safetyAdvice: 'Off-peak traffic flow. Watch for pedestrians around tourist nightlife hotspots and night market quarters.',
            safetyAdvice_zh: '夜间离峰车流平稳通畅。途经酒吧夜市、热门打卡商圈请留意过街行人。',
            safetyAdvice_zh_tw: '夜間離峰車流平穩通暢。途經酒吧夜市、熱門打卡商圈請留意過街行人。'
        }
    }
};

/**
 * Chinese Localization Master Registry for Cities, Nodes, Streets and Hotspots
 */
APP_DATA.ZH_LOCALIZATIONS = {
    cities: {
        'kuala_lumpur': { 'zh-CN': '吉隆坡 (双子塔与武吉免登)', 'zh-TW': '吉隆坡 (雙子塔與武吉免登)' },
        'penang': { 'zh-CN': '槟城乔治市', 'zh-TW': '檳城喬治市' },
        'johor_bahru': { 'zh-CN': '新山 (市中心)', 'zh-TW': '新山 (市中心)' },
        'kota_kinabalu': { 'zh-CN': '亚庇 (海滨与里卡士)', 'zh-TW': '亞庇 (海濱與里卡士)' }
    },

    nodes: {
        'MYKL1': { 'zh-CN': '吉隆坡中央车站', 'zh-TW': '吉隆坡中央車站' },
        'MYKL2': { 'zh-CN': '独立广场', 'zh-TW': '獨立廣場' },
        'MYKL3': { 'zh-CN': '武吉免登', 'zh-TW': '武吉免登' },
        'MYKL4': { 'zh-CN': '吉隆坡城中城与双子塔', 'zh-TW': '吉隆坡城中城與雙子塔' },
        'MYKL5': { 'zh-CN': '甘榜峇鲁', 'zh-TW': '甘榜峇魯' },
        'MYKL6': { 'zh-CN': '孟沙', 'zh-TW': '孟沙' },
        'MYPG1': { 'zh-CN': '葛尼湾', 'zh-TW': '葛尼灣' },
        'MYPG2': { 'zh-CN': '光大大厦', 'zh-TW': '光大大廈' },
        'MYPG3': { 'zh-CN': '亚美尼亚街', 'zh-TW': '亞美尼亞街' },
        'MYPG4': { 'zh-CN': '姓氏桥', 'zh-TW': '姓氏橋' },
        'MYPG5': { 'zh-CN': '峇六拜', 'zh-TW': '峇六拜' },
        'MYPG6': { 'zh-CN': '峇都丁宜', 'zh-TW': '峇都丁宜' },
        'MYJB1': { 'zh-CN': '新山中央车站', 'zh-TW': '新山中央車站' },
        'MYJB2': { 'zh-CN': '新山城中坊', 'zh-TW': '新山城中坊' },
        'MYJB3': { 'zh-CN': '迪沙鲁湾', 'zh-TW': '迪沙魯灣' },
        'MYJB4': { 'zh-CN': '茂奥斯汀', 'zh-TW': '茂奧斯汀' },
        'MYJB5': { 'zh-CN': '乐高乐园', 'zh-TW': '樂高樂園' },
        'MYJB6': { 'zh-CN': '士乃机场', 'zh-TW': '士乃機場' },
        'MYKK1': { 'zh-CN': '亚庇海滨', 'zh-TW': '亞庇海濱' },
        'MYKK2': { 'zh-CN': '加雅街', 'zh-TW': '加雅街' },
        'MYKK3': { 'zh-CN': '苏利亚沙巴购物中心', 'zh-TW': '蘇利亞沙巴購物中心' },
        'MYKK4': { 'zh-CN': '里卡士湾', 'zh-TW': '里卡士灣' },
        'MYKK5': { 'zh-CN': '丹绒亚路', 'zh-TW': '丹絨亞路' },
        'MYKK6': { 'zh-CN': '亚庇国际机场', 'zh-TW': '亞庇國際機場' }
    },

    hotspots: {}
};

/**
 * Localization Accessor Helpers
 */
APP_DATA.getCityName = function(cityId, lang = 'en') {
    const loc = APP_DATA.ZH_LOCALIZATIONS.cities[cityId];
    if (loc && (lang === 'zh-CN' || lang === 'zh-TW') && loc[lang]) {
        return loc[lang];
    }
    const city = APP_DATA.cities[cityId];
    return city ? city.name : cityId;
};

APP_DATA.getNodeName = function(cityId, nodeId, lang = 'en') {
    const loc = APP_DATA.ZH_LOCALIZATIONS.nodes[nodeId];
    if (loc && (lang === 'zh-CN' || lang === 'zh-TW') && loc[lang]) {
        return loc[lang];
    }
    const city = APP_DATA.cities[cityId];
    if (city && city.nodes && city.nodes[nodeId]) {
        return city.nodes[nodeId].name;
    }
    return nodeId;
};

APP_DATA.getHotspotField = function(hotspot, field, lang = 'en') {
    if (!hotspot) return '';
    const loc = APP_DATA.ZH_LOCALIZATIONS.hotspots[hotspot.id];
    if (loc && (lang === 'zh-CN' || lang === 'zh-TW') && loc[lang] && loc[lang][field]) {
        return loc[lang][field];
    }
    const localizedField = lang === 'zh-CN' ? hotspot[`${field}_zh`] :
        (lang === 'zh-TW' ? hotspot[`${field}_zh_tw`] : '');
    if (localizedField) return localizedField;
    return hotspot[field] || '';
};

APP_DATA.escapeHtml = function(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
};

APP_DATA.getWeatherCondition = function(condKey, lang = 'en') {
    const cond = APP_DATA.weatherConditions[condKey] || APP_DATA.weatherConditions.clear;
    if (lang === 'zh-CN' && cond.name_zh) {
        return { ...cond, name: cond.name_zh, safetyAdvice: cond.safetyAdvice_zh };
    }
    if (lang === 'zh-TW' && cond.name_zh_tw) {
        return { ...cond, name: cond.name_zh_tw, safetyAdvice: cond.safetyAdvice_zh_tw };
    }
    return cond;
};

const ADDITIONAL_MALAYSIAN_DESTINATIONS = [
    {
        id: 'kedah', prefix: 'MYKD', name: 'Kedah (Alor Setar)', zh: '吉打州（亚罗士打）', tw: '吉打州（亞羅士打）', coords: [6.1248, 100.3678], zoom: 13,
        nodes: [
            ['Alor Setar Tower', '亚罗士打塔', '亞羅士打塔', 6.1248, 100.3678],
            ['Zahir Mosque', '查希尔清真寺', '查希爾清真寺', 6.1184, 100.3634],
            ['Pekan Rabu', '拉布市集', '拉布市集', 6.1197, 100.3681],
            ['Balai Besar', '大礼堂', '大禮堂', 6.1193, 100.3662],
            ['Alor Setar Station', '亚罗士打火车站', '亞羅士打火車站', 6.1229, 100.3708]
        ],
        roads: ['Jalan Teluk Wanjah', 'Jalan Pekan Melayu', 'Jalan Tunku Ibrahim', 'Jalan Sultan Badlishah'],
        bypass: 'Jalan Langgar',
        spots: [
            ['menara', 'Alor Setar Tower', '亚罗士打塔', '亞羅士打塔', 'attraction', 6.1248, 100.3678, 'Kedah landmark', '吉打地标', 'Observation deck', '观景台', '觀景台'],
            ['pekanrabu', 'Pekan Rabu Market', '拉布市集', '拉布市集', 'street_food', 6.1197, 100.3681, 'Kedah market food', '吉打市集美食', 'Local kuih and laksa', '本地糕点与叻沙', '本地糕點與叻沙']
        ]
    },
    {
        id: 'kelantan', prefix: 'MYKN', name: 'Kelantan (Kota Bharu)', zh: '吉兰丹州（哥打巴鲁）', tw: '吉蘭丹州（哥打峇魯）', coords: [6.1254, 102.2381], zoom: 13,
        nodes: [
            ['Siti Khadijah Market', '西蒂卡迪查市场', '西蒂卡迪查市場', 6.1251, 102.2388],
            ['Istana Jahar', '嘉哈尔皇宫', '嘉哈爾皇宮', 6.1263, 102.2383],
            ['War Museum', '战争博物馆', '戰爭博物館', 6.1235, 102.2384],
            ['Merdeka Square', '独立广场', '獨立廣場', 6.1243, 102.2367],
            ['Kota Bharu Mall', '哥打巴鲁购物中心', '哥打峇魯購物中心', 6.1211, 102.2401]
        ],
        roads: ['Jalan Buluh Kubu', 'Jalan Sultan', 'Jalan Tok Hakim', 'Jalan Mahmood'],
        bypass: 'Jalan Kuala Krai',
        spots: [
            ['siti_khadijah', 'Siti Khadijah Market', '西蒂卡迪查市场', '西蒂卡迪查市場', 'attraction', 6.1251, 102.2388, 'Traditional market', '传统市集', 'Local produce and crafts', '本地食材与手工艺', '本地食材與手工藝'],
            ['nasi_kerabu', 'Kota Bharu Nasi Kerabu', '哥打巴鲁蓝花饭', '哥打峇魯藍花飯', 'food', 6.1224, 102.2392, 'Kelantanese cuisine', '吉兰丹风味', 'Nasi kerabu', '蓝花饭', '藍花飯']
        ]
    },
    {
        id: 'melaka', prefix: 'MYMK', name: 'Melaka (Melaka City)', zh: '马六甲州（马六甲市）', tw: '馬六甲州（馬六甲市）', coords: [2.1896, 102.2501], zoom: 14,
        nodes: [
            ['Dutch Square', '荷兰红屋广场', '荷蘭紅屋廣場', 2.1944, 102.2491],
            ['Jonker Street', '鸡场街', '雞場街', 2.1950, 102.2489],
            ['A Famosa', '圣地亚哥城门', '聖地亞哥城門', 2.1911, 102.2507],
            ['St Paul’s Hill', '圣保罗山', '聖保羅山', 2.1908, 102.2515],
            ['Melaka River Walk', '马六甲河步道', '馬六甲河步道', 2.1940, 102.2467]
        ],
        roads: ['Jalan Hang Jebat', 'Jalan Laksamana', 'Jalan Merdeka', 'Jalan Kota'],
        bypass: 'Jalan Syed Abdul Aziz',
        spots: [
            ['jonker', 'Jonker Street Heritage Quarter', '鸡场街历史街区', '雞場街歷史街區', 'attraction', 2.1950, 102.2489, 'Heritage and antiques', '历史街区与古董', 'Shophouse heritage', '骑楼文化', '騎樓文化'],
            ['chicken_rice_ball', 'Melaka Chicken Rice Balls', '马六甲鸡饭粒', '馬六甲雞飯粒', 'street_food', 2.1947, 102.2494, 'Melaka local food', '马六甲本地美食', 'Chicken rice balls', '鸡饭粒', '雞飯粒']
        ]
    },
    {
        id: 'negeri_sembilan', prefix: 'MYNS', name: 'Negeri Sembilan (Seremban)', zh: '森美兰州（芙蓉）', tw: '森美蘭州（芙蓉）', coords: [2.7297, 101.9381], zoom: 13,
        nodes: [
            ['Seremban Lake Gardens', '芙蓉湖滨公园', '芙蓉湖濱公園', 2.7258, 101.9388],
            ['Negeri Sembilan Museum', '森美兰博物馆', '森美蘭博物館', 2.7275, 101.9362],
            ['Seremban Railway Station', '芙蓉火车站', '芙蓉火車站', 2.7248, 101.9370],
            ['Seremban Gateway', '芙蓉商业区', '芙蓉商業區', 2.7197, 101.9408],
            ['Centipede Temple', '蜈蚣山天师宫', '蜈蚣山天師宮', 2.7415, 101.9533]
        ],
        roads: ['Jalan Yam Tuan', 'Jalan Dato’ Bandar Tunggal', 'Jalan Tuanku Munawir', 'Jalan Labu'],
        bypass: 'Jalan Seremban–Tampin',
        spots: [
            ['museum', 'Negeri Sembilan State Museum', '森美兰州博物馆', '森美蘭州博物館', 'attraction', 2.7275, 101.9362, 'Minangkabau heritage', '米南加保文化', 'Traditional architecture', '传统建筑', '傳統建築'],
            ['beef_noodles', 'Seremban Beef Noodles', '芙蓉牛肉粉', '芙蓉牛肉粉', 'food', 2.7248, 101.9370, 'Seremban specialty', '芙蓉特色美食', 'Beef noodles', '牛肉粉', '牛肉粉']
        ]
    },
    {
        id: 'pahang', prefix: 'MYPH', name: 'Pahang (Kuantan)', zh: '彭亨州（关丹）', tw: '彭亨州（關丹）', coords: [3.8077, 103.3260], zoom: 13,
        nodes: [
            ['Kuantan City Centre', '关丹市中心', '關丹市中心', 3.8077, 103.3260],
            ['Sultan Ahmad Shah Mosque', '苏丹阿末沙清真寺', '蘇丹阿末沙清真寺', 3.8078, 103.3288],
            ['Kuantan River Esplanade', '关丹河滨步道', '關丹河濱步道', 3.8055, 103.3297],
            ['Teluk Cempedak', '珍拉丁湾', '珍拉丁灣', 3.8117, 103.3688],
            ['Taman Gelora', '格罗拉公园', '格羅拉公園', 3.7983, 103.3548]
        ],
        roads: ['Jalan Mahkota', 'Jalan Besar', 'Jalan Teluk Sisek', 'Jalan Tanjung Lumpur'],
        bypass: 'Jalan Kuantan Bypass',
        spots: [
            ['teluk_cempedak', 'Teluk Cempedak Beach', '珍拉丁湾海滩', '珍拉丁灣海灘', 'attraction', 3.8117, 103.3688, 'Beach and seaside walks', '海滩与海滨步道', 'Coastal views', '海岸风光', '海岸風光'],
            ['ikan_bakar', 'Kuantan Grilled Fish', '关丹炭烤鱼', '關丹炭烤魚', 'food', 3.8055, 103.3297, 'Pahang coastal cuisine', '彭亨海岸风味', 'Ikan bakar', '炭烤鱼', '炭烤魚']
        ]
    },
    {
        id: 'perak', prefix: 'MYPK', name: 'Perak (Ipoh)', zh: '霹雳州（怡保）', tw: '霹靂州（怡保）', coords: [4.5975, 101.0901], zoom: 13,
        nodes: [
            ['Ipoh Railway Station', '怡保火车站', '怡保火車站', 4.5975, 101.0901],
            ['Concubine Lane', '二奶巷', '二奶巷', 4.5967, 101.0761],
            ['Ipoh Town Hall', '怡保市政厅', '怡保市政廳', 4.5965, 101.0775],
            ['Kinta Riverfront', '近打河滨', '近打河濱', 4.6004, 101.0855],
            ['Ipoh Parade', '怡保百利广场', '怡保百利廣場', 4.5972, 101.0902]
        ],
        roads: ['Jalan Panglima', 'Jalan Sultan Iskandar', 'Jalan Dato Sagor', 'Jalan Sultan Idris Shah'],
        bypass: 'Jalan Raja DiHilir',
        spots: [
            ['concubine_lane', 'Ipoh Old Town & Concubine Lane', '怡保旧街场与二奶巷', '怡保舊街場與二奶巷', 'attraction', 4.5967, 101.0761, 'Heritage shophouses', '历史骑楼街区', 'Heritage lane', '历史巷弄', '歷史巷弄'],
            ['white_coffee', 'Ipoh White Coffee', '怡保白咖啡', '怡保白咖啡', 'cafe', 4.5972, 101.0922, 'Ipoh coffee culture', '怡保咖啡文化', 'White coffee and kaya toast', '白咖啡与咖椰吐司', '白咖啡與咖椰吐司']
        ]
    },
    {
        id: 'taiping', prefix: 'MYTP', name: 'Perak (Taiping)', zh: '霹雳州（太平）', tw: '霹靂州（太平）', coords: [4.8510, 100.7410], zoom: 14, ratingsVerified: false,
        nodes: [
            ['Taiping Lake Gardens', '太平湖滨公园', '太平湖濱公園', 4.8510, 100.7410],
            ['Taiping Zoo', '太平动物园', '太平動物園', 4.8505, 100.7435],
            ['Perak Museum', '霹雳博物馆', '霹靂博物館', 4.8521, 100.7436],
            ['Taiping Old Town', '太平旧街场', '太平舊街場', 4.8502, 100.7335],
            ['Maxwell Hill', '太平山', '太平山', 4.8618, 100.7780]
        ],
        roads: ['Jalan Taming Sari', 'Jalan Kota', 'Jalan Barrack', 'Jalan Bukit Larut'],
        bypass: 'Jalan Trong',
        spots: [
            ['lake_gardens', 'Taiping Lake Gardens', '太平湖滨公园', '太平湖濱公園', 'attraction', 4.8510, 100.7410, 'Historic public gardens', '历史园林', 'Lakeside walks and rain trees', '湖畔步道与雨树', '湖畔步道與雨樹'],
            ['taiping_zoo', 'Taiping Zoo & Night Safari', '太平动物园与夜间野生动物园', '太平動物園與夜間野生動物園', 'attraction', 4.8505, 100.7435, 'Wildlife park', '野生动物园', 'Zoo and night safari', '动物园与夜间游览', '動物園與夜間遊覽'],
            ['perak_museum', 'Perak Museum', '霹雳博物馆', '霹靂博物館', 'attraction', 4.8521, 100.7436, 'History and natural history museum', '历史与自然历史博物馆', 'Perak heritage exhibits', '霹雳州历史展览', '霹靂州歷史展覽'],
            ['maxwell_hill', 'Bukit Larut (Maxwell Hill)', '拉律山（太平山）', '拉律山（太平山）', 'attraction', 4.8618, 100.7780, 'Hill station and rainforest', '山地避暑区与雨林', 'Hill views and forest trails', '山景与森林步道', '山景與森林步道'],
            ['ansari_cendol', 'Ansari Famous Cendol', 'Ansari 著名煎蕊', 'Ansari 著名煎蕊', 'street_food', 4.8502, 100.7335, 'Taiping dessert stop', '太平甜品', 'Cendol and local desserts', '煎蕊与本地甜品', '煎蕊與本地甜品'],
            ['larut_matang_food_court', 'Larut Matang Hawker Centre', '拉律马登小贩中心', '拉律馬登小販中心', 'street_food', 4.8500, 100.7350, 'Local hawker food', '本地小贩美食', 'Hawker dishes and local noodles', '小贩熟食与本地面食', '小販熟食與本地麵食']
        ]
    },
    {
        id: 'kampar', prefix: 'MYKA', name: 'Perak (Kampar)', zh: '霹雳州（金宝）', tw: '霹靂州（金寶）', coords: [4.3100, 101.1500], zoom: 13, ratingsVerified: false,
        nodes: [
            ['Kampar Old Town', '金宝旧街场', '金寶舊街場', 4.3100, 101.1500],
            ['Kinta Tin Mining Museum', '近打锡矿博物馆', '近打錫礦博物館', 4.3127, 101.1510],
            ['Kampar Railway Station', '金宝火车站', '金寶火車站', 4.3172, 101.1474],
            ['UTAR Kampar', '拉曼大学金宝校区', '拉曼大學金寶校區', 4.3370, 101.1360],
            ['Gua Tempurung', '椰壳洞', '椰殼洞', 4.4690, 101.1700]
        ],
        roads: ['Jalan Idris', 'Jalan Gopeng', 'Jalan Batu Sinar', 'Jalan Gua Tempurung'],
        bypass: 'Jalan Kampar–Gopeng',
        spots: [
            ['tin_mining_museum', 'Kinta Tin Mining Museum', '近打锡矿博物馆', '近打錫礦博物館', 'attraction', 4.3127, 101.1510, 'Tin mining heritage museum', '锡矿历史博物馆', 'Mining history and machinery', '采矿历史与设备', '採礦歷史與設備'],
            ['gua_tempurung', 'Gua Tempurung', '椰壳洞', '椰殼洞', 'attraction', 4.4690, 101.1700, 'Limestone cave', '石灰岩洞', 'Cave formations and guided tours', '洞穴地貌与导览', '洞穴地貌與導覽'],
            ['kampar_old_town', 'Kampar Old Town', '金宝旧街场', '金寶舊街場', 'attraction', 4.3100, 101.1500, 'Historic town centre', '历史街区', 'Heritage shophouses', '老店屋街景', '老店屋街景'],
            ['kampar_chicken_rice', 'Kampar Claypot Chicken Rice', '金宝砂煲鸡饭', '金寶砂煲雞飯', 'food', 4.3105, 101.1505, 'Kampar local specialty', '金宝本地特色', 'Claypot chicken rice', '砂煲鸡饭', '砂煲雞飯'],
            ['kampar_chicken_biscuit', 'Kampar Chicken Biscuits', '金宝鸡仔饼', '金寶雞仔餅', 'street_food', 4.3090, 101.1495, 'Local bakery specialty', '本地烘焙特产', 'Kampar chicken biscuits', '金宝鸡仔饼', '金寶雞仔餅']
        ]
    },
    {
        id: 'kuala_kangsar', prefix: 'MYKKG', name: 'Perak (Kuala Kangsar)', zh: '霹雳州（江沙）', tw: '霹靂州（江沙）', coords: [4.7670, 100.9420], zoom: 14, ratingsVerified: false,
        nodes: [
            ['Ubudiah Mosque', '乌布迪亚清真寺', '烏布迪亞清真寺', 4.7650, 100.9420],
            ['Istana Kenangan', '肯南干皇宫', '肯南干皇宮', 4.7665, 100.9440],
            ['Sultan Azlan Shah Gallery', '苏丹阿兹兰沙画廊', '蘇丹阿茲蘭沙畫廊', 4.7620, 100.9390],
            ['Victoria Bridge', '维多利亚桥', '維多利亞橋', 4.7680, 100.9730],
            ['Kuala Kangsar Town', '江沙市区', '江沙市區', 4.7670, 100.9420]
        ],
        roads: ['Jalan Istana', 'Jalan Kangsar', 'Jalan Taiping', 'Jalan Sayong'],
        bypass: 'Jalan Kuala Kangsar–Manong',
        spots: [
            ['ubudiah_mosque', 'Ubudiah Mosque', '乌布迪亚清真寺', '烏布迪亞清真寺', 'attraction', 4.7650, 100.9420, 'Royal mosque and landmark', '皇家清真寺与地标', 'Golden domes and architecture', '金色圆顶与建筑', '金色圓頂與建築'],
            ['istana_kenangan', 'Istana Kenangan (Perak Royal Museum)', '肯南干皇宫（霹雳皇家博物馆）', '肯南干皇宮（霹靂皇家博物館）', 'attraction', 4.7665, 100.9440, 'Royal heritage museum', '王室历史博物馆', 'Traditional timber palace', '传统木制宫殿', '傳統木製宮殿'],
            ['azlan_shah_gallery', 'Sultan Azlan Shah Gallery', '苏丹阿兹兰沙画廊', '蘇丹阿茲蘭沙畫廊', 'attraction', 4.7620, 100.9390, 'Royal gallery', '王室展览馆', 'Royal collections and history', '王室收藏与历史', '王室收藏與歷史'],
            ['victoria_bridge', 'Victoria Bridge', '维多利亚桥', '維多利亞橋', 'attraction', 4.7680, 100.9730, 'Historic railway bridge', '历史铁路桥', 'Riverside heritage landmark', '河畔历史地标', '河畔歷史地標'],
            ['labu_sayong', 'Labu Sayong Pottery', '葫芦形陶器（Labu Sayong）', '葫蘆形陶器（Labu Sayong）', 'attraction', 4.7700, 100.9500, 'Traditional Perak craft', '霹雳传统工艺', 'Handmade water vessels', '手作陶壶', '手作陶壺']
        ]
    },
    {
        id: 'kuala_sepetang', prefix: 'MYKS', name: 'Perak (Kuala Sepetang)', zh: '霹雳州（十八丁）', tw: '霹靂州（十八丁）', coords: [4.8410, 100.6310], zoom: 14, ratingsVerified: false,
        nodes: [
            ['Kuala Sepetang Fishing Village', '十八丁渔村', '十八丁漁村', 4.8410, 100.6310],
            ['Matang Mangrove Forest Reserve', '马登红树林保护区', '馬登紅樹林保護區', 4.8500, 100.6300],
            ['Kuala Sepetang Charcoal Factory', '十八丁炭窑', '十八丁炭窯', 4.8400, 100.6270],
            ['Kuala Sepetang Jetty', '十八丁码头', '十八丁碼頭', 4.8420, 100.6320],
            ['Kuala Sepetang Seafood', '十八丁海鲜区', '十八丁海鮮區', 4.8390, 100.6300]
        ],
        roads: ['Jalan Taiping–Kuala Sepetang', 'Jalan Kampung Kuala Sepetang', 'Jalan Kilang Arang', 'Jalan Jeti'],
        bypass: 'Jalan Simpang–Kuala Sepetang',
        spots: [
            ['matang_mangroves', 'Matang Mangrove Forest Reserve', '马登红树林保护区', '馬登紅樹林保護區', 'attraction', 4.8500, 100.6300, 'Mangrove reserve', '红树林保护区', 'Mangrove boardwalks and boat trips', '红树林步道与船游', '紅樹林步道與船遊'],
            ['charcoal_kilns', 'Kuala Sepetang Charcoal Kilns', '十八丁传统炭窑', '十八丁傳統炭窯', 'attraction', 4.8400, 100.6270, 'Traditional charcoal making', '传统制炭工艺', 'Mangrove charcoal production', '红树林木炭制作', '紅樹林木炭製作'],
            ['fishing_village', 'Kuala Sepetang Fishing Village', '十八丁渔村', '十八丁漁村', 'attraction', 4.8410, 100.6310, 'Working fishing village', '渔业村落', 'Fishing boats and village life', '渔船与渔村风貌', '漁船與漁村風貌'],
            ['sepetang_seafood', 'Kuala Sepetang Seafood', '十八丁海鲜', '十八丁海鮮', 'food', 4.8390, 100.6300, 'Coastal seafood', '海滨海鲜', 'Fresh prawns, crab and seafood', '鲜虾、螃蟹与海鲜', '鮮蝦、螃蟹與海鮮'],
            ['sepetang_jetty', 'Kuala Sepetang Jetty Sunset', '十八丁码头日落', '十八丁碼頭日落', 'attraction', 4.8420, 100.6320, 'Waterfront viewpoint', '滨水观景点', 'Fishing boats and sunset views', '渔船与日落景色', '漁船與日落景色']
        ]
    },
    {
        id: 'pangkor', prefix: 'MYPKOR', name: 'Perak (Pangkor Island)', zh: '霹雳州（邦咯岛）', tw: '霹靂州（邦咯島）', coords: [4.2160, 100.5530], zoom: 14, ratingsVerified: false,
        nodes: [
            ['Teluk Nipah', '直落尼巴', '直落尼巴', 4.2190, 100.5500],
            ['Dutch Fort', '荷兰古堡', '荷蘭古堡', 4.2270, 100.5550],
            ['Fu Lin Kong Temple', '福临宫', '福臨宮', 4.2140, 100.5600],
            ['Pasir Bogak Beach', '巴西博加海滩', '巴西博加海灘', 4.2050, 100.5570],
            ['Pangkor Town', '邦咯镇', '邦咯鎮', 4.2160, 100.5530]
        ],
        roads: ['Jalan Teluk Nipah', 'Jalan Pangkor', 'Jalan Pasir Bogak', 'Jalan Kota Belanda'],
        bypass: 'Jalan Sungai Pinang Kecil',
        spots: [
            ['teluk_nipah', 'Teluk Nipah Beach', '直落尼巴海滩', '直落尼巴海灘', 'attraction', 4.2190, 100.5500, 'Island beach', '海岛海滩', 'Swimming and island views', '戏水与海岛风光', '戲水與海島風光'],
            ['dutch_fort', 'Dutch Fort (Kota Belanda)', '荷兰古堡', '荷蘭古堡', 'attraction', 4.2270, 100.5550, 'Historic fort ruins', '历史古堡遗址', 'Colonial-era heritage site', '殖民时期历史遗址', '殖民時期歷史遺址'],
            ['fu_lin_kong', 'Fu Lin Kong Temple', '福临宫', '福臨宮', 'attraction', 4.2140, 100.5600, 'Chinese temple', '华人庙宇', 'Temple gardens and hill views', '庙园与山景', '廟園與山景'],
            ['pasir_bogak', 'Pasir Bogak Beach', '巴西博加海滩', '巴西博加海灘', 'attraction', 4.2050, 100.5570, 'Island beach', '海岛海滩', 'Beachfront and sunset views', '海滨与日落景色', '海濱與日落景色'],
            ['pangkor_seafood', 'Pangkor Island Seafood', '邦咯岛海鲜', '邦咯島海鮮', 'food', 4.2160, 100.5530, 'Island seafood', '海岛海鲜', 'Fresh seafood and local dried fish', '海鲜与本地鱼干', '海鮮與本地魚乾']
        ]
    },
    {
        id: 'lumut', prefix: 'MYLM', name: 'Perak (Lumut)', zh: '霹雳州（红土坎）', tw: '霹靂州（紅土坎）', coords: [4.2320, 100.6290], zoom: 14, ratingsVerified: false,
        nodes: [
            ['Lumut Waterfront', '红土坎海滨', '紅土坎海濱', 4.2320, 100.6290],
            ['Lumut Jetty', '红土坎码头', '紅土坎碼頭', 4.2310, 100.6280],
            ['Marina Island', '码头岛', '碼頭島', 4.2200, 100.6080],
            ['Lumut Mangrove Swamp Park', '红土坎红树林公园', '紅土坎紅樹林公園', 4.2350, 100.6250],
            ['Lumut Seafood', '红土坎海鲜区', '紅土坎海鮮區', 4.2330, 100.6300]
        ],
        roads: ['Jalan Titi Panjang', 'Jalan Iskandar Shah', 'Jalan Marina Island', 'Jalan Lumut–Sitiawan'],
        bypass: 'Lumut–Sitiawan Highway',
        spots: [
            ['lumut_waterfront', 'Lumut Waterfront', '红土坎海滨', '紅土坎海濱', 'attraction', 4.2320, 100.6290, 'Seafront promenade', '海滨步道', 'Waterfront views and ferry access', '海滨景色与渡轮码头', '海濱景色與渡輪碼頭'],
            ['marina_island', 'Marina Island Pangkor', '邦咯码头岛', '邦咯碼頭島', 'attraction', 4.2200, 100.6080, 'Island marina and ferry terminal', '岛上码头与渡轮站', 'Pangkor ferry connections', '前往邦咯岛的渡轮', '前往邦咯島的渡輪'],
            ['lumut_mangroves', 'Lumut Mangrove Swamp Park', '红土坎红树林公园', '紅土坎紅樹林公園', 'attraction', 4.2350, 100.6250, 'Mangrove park', '红树林公园', 'Mangrove boardwalk and nature', '红树林栈道与自然景观', '紅樹林棧道與自然景觀'],
            ['lumut_seafood', 'Lumut Seafood', '红土坎海鲜', '紅土坎海鮮', 'food', 4.2330, 100.6300, 'Coastal dining', '海滨餐饮', 'Local fish and seafood dishes', '本地鱼鲜与海产料理', '本地魚鮮與海產料理']
        ]
    },
    {
        id: 'pantai_remis', prefix: 'MYPR', name: 'Perak (Pantai Remis)', zh: '霹雳州（班台里茂）', tw: '霹靂州（班台里茂）', coords: [4.4550, 100.6280], zoom: 14, ratingsVerified: false,
        nodes: [
            ['Pantai Remis Fishing Town', '班台里茂渔港', '班台里茂漁港', 4.4550, 100.6280],
            ['Pantai Remis Jetty', '班台里茂码头', '班台里茂碼頭', 4.4570, 100.6300],
            ['Pantai Remis Seafood', '班台里茂海鲜区', '班台里茂海鮮區', 4.4520, 100.6270],
            ['Pantai Remis Waterfront', '班台里茂海滨', '班台里茂海濱', 4.4580, 100.6290],
            ['Pantai Remis Town', '班台里茂市区', '班台里茂市區', 4.4550, 100.6250]
        ],
        roads: ['Jalan Besar Pantai Remis', 'Jalan Pantai Remis–Sitiawan', 'Jalan Jeti', 'Jalan Kampung'],
        bypass: 'Jalan Pantai Remis–Taiping',
        spots: [
            ['fishing_jetty', 'Pantai Remis Fishing Jetty', '班台里茂渔港码头', '班台里茂漁港碼頭', 'attraction', 4.4570, 100.6300, 'Fishing village waterfront', '渔村海滨', 'Fishing boats and coastal views', '渔船与海岸风光', '漁船與海岸風光'],
            ['pantai_remis_seafood', 'Pantai Remis Seafood', '班台里茂海鲜', '班台里茂海鮮', 'food', 4.4520, 100.6270, 'Fishing-town seafood', '渔港海鲜', 'Fresh catch and seafood dishes', '渔获与海鲜料理', '漁獲與海鮮料理'],
            ['coastal_sunset', 'Pantai Remis Waterfront Sunset', '班台里茂海滨日落', '班台里茂海濱日落', 'attraction', 4.4580, 100.6290, 'Coastal viewpoint', '海岸观景点', 'Seaside sunset views', '海边日落景色', '海邊日落景色'],
            ['local_market', 'Pantai Remis Local Market', '班台里茂本地市集', '班台里茂本地市集', 'street_food', 4.4550, 100.6250, 'Local market and snacks', '本地市集与小吃', 'Local snacks and seafood produce', '本地小吃与海产', '本地小吃與海產']
        ]
    },
    {
        id: 'perlis', prefix: 'MYPL', name: 'Perlis (Kangar)', zh: '玻璃市州（加央）', tw: '玻璃市州（加央）', coords: [6.4414, 100.1986], zoom: 13,
        nodes: [
            ['Kangar City Centre', '加央市中心', '加央市中心', 6.4414, 100.1986],
            ['Kangar State Mosque', '加央州清真寺', '加央州清真寺', 6.4420, 100.1954],
            ['Kangar Market', '加央市集', '加央市集', 6.4440, 100.2002],
            ['Tuanku Syed Putra Stadium', '端姑赛布特拉体育场', '端姑賽布特拉體育場', 6.4338, 100.1945],
            ['Kangar Railway Station', '加央火车站', '加央火車站', 6.4362, 100.1910]
        ],
        roads: ['Jalan Penjara', 'Jalan Raja Syed Alwi', 'Jalan Kangar–Alor Setar', 'Jalan Bukit Lagi'],
        bypass: 'Jalan Tuanku Syed Putra',
        spots: [
            ['kota_kayang', 'Kota Kayang Museum', '哥打加央博物馆', '哥打加央博物館', 'attraction', 6.4080, 100.1570, 'Perlis history and archaeology', '玻璃市历史与考古', 'State heritage exhibits', '州历史展览', '州歷史展覽'],
            ['harumanis', 'Perlis Harumanis Mango', '玻璃市哈鲁曼尼斯芒果', '玻璃市哈魯曼尼斯芒果', 'food', 6.4414, 100.1986, 'Perlis seasonal produce', '玻璃市时令水果', 'Harumanis mango', '哈鲁曼尼斯芒果', '哈魯曼尼斯芒果']
        ]
    },
    {
        id: 'sarawak', prefix: 'MYSW', name: 'Sarawak (Kuching)', zh: '砂拉越州（古晋）', tw: '砂拉越州（古晉）', coords: [1.5533, 110.3592], zoom: 13,
        nodes: [
            ['Kuching Waterfront', '古晋滨水步道', '古晉濱水步道', 1.5584, 110.3449],
            ['Carpenter Street', '木匠街', '木匠街', 1.5574, 110.3455],
            ['Sarawak Museum', '砂拉越博物馆', '砂拉越博物館', 1.5536, 110.3457],
            ['The Astana', '阿斯塔纳宫', '阿斯塔納宮', 1.5635, 110.3430],
            ['Kuching Civic Centre', '古晋市民中心', '古晉市民中心', 1.5500, 110.3572]
        ],
        roads: ['Jalan Main Bazaar', 'Jalan Tun Abang Haji Openg', 'Jalan Gambier', 'Jalan Tunku Abdul Rahman'],
        bypass: 'Jalan Datuk Abang Abdul Rahim',
        spots: [
            ['waterfront', 'Kuching Waterfront', '古晋滨水步道', '古晉濱水步道', 'attraction', 1.5584, 110.3449, 'Riverside heritage', '河畔历史街区', 'Sarawak River views', '砂拉越河景', '砂拉越河景'],
            ['laksa', 'Sarawak Laksa', '砂拉越叻沙', '砂拉越叻沙', 'food', 1.5574, 110.3455, 'Sarawak cuisine', '砂拉越风味', 'Sarawak laksa', '砂拉越叻沙', '砂拉越叻沙']
        ]
    },
    {
        id: 'selangor', prefix: 'MYSL', name: 'Selangor (Shah Alam)', zh: '雪兰莪州（莎阿南）', tw: '雪蘭莪州（莎阿南）', coords: [3.0738, 101.5183], zoom: 13,
        nodes: [
            ['Sultan Salahuddin Mosque', '苏丹沙拉胡丁清真寺', '蘇丹沙拉胡丁清真寺', 3.0733, 101.5190],
            ['Shah Alam Lake Gardens', '莎阿南湖滨公园', '莎阿南湖濱公園', 3.0720, 101.5160],
            ['Shah Alam Stadium', '莎阿南体育场', '莎阿南體育場', 3.0833, 101.5475],
            ['i-City', 'i-City 数码灯光城', 'i-City 數碼燈光城', 3.0632, 101.4850],
            ['Section 7 Shah Alam', '莎阿南第七区', '莎阿南第七區', 3.0732, 101.4950]
        ],
        roads: ['Persiaran Masjid', 'Persiaran Kayangan', 'Persiaran Sukan', 'Jalan Plumbum'],
        bypass: 'Persiaran Mokhtar Dahari',
        spots: [
            ['blue_mosque', 'Sultan Salahuddin Abdul Aziz Mosque', '苏丹沙拉胡丁清真寺', '蘇丹沙拉胡丁清真寺', 'attraction', 3.0733, 101.5190, 'State mosque and architecture', '州清真寺与建筑', 'Blue dome landmark', '蓝色圆顶地标', '藍色圓頂地標'],
            ['satay', 'Selangor Satay', '雪兰莪沙爹', '雪蘭莪沙嗲', 'street_food', 3.0732, 101.4950, 'Selangor street food', '雪兰莪街头美食', 'Grilled satay', '炭烤沙爹', '炭烤沙嗲']
        ]
    },
    {
        id: 'terengganu', prefix: 'MYTG', name: 'Terengganu (Kuala Terengganu)', zh: '登嘉楼州（瓜拉登嘉楼）', tw: '登嘉樓州（瓜拉登嘉樓）', coords: [5.3302, 103.1408], zoom: 13,
        nodes: [
            ['Pasar Payang', '帕扬市集', '帕揚市集', 5.3324, 103.1370],
            ['Kuala Terengganu Chinatown', '瓜拉登嘉楼唐人街', '瓜拉登嘉樓唐人街', 5.3312, 103.1350],
            ['Crystal Mosque', '水晶清真寺', '水晶清真寺', 5.3288, 103.1210],
            ['Batu Burok Beach', '巴都布洛海滩', '巴都布洛海灘', 5.3190, 103.1510],
            ['Terengganu Drawbridge', '登嘉楼吊桥', '登嘉樓吊橋', 5.3340, 103.1460]
        ],
        roads: ['Jalan Sultan Zainal Abidin', 'Jalan Kampung Cina', 'Jalan Hiliran', 'Jalan Sultan Mahmud'],
        bypass: 'Jalan Kemajuan',
        spots: [
            ['crystal_mosque', 'Crystal Mosque', '水晶清真寺', '水晶清真寺', 'attraction', 5.3288, 103.1210, 'Mosque and waterfront landmark', '清真寺与滨水地标', 'Glass and steel architecture', '玻璃与钢铁建筑', '玻璃與鋼鐵建築'],
            ['keropok', 'Terengganu Keropok Lekor', '登嘉楼鱼饼', '登嘉樓魚餅', 'street_food', 5.3324, 103.1370, 'Terengganu coastal food', '登嘉楼海岸风味', 'Keropok lekor', '登嘉楼鱼饼', '登嘉樓魚餅']
        ]
    },
    {
        id: 'putrajaya', prefix: 'MYPT', name: 'Putrajaya (Federal Territory)', zh: '布城（联邦直辖区）', tw: '布城（聯邦直轄區）', coords: [2.9264, 101.6964], zoom: 13,
        nodes: [
            ['Putra Mosque', '布特拉清真寺', '布特拉清真寺', 2.9264, 101.6964],
            ['Perdana Putra', '首相署', '首相署', 2.9363, 101.6916],
            ['Putrajaya Bridge', '布城大桥', '布城大橋', 2.9180, 101.6950],
            ['Putrajaya Lake', '布城湖', '布城湖', 2.9200, 101.6870],
            ['Millennium Monument', '千禧纪念碑', '千禧紀念碑', 2.9140, 101.7000]
        ],
        roads: ['Persiaran Perdana', 'Persiaran Wawasan', 'Persiaran Selatan', 'Persiaran Barat'],
        bypass: 'Lebuh Sentosa',
        spots: [
            ['putra_mosque', 'Putra Mosque', '布特拉清真寺', '布特拉清真寺', 'attraction', 2.9264, 101.6964, 'Landmark mosque and lake views', '地标清真寺与湖景', 'Pink-domed architecture', '粉红圆顶建筑', '粉紅圓頂建築'],
            ['putrajaya_cruise', 'Putrajaya Lake Cruise', '布城湖游船', '布城湖遊船', 'attraction', 2.9200, 101.6870, 'Lake and city sightseeing', '湖上观光', 'Lakefront views', '湖畔风光', '湖畔風光']
        ]
    },
    {
        id: 'labuan', prefix: 'MYLB', name: 'Labuan (Federal Territory)', zh: '纳闽（联邦直辖区）', tw: '納閩（聯邦直轄區）', coords: [5.2767, 115.2417], zoom: 13,
        nodes: [
            ['Labuan Town', '纳闽镇', '納閩鎮', 5.2767, 115.2417],
            ['Labuan Museum', '纳闽博物馆', '納閩博物館', 5.2760, 115.2424],
            ['Labuan Marine Museum', '纳闽海洋博物馆', '納閩海洋博物館', 5.2840, 115.2450],
            ['Financial Park', '金融园', '金融園', 5.2790, 115.2460],
            ['Labuan Waterfront', '纳闽滨海区', '納閩濱海區', 5.2710, 115.2430]
        ],
        roads: ['Jalan Merdeka', 'Jalan Tun Mustapha', 'Jalan Tanjung Purun', 'Jalan Bunga Raya'],
        bypass: 'Jalan OKK Abdullah',
        spots: [
            ['marine_park', 'Labuan Marine Museum', '纳闽海洋博物馆', '納閩海洋博物館', 'attraction', 5.2840, 115.2450, 'Island and maritime history', '海岛与海事历史', 'Marine heritage exhibits', '海洋历史展览', '海洋歷史展覽'],
            ['seafood', 'Labuan Seafood', '纳闽海鲜', '納閩海鮮', 'food', 5.2710, 115.2430, 'Island seafood', '海岛海鲜', 'Fresh local seafood', '本地新鲜海鲜', '本地新鮮海鮮']
        ]
    }
];

ADDITIONAL_MALAYSIAN_DESTINATIONS.forEach(destination => {
    const nodes = {};
    destination.nodes.forEach((node, index) => {
        const nodeId = `${destination.prefix}${index + 1}`;
        nodes[nodeId] = {
            id: nodeId,
            name: node[0],
            coords: [node[3], node[4]]
        };
        APP_DATA.ZH_LOCALIZATIONS.nodes[nodeId] = { 'zh-CN': node[1], 'zh-TW': node[2] };
    });

    const nodeIds = Object.keys(nodes);
    const segments = destination.roads.map((street, index) => ({
        from: nodeIds[index],
        to: nodeIds[index + 1],
        street,
        baseMinutes: 5 + index * 2,
        jamRisk: 0.35 + (index % 3) * 0.2
    }));
    segments.push({
        from: nodeIds[0],
        to: nodeIds[3],
        street: destination.bypass,
        baseMinutes: 9,
        jamRisk: 0.25
    });

    APP_DATA.cities[destination.id] = {
        id: destination.id,
        name: destination.name,
        country: 'Malaysia',
        coords: destination.coords,
        zoom: destination.zoom,
        presetLocations: [
            { id: `${destination.id}_home`, name: destination.nodes[0][0], coords: nodes[nodeIds[0]].coords, type: 'home' },
            { id: `${destination.id}_work`, name: destination.nodes[3][0], coords: nodes[nodeIds[3]].coords, type: 'work' }
        ],
        nodes,
        segments,
        hotspots: destination.spots.map(spot => {
            const spotId = `my_${destination.id}_${spot[0]}`;
            const isFood = spot[4] === 'food' || spot[4] === 'street_food' || spot[4] === 'cafe';
            const nameCn = spot[2];
            const nameTw = spot[3];
            APP_DATA.ZH_LOCALIZATIONS.hotspots[spotId] = {
                'zh-CN': {
                    name: nameCn,
                    cuisine: spot[8],
                    specialties: [spot[10]],
                    description: `${nameCn}是${destination.zh}值得探索的${isFood ? '美食地点' : '景点'}。`
                },
                'zh-TW': {
                    name: nameTw,
                    cuisine: spot[8],
                    specialties: [spot[11] || spot[10]],
                    description: `${nameTw}是${destination.tw}值得探索的${isFood ? '美食地點' : '景點'}。`
                }
            };
            return {
                id: spotId,
                name: spot[1],
                category: spot[4],
                cuisine: spot[7],
                lat: spot[5],
                lng: spot[6],
                rating: destination.ratingsVerified === false ? null : (spot[12] || 4.6),
                reviews: destination.ratingsVerified === false ? null : (spot[13] || 5000),
                price: destination.ratingsVerified === false ? '—' : (isFood ? '$' : '$$'),
                hours: destination.ratingsVerified === false ? 'Check current hours' : '9:00 AM - 6:00 PM',
                crowd: destination.ratingsVerified === false ? 'Unknown' : 'Moderate',
                specialties: [spot[9]],
                description: `${spot[1]} is a local ${isFood ? 'food favourite' : 'highlight'} in ${destination.name}.`,
                image: isFood
                    ? 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=600&q=80'
                    : 'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=600&q=80',
                isMustVisit: true
            };
        })
    };
    APP_DATA.ZH_LOCALIZATIONS.cities[destination.id] = {
        'zh-CN': destination.zh,
        'zh-TW': destination.tw
    };
});

window.APP_DATA = APP_DATA;

