/* HmdCar — offline WebGL 3D driving game (Three.js r147). */
(function () {
  'use strict';

  // ------------------------------------------------------------------ helpers
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function hashInt(a, b) {
    let h = Math.imul((a * 374761393 + b * 668265263) | 0, 2) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
    return (h ^ (h >>> 16)) >>> 0;
  }
  function hash01(a, b) { return hashInt(a, b) / 4294967296; }

  // ------------------------------------------------------------------ i18n
  const I18N = {
    ar: {
      appTagline: 'قيادة ثلاثية الأبعاد • بدون إنترنت • سيارات وطرق وطقس واقعي',
      docTitle: 'قيادة ثلاثية الأبعاد بدون إنترنت', loading: 'جارٍ التحميل…',
      rotate: 'أدر الجوال بالعرض للعب', rotateSub: 'HmdCar يعمل بالوضع الأفقي',
      fatalTitle: 'تعذر تشغيل اللعبة', fatalWebgl: 'جهازك أو متصفحك لا يدعم WebGL المطلوب للرسوم ثلاثية الأبعاد.', fatalBoot: 'خطأ أثناء تشغيل اللعبة: ',
      hCar: 'السيارة', hWeather: 'الطقس', hDiff: 'الصعوبة', hLevel: 'المستوى',
      km: 'كم', kmh: 'كم/س', gas: 'بنزين',
      btnStart: 'ابدأ الرحلة', btnSettings: 'الإعدادات',
      tipMobile: 'الجوال: ◀ ▶ للتوجيه — بنزين وفرامل بالأسفل',
      tipPC: 'الكمبيوتر: الأسهم أو WASD • مسافة للفرامل • P للإيقاف المؤقت',
      mBest: 'أفضل نتيجة',
      car_sedan_n: 'سيدان المدينة', car_sedan_d: 'متوازنة',
      car_sport_n: 'كوبيه رياضية', car_sport_d: 'الأسرع',
      car_muscle_n: 'عضلات رياضية', car_muscle_d: 'تسارع قوي',
      car_suv_n: 'دفع رباعي SUV', car_suv_d: 'ثبات عالٍ',
      car_pickup_n: 'بيك أب', car_pickup_d: 'قوي وتحمل',
      car_taxi_n: 'تكسي', car_taxi_d: 'خفيف',
      wx_clear: 'صحو', wx_sunset: 'غروب', wx_cloudy: 'غائم', wx_rain: 'مطر', wx_fog: 'ضباب', wx_night: 'ليل',
      diff_easy: 'سهل', diff_normal: 'عادي', diff_hard: 'صعب',
      lvl_0: 'طريق المزرعة', lvl_1: 'الطريق السريع', lvl_2: 'ضواحي المدينة', lvl_3: 'طريق الجبل',
      lvl_4: 'الصحراء', lvl_5: 'وسط المدينة', lvl_6: 'جسر النهر', lvl_7: 'مدخل ميسان',
      hudScore: 'النقاط', hudRemain: 'المتبقي:',
      toastCrash: 'اصطدام! -♥', toastNear: 'تجاوز قريب! +150', toastGo: 'انطلق! 🏁',
      pauseTitle: 'إيقاف مؤقت', btnResume: 'استئناف', btnRestart: 'إعادة المستوى', btnMenu: 'القائمة الرئيسية',
      overWin: 'وصلت إلى الوجهة!', overLose: 'انتهت الرحلة', overAll: 'أكملت كل المستويات!', overReach: 'وصلت إلى «{name}»',
      reasonTime: 'انتهى الوقت قبل الوصول', reasonCrash: 'تحطمت السيارة بالكامل', reasonEnd: 'انتهت الرحلة',
      stScore: 'النقاط', stCoins: 'العملات', stDist: 'المسافة', stTop: 'أعلى سرعة', stTime: 'الوقت', stBest: 'أفضل نتيجة',
      btnNext: 'المستوى التالي: {name}', btnAgain: 'إعادة المحاولة',
      setTitle: 'الإعدادات', setGraphics: 'الجرافيكس', gfx_low: 'منخفضة', gfx_med: 'متوسطة', gfx_high: 'عالية',
      setAudio: 'الصوت', setVolume: 'مستوى الصوت', setMute: 'كتم الصوت',
      setLang: 'اللغة', setControls: 'التحكم', setBtnSize: 'حجم الأزرار', setBtnOpacity: 'شفافية الأزرار', setSwap: 'تبديل جهة الأزرار',
      setContact: 'تواصل مع المطور', contactTitle: 'تواصل مع المطور',
      contactHint: 'إذا عندك اقتراح أو مشكلة باللعبة راسلني على تيليجرام.',
      btnOpenTg: 'فتح تيليجرام', btnCopy: 'نسخ المعرف', copied: 'تم النسخ', btnClose: 'إغلاق', btnBack: 'رجوع',
    },
    en: {
      appTagline: '3D driving • offline • realistic cars, roads & weather',
      docTitle: 'offline 3D driving', loading: 'Loading…',
      rotate: 'Rotate your phone to landscape to play', rotateSub: 'HmdCar is played in landscape',
      fatalTitle: 'Could not start the game', fatalWebgl: 'Your device or browser does not support the WebGL needed for 3D graphics.', fatalBoot: 'Error starting the game: ',
      hCar: 'Car', hWeather: 'Weather', hDiff: 'Difficulty', hLevel: 'Level',
      km: 'km', kmh: 'km/h', gas: 'Gas',
      btnStart: 'Start the drive', btnSettings: 'Settings',
      tipMobile: 'Phone: ◀ ▶ to steer — gas and brake at the bottom',
      tipPC: 'PC: arrows or WASD • Space to brake • P to pause',
      mBest: 'Best score',
      car_sedan_n: 'City Sedan', car_sedan_d: 'Balanced',
      car_sport_n: 'Sport Coupe', car_sport_d: 'Fastest',
      car_muscle_n: 'Muscle Car', car_muscle_d: 'Strong launch',
      car_suv_n: 'SUV 4x4', car_suv_d: 'High grip',
      car_pickup_n: 'Pickup', car_pickup_d: 'Tough & sturdy',
      car_taxi_n: 'Taxi', car_taxi_d: 'Nimble',
      wx_clear: 'Clear', wx_sunset: 'Sunset', wx_cloudy: 'Cloudy', wx_rain: 'Rain', wx_fog: 'Fog', wx_night: 'Night',
      diff_easy: 'Easy', diff_normal: 'Normal', diff_hard: 'Hard',
      lvl_0: 'Farm Road', lvl_1: 'Highway', lvl_2: 'City Outskirts', lvl_3: 'Mountain Road',
      lvl_4: 'Desert', lvl_5: 'Downtown', lvl_6: 'River Bridge', lvl_7: 'Maysan Entrance',
      hudScore: 'Score', hudRemain: 'Left:',
      toastCrash: 'Crash! -♥', toastNear: 'Near miss! +150', toastGo: 'Go! 🏁',
      pauseTitle: 'Paused', btnResume: 'Resume', btnRestart: 'Restart Level', btnMenu: 'Main Menu',
      overWin: 'Destination reached!', overLose: 'Run over', overAll: 'You finished all levels!', overReach: 'Reached "{name}"',
      reasonTime: 'Time ran out before the finish', reasonCrash: 'The car was completely wrecked', reasonEnd: 'Run ended',
      stScore: 'Score', stCoins: 'Coins', stDist: 'Distance', stTop: 'Top speed', stTime: 'Time', stBest: 'Best score',
      btnNext: 'Next level: {name}', btnAgain: 'Retry',
      setTitle: 'Settings', setGraphics: 'Graphics', gfx_low: 'Low', gfx_med: 'Medium', gfx_high: 'High',
      setAudio: 'Audio', setVolume: 'Volume', setMute: 'Mute',
      setLang: 'Language', setControls: 'Controls', setBtnSize: 'Button size', setBtnOpacity: 'Button opacity', setSwap: 'Swap button sides',
      setContact: 'Contact the developer', contactTitle: 'Contact the developer',
      contactHint: 'For ideas or bugs, message me on Telegram.',
      btnOpenTg: 'Open Telegram', btnCopy: 'Copy username', copied: 'Copied', btnClose: 'Close', btnBack: 'Back',
    },
    tr: {
      appTagline: '3B sürüş • çevrimdışı • gerçekçi arabalar, yollar ve hava',
      docTitle: 'çevrimdışı 3B sürüş', loading: 'Yükleniyor…',
      rotate: 'Oynamak için telefonu yatay çevir', rotateSub: 'HmdCar yatay modda oynanır',
      fatalTitle: 'Oyun başlatılamadı', fatalWebgl: 'Cihazın veya tarayıcın 3B grafikler için gereken WebGL desteklemiyor.', fatalBoot: 'Oyun başlatılırken hata: ',
      hCar: 'Araba', hWeather: 'Hava', hDiff: 'Zorluk', hLevel: 'Seviye',
      km: 'km', kmh: 'km/s', gas: 'Gaz',
      btnStart: 'Sürüşe başla', btnSettings: 'Ayarlar',
      tipMobile: 'Telefon: ◀ ▶ yönlendirme — gaz ve fren altta',
      tipPC: 'Bilgisayar: oklar veya WASD • boşluk fren • P duraklat',
      mBest: 'En iyi skor',
      car_sedan_n: 'Şehir Sedanı', car_sedan_d: 'Dengeli',
      car_sport_n: 'Spor Kupe', car_sport_d: 'En hızlı',
      car_muscle_n: 'Kaslı Spor', car_muscle_d: 'Güçlü kalkış',
      car_suv_n: 'SUV 4x4', car_suv_d: 'Yüksek tutuş',
      car_pickup_n: 'Kamyonet', car_pickup_d: 'Dayanıklı',
      car_taxi_n: 'Taksi', car_taxi_d: 'Çevik',
      wx_clear: 'Açık', wx_sunset: 'Gün batımı', wx_cloudy: 'Bulutlu', wx_rain: 'Yağmur', wx_fog: 'Sis', wx_night: 'Gece',
      diff_easy: 'Kolay', diff_normal: 'Normal', diff_hard: 'Zor',
      lvl_0: 'Çiftlik Yolu', lvl_1: 'Otoyol', lvl_2: 'Şehir Kenarı', lvl_3: 'Dağ Yolu',
      lvl_4: 'Çöl', lvl_5: 'Şehir Merkezi', lvl_6: 'Nehir Köprüsü', lvl_7: 'Meysan Girişi',
      hudScore: 'Puan', hudRemain: 'Kalan:',
      toastCrash: 'Çarpışma! -♥', toastNear: 'Yakın geçiş! +150', toastGo: 'Başla! 🏁',
      pauseTitle: 'Duraklatıldı', btnResume: 'Devam', btnRestart: 'Seviyeyi Yeniden Başlat', btnMenu: 'Ana Menü',
      overWin: 'Hedefe ulaştın!', overLose: 'Sürüş bitti', overAll: 'Tüm seviyeleri bitirdin!', overReach: '"{name}" tamamlandı',
      reasonTime: 'Varıştan önce süre doldu', reasonCrash: 'Araç tamamen hurdaya döndü', reasonEnd: 'Sürüş bitti',
      stScore: 'Puan', stCoins: 'Altın', stDist: 'Mesafe', stTop: 'En yüksek hız', stTime: 'Süre', stBest: 'En iyi skor',
      btnNext: 'Sonraki seviye: {name}', btnAgain: 'Tekrar Dene',
      setTitle: 'Ayarlar', setGraphics: 'Grafikler', gfx_low: 'Düşük', gfx_med: 'Orta', gfx_high: 'Yüksek',
      setAudio: 'Ses', setVolume: 'Ses seviyesi', setMute: 'Sessiz',
      setLang: 'Dil', setControls: 'Kontroller', setBtnSize: 'Buton boyutu', setBtnOpacity: 'Buton saydamlığı', setSwap: 'Buton taraflarını değiştir',
      setContact: 'Geliştiriciyle iletişim', contactTitle: 'Geliştiriciyle iletişim',
      contactHint: 'Öneri veya hata için Telegram’dan yaz.',
      btnOpenTg: 'Telegram’ı Aç', btnCopy: 'Kullanıcı adını kopyala', copied: 'Kopyalandı', btnClose: 'Kapat', btnBack: 'Geri',
    },
  };
  let lang = 'ar';
  function t(key, vars) {
    let s = (I18N[lang] && I18N[lang][key]) || I18N.ar[key] || I18N.en[key] || key;
    if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
    return s;
  }
  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = 'HmdCar — ' + t('docTitle');
  }
  function fatal(msg) {
    const f = $('fatal'); if (!f) return;
    const fm = $('fatalMsg'); if (fm) fm.textContent = msg || '';
    const fh = document.querySelector('#fatal h1'); if (fh) fh.textContent = t('fatalTitle');
    f.classList.remove('hidden');
    const s = $('splash'); if (s) s.classList.add('hide');
    const r = $('rotate'); if (r) r.style.display = 'none';
  }

  // ------------------------------------------------------------------ storage
  const STORE_KEY = 'hmd_drive3d_v1';
  const QUALITY_KEYS = { low: 1, medium: 1, high: 1 };
  const QUALITY = {
    low: { pr: 1.0, shadows: false, shadowSize: 512, rain: 0.45, trafficMax: 7 },
    medium: { pr: 1.5, shadows: true, shadowSize: 1024, rain: 0.75, trafficMax: 10 },
    high: { pr: 2.0, shadows: true, shadowSize: 2048, rain: 1.0, trafficMax: 12 },
  };
  let save = {};
  try { save = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (e) { save = {}; }
  if (typeof save.unlocked !== 'number') save.unlocked = 1;
  if (!save.best || typeof save.best !== 'object') save.best = {};
  if (!save.car) save.car = 'sedan';
  if (!save.weather) save.weather = 'clear';
  if (!save.diff) save.diff = 'normal';
  if (typeof save.coins !== 'number') save.coins = 0;
  if (typeof save.muted !== 'boolean') save.muted = false;
  if (typeof save.selLevel !== 'number') save.selLevel = 0;
  if (typeof save.volume !== 'number') save.volume = 0.85;
  save.controls = Object.assign({ size: 1, opacity: 0.85, swap: false }, save.controls || {});
  if (!save.lang) save.lang = (navigator.language || 'ar').toLowerCase().indexOf('ar') === 0 ? 'ar' : 'en';
  if (!I18N[save.lang]) save.lang = 'ar';
  lang = save.lang;
  if (!save.quality) save.quality = (navigator.webdriver || !(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) ? 'high' : 'medium';
  if (!QUALITY_KEYS[save.quality]) save.quality = 'medium';
  let gfx = QUALITY.medium;
  let resScale = 1;
  function saveAll() { try { localStorage.setItem(STORE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }

  // ------------------------------------------------------------------ game data
  const LANES = [-5.25, -1.75, 1.75, 5.25];
  const ROAD_HALF = 7.5;
  const WALL_X = 6.72;

  const CARS = [
    { id: 'sedan', color: 0x9fb4c9, colorCss: '#9fb4c9', top: 225, accel: 12.2, brake: 37, handling: 1.00, style: 'sedan' },
    { id: 'sport', color: 0xe63746, colorCss: '#e63746', top: 298, accel: 17.0, brake: 41, handling: 1.08, style: 'sport' },
    { id: 'muscle', color: 0x1c49b8, colorCss: '#1c49b8', top: 272, accel: 15.6, brake: 35, handling: 0.98, style: 'sport' },
    { id: 'suv', color: 0x2e6b4b, colorCss: '#2e6b4b', top: 208, accel: 11.6, brake: 37, handling: 0.94, style: 'suv' },
    { id: 'pickup', color: 0xb06a2c, colorCss: '#b06a2c', top: 212, accel: 11.2, brake: 35, handling: 0.90, style: 'pickup' },
    { id: 'taxi', color: 0xf2c230, colorCss: '#f2c230', top: 228, accel: 12.4, brake: 37, handling: 1.03, style: 'taxi' },
  ];

  const WEATHERS = {
    clear: { icon: '☀️', top: 0x1b5fd2, hor: 0xcfe8ff, bot: 0x8ea2b4, sun: 0xfff2d0, sunI: 1.35, sunPos: [70, 120, 30],
      hemiS: 0xdcebff, hemiG: 0x59684e, hemiI: 0.85, fog: 0xc6def2, fogN: 140, fogF: 650, exp: 1.06, night: 0, rain: 0, wet: 0,
      road: 0xa9b1bb, ground: 0x5f8350, lamps: 0, headlights: 0, stars: 0 },
    sunset: { icon: '🌇', top: 0x2b2a78, hor: 0xff9a56, bot: 0x643b38, sun: 0xffb070, sunI: 1.2, sunPos: [85, 42, -95],
      hemiS: 0xffd2b0, hemiG: 0x4a3a44, hemiI: 0.6, fog: 0xffb48a, fogN: 120, fogF: 570, exp: 1.06, night: 0.25, rain: 0, wet: 0,
      road: 0xb39a8d, ground: 0x6b5d48, lamps: 0.55, headlights: 0.45, stars: 0.15 },
    cloudy: { icon: '☁️', top: 0x4a5d75, hor: 0xa9b6c4, bot: 0x666f7a, sun: 0xdde6f0, sunI: 0.9, sunPos: [40, 100, 20],
      hemiS: 0xc8d4e0, hemiG: 0x555c55, hemiI: 0.82, fog: 0xa9b6c4, fogN: 110, fogF: 530, exp: 1.0, night: 0.1, rain: 0, wet: 0.12,
      road: 0x939ca7, ground: 0x5a7050, lamps: 0.25, headlights: 0.25, stars: 0 },
    rain: { icon: '🌧️', top: 0x232c3a, hor: 0x687585, bot: 0x454d58, sun: 0xaebccd, sunI: 0.62, sunPos: [30, 90, 10],
      hemiS: 0x9fb0c4, hemiG: 0x3e4a48, hemiI: 0.72, fog: 0x66727f, fogN: 70, fogF: 390, exp: 0.98, night: 0.4, rain: 1, wet: 1,
      road: 0x5f6a78, ground: 0x45584a, lamps: 0.85, headlights: 0.8, stars: 0 },
    fog: { icon: '🌫️', top: 0x7c8894, hor: 0xc8d0d6, bot: 0x97a1a9, sun: 0xe8eef2, sunI: 0.78, sunPos: [50, 80, 30],
      hemiS: 0xd0d8de, hemiG: 0x6a7268, hemiI: 0.86, fog: 0xc0cad2, fogN: 25, fogF: 240, exp: 1.0, night: 0, rain: 0, wet: 0.1,
      road: 0x9aa3ab, ground: 0x687a5c, lamps: 0.4, headlights: 0.45, stars: 0 },
    night: { icon: '🌙', top: 0x050a1c, hor: 0x18284a, bot: 0x05090f, sun: 0x9fb4e6, sunI: 0.4, sunPos: [-40, 80, -60],
      hemiS: 0x34456e, hemiG: 0x10161f, hemiI: 0.55, fog: 0x0b1326, fogN: 90, fogF: 470, exp: 1.06, night: 1, rain: 0, wet: 0.1,
      road: 0x59647a, ground: 0x2e3d38, lamps: 1, headlights: 1, stars: 1 },
  };

  const DIFFS = {
    easy: { nameKey: 'diff_easy', traffic: 0.7, speedMin: 46, speedMax: 76, timeMul: 1.12 },
    normal: { nameKey: 'diff_normal', traffic: 1.0, speedMin: 52, speedMax: 90, timeMul: 1.0 },
    hard: { nameKey: 'diff_hard', traffic: 1.5, speedMin: 62, speedMax: 106, timeMul: 0.9 },
  };

  const LEVELS = [
    { km: 3, seed: 101, traffic: 0.8, time: 175, scenery: 'rural', curve: { amp: 14, wl: 420, amp2: 5, wl2: 170 } },
    { km: 4, seed: 202, traffic: 0.9, time: 205, scenery: 'highway', curve: { amp: 12, wl: 520, amp2: 4, wl2: 210 } },
    { km: 5, seed: 303, traffic: 1.0, time: 245, scenery: 'city', curve: { amp: 16, wl: 360, amp2: 6, wl2: 150 } },
    { km: 6, seed: 404, traffic: 1.1, time: 305, scenery: 'mountain', curve: { amp: 26, wl: 330, amp2: 9, wl2: 130 }, hill: { amp: 7, wl: 300, amp2: 1.5, wl2: 110 } },
    { km: 7, seed: 505, traffic: 1.15, time: 345, scenery: 'desert', curve: { amp: 20, wl: 480, amp2: 7, wl2: 190 } },
    { km: 8, seed: 606, traffic: 1.3, time: 390, scenery: 'city', curve: { amp: 18, wl: 320, amp2: 7, wl2: 140 } },
    { km: 9, seed: 707, traffic: 1.4, time: 430, scenery: 'highway', curve: { amp: 22, wl: 400, amp2: 8, wl2: 160 } },
    { km: 10, seed: 808, traffic: 1.55, time: 470, scenery: 'baghdad', curve: { amp: 20, wl: 350, amp2: 8, wl2: 150 } },
  ];

  // ------------------------------------------------------------------ renderer
  if (typeof THREE === 'undefined') { fatal(t('fatalWebgl')); throw new Error('three.js missing'); }
  const cv = $('cv');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: save.quality !== 'low', powerPreference: 'high-performance' });
  } catch (e) {
    fatal(t('fatalWebgl'));
    throw e;
  }
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x05070d, 1);

  const envTex = (function () {
    try {
      const pm = new THREE.PMREMGenerator(renderer);
      const tx = pm.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
      pm.dispose();
      return tx;
    } catch (e) { return null; }
  })();

  // ------------------------------------------------------------------ geometry helpers
  function C(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }
  function boxGeo(w, h, d, x, y, z, rx, ry, rz) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
    g.translate(x || 0, y || 0, z || 0);
    return g;
  }
  function cylGeo(rt, rb, h, seg, x, y, z, rx, ry, rz) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
    g.translate(x || 0, y || 0, z || 0);
    return g;
  }
  function idxCount(g) { return g.index ? g.index.count : g.attributes.position.count; }
  function mergeGeos(geos) {
    let vc = 0, ic = 0;
    for (const g of geos) { vc += g.attributes.position.count; ic += idxCount(g); }
    const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2), idx = new Uint32Array(ic);
    let vo = 0, io = 0;
    for (const g of geos) {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array.subarray(0, n * 3), vo * 3);
      nor.set(g.attributes.normal.array.subarray(0, n * 3), vo * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array.subarray(0, n * 2), vo * 2);
      if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[io + i] = a[i] + vo; io += a.length; }
      else { for (let i = 0; i < n; i++) idx[io + i] = i + vo; io += n; }
      vo += n;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  }
  function mergeColored(parts) {
    let vc = 0, ic = 0;
    for (const p of parts) { vc += p.g.attributes.position.count; ic += idxCount(p.g); }
    const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), col = new Float32Array(vc * 3), idx = new Uint32Array(ic);
    let vo = 0, io = 0;
    const c = new THREE.Color();
    for (const p of parts) {
      const g = p.g, n = g.attributes.position.count;
      pos.set(g.attributes.position.array.subarray(0, n * 3), vo * 3);
      nor.set(g.attributes.normal.array.subarray(0, n * 3), vo * 3);
      c.setHex(p.color).convertSRGBToLinear();
      for (let i = 0; i < n; i++) { col[(vo + i) * 3] = c.r; col[(vo + i) * 3 + 1] = c.g; col[(vo + i) * 3 + 2] = c.b; }
      if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[io + i] = a[i] + vo; io += a.length; }
      else { for (let i = 0; i < n; i++) idx[io + i] = i + vo; io += n; }
      vo += n;
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  }
  function hexaGeo(B4, T4) {
    const cx = (B4[0][0] + B4[1][0] + B4[2][0] + B4[3][0] + T4[0][0] + T4[1][0] + T4[2][0] + T4[3][0]) / 8;
    const cy = (B4[0][1] + B4[1][1] + B4[2][1] + B4[3][1] + T4[0][1] + T4[1][1] + T4[2][1] + T4[3][1]) / 8;
    const cz = (B4[0][2] + B4[1][2] + B4[2][2] + B4[3][2] + T4[0][2] + T4[1][2] + T4[2][2] + T4[3][2]) / 8;
    const quads = [
      [B4[0], B4[3], B4[2], B4[1]],
      [B4[0], B4[1], T4[1], T4[0]],
      [B4[1], B4[2], T4[2], T4[1]],
      [B4[2], B4[3], T4[3], T4[2]],
      [B4[3], B4[0], T4[0], T4[3]],
      [T4[0], T4[1], T4[2], T4[3]],
    ];
    const pos = [], nor = [], uv = [], idx = [];
    const v = (p) => { pos.push(p[0], p[1], p[2]); };
    for (const q of quads) {
      const a = q[0], b = q[1], c = q[2], d = q[3];
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
      const mx = (a[0] + b[0] + c[0] + d[0]) / 4 - cx, my = (a[1] + b[1] + c[1] + d[1]) / 4 - cy, mz = (a[2] + b[2] + c[2] + d[2]) / 4 - cz;
      let flip = false;
      if (nx * mx + ny * my + nz * mz < 0) { nx = -nx; ny = -ny; nz = -nz; flip = true; }
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const base = pos.length / 3;
      v(a); v(b); v(c); v(d);
      for (let i = 0; i < 4; i++) nor.push(nx, ny, nz);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      if (flip) idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
      else idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }
  function trapGeo(wb, lb, wt, lt, h, y0, zc) {
    const hwb = wb / 2, hwt = wt / 2, zb = zc - lb / 2, zr = zc + lb / 2, zt = zc - lt / 2, ztr = zc + lt / 2;
    return hexaGeo(
      [[-hwb, y0, zb], [hwb, y0, zb], [hwb, y0, zr], [-hwb, y0, zr]],
      [[-hwt, y0 + h, zt], [hwt, y0 + h, zt], [hwt, y0 + h, ztr], [-hwt, y0 + h, ztr]]
    );
  }
  function wedgeGeo(w, l, hF, hR, y0, zc) {
    const hw = w / 2, zf = zc - l / 2, zr = zc + l / 2;
    return hexaGeo(
      [[-hw, y0, zf], [hw, y0, zf], [hw, y0, zr], [-hw, y0, zr]],
      [[-hw, y0 + hF, zf], [hw, y0 + hF, zf], [hw, y0 + hR, zr], [-hw, y0 + hR, zr]]
    );
  }
  function canvasTex(w, h, draw, repX, repY) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const tx = new THREE.CanvasTexture(c);
    tx.encoding = THREE.sRGBEncoding;
    if (repX || repY) { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(repX || 1, repY || 1); }
    tx.anisotropy = 4;
    return tx;
  }

  // ------------------------------------------------------------------ road space
  const roadCfg = { amp: 0, k1: 1, ph1: 0, amp2: 0, k2: 1, ph2: 0, hAmp: 0, hk1: 1, hAmp2: 0, hk2: 1, xOff: 0, hOff: 0 };
  function roadX(z) { return roadCfg.xOff + roadCfg.amp * Math.sin(z * roadCfg.k1 + roadCfg.ph1) + roadCfg.amp2 * Math.sin(z * roadCfg.k2 + roadCfg.ph2); }
  function roadDX(z) { return roadCfg.amp * roadCfg.k1 * Math.cos(z * roadCfg.k1 + roadCfg.ph1) + roadCfg.amp2 * roadCfg.k2 * Math.cos(z * roadCfg.k2 + roadCfg.ph2); }
  function roadY(z) { return roadCfg.hOff + roadCfg.hAmp * Math.sin(z * roadCfg.hk1 + 0.6) + roadCfg.hAmp2 * Math.sin(z * roadCfg.hk2 + 1.9); }
  function roadDYDZ(z) { return roadCfg.hAmp * roadCfg.hk1 * Math.cos(z * roadCfg.hk1 + 0.6) + roadCfg.hAmp2 * roadCfg.hk2 * Math.cos(z * roadCfg.hk2 + 1.9); }
  function roadYaw(z) { return Math.atan(roadDX(z)); }
  function placeAt(obj, lat, z, yAdd) {
    const dx = roadDX(z), inv = 1 / Math.sqrt(dx * dx + 1);
    obj.position.set(roadX(z) + lat * inv, roadY(z) + (yAdd || 0), z - lat * dx * inv);
  }
  function roadPoint(lat, z) {
    const dx = roadDX(z), inv = 1 / Math.sqrt(dx * dx + 1);
    return [roadX(z) + lat * inv, roadY(z), z - lat * dx * inv];
  }
  function setRoadCfg(lv) {
    const c = lv.curve || {}, h = lv.hill || {};
    roadCfg.amp = c.amp || 0; roadCfg.k1 = 2 * Math.PI / (c.wl || 400); roadCfg.ph1 = 0.6 + (lv.seed % 7) * 0.5;
    roadCfg.amp2 = c.amp2 || 0; roadCfg.k2 = 2 * Math.PI / (c.wl2 || 170); roadCfg.ph2 = 1.1 + (lv.seed % 11) * 0.4;
    roadCfg.xOff = -(roadCfg.amp * Math.sin(roadCfg.ph1) + roadCfg.amp2 * Math.sin(roadCfg.ph2));
    roadCfg.hAmp = h.amp || 0; roadCfg.hk1 = 2 * Math.PI / (h.wl || 300);
    roadCfg.hAmp2 = h.amp2 || 0; roadCfg.hk2 = 2 * Math.PI / (h.wl2 || 110);
    roadCfg.hOff = -(roadCfg.hAmp * Math.sin(0.6) + roadCfg.hAmp2 * Math.sin(1.9));
  }
  function terrainY(lat, z) {
    const a = Math.abs(lat);
    if (a <= ROAD_HALF) return roadY(z);
    const f = clamp((a - ROAD_HALF) / 52.5, 0, 1);
    return lerp(roadY(z) - 0.02, -0.06, f);
  }
  function groundAt(lat, z) { return roadCfg.hAmp > 0 ? terrainY(lat, z) : 0; }

  // ------------------------------------------------------------------ textures & materials
  const texRand = rng(12345);
  const glowTex = canvasTex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
  const asphaltTex = canvasTex(256, 256, (c) => {
    c.fillStyle = '#b6b9bd'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) {
      const v = 138 + Math.floor(texRand() * 96);
      c.fillStyle = 'rgb(' + v + ',' + v + ',' + (v + 2) + ')';
      c.fillRect(texRand() * 256, texRand() * 256, 1 + texRand() * 2, 1 + texRand() * 2);
    }
    for (let i = 0; i < 9; i++) {
      c.strokeStyle = 'rgba(58,60,64,0.35)'; c.lineWidth = 1 + texRand();
      c.beginPath(); let x = texRand() * 256, y = texRand() * 256; c.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (texRand() - 0.5) * 50; y += (texRand() - 0.5) * 50; c.lineTo(x, y); }
      c.stroke();
    }
  }, 3, 20);
  const groundTex = canvasTex(256, 256, (c) => {
    c.fillStyle = '#b0b3ad'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 140; i++) {
      const v = 148 + Math.floor(texRand() * 62);
      c.fillStyle = 'rgba(' + v + ',' + v + ',' + (v - 6) + ',0.32)';
      c.beginPath(); c.arc(texRand() * 256, texRand() * 256, 6 + texRand() * 22, 0, 6.3); c.fill();
    }
    for (let i = 0; i < 2500; i++) {
      const v = 118 + Math.floor(texRand() * 112);
      c.fillStyle = 'rgba(' + v + ',' + v + ',' + (v - 8) + ',0.5)';
      c.fillRect(texRand() * 256, texRand() * 256, 1.5, 1.5);
    }
  }, 60, 60);

  const MAT = {};
  MAT.road = new THREE.MeshStandardMaterial({ map: asphaltTex, color: C(0xa9b1bb), roughness: 0.82, metalness: 0.06, envMap: envTex, envMapIntensity: 0.45 });
  MAT.ground = new THREE.MeshStandardMaterial({ map: groundTex, color: C(0x5f8350), roughness: 0.96, metalness: 0 });
  MAT.markings = new THREE.MeshStandardMaterial({ color: C(0xf0efe6), roughness: 0.62, metalness: 0, envMap: envTex, envMapIntensity: 0.15 });
  MAT.rail = new THREE.MeshStandardMaterial({ color: C(0xb6c0ca), roughness: 0.34, metalness: 0.85, envMap: envTex, envMapIntensity: 1.0, side: THREE.DoubleSide });
  MAT.lampPole = new THREE.MeshStandardMaterial({ color: C(0x2b313b), roughness: 0.5, metalness: 0.7, envMap: envTex, envMapIntensity: 0.4 });
  MAT.lampHead = new THREE.MeshStandardMaterial({ color: 0x2a2a26, emissive: 0xffe4a8, emissiveIntensity: 0, roughness: 0.4 });
  MAT.glow = new THREE.SpriteMaterial({ map: glowTex, color: 0xffe2a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  MAT.carBlack = new THREE.MeshStandardMaterial({ color: C(0x14161b), roughness: 0.55, metalness: 0.35, envMap: envTex, envMapIntensity: 0.5 });
  MAT.carGlass = new THREE.MeshStandardMaterial({ color: C(0x0c1826), roughness: 0.07, metalness: 0.92, envMap: envTex, envMapIntensity: 1.7 });
  MAT.carHead = new THREE.MeshStandardMaterial({ color: 0x33322c, emissive: 0xfff3d4, emissiveIntensity: 0.9, roughness: 0.25 });
  MAT.carTail = new THREE.MeshStandardMaterial({ color: 0x2a0606, emissive: 0xff2626, emissiveIntensity: 0.9, roughness: 0.3 });
  MAT.plate = new THREE.MeshStandardMaterial({ color: C(0xf1f1e8), roughness: 0.5, metalness: 0.1 });
  MAT.wheel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.5, envMap: envTex, envMapIntensity: 0.9 });
  MAT.coin = new THREE.MeshStandardMaterial({ color: C(0xffc928), roughness: 0.25, metalness: 0.9, emissive: 0x4a2e00, emissiveIntensity: 0.8, envMap: envTex, envMapIntensity: 1.2 });
  MAT.roofDark = new THREE.MeshStandardMaterial({ color: C(0x1a1f29), roughness: 0.7, metalness: 0.3 });
  MAT.scenery = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, flatShading: true });
  const MATS = { building: [], billboard: [] };
  const CAR_MATS = [];

  // ------------------------------------------------------------------ scenes
  const gameScene = new THREE.Scene();
  gameScene.background = new THREE.Color(0x05070d);
  gameScene.fog = new THREE.Fog(0xc6def2, 140, 650);
  const gameCam = new THREE.PerspectiveCamera(56, 1, 0.1, 2400);

  const hemi = new THREE.HemisphereLight(0xdcebff, 0x59684e, 0.8);
  gameScene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d0, 1.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -42; sun.shadow.camera.right = 42;
  sun.shadow.camera.top = 42; sun.shadow.camera.bottom = -42;
  sun.shadow.camera.near = 10; sun.shadow.camera.far = 420;
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
  const sunTarget = new THREE.Object3D();
  gameScene.add(sun); gameScene.add(sunTarget); sun.target = sunTarget;
  let hemiBase = 0.8, expoBase = 1.06;

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x1b5fd2) },
      horizonColor: { value: new THREE.Color(0xcfe8ff) },
      bottomColor: { value: new THREE.Color(0x8ea2b4) },
      flash: { value: 0 },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'varying vec3 vP; uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 bottomColor; uniform float flash;',
      'void main(){',
      '  float h = normalize(vP).y;',
      '  vec3 c = h > 0.0 ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.55)) : mix(horizonColor, bottomColor, clamp(-h * 4.0, 0.0, 1.0));',
      '  c += flash * vec3(0.6, 0.68, 0.85) * (0.35 + 0.65 * clamp(h + 0.35, 0.0, 1.0));',
      '  gl_FragColor = vec4(c, 1.0);',
      '}',
    ].join('\n'),
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), skyMat);
  sky.frustumCulled = false;
  gameScene.add(sky);

  const stars = (function () {
    const n = 420, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI * 0.48;
      pos[i * 3] = Math.cos(th) * Math.cos(ph) * 840;
      pos[i * 3 + 1] = Math.sin(ph) * 840 + 20;
      pos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * 840;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    m.frustumCulled = false;
    gameScene.add(m);
    return m;
  })();

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), MAT.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.06;
  gameScene.add(ground);

  let showKey = null;
  const showScene = new THREE.Scene();
  const showCam = new THREE.PerspectiveCamera(42, 1, 0.1, 300);

  // ------------------------------------------------------------------ protos & instanced scenery
  const PROTOS = {};
  const INST = {};
  function initProtos() {
    PROTOS.lamp = (function () {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(mergeGeos([
        cylGeo(0.07, 0.11, 7.6, 6, 0, 3.8, 0),
        boxGeo(2.6, 0.09, 0.09, -1.2, 7.55, 0),
        cylGeo(0.16, 0.2, 0.3, 6, 0, 0.15, 0),
      ]), MAT.lampPole);
      g.add(pole);
      g.add(new THREE.Mesh(boxGeo(0.75, 0.13, 0.3, -2.45, 7.5, 0), MAT.lampHead));
      const glow = new THREE.Sprite(MAT.glow);
      glow.position.set(-2.45, 7.32, 0); glow.scale.set(3.4, 3.4, 1);
      g.add(glow);
      return g;
    })();

    const bdefs = [
      [10, 18, 12, '#3b4a63', 0.4], [14, 30, 14, '#46526b', 0.36], [9, 12, 10, '#52607a', 0.42],
      [16, 42, 16, '#344867', 0.34], [12, 24, 12, '#4b5872', 0.4], [18, 14, 12, '#3f5551', 0.42],
    ];
    PROTOS.buildings = bdefs.map((d) => {
      const w = d[0], h = d[1], dep = d[2];
      const tex = canvasTex(128, 256, (c) => {
        c.fillStyle = d[3]; c.fillRect(0, 0, 128, 256);
        const cols = Math.max(3, Math.round(w / 2.6)), rows = Math.max(4, Math.round(h / 3.2));
        const cw = 128 / cols, ch = 256 / rows;
        for (let rr = 0; rr < rows; rr++) for (let cc = 0; cc < cols; cc++) {
          const on = texRand() < d[4];
          c.fillStyle = on ? '#ffe9b0' : (texRand() < 0.5 ? '#1b2434' : '#273450');
          c.fillRect(cc * cw + cw * 0.22, rr * ch + ch * 0.24, cw * 0.56, ch * 0.5);
        }
        c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(0, 0, 128, 6);
      });
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.86, metalness: 0.05, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.08 });
      MATS.building.push(mat);
      const g = new THREE.Group();
      const body = new THREE.Mesh(boxGeo(w, h, dep, 0, h / 2, 0), mat);
      body.castShadow = true;
      g.add(body);
      g.add(new THREE.Mesh(boxGeo(w + 0.6, 0.5, dep + 0.6, 0, h + 0.25, 0), MAT.roofDark));
      if (h > 24) g.add(new THREE.Mesh(boxGeo(0.3, 0.3, 0.3, w * 0.25, h + 0.65, 0), MAT.carTail));
      return g;
    });

    const bbDefs = [
      ['HmdCar', '3D DRIVING', '#0b2a6b', '#0a1230', '#22d3ee'],
      ['مدخل ميسان', 'أهلاً بكم في ميسان', '#1f5c2e', '#0b2a16', '#ffe066'],
      ['ميسان', 'HmdCar', '#5c1a0b', '#2a0e08', '#ffd24d'],
      ['الطريق السريع', 'HmdCar', '#3b0b5c', '#140a2c', '#57ffb0'],
    ];
    PROTOS.billboards = bbDefs.map((d) => {
      const tex = canvasTex(512, 256, (c) => {
        const gr = c.createLinearGradient(0, 0, 512, 256);
        gr.addColorStop(0, d[3]); gr.addColorStop(1, d[2]);
        c.fillStyle = gr; c.fillRect(0, 0, 512, 256);
        c.strokeStyle = d[4]; c.lineWidth = 10; c.strokeRect(10, 10, 492, 236);
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        const big = d[0].length > 6 ? 64 : 84;
        c.font = '900 ' + big + 'px "Segoe UI", Tahoma, "Noto Naskh Arabic", sans-serif'; c.fillText(d[0], 256, 100, 460);
        c.fillStyle = d[4]; c.font = '700 40px "Segoe UI", Tahoma, "Noto Naskh Arabic", sans-serif'; c.fillText(d[1], 256, 186, 450);
      });
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.1, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3 });
      MATS.billboard.push(mat);
      const g = new THREE.Group();
      const panel = new THREE.Mesh(boxGeo(10, 5, 0.35, 0, 6.2, 0), mat);
      panel.castShadow = true;
      g.add(panel);
      g.add(new THREE.Mesh(mergeGeos([
        cylGeo(0.14, 0.17, 3.8, 6, -3.2, 1.9, 0),
        cylGeo(0.14, 0.17, 3.8, 6, 3.2, 1.9, 0),
        boxGeo(7.4, 0.16, 0.16, 0, 4.0, 0),
      ]), MAT.lampPole));
      return g;
    });
  }
  function initInst() {
    const trunk = 0x5a3d24;
    INST.tree = [0, 1, 2].map((i) => {
      const parts = [{ g: cylGeo(0.17, 0.26, 2.6, 6, 0, 1.3, 0), color: trunk }];
      const col = [0x2f6b33, 0x256030, 0x3b7d3a][i];
      const c1 = new THREE.IcosahedronGeometry(1.75 + i * 0.18, 1); c1.translate(0, 3.6, 0);
      const c2 = new THREE.IcosahedronGeometry(1.15, 1); c2.translate(0.7, 4.55, 0.3);
      parts.push({ g: c1, color: col }, { g: c2, color: col });
      return mergeColored(parts);
    });
    INST.pine = [0, 1].map((i) => {
      const parts = [{ g: cylGeo(0.15, 0.24, 2.2, 6, 0, 1.1, 0), color: trunk }];
      for (let k = 0; k < 3; k++) {
        const c = new THREE.ConeGeometry(1.95 - k * 0.45, 2.3, 7);
        c.translate(0, 3.0 + k * 1.15, 0);
        parts.push({ g: c, color: k % 2 ? 0x245c36 : 0x1f5230 });
      }
      if (i) parts[0].g.scale(1.15, 1.15, 1.15);
      return mergeColored(parts);
    });
    INST.bush = [0, 1].map((i) => {
      const c = new THREE.IcosahedronGeometry(0.85 - i * 0.15, 1); c.translate(0, 0.55, 0);
      return mergeColored([{ g: c, color: 0x33703a }]);
    });
    INST.rock = [0, 1].map((i) => {
      const c = new THREE.DodecahedronGeometry(1.0 + i * 0.45, 0); c.scale(1, 0.72, 1.12); c.translate(0, 0.5, 0);
      return mergeColored([{ g: c, color: 0x77736c }]);
    });
    INST.mtn = [0, 1].map((i) => {
      const rad = 55 + i * 30, h = 50 + i * 24;
      const c = new THREE.ConeGeometry(rad, h, 7, 1); c.translate(0, h / 2, 0);
      const cap = new THREE.ConeGeometry(rad * 0.34, h * 0.3, 7, 1); cap.translate(0, h * 0.86, 0);
      return mergeColored([{ g: c, color: i ? 0x6a6f7c : 0x5a6070 }, { g: cap, color: 0xe9eff7 }]);
    });
  }

  // ------------------------------------------------------------------ chunks (curved, elevated road)
  const CHUNK_LEN = 100, N_CHUNKS = 8;
  const chunks = [];
  let currentSeed = 101, currentScenery = 'rural', maxChunkIdx = N_CHUNKS - 1;

  function buildRibbonGeo(zTop, zBot, step, latA, latB, yOffA, yOffB, uA, uB, vScale) {
    const rows = Math.max(1, Math.ceil((zTop - zBot) / step));
    const pos = new Float32Array((rows + 1) * 6), nor = new Float32Array((rows + 1) * 6), uv = new Float32Array((rows + 1) * 4);
    const idx = new Uint32Array(rows * 6);
    const ya = typeof yOffA === 'function' ? yOffA : () => yOffA;
    const yb = typeof yOffB === 'function' ? yOffB : () => yOffB;
    for (let i = 0; i <= rows; i++) {
      const z = zTop - (zTop - zBot) * i / rows;
      const dx = roadDX(z), inv = 1 / Math.sqrt(dx * dx + 1), cx = roadX(z), cy = roadY(z);
      const o = i * 6;
      pos[o] = cx + latA * inv; pos[o + 1] = cy + ya(z); pos[o + 2] = z - latA * dx * inv;
      pos[o + 3] = cx + latB * inv; pos[o + 4] = cy + yb(z); pos[o + 5] = z - latB * dx * inv;
      const u = i * 4;
      uv[u] = uA; uv[u + 1] = (zTop - z) * vScale;
      uv[u + 2] = uB; uv[u + 3] = uv[u + 1];
    }
    for (let i = 0; i <= rows; i++) {
      const i0 = Math.max(0, i - 1) * 6, i1 = Math.min(rows, i + 1) * 6, c = i * 6;
      const tx = (pos[i1] + pos[i1 + 3] - pos[i0] - pos[i0 + 3]) * 0.5;
      const ty = (pos[i1 + 1] + pos[i1 + 4] - pos[i0 + 1] - pos[i0 + 4]) * 0.5;
      const tz = (pos[i1 + 2] + pos[i1 + 5] - pos[i0 + 2] - pos[i0 + 5]) * 0.5;
      const sx = pos[c + 3] - pos[c], sy = pos[c + 4] - pos[c + 1], sz = pos[c + 5] - pos[c + 2];
      let nx = sy * tz - sz * ty, ny = sz * tx - sx * tz, nz = sx * ty - sy * tx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      nor[c] = nx; nor[c + 1] = ny; nor[c + 2] = nz;
      nor[c + 3] = nx; nor[c + 4] = ny; nor[c + 5] = nz;
    }
    for (let i = 0; i < rows; i++) {
      const a = i * 2, b = a + 1, c2 = a + 2, d = a + 3, o = i * 6;
      idx[o] = a; idx[o + 1] = b; idx[o + 2] = d;
      idx[o + 3] = a; idx[o + 4] = d; idx[o + 5] = c2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    return g;
  }
  function clearChunk(chunk) {
    for (let i = chunk.children.length - 1; i >= 0; i--) {
      const c = chunk.children[i];
      c.traverse((o) => {
        if (o.isInstancedMesh) { if (o.dispose) o.dispose(); }
        else if (o.userData && o.userData.owned && o.geometry) o.geometry.dispose();
      });
      chunk.remove(c);
    }
  }
  function addScenery(chunk, proto, lat, z, s, ry) {
    const o = proto.clone(true);
    const p = roadPoint(lat, z);
    o.position.set(p[0], groundAt(lat, z), p[2]);
    o.rotation.y = roadYaw(z) + (ry || 0);
    o.scale.setScalar(s || 1);
    chunk.add(o);
  }
  function rebuildChunk(chunk, idx) {
    clearChunk(chunk);
    chunk.userData.idx = idx;
    const zTop = -idx * CHUNK_LEN, zBot = zTop - CHUNK_LEN;
    const zc = (t) => zTop - t * 100;
    const r = rng(hashInt(idx + 17, currentSeed) || 7);

    // road surface
    const road = new THREE.Mesh(buildRibbonGeo(zTop, zBot, 4, -ROAD_HALF, ROAD_HALF, 0, 0, 0, 1, 1 / 100), MAT.road);
    road.receiveShadow = true; road.userData.owned = true; chunk.add(road);

    // markings
    const mg = [];
    mg.push(buildRibbonGeo(zTop, zBot, 4, -6.59, -6.41, 0.022, 0.022));
    mg.push(buildRibbonGeo(zTop, zBot, 4, 6.41, 6.59, 0.022, 0.022));
    for (const lx of [-3.5, 0, 3.5]) for (let k = 0; k < 3; k++) {
      const za = zTop - (8 + k * 33.3), zb = za - 5.5;
      if (zb >= zBot) mg.push(buildRibbonGeo(za, zb, 1.5, lx - 0.085, lx + 0.085, 0.024, 0.024));
    }
    const markGeo = mergeGeos(mg); mg.forEach((g) => g.dispose());
    const mark = new THREE.Mesh(markGeo, MAT.markings); mark.userData.owned = true; chunk.add(mark);

    // guard rails
    const rg = [];
    for (const s of [-1, 1]) {
      rg.push(buildRibbonGeo(zTop, zBot, 4, s * 7.5, s * 7.5, 0.52, 0.86));
      for (let z = zTop - 12.5; z > zBot; z -= 25) {
        const g = boxGeo(0.1, 0.92, 0.12, 0, 0.46, 0);
        g.rotateY(roadYaw(z));
        const p = roadPoint(s * 7.62, z);
        g.translate(p[0], p[1], p[2]);
        rg.push(g);
      }
    }
    const railGeo = mergeGeos(rg); rg.forEach((g) => g.dispose());
    const rail = new THREE.Mesh(railGeo, MAT.rail); rail.userData.owned = true; chunk.add(rail);

    // terrain shoulders / embankments
    const tg = [];
    tg.push(buildRibbonGeo(zTop, zBot, 8, 7.5, 60, -0.022, (z) => -0.06 - roadY(z), 7.5 / 1400, 60 / 1400, 1 / 1400));
    tg.push(buildRibbonGeo(zTop, zBot, 8, -60, -7.5, (z) => -0.06 - roadY(z), -0.022, -60 / 1400, -7.5 / 1400, 1 / 1400));
    const terrGeo = mergeGeos(tg); tg.forEach((g) => g.dispose());
    const terr = new THREE.Mesh(terrGeo, MAT.ground); terr.userData.owned = true; chunk.add(terr);

    // scenery
    const inst = {};
    const addI = (name, k, lat, z, s, ry) => {
      const key = name + k;
      (inst[key] = inst[key] || { geo: INST[name][k], list: [] }).list.push([lat, z, s || 1, ry || 0]);
    };
    const side = () => (r() < 0.5 ? -1 : 1);
    const sc = currentScenery;
    if (sc === 'rural') {
      const n = 3 + Math.floor(r() * 2);
      for (let i = 0; i < n; i++) addI('tree', Math.floor(r() * 3), side() * (11 + r() * 26), zc(r()), 0.8 + r() * 0.7, r() * 6.28);
      for (let i = 0; i < 2; i++) addI('bush', Math.floor(r() * 2), side() * (9.5 + r() * 8), zc(r()), 0.8 + r() * 0.6, r() * 6.28);
    } else if (sc === 'highway') {
      const n = 2 + Math.floor(r() * 2);
      for (let i = 0; i < n; i++) addI('tree', Math.floor(r() * 3), side() * (13 + r() * 24), zc(r()), 0.9 + r() * 0.6, r() * 6.28);
      if (r() < 0.7) {
        const bb = PROTOS.billboards[Math.floor(r() * PROTOS.billboards.length)];
        const s = side();
        addScenery(chunk, bb, s * 17.5, zc(0.3 + r() * 0.4), 1, s > 0 ? -0.25 : 0.25);
      }
    } else if (sc === 'city' || sc === 'baghdad') {
      const n = sc === 'city' ? 4 : 5;
      for (let i = 0; i < n; i++) {
        const b = PROTOS.buildings[Math.floor(r() * PROTOS.buildings.length)];
        const s = side();
        addScenery(chunk, b, s * (16 + r() * 18), zc(r()), 1, (s > 0 ? 0 : Math.PI) + (r() - 0.5) * 0.3);
      }
      for (let i = 0; i < 2; i++) addI('tree', Math.floor(r() * 3), side() * (10.5 + r() * 4), zc(r()), 0.8 + r() * 0.4, r() * 6.28);
      if (r() < 0.45 || sc === 'baghdad') {
        const bb = PROTOS.billboards[sc === 'baghdad' ? 1 + Math.floor(r() * 2) : Math.floor(r() * PROTOS.billboards.length)];
        const s = side();
        addScenery(chunk, bb, s * 16.5, zc(0.25 + r() * 0.5), 1, s > 0 ? -0.22 : 0.22);
      }
    } else if (sc === 'mountain') {
      for (let i = 0; i < 3; i++) addI('pine', Math.floor(r() * 2), side() * (10.5 + r() * 20), zc(r()), 0.9 + r() * 0.8, r() * 6.28);
      for (let i = 0; i < 2; i++) addI('rock', Math.floor(r() * 2), side() * (9.5 + r() * 12), zc(r()), 0.7 + r() * 1.1, r() * 6.28);
      for (let k = 0; k < 2; k++) addI('mtn', k, (k ? 1 : -1) * (90 + r() * 60), zc(0.5 + (r() - 0.5) * 0.6), 0.9 + r() * 0.7, r() * 6.28);
    } else if (sc === 'desert') {
      for (let i = 0; i < 2; i++) addI('rock', Math.floor(r() * 2), side() * (10 + r() * 18), zc(r()), 0.8 + r() * 1.3, r() * 6.28);
      for (let i = 0; i < 2; i++) addI('bush', Math.floor(r() * 2), side() * (9.5 + r() * 10), zc(r()), 0.7 + r() * 0.5, r() * 6.28);
      if (r() < 0.4) {
        const bb = PROTOS.billboards[Math.floor(r() * PROTOS.billboards.length)];
        const s = side();
        addScenery(chunk, bb, s * 17, zc(0.3 + r() * 0.4), 1, s > 0 ? -0.25 : 0.25);
      }
    }

    // lamps
    const lampAt = (s, z) => {
      const lamp = PROTOS.lamp.clone(true);
      const p = roadPoint(s * 9.4, z);
      lamp.position.set(p[0], p[1] - 0.02, p[2]);
      lamp.rotation.y = roadYaw(z) + (s > 0 ? 0 : Math.PI);
      chunk.add(lamp);
    };
    if (sc === 'highway' || sc === 'city' || sc === 'baghdad') {
      lampAt(1, zc(0.25)); lampAt(-1, zc(0.75));
    } else if (sc === 'rural' || sc === 'mountain' || sc === 'desert') {
      if (r() < 0.55) lampAt(r() < 0.5 ? 1 : -1, zc(0.2 + r() * 0.6));
    }

    // instanced meshes
    const dummy = new THREE.Object3D();
    for (const k in inst) {
      const { geo, list } = inst[k];
      const im = new THREE.InstancedMesh(geo, MAT.scenery, list.length);
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        const p = roadPoint(it[0], it[1]);
        dummy.position.set(p[0], groundAt(it[0], it[1]), p[2]);
        dummy.rotation.set(0, roadYaw(it[1]) + it[3], 0);
        dummy.scale.setScalar(it[2]);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = !!(gfx && gfx.shadows) && k.indexOf('mtn') !== 0;
      im.frustumCulled = false;
      chunk.add(im);
    }
  }
  function updateChunks() {
    const d = state.dist;
    for (const ch of chunks) {
      if ((ch.userData.idx + 1) * CHUNK_LEN < d - 60) {
        maxChunkIdx++;
        rebuildChunk(ch, maxChunkIdx);
      }
    }
  }

  // ------------------------------------------------------------------ finish gate
  function makeGate() {
    const g = new THREE.Group();
    const pillarG = mergeGeos([boxGeo(0.5, 7.4, 0.5, 0, 3.7, 0), boxGeo(0.62, 0.3, 0.62, 0, 0.15, 0)]);
    const stripMat = new THREE.MeshStandardMaterial({ color: 0x0a2a33, emissive: 0x3ee6ff, emissiveIntensity: 2.0, roughness: 0.4 });
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(pillarG, MAT.rail); p.position.set(s * 6.95, 0, 0); g.add(p);
      const st = new THREE.Mesh(boxGeo(0.1, 6.6, 0.1, s * 6.62, 3.5, 0.2), stripMat); g.add(st);
    }
    const banTex = canvasTex(512, 96, (c) => {
      c.fillStyle = '#0a1120'; c.fillRect(0, 0, 512, 96);
      for (let i = 0; i < 32; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#111111'; c.fillRect(i * 16, 0, 16, 12); c.fillStyle = i % 2 ? '#111111' : '#ffffff'; c.fillRect(i * 16, 84, 16, 12); }
      c.fillStyle = '#3ee6ff'; c.font = '900 52px "Segoe UI", Tahoma, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('FINISH', 256, 48);
    });
    const ban = new THREE.Mesh(boxGeo(14.4, 1.9, 0.3, 0, 6.6, 0), new THREE.MeshStandardMaterial({ map: banTex, emissive: 0xffffff, emissiveMap: banTex, emissiveIntensity: 0.8, roughness: 0.5 }));
    g.add(ban);
    const chk = canvasTex(256, 32, (c) => {
      for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#f2f2f2' : '#151515'; c.fillRect(i * 16, j * 16, 16, 16); }
    });
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 1.8), new THREE.MeshStandardMaterial({ map: chk, roughness: 0.6 }));
    strip.rotation.x = -Math.PI / 2; strip.position.y = 0.04;
    g.add(strip);
    return g;
  }
  let gate = null;

  // ------------------------------------------------------------------ traffic & coins
  const TRAFFIC_COLORS = [0xd8dde3, 0x2b2f36, 0x8a1f2b, 0x1f4f8a, 0x3c6b4a, 0xc9a227, 0x6b3fa0, 0xb0562a, 0x7a8a99, 0x11151c, 0xe6e9ee, 0x22303f];
  const TRAFFIC_STYLES = ['sedan', 'taxi', 'sport', 'suv', 'pickup', 'sedan', 'suv', 'sedan', 'pickup', 'sport', 'taxi', 'suv'];
  const trafficPool = [];
  let spawnTimer = 0.5;
  function initTraffic() {
    for (let i = 0; i < 12; i++) {
      const style = TRAFFIC_STYLES[i % TRAFFIC_STYLES.length];
      const m = createCar({ style: style, color: TRAFFIC_COLORS[i % TRAFFIC_COLORS.length] }, false);
      m.visible = false;
      gameScene.add(m);
      trafficPool.push({ m: m, active: false, x: 0, z: 0, speed: 0, passed: false, wr: WHEEL_DIMS[style].r });
    }
  }
  const coinPool = [];
  let coinCursor = 110, coinN = 0;
  function initCoins() {
    const cg = new THREE.TorusGeometry(0.42, 0.14, 10, 24);
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(cg, MAT.coin);
      m.visible = false;
      gameScene.add(m);
      coinPool.push({ m: m, active: false, lane: 0, z: 0 });
    }
  }

  // ------------------------------------------------------------------ rain, sparks, spray
  const RAIN_N = 700;
  const rainPos = new Float32Array(RAIN_N * 6);
  let rainGeoRef = null, rainGroup = null, rainMatRef = null;
  (function initRain() {
    for (let i = 0; i < RAIN_N; i++) {
      const o = i * 6;
      const x = (Math.random() - 0.5) * 44, y = Math.random() * 26, z = (Math.random() - 0.5) * 56;
      rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 2] = z;
      rainPos[o + 3] = x - 0.18; rainPos[o + 4] = y - 1.0; rainPos[o + 5] = z;
    }
    rainGeoRef = new THREE.BufferGeometry();
    rainGeoRef.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    rainMatRef = new THREE.LineBasicMaterial({ color: 0xbdd7ff, transparent: true, opacity: 0, depthWrite: false });
    rainGroup = new THREE.LineSegments(rainGeoRef, rainMatRef);
    rainGroup.frustumCulled = false;
    rainGroup.visible = false;
    gameScene.add(rainGroup);
  })();
  function updateRain(dt) {
    const wx = state.wx;
    if (!wx || wx.rain <= 0) return;
    const arr = rainPos;
    for (let i = 0; i < RAIN_N; i++) {
      const o = i * 6;
      arr[o + 1] -= 26 * dt; arr[o + 4] -= 26 * dt;
      arr[o] -= 5 * dt; arr[o + 3] -= 5 * dt;
      if (arr[o + 1] < 0) {
        const ny = 26 + Math.random() * 4, x = (Math.random() - 0.5) * 44, z = (Math.random() - 0.5) * 56;
        arr[o] = x; arr[o + 1] = ny; arr[o + 2] = z;
        arr[o + 3] = x - 0.18; arr[o + 4] = ny - 1.0; arr[o + 5] = z;
      }
    }
    rainGeoRef.attributes.position.needsUpdate = true;
    rainGroup.position.set(gameCam.position.x, playerCar ? playerCar.position.y : 0, state.z - 14);
  }

  const SPARK_N = 36;
  const sparkPos = new Float32Array(SPARK_N * 3), sparkVel = new Float32Array(SPARK_N * 3), sparkLife = new Float32Array(SPARK_N);
  let sparkGeoRef = null, sparkIdx = 0;
  (function initSparks() {
    for (let i = 0; i < SPARK_N; i++) sparkPos[i * 3 + 1] = -100;
    sparkGeoRef = new THREE.BufferGeometry();
    sparkGeoRef.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const pts = new THREE.Points(sparkGeoRef, new THREE.PointsMaterial({ color: 0xffc46a, size: 0.34, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    pts.frustumCulled = false;
    gameScene.add(pts);
  })();
  function spawnSparks(x, y, z, n) {
    for (let k = 0; k < n; k++) {
      const i = sparkIdx++ % SPARK_N;
      sparkPos[i * 3] = x + (Math.random() - 0.5) * 1.6;
      sparkPos[i * 3 + 1] = y + (Math.random() - 0.5) * 0.4;
      sparkPos[i * 3 + 2] = z + (Math.random() - 0.5) * 1.0;
      sparkVel[i * 3] = (Math.random() - 0.5) * 7;
      sparkVel[i * 3 + 1] = 1 + Math.random() * 5;
      sparkVel[i * 3 + 2] = (Math.random() - 0.3) * 6;
      sparkLife[i] = 0.3 + Math.random() * 0.4;
    }
  }
  function updateSparks(dt) {
    let any = false;
    for (let i = 0; i < SPARK_N; i++) {
      if (sparkLife[i] <= 0) continue;
      any = true;
      sparkLife[i] -= dt;
      sparkPos[i * 3] += sparkVel[i * 3] * dt;
      sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
      sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * dt;
      sparkVel[i * 3 + 1] -= 16 * dt;
      if (sparkLife[i] <= 0) sparkPos[i * 3 + 1] = -100;
    }
    if (any) sparkGeoRef.attributes.position.needsUpdate = true;
  }

  const SPRAY_N = 44;
  const sprayPos = new Float32Array(SPRAY_N * 3), sprayVel = new Float32Array(SPRAY_N * 3), sprayLife = new Float32Array(SPRAY_N);
  let sprayGeoRef = null, sprayIdx = 0;
  (function initSpray() {
    for (let i = 0; i < SPRAY_N; i++) sprayPos[i * 3 + 1] = -100;
    sprayGeoRef = new THREE.BufferGeometry();
    sprayGeoRef.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
    const pts = new THREE.Points(sprayGeoRef, new THREE.PointsMaterial({ color: 0xd6e6ff, size: 0.5, transparent: true, opacity: 0.38, depthWrite: false }));
    pts.frustumCulled = false;
    gameScene.add(pts);
  })();
  function spawnSpray(n) {
    if (!playerCar) return;
    const ry = playerCar.rotation.y, cs = Math.cos(ry), sn = Math.sin(ry);
    const px = playerCar.position.x, py = playerCar.position.y, pz = playerCar.position.z;
    for (let k = 0; k < n; k++) {
      const i = sprayIdx++ % SPRAY_N;
      const lx = (Math.random() < 0.5 ? -0.95 : 0.95) + (Math.random() - 0.5) * 0.3;
      const lz = 1.5 + Math.random() * 0.3;
      sprayPos[i * 3] = px + lx * cs + lz * sn;
      sprayPos[i * 3 + 1] = py + 0.12 + Math.random() * 0.15;
      sprayPos[i * 3 + 2] = pz - lx * sn + lz * cs;
      sprayVel[i * 3] = (Math.random() - 0.5) * 1.6;
      sprayVel[i * 3 + 1] = 1.0 + Math.random() * 1.8;
      sprayVel[i * 3 + 2] = (Math.random() - 0.2) * 2.6;
      sprayLife[i] = 0.3 + Math.random() * 0.3;
    }
  }
  function updateSpray(dt) {
    let any = false;
    for (let i = 0; i < SPRAY_N; i++) {
      if (sprayLife[i] <= 0) continue;
      any = true;
      sprayLife[i] -= dt;
      sprayPos[i * 3] += sprayVel[i * 3] * dt;
      sprayPos[i * 3 + 1] += sprayVel[i * 3 + 1] * dt;
      sprayPos[i * 3 + 2] += sprayVel[i * 3 + 2] * dt;
      sprayVel[i * 3 + 1] -= 2.5 * dt;
      if (sprayLife[i] <= 0) sprayPos[i * 3 + 1] = -100;
    }
    if (any) sprayGeoRef.attributes.position.needsUpdate = true;
  }

  // ------------------------------------------------------------------ car models
  const WHEEL_DIMS = {
    sedan: { r: 0.34, t: 1.02, zf: -1.38, zr: 1.38 },
    taxi: { r: 0.34, t: 1.02, zf: -1.38, zr: 1.38 },
    sport: { r: 0.35, t: 1.08, zf: -1.42, zr: 1.42 },
    suv: { r: 0.41, t: 1.07, zf: -1.42, zr: 1.42 },
    pickup: { r: 0.41, t: 1.06, zf: -1.52, zr: 1.52 },
  };
  const CAR_GEO = {}, WHEEL_GEO = {};

  function buildCarGeos(style) {
    const body = [], black = [], glass = [], head = [], tail = [], plate = [];
    const pb = (a) => body.push(boxGeo(a[0], a[1], a[2], a[3], a[4], a[5]));
    const pk = (a) => black.push(boxGeo(a[0], a[1], a[2], a[3], a[4], a[5]));
    const ph = (a) => head.push(boxGeo(a[0], a[1], a[2], a[3], a[4], a[5]));
    const pt = (a) => tail.push(boxGeo(a[0], a[1], a[2], a[3], a[4], a[5]));
    const pp = (a) => plate.push(boxGeo(a[0], a[1], a[2], a[3], a[4], a[5]));
    const pbW = (w, l, hF, hR, y0, zc) => body.push(wedgeGeo(w, l, hF, hR, y0, zc));

    if (style === 'sedan' || style === 'taxi') {
      pb([1.86, 0.42, 4.5, 0, 0.58, 0]);
      pbW(1.74, 1.34, 0.04, 0.13, 0.79, -1.56);
      pbW(1.74, 1.28, 0.13, 0.05, 0.79, 1.61);
      glass.push(trapGeo(1.80, 2.86, 1.40, 1.42, 0.56, 0.81, 0.12));
      pb([1.46, 0.07, 1.55, 0, 1.385, 0.12]);
      for (const sx of [-0.78, 0.78]) {
        pk([0.06, 0.56, 0.12, sx, 1.09, -0.68]);
        pk([0.06, 0.56, 0.11, sx, 1.09, 0.12]);
        pk([0.06, 0.56, 0.14, sx, 1.09, 0.9]);
      }
      pk([1.88, 0.2, 0.22, 0, 0.38, -2.28]); pk([1.88, 0.2, 0.22, 0, 0.38, 2.28]);
      pk([1.0, 0.14, 0.05, 0, 0.6, -2.26]);
      pk([1.86, 0.12, 2.9, 0, 0.33, 0]);
      for (const sx of [-0.96, 0.96]) for (const z of [-1.38, 1.38]) pk([0.1, 0.09, 0.92, sx, 0.72, z]);
      pb([0.2, 0.09, 0.13, 0.99, 0.98, -0.72]); pb([0.2, 0.09, 0.13, -0.99, 0.98, -0.72]);
      pk([0.09, 0.06, 0.09, 0.93, 0.95, -0.72]); pk([0.09, 0.06, 0.09, -0.93, 0.95, -0.72]);
      for (const sx of [-0.925, 0.925]) { pk([0.025, 0.03, 0.18, sx, 0.72, -0.15]); pk([0.025, 0.03, 0.18, sx, 0.72, 0.55]); }
      pk([0.14, 0.07, 0.14, 0.45, 0.3, 2.34]); pk([0.14, 0.07, 0.14, -0.45, 0.3, 2.34]);
      pk([0.015, 0.26, 0.015, 0, 1.54, 0.98]);
      ph([0.4, 0.13, 0.08, 0.6, 0.66, -2.25]); ph([0.4, 0.13, 0.08, -0.6, 0.66, -2.25]);
      pt([0.44, 0.11, 0.06, 0.6, 0.72, 2.25]); pt([0.44, 0.11, 0.06, -0.6, 0.72, 2.25]);
      pp([0.5, 0.12, 0.03, 0, 0.42, -2.395]); pp([0.5, 0.12, 0.03, 0, 0.48, 2.395]);
      if (style === 'taxi') { ph([0.54, 0.14, 0.22, 0, 1.5, 0.15]); pk([1.87, 0.1, 4.4, 0, 0.5, 0]); }
    } else if (style === 'sport') {
      pb([1.96, 0.38, 4.6, 0, 0.5, 0]);
      pbW(1.84, 1.5, 0.03, 0.11, 0.69, -1.55);
      pbW(1.84, 1.1, 0.1, 0.04, 0.69, 1.72);
      glass.push(trapGeo(1.88, 2.6, 1.34, 1.28, 0.52, 0.72, 0.15));
      pb([1.36, 0.06, 1.3, 0, 1.265, 0.15]);
      for (const sx of [-0.74, 0.74]) {
        pk([0.06, 0.52, 0.11, sx, 0.99, -0.66]);
        pk([0.06, 0.52, 0.1, sx, 0.99, 0.14]);
        pk([0.06, 0.52, 0.13, sx, 0.99, 0.86]);
      }
      pk([1.84, 0.05, 0.34, 0, 1.06, 2.22]);
      pk([0.07, 0.34, 0.12, 0.62, 0.86, 2.22]); pk([0.07, 0.34, 0.12, -0.62, 0.86, 2.22]);
      pk([0.04, 0.18, 0.4, 0.92, 1.06, 2.22]); pk([0.04, 0.18, 0.4, -0.92, 1.06, 2.22]);
      pk([1.98, 0.07, 0.3, 0, 0.29, -2.34]);
      pk([1.8, 0.12, 0.2, 0, 0.28, 2.35]);
      pk([1.97, 0.1, 2.8, 0, 0.3, 0]);
      pk([0.36, 0.03, 0.5, 0.4, 0.8, -1.5]); pk([0.36, 0.03, 0.5, -0.4, 0.8, -1.5]);
      for (const sx of [-1.0, 1.0]) for (const z of [-1.42, 1.42]) pk([0.1, 0.09, 0.95, sx, 0.74, z]);
      pb([0.2, 0.08, 0.13, 1.05, 0.88, -0.78]); pb([0.2, 0.08, 0.13, -1.05, 0.88, -0.78]);
      for (const sx of [-0.985, 0.985]) pk([0.025, 0.03, 0.16, sx, 0.62, -0.1]);
      pk([0.15, 0.07, 0.15, 0.42, 0.28, 2.38]); pk([0.15, 0.07, 0.15, -0.42, 0.28, 2.38]);
      ph([0.44, 0.09, 0.07, 0.66, 0.6, -2.3]); ph([0.44, 0.09, 0.07, -0.66, 0.6, -2.3]);
      pt([0.5, 0.08, 0.06, 0.62, 0.64, 2.3]); pt([0.5, 0.08, 0.06, -0.62, 0.64, 2.3]);
      pt([1.2, 0.04, 0.05, 0, 0.64, 2.305]);
      pp([0.46, 0.1, 0.03, 0, 0.36, -2.495]); pp([0.46, 0.1, 0.03, 0, 0.42, 2.455]);
    } else if (style === 'suv') {
      pb([1.96, 0.56, 4.6, 0, 0.74, 0]);
      pbW(1.86, 1.05, 0.05, 0.1, 1.02, -1.78);
      glass.push(trapGeo(1.9, 3.3, 1.62, 2.4, 0.66, 1.06, 0.35));
      pb([1.68, 0.08, 2.5, 0, 1.76, 0.35]);
      for (const sx of [-0.86, 0.86]) {
        pk([0.07, 0.62, 0.12, sx, 1.4, -0.92]);
        pk([0.07, 0.62, 0.11, sx, 1.4, 0.1]);
        pk([0.07, 0.62, 0.12, sx, 1.4, 1.12]);
      }
      pk([0.05, 0.05, 2.0, 0.72, 1.83, 0.35]); pk([0.05, 0.05, 2.0, -0.72, 1.83, 0.35]);
      pk([2.0, 0.2, 4.66, 0, 0.48, 0]);
      pk([2.0, 0.24, 0.24, 0, 0.56, -2.32]); pk([2.0, 0.24, 0.26, 0, 0.56, 2.32]);
      pp([1.0, 0.1, 0.06, 0, 0.36, -2.4]); pp([1.0, 0.1, 0.06, 0, 0.36, 2.4]);
      for (const sx of [-0.99, 0.99]) for (const z of [-1.42, 1.42]) pk([0.1, 0.12, 1.0, sx, 0.86, z]);
      pb([0.2, 0.11, 0.14, 1.04, 1.2, -1.0]); pb([0.2, 0.11, 0.14, -1.04, 1.2, -1.0]);
      for (const sx of [-0.985, 0.985]) { pk([0.025, 0.035, 0.2, sx, 0.92, -0.2]); pk([0.025, 0.035, 0.2, sx, 0.92, 0.6]); }
      ph([0.4, 0.16, 0.07, 0.64, 0.86, -2.3]); ph([0.4, 0.16, 0.07, -0.64, 0.86, -2.3]);
      pt([0.34, 0.26, 0.06, 0.78, 0.98, 2.3]); pt([0.34, 0.26, 0.06, -0.78, 0.98, 2.3]);
      pp([0.5, 0.12, 0.03, 0, 0.6, -2.42]); pp([0.5, 0.12, 0.03, 0, 0.62, 2.43]);
    } else if (style === 'pickup') {
      pb([1.94, 0.5, 4.9, 0, 0.72, 0]);
      pbW(1.84, 1.2, 0.05, 0.1, 0.97, -1.8);
      glass.push(trapGeo(1.88, 2.0, 1.56, 1.5, 0.62, 1.01, -0.42));
      pb([1.62, 0.08, 1.6, 0, 1.66, -0.42]);
      for (const sx of [-0.8, 0.8]) {
        pk([0.07, 0.58, 0.11, sx, 1.32, -1.14]);
        pk([0.07, 0.58, 0.1, sx, 1.32, -0.42]);
        pk([0.07, 0.58, 0.11, sx, 1.32, 0.3]);
      }
      pb([0.09, 0.36, 2.0, 0.925, 1.0, 1.42]); pb([0.09, 0.36, 2.0, -0.925, 1.0, 1.42]);
      pb([1.84, 0.36, 0.09, 0, 1.0, 2.43]);
      pk([1.78, 0.05, 1.96, 0, 0.86, 1.42]);
      pk([2.0, 0.22, 0.24, 0, 0.52, -2.42]); pk([1.98, 0.2, 0.26, 0, 0.5, 2.42]);
      for (const sx of [-0.98, 0.98]) for (const z of [-1.52, 1.52]) pk([0.1, 0.12, 1.0, sx, 0.8, z]);
      pb([0.2, 0.11, 0.14, 1.04, 1.18, -1.1]); pb([0.2, 0.11, 0.14, -1.04, 1.18, -1.1]);
      for (const sx of [-0.975, 0.975]) { pk([0.025, 0.035, 0.2, sx, 0.92, -0.55]); pk([0.025, 0.035, 0.2, sx, 0.92, 0.25]); }
      pk([0.15, 0.07, 0.15, 0.5, 0.4, 2.6]);
      ph([0.42, 0.16, 0.07, 0.62, 0.86, -2.42]); ph([0.42, 0.16, 0.07, -0.62, 0.86, -2.42]);
      pt([0.24, 0.3, 0.06, 0.8, 0.98, 2.47]); pt([0.24, 0.3, 0.06, -0.8, 0.98, 2.47]);
      pp([0.5, 0.12, 0.03, 0, 0.56, -2.55]); pp([0.5, 0.12, 0.03, 0, 0.72, 2.565]);
    } else {
      pb([1.86, 0.42, 4.5, 0, 0.58, 0]);
      pbW(1.74, 1.34, 0.04, 0.13, 0.79, -1.56);
      pbW(1.74, 1.28, 0.13, 0.05, 0.79, 1.61);
      glass.push(trapGeo(1.80, 2.86, 1.40, 1.42, 0.56, 0.81, 0.12));
      pb([1.46, 0.07, 1.55, 0, 1.385, 0.12]);
      ph([0.4, 0.13, 0.08, 0.6, 0.66, -2.25]); ph([0.4, 0.13, 0.08, -0.6, 0.66, -2.25]);
      pt([0.44, 0.11, 0.06, 0.6, 0.72, 2.25]); pt([0.44, 0.11, 0.06, -0.6, 0.72, 2.25]);
      pp([0.5, 0.12, 0.03, 0, 0.42, -2.395]); pp([0.5, 0.12, 0.03, 0, 0.48, 2.395]);
    }
    return {
      body: mergeGeos(body), black: mergeGeos(black), glass: mergeGeos(glass),
      head: mergeGeos(head), tail: mergeGeos(tail), plate: mergeGeos(plate),
    };
  }
  function buildWheelGeo(r) {
    const parts = [];
    const tire = new THREE.CylinderGeometry(r, r, 0.26, 20); tire.rotateZ(Math.PI / 2); parts.push({ g: tire, color: 0x14161a });
    const rim = new THREE.CylinderGeometry(r * 0.64, r * 0.64, 0.275, 16); rim.rotateZ(Math.PI / 2); parts.push({ g: rim, color: 0xaeb7c2 });
    const disc = new THREE.CylinderGeometry(r * 0.42, r * 0.42, 0.285, 12); disc.rotateZ(Math.PI / 2); parts.push({ g: disc, color: 0x4c525a });
    for (let k = 0; k < 5; k++) {
      for (const off of [0, Math.PI / 5]) {
        const sp = new THREE.BoxGeometry(0.292, r * 1.12, 0.05);
        sp.rotateX(k * Math.PI * 2 / 5 + off);
        parts.push({ g: sp, color: 0xd7dde5 });
      }
    }
    const hub = new THREE.CylinderGeometry(r * 0.17, r * 0.17, 0.3, 10); hub.rotateZ(Math.PI / 2); parts.push({ g: hub, color: 0x8f98a3 });
    return mergeColored(parts);
  }
  function getCarGeo(style) {
    if (!CAR_GEO[style]) CAR_GEO[style] = buildCarGeos(style);
    return CAR_GEO[style];
  }
  function getWheelGeo(style) {
    if (!WHEEL_GEO[style]) WHEEL_GEO[style] = buildWheelGeo(WHEEL_DIMS[style].r);
    return WHEEL_GEO[style];
  }
  function createCar(spec, isPlayer) {
    const root = new THREE.Group(), chassis = new THREE.Group();
    root.add(chassis);
    const geos = getCarGeo(spec.style), dims = WHEEL_DIMS[spec.style];
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(spec.color).convertSRGBToLinear(), metalness: 0.62, roughness: 0.3,
      clearcoat: 1.0, clearcoatRoughness: 0.07, envMap: envTex, envMapIntensity: 1.25,
    });
    const bodyMesh = new THREE.Mesh(geos.body, bodyMat); bodyMesh.castShadow = true; chassis.add(bodyMesh);
    chassis.add(new THREE.Mesh(geos.black, MAT.carBlack));
    chassis.add(new THREE.Mesh(geos.glass, MAT.carGlass));
    chassis.add(new THREE.Mesh(geos.plate, MAT.plate));
    const headMat = MAT.carHead.clone(), tailMat = MAT.carTail.clone();
    chassis.add(new THREE.Mesh(geos.head, headMat));
    chassis.add(new THREE.Mesh(geos.tail, tailMat));
    const wgeo = getWheelGeo(spec.style), wheels = [];
    for (const sx of [-1, 1]) for (const z of [dims.zf, dims.zr]) {
      const g = new THREE.Group();
      g.position.set(sx * dims.t, dims.r, z);
      const m = new THREE.Mesh(wgeo, MAT.wheel);
      m.castShadow = true;
      g.add(m); root.add(g);
      wheels.push({ g: g, m: m, front: z < 0 });
    }
    let hl = null, tailGlow = null;
    if (isPlayer) {
      hl = [];
      for (const sx of [-1, 1]) {
        const sl = new THREE.SpotLight(0xfff1d0, 0, 95, 0.5, 0.55, 1.1);
        sl.position.set(sx * 0.6, 0.75, -2.1);
        sl.target.position.set(sx * 0.9, 0.2, -30);
        root.add(sl); root.add(sl.target);
        hl.push(sl);
      }
      const sm = new THREE.SpriteMaterial({ map: glowTex, color: 0xff3030, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      tailGlow = new THREE.Sprite(sm);
      tailGlow.position.set(0, 0.65, 2.45); tailGlow.scale.set(2.2, 0.9, 1);
      root.add(tailGlow);
    }
    const cm = { headMat: headMat, tailMat: tailMat };
    CAR_MATS.push(cm);
    root.userData = { wheels: wheels, headMat: headMat, tailMat: tailMat, bodyMat: bodyMat, chassis: chassis, style: spec.style, isPlayer: isPlayer, tailGlow: tailGlow, hl: hl, cm: cm };
    return root;
  }

  // ------------------------------------------------------------------ showroom
  function buildShowroom() {
    showScene.background = new THREE.Color(0x05070d);
    showScene.environment = envTex;
    showScene.add(new THREE.HemisphereLight(0xbfd4ff, 0x141a26, 0.8));
    showKey = new THREE.SpotLight(0xfff6e8, 2.4, 0, 0.66, 0.6, 0);
    showKey.position.set(5.5, 8.5, 6.5);
    showKey.target.position.set(0, 0.7, 0);
    showKey.castShadow = true;
    showKey.shadow.mapSize.set(1024, 1024);
    showKey.shadow.camera.near = 1; showKey.shadow.camera.far = 60;
    showKey.shadow.bias = -0.001;
    showScene.add(showKey); showScene.add(showKey.target);
    const rim1 = new THREE.PointLight(0x3ee6ff, 1.3, 0, 0); rim1.position.set(-6, 3.2, -5); showScene.add(rim1);
    const rim2 = new THREE.PointLight(0xff7a4a, 0.9, 0, 0); rim2.position.set(5, 2.6, -5.5); showScene.add(rim2);
    const floorMat = new THREE.MeshStandardMaterial({ color: C(0x0c1424), roughness: 0.32, metalness: 0.65, envMap: envTex, envMapIntensity: 1.1 });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(34, 48), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; showScene.add(floor);
    const platMat = new THREE.MeshStandardMaterial({ color: C(0x141c2c), roughness: 0.4, metalness: 0.7, envMap: envTex, envMapIntensity: 1.0 });
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.6, 0.16, 48), platMat);
    plat.position.y = 0.08; plat.receiveShadow = true; showScene.add(plat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.58, 0.035, 8, 72), new THREE.MeshStandardMaterial({ color: 0x0a2530, emissive: 0x3ee6ff, emissiveIntensity: 1.9, roughness: 0.4 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.17; showScene.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.02, 8, 64), new THREE.MeshStandardMaterial({ color: 0x123a20, emissive: 0x57ffb0, emissiveIntensity: 1.2, roughness: 0.5 }));
    ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.17; showScene.add(ring2);
  }
  let showCar = null;
  function disposeShowCar() {
    if (!showCar) return;
    showScene.remove(showCar);
    const u = showCar.userData;
    try { u.bodyMat.dispose(); u.headMat.dispose(); u.tailMat.dispose(); } catch (e) { /* ignore */ }
    const i = CAR_MATS.indexOf(u.cm); if (i >= 0) CAR_MATS.splice(i, 1);
    showCar = null;
  }
  function refreshShowCar() {
    disposeShowCar();
    const car = CARS.find((c) => c.id === save.car) || CARS[0];
    showCar = createCar({ style: car.style, color: car.color }, false);
    showCar.position.y = 0.16;
    showCar.rotation.y = -2.25;
    showScene.add(showCar);
  }

  // ------------------------------------------------------------------ audio
  const AudioSys = {
    ctx: null, master: null, eng: null, wind: null, rain: null, buf: null,
    init: function () {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(function () {}); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = save.muted ? 0 : save.volume;
        this.master.connect(this.ctx.destination);
        const sr = this.ctx.sampleRate, b = this.ctx.createBuffer(1, sr, sr), d = b.getChannelData(0);
        for (let i = 0; i < sr; i++) d[i] = Math.random() * 2 - 1;
        this.buf = b;
        const o1 = this.ctx.createOscillator(); o1.type = 'sawtooth';
        const o2 = this.ctx.createOscillator(); o2.type = 'square';
        const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 2;
        const g = this.ctx.createGain(); g.gain.value = 0;
        o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.master);
        o1.start(); o2.start();
        this.eng = { o1: o1, o2: o2, f: f, g: g };
        this.wind = this.mkNoise('bandpass', 520, 0.6);
        this.rain = this.mkNoise('lowpass', 2600, 0.4);
      } catch (e) { this.ctx = null; }
    },
    mkNoise: function (type, freq, q) {
      const s = this.ctx.createBufferSource(); s.buffer = this.buf; s.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = this.ctx.createGain(); g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(this.master); s.start();
      return { g: g, f: f };
    },
    setVolume: function () {
      if (!this.ctx) return;
      this.master.gain.setTargetAtTime(save.muted ? 0 : save.volume, this.ctx.currentTime, 0.05);
    },
    tick: function () {
      if (!this.ctx) return;
      const tm = this.ctx.currentTime, playing = state.mode === 'playing', wx = state.wx;
      this.master.gain.setTargetAtTime(save.muted ? 0 : save.volume, tm, 0.05);
      const maxV = state.maxV || 50, ratio = playing ? clamp(state.speed / maxV, 0, 1) : 0;
      const gas = playing && input.gas ? 1 : 0;
      const f = 46 + 140 * ratio + (gas ? 14 : 0);
      this.eng.o1.frequency.setTargetAtTime(f, tm, 0.04);
      this.eng.o2.frequency.setTargetAtTime(f * 0.5, tm, 0.04);
      this.eng.f.frequency.setTargetAtTime(280 + 1400 * ratio + gas * 300, tm, 0.05);
      this.eng.g.gain.setTargetAtTime(playing ? 0.05 + 0.05 * gas + 0.03 * ratio : 0, tm, 0.08);
      this.wind.g.gain.setTargetAtTime(playing ? ratio * ratio * 0.15 : 0, tm, 0.1);
      this.wind.f.frequency.setTargetAtTime(420 + 700 * ratio, tm, 0.1);
      this.rain.g.gain.setTargetAtTime(playing && wx ? wx.rain * 0.12 : 0, tm, 0.2);
    },
    blip: function (freq, dur, type, vol, slide) {
      if (!this.ctx) return;
      try {
        const tm = this.ctx.currentTime;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type || 'sine';
        o.frequency.setValueAtTime(freq, tm);
        if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), tm + dur);
        g.gain.setValueAtTime(0.0001, tm);
        g.gain.exponentialRampToValueAtTime(vol || 0.15, tm + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, tm + dur);
        o.connect(g); g.connect(this.master);
        o.start(tm); o.stop(tm + dur + 0.02);
      } catch (e) { /* ignore */ }
    },
    coin: function () { const self = this; this.blip(880, 0.09, 'triangle', 0.16); setTimeout(function () { self.blip(1320, 0.12, 'triangle', 0.13); }, 70); },
    whoosh: function () { this.blip(180, 0.25, 'sawtooth', 0.08, 300); },
    crash: function () {
      if (!this.ctx) return;
      try {
        const tm = this.ctx.currentTime;
        const s = this.ctx.createBufferSource(); s.buffer = this.buf;
        const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.5, tm); g.gain.exponentialRampToValueAtTime(0.001, tm + 0.4);
        s.connect(f); f.connect(g); g.connect(this.master);
        s.start(tm); s.stop(tm + 0.42);
      } catch (e) { /* ignore */ }
    },
    thunder: function () {
      if (!this.ctx) return;
      try {
        const tm = this.ctx.currentTime;
        const s = this.ctx.createBufferSource(); s.buffer = this.buf; s.loop = true;
        const f = this.ctx.createBiquadFilter(); f.type = 'lowpass';
        f.frequency.setValueAtTime(200, tm); f.frequency.exponentialRampToValueAtTime(60, tm + 1.6);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, tm); g.gain.exponentialRampToValueAtTime(0.42, tm + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, tm + 1.8);
        s.connect(f); f.connect(g); g.connect(this.master);
        s.start(tm); s.stop(tm + 1.9);
      } catch (e) { /* ignore */ }
    },
  };

  // ------------------------------------------------------------------ state
  const input = { left: false, right: false, gas: false, brake: false };
  const state = {
    mode: 'menu', levelIdx: 0, level: null, spec: null, diff: null, wx: null, wxId: '',
    x: -1.75, z: 0, speed: 0, yaw: 0, steer: 0, health: 3, maxHealth: 3, score: 0, coins: 0,
    dist: 0, goal: 0, time: 0, invuln: 0, shake: 0, topSpeed: 0, maxV: 50,
  };
  let playerCar = null;
  let selLevel = clamp(save.selLevel || 0, 0, Math.max(0, Math.min((save.unlocked || 1) - 1, LEVELS.length - 1)));
  let lastTs = 0, camSnap = true, hudAcc = 0, camBaseFov = 56, lastEnd = { win: false, reasonKey: 'reasonEnd' };
  let lightning = 0, lightningTimer = 5;
  const lookSmoothed = new THREE.Vector3();

  function applyWeather(wx) {
    gameScene.fog.color.setHex(wx.fog);
    gameScene.fog.near = wx.fogN; gameScene.fog.far = wx.fogF;
    skyMat.uniforms.topColor.value.setHex(wx.top);
    skyMat.uniforms.horizonColor.value.setHex(wx.hor);
    skyMat.uniforms.bottomColor.value.setHex(wx.bot);
    skyMat.uniforms.flash.value = 0;
    sun.color.setHex(wx.sun); sun.intensity = wx.sunI * 0.9;
    hemi.color.setHex(wx.hemiS); hemi.groundColor.setHex(wx.hemiG); hemi.intensity = wx.hemiI * 0.9;
    hemiBase = wx.hemiI * 0.9;
    renderer.toneMappingExposure = wx.exp; expoBase = wx.exp;
    const wet = wx.wet;
    MAT.road.roughness = wet > 0.5 ? 0.16 : 0.82;
    MAT.road.metalness = wet > 0.5 ? 0.55 : 0.06;
    MAT.road.envMapIntensity = wet > 0.5 ? 1.9 : 0.45;
    MAT.road.color.setHex(wx.road).convertSRGBToLinear();
    MAT.markings.roughness = wet > 0.5 ? 0.25 : 0.62;
    MAT.markings.metalness = wet > 0.5 ? 0.3 : 0;
    MAT.markings.envMapIntensity = wet > 0.5 ? 0.9 : 0.15;
    MAT.ground.color.setHex(wx.ground).convertSRGBToLinear();
    MAT.ground.roughness = wet > 0.5 ? 0.55 : 0.96;
    MAT.rail.roughness = wet > 0.5 ? 0.2 : 0.34;
    MAT.lampHead.emissiveIntensity = wx.lamps * 2.6;
    MAT.glow.opacity = Math.min(0.85, wx.lamps * 0.5);
    for (const m of MATS.building) m.emissiveIntensity = wx.night ? 1.2 : (wx.lamps > 0.4 ? 0.45 : 0.06);
    for (const m of MATS.billboard) m.emissiveIntensity = wx.night ? 1.0 : 0.3;
    stars.visible = wx.stars > 0.01; stars.material.opacity = wx.stars * 0.9;
    rainMatRef.opacity = wx.rain > 0 ? 0.45 : 0;
    rainGroup.visible = wx.rain > 0;
    for (const m of CAR_MATS) {
      m.headMat.emissiveIntensity = wx.night ? 2.4 : 0.9;
      m.tailMat.emissiveIntensity = wx.night ? 1.6 : 0.9;
    }
    lightning = 0; lightningTimer = 4 + Math.random() * 5;
    if (playerCar && playerCar.userData.hl) {
      for (const l of playerCar.userData.hl) { l.intensity = wx.headlights * 1.9; l.visible = wx.headlights > 0.05; }
    }
  }

  function applyLightning(dt) {
    const wx = state.wx;
    if (!wx) return;
    if (wx.rain > 0.5) {
      if (lightning > 0) lightning = Math.max(0, lightning - dt * 3.2);
      else { lightningTimer -= dt; if (lightningTimer <= 0) { lightning = 1; lightningTimer = 5 + Math.random() * 9; AudioSys.thunder(); } }
    } else { lightning = 0; }
    const fl = lightning > 0 ? Math.pow(lightning, 2) * (0.55 + 0.45 * Math.sin(lightning * 42)) : 0;
    const f = Math.max(0, fl);
    hemi.intensity = hemiBase * (1 + f * 2.4);
    renderer.toneMappingExposure = expoBase + f * 0.55;
    skyMat.uniforms.flash.value = f * 0.6;
  }

  // ------------------------------------------------------------------ UI helpers
  let toastTimer = 0;
  function showToast(text, cls, dur) {
    const el = $('toast'); if (!el) return;
    el.textContent = text; el.className = 'show ' + (cls || '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = ''; }, dur || 1000);
  }
  function updateHearts() {
    const el = $('hHearts'); if (!el) return;
    el.textContent = '❤️'.repeat(Math.max(0, state.health)) + '🖤'.repeat(Math.max(0, state.maxHealth - state.health));
  }
  function updateHud() {
    $('hSpeed').textContent = Math.round(state.speed * 3.6);
    $('hScore').textContent = state.score;
    $('hCoins').textContent = state.coins;
    $('hRemain').textContent = (Math.max(0, state.goal - state.dist) / 1000).toFixed(1);
    $('hProg').style.width = clamp(state.goal ? state.dist / state.goal * 100 : 0, 0, 100).toFixed(1) + '%';
    const tt = Math.max(0, state.time);
    $('hTime').textContent = Math.floor(tt / 60) + ':' + String(Math.floor(tt % 60)).padStart(2, '0');
  }
  function addScore(pts, text, cls) {
    state.score += pts;
    if (text) showToast(text, cls, 900);
  }
  function applyControls() {
    const c = save.controls;
    document.documentElement.style.setProperty('--bs', String(c.size));
    document.documentElement.style.setProperty('--bo', String(c.opacity));
    const el = $('controls'); if (el) el.classList.toggle('swap', !!c.swap);
  }
  function syncMute() { const b = $('muteBtn'); if (b) b.textContent = save.muted ? '🔇' : '🔊'; }

  function applyStaticTexts() {
    const set = (id, txt) => { const e = $(id); if (e) e.textContent = txt; };
    set('splashTxt', t('loading')); set('rotateTxt', t('rotate')); set('rotateSub', t('rotateSub'));
    set('lblScore', t('hudScore')); set('lblRemain', t('hudRemain')); set('lblKm', t('km')); set('lblKmh', t('kmh')); set('lblGas', t('gas'));
    set('pauseTitle', t('pauseTitle')); set('btnResume', t('btnResume')); set('btnRestartP', t('btnRestart')); set('btnSettingsP', t('setTitle')); set('btnMenuP', t('btnMenu'));
    set('setTitle', t('setTitle')); set('btnSetClose', t('btnClose'));
    set('contactTitle', t('setContact')); set('contactHint', t('contactHint')); set('btnContactClose', t('btnClose'));
    const tg = $('btnTg'); if (tg) tg.textContent = '✈️ ' + t('btnOpenTg');
    const cp = $('btnCopy'); if (cp) cp.textContent = '📋 ' + t('btnCopy');
    const fh = document.querySelector('#fatal h1'); if (fh) fh.textContent = t('fatalTitle');
    document.title = 'HmdCar — ' + t('docTitle');
    if (state.level) {
      set('hLevelName', t('lvl_' + state.levelIdx));
      set('hWx', (state.wx ? state.wx.icon : '') + ' ' + t('wx_' + state.wxId));
    }
  }

  function renderMenu() {
    const p = $('menuPanel'); if (!p) return;
    const bestTotal = Object.keys(save.best).reduce((a, k) => a + (save.best[k] || 0), 0);
    const carsHtml = CARS.map((c) => '<button class="chip ' + (save.car === c.id ? 'sel' : '') + '" data-car="' + c.id + '"><span class="dot" style="background:' + c.colorCss + '"></span>' + esc(t('car_' + c.id + '_n')) + '<small>' + c.top + ' ' + esc(t('kmh')) + ' • ' + esc(t('car_' + c.id + '_d')) + '</small></button>').join('');
    const wxHtml = Object.keys(WEATHERS).map((id) => '<button class="chip ' + (save.weather === id ? 'sel' : '') + '" data-wx="' + id + '">' + WEATHERS[id].icon + ' ' + esc(t('wx_' + id)) + '</button>').join('');
    const diffHtml = Object.keys(DIFFS).map((id) => '<button class="chip ' + (save.diff === id ? 'sel' : '') + '" data-diff="' + id + '">' + esc(t(DIFFS[id].nameKey)) + '</button>').join('');
    const lvlHtml = LEVELS.map((l, i) => {
      const locked = i > (save.unlocked || 1) - 1;
      return '<button class="lvl ' + (selLevel === i ? 'sel' : '') + '" data-lvl="' + i + '" ' + (locked ? 'disabled' : '') + '><b>' + (locked ? '🔒' : (i + 1)) + '</b>' + esc(t('lvl_' + i)) + '<br>' + l.km + ' ' + esc(t('km')) + (save.best[i] ? '<br>★ ' + save.best[i] : '') + '</button>';
    }).join('');
    p.innerHTML =
      '<div class="brand"><img src="hmd-icon.png" class="logo" alt=""><h1>Hmd<span>Car</span></h1></div>' +
      '<p class="sub">' + esc(t('appTagline')) + '</p>' +
      '<div class="menu-stats"><span>🪙 <b>' + (save.coins || 0) + '</b></span><span>' + esc(t('mBest')) + ' <b>' + bestTotal + '</b></span></div>' +
      '<h2>' + esc(t('hCar')) + '</h2><div class="chips">' + carsHtml + '</div>' +
      '<h2>' + esc(t('hWeather')) + '</h2><div class="chips">' + wxHtml + '</div>' +
      '<h2>' + esc(t('hDiff')) + '</h2><div class="chips">' + diffHtml + '</div>' +
      '<h2>' + esc(t('hLevel')) + '</h2><div class="lvls">' + lvlHtml + '</div>' +
      '<button class="bigbtn" id="btnStart">' + esc(t('btnStart')) + '</button>' +
      '<button class="bigbtn alt small" id="btnMenuSettings">⚙️ ' + esc(t('setTitle')) + '</button>' +
      '<div class="tips">' + esc(t('tipMobile')) + '<br>' + esc(t('tipPC')) + '</div>';
    p.querySelectorAll('[data-car]').forEach((b) => {
      b.onclick = () => { save.car = b.dataset.car; saveAll(); renderMenu(); refreshShowCar(); AudioSys.init(); AudioSys.blip(560, 0.06, 'triangle', 0.08); };
    });
    p.querySelectorAll('[data-wx]').forEach((b) => {
      b.onclick = () => { save.weather = b.dataset.wx; saveAll(); renderMenu(); AudioSys.init(); AudioSys.blip(620, 0.06, 'triangle', 0.08); };
    });
    p.querySelectorAll('[data-diff]').forEach((b) => {
      b.onclick = () => { save.diff = b.dataset.diff; saveAll(); renderMenu(); AudioSys.init(); AudioSys.blip(680, 0.06, 'triangle', 0.08); };
    });
    p.querySelectorAll('[data-lvl]').forEach((b) => {
      b.onclick = () => { selLevel = +b.dataset.lvl; save.selLevel = selLevel; saveAll(); renderMenu(); AudioSys.init(); AudioSys.blip(700, 0.06, 'triangle', 0.08); };
    });
    const bs = $('btnStart'); if (bs) bs.onclick = () => startLevel(selLevel);
    const bg = $('btnMenuSettings'); if (bg) bg.onclick = openSettings;
  }

  function renderOver(win, reasonKey) {
    const p = $('overPanel'); if (!p) return;
    const idx = state.levelIdx, lv = state.level;
    const timeUsed = Math.max(0, lv.time - state.time);
    const hasNext = win && idx + 1 < LEVELS.length;
    const title = win ? (idx + 1 >= LEVELS.length ? t('overAll') : t('overWin')) : t('overLose');
    const sub = win ? (idx + 1 >= LEVELS.length ? '' : t('overReach', { name: t('lvl_' + idx) })) : t(reasonKey || 'reasonEnd');
    const fmt = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    p.innerHTML =
      '<div class="result-emoji">' + (win ? '🏆' : '💥') + '</div>' +
      '<h1 style="font-size:22px">' + esc(title) + '</h1>' +
      '<p class="sub" style="margin-bottom:0">' + esc(sub) + '</p>' +
      '<div class="stats">' +
      '<div class="stat"><small>' + esc(t('stScore')) + '</small><b>' + state.score + '</b></div>' +
      '<div class="stat"><small>' + esc(t('stCoins')) + '</small><b>' + state.coins + '</b></div>' +
      '<div class="stat"><small>' + esc(t('stDist')) + '</small><b>' + (state.dist >= 1000 ? (state.dist / 1000).toFixed(1) + ' ' + esc(t('km')) : Math.round(state.dist) + ' m') + '</b></div>' +
      '<div class="stat"><small>' + esc(t('stTop')) + '</small><b>' + Math.round(state.topSpeed * 3.6) + '</b></div>' +
      '<div class="stat"><small>' + esc(t('stTime')) + '</small><b>' + fmt(timeUsed) + '</b></div>' +
      '<div class="stat"><small>' + esc(t('stBest')) + '</small><b>' + (save.best[idx] || 0) + '</b></div>' +
      '</div>' +
      (hasNext ? '<button class="bigbtn" id="btnNext">' + esc(t('btnNext', { name: t('lvl_' + (idx + 1)) })) + '</button>' : '') +
      '<div class="btnrow"><button class="bigbtn alt" id="btnAgain">' + esc(t('btnAgain')) + '</button><button class="bigbtn alt" id="btnMenu">' + esc(t('btnMenu')) + '</button></div>';
    const bn = $('btnNext'); if (bn) bn.onclick = () => startLevel(idx + 1);
    const ba = $('btnAgain'); if (ba) ba.onclick = () => startLevel(idx);
    const bm = $('btnMenu'); if (bm) bm.onclick = toMenu;
  }

  // ------------------------------------------------------------------ settings / contact
  function fallbackCopy(text, done) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      done();
    } catch (e) { /* ignore */ }
  }
  function copyContact() {
    const bt = $('btnCopy');
    const done = () => {
      if (!bt) return;
      bt.textContent = '✅ ' + t('copied');
      setTimeout(() => { if (bt) bt.textContent = '📋 ' + t('btnCopy'); }, 1400);
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText('@MIEIZ').then(done, () => fallbackCopy('@MIEIZ', done));
      else fallbackCopy('@MIEIZ', done);
    } catch (e) { fallbackCopy('@MIEIZ', done); }
  }
  function openSettings() {
    AudioSys.init();
    renderSettings();
    $('settings').classList.remove('hidden');
  }
  function renderSettings() {
    $('setTitle').textContent = t('setTitle');
    $('btnSetClose').textContent = t('btnClose');
    const b = $('setBody'); if (!b) return;
    const ct = save.controls;
    const langBtn = (l, n) => '<button class="chip ' + (lang === l ? 'sel' : '') + '" data-lang="' + l + '">' + n + '</button>';
    b.innerHTML =
      '<h2>' + esc(t('setGraphics')) + '</h2>' +
      '<div class="chips">' + ['low', 'medium', 'high'].map((q) => '<button class="chip ' + (save.quality === q ? 'sel' : '') + '" data-q="' + q + '">' + esc(t('gfx_' + (q === 'medium' ? 'med' : q))) + '</button>').join('') + '</div>' +
      '<h2>' + esc(t('setAudio')) + '</h2>' +
      '<div class="set-row"><span>' + esc(t('setVolume')) + '</span><input type="range" id="setVol" min="0" max="100" value="' + Math.round((save.volume != null ? save.volume : 0.85) * 100) + '"></div>' +
      '<div class="set-row"><span>' + esc(t('setMute')) + '</span><button class="chip ' + (save.muted ? 'sel' : '') + '" id="setMuteBtn">' + (save.muted ? '🔇' : '🔊') + ' ' + esc(t('setMute')) + '</button></div>' +
      '<h2>' + esc(t('setLang')) + '</h2>' +
      '<div class="chips">' + langBtn('ar', 'العربية') + langBtn('en', 'English') + langBtn('tr', 'Türkçe') + '</div>' +
      '<h2>' + esc(t('setControls')) + '</h2>' +
      '<div class="set-row"><span>' + esc(t('setBtnSize')) + '</span><input type="range" id="setSize" min="70" max="130" value="' + Math.round(ct.size * 100) + '"></div>' +
      '<div class="set-row"><span>' + esc(t('setBtnOpacity')) + '</span><input type="range" id="setOp" min="25" max="100" value="' + Math.round(ct.opacity * 100) + '"></div>' +
      '<div class="set-row"><span>' + esc(t('setSwap')) + '</span><button class="chip ' + (ct.swap ? 'sel' : '') + '" id="setSwapBtn">⇄</button></div>' +
      '<h2>' + esc(t('setContact')) + '</h2>' +
      '<button class="bigbtn alt small" id="btnContact">✉️ ' + esc(t('setContact')) + '</button>';
    b.querySelectorAll('[data-q]').forEach((el) => {
      el.onclick = () => { save.quality = el.dataset.q; saveAll(); applyQuality(); renderSettings(); };
    });
    const vol = $('setVol');
    if (vol) vol.oninput = () => { save.volume = vol.value / 100; AudioSys.init(); AudioSys.setVolume(); saveAll(); };
    const mb = $('setMuteBtn');
    if (mb) mb.onclick = () => { save.muted = !save.muted; saveAll(); syncMute(); AudioSys.init(); AudioSys.setVolume(); renderSettings(); };
    b.querySelectorAll('[data-lang]').forEach((el) => { el.onclick = () => setLang(el.dataset.lang); });
    const sz = $('setSize');
    if (sz) sz.oninput = () => { ct.size = sz.value / 100; applyControls(); saveAll(); };
    const op = $('setOp');
    if (op) op.oninput = () => { ct.opacity = op.value / 100; applyControls(); saveAll(); };
    const sw = $('setSwapBtn');
    if (sw) sw.onclick = () => { ct.swap = !ct.swap; applyControls(); saveAll(); renderSettings(); };
    const bc = $('btnContact');
    if (bc) bc.onclick = () => openContact();
  }
  function openContact() {
    $('contactTitle').textContent = t('contactTitle');
    $('contactHint').textContent = t('contactHint');
    $('btnTg').textContent = '✈️ ' + t('btnOpenTg');
    $('btnCopy').textContent = '📋 ' + t('btnCopy');
    $('btnContactClose').textContent = t('btnClose');
    $('contact').classList.remove('hidden');
  }
  function setLang(l) {
    if (!I18N[l]) return;
    lang = l; save.lang = l; saveAll();
    applyLang(); applyStaticTexts(); onResize();
    renderMenu();
    if (!$('settings').classList.contains('hidden')) renderSettings();
    if (state.mode === 'over') renderOver(lastEnd.win, lastEnd.reasonKey);
    updateHearts();
  }

  // ------------------------------------------------------------------ quality
  function refreshMatShadows() {
    const upd = (o) => {
      if (!o.material) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) m.needsUpdate = true;
    };
    gameScene.traverse(upd);
    showScene.traverse(upd);
    for (const k in MAT) if (MAT[k] && MAT[k].needsUpdate !== undefined) MAT[k].needsUpdate = true;
  }
  function applyPixelRatio() {
    const dpr = Math.min(window.devicePixelRatio || 1, gfx.pr) * resScale;
    renderer.setPixelRatio(Math.max(0.5, dpr));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }
  function applyQuality() {
    gfx = QUALITY[save.quality] || QUALITY.medium;
    renderer.shadowMap.enabled = gfx.shadows;
    sun.castShadow = gfx.shadows;
    if (sun.shadow.mapSize.x !== gfx.shadowSize) {
      sun.shadow.mapSize.set(gfx.shadowSize, gfx.shadowSize);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    if (showKey) showKey.castShadow = gfx.shadows;
    if (rainGeoRef) rainGeoRef.setDrawRange(0, Math.floor(RAIN_N * gfx.rain) * 2);
    refreshMatShadows();
    applyPixelRatio();
  }

  // ------------------------------------------------------------------ resize
  function onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    applyPixelRatio();
    const land = w > h;
    gameCam.aspect = w / h;
    camBaseFov = land ? 50 : 58;
    gameCam.fov = camBaseFov;
    gameCam.updateProjectionMatrix();
    showCam.clearViewOffset();
    showCam.aspect = w / h;
    showCam.fov = land ? 40 : 50;
    if (land) {
      showCam.position.set(4.6, 2.3, 6.6); showCam.lookAt(0, 0.55, 0);
      const side = lang === 'ar' ? 1 : -1;
      showCam.setViewOffset(w, h, side * w * 0.19, 0, w, h);
    } else {
      showCam.position.set(7.0, 3.4, 10.2); showCam.lookAt(0, -2.3, 0);
    }
    showCam.updateProjectionMatrix();
    if (!land && state.mode === 'playing') pauseGame();
  }

  // ------------------------------------------------------------------ flow
  function disposePlayerCar() {
    if (!playerCar) return;
    gameScene.remove(playerCar);
    const u = playerCar.userData;
    try { u.bodyMat.dispose(); u.headMat.dispose(); u.tailMat.dispose(); } catch (e) { /* ignore */ }
    if (u.tailGlow) { try { u.tailGlow.material.dispose(); } catch (e) { /* ignore */ } }
    const i = CAR_MATS.indexOf(u.cm); if (i >= 0) CAR_MATS.splice(i, 1);
    playerCar = null;
  }
  function startLevel(idx) {
    idx = clamp(idx, 0, Math.max(0, Math.min((save.unlocked || 1) - 1, LEVELS.length - 1)));
    const lv = LEVELS[idx];
    AudioSys.init();
    setRoadCfg(lv);
    currentSeed = lv.seed; currentScenery = lv.scenery;
    const car = CARS.find((c) => c.id === save.car) || CARS[0];
    const diff = DIFFS[save.diff] || DIFFS.normal;
    const wx = WEATHERS[save.weather] || WEATHERS.clear;
    state.levelIdx = idx; state.level = lv; state.spec = car; state.diff = diff; state.wx = wx; state.wxId = save.weather;
    state.x = -1.75; state.z = 0; state.speed = 0; state.yaw = 0; state.steer = 0;
    state.maxHealth = 3; state.health = 3; state.score = 0; state.coins = 0; state.dist = 0;
    state.goal = lv.km * 1000; state.time = lv.time * diff.timeMul; state.invuln = 0; state.shake = 0; state.topSpeed = 0;
    state.maxV = car.top / 3.6;
    input.left = input.right = input.gas = input.brake = false;
    document.querySelectorAll('.tb.on').forEach((b) => b.classList.remove('on'));
    disposePlayerCar();
    playerCar = createCar({ style: car.style, color: car.color }, true);
    gameScene.add(playerCar);
    placeAt(playerCar, state.x, state.z);
    playerCar.rotation.y = roadYaw(state.z);
    maxChunkIdx = N_CHUNKS - 1;
    chunks.forEach((ch, i) => rebuildChunk(ch, i));
    if (gate) gameScene.remove(gate);
    gate = makeGate();
    placeAt(gate, 0, -state.goal);
    gate.rotation.y = roadYaw(-state.goal);
    gameScene.add(gate);
    for (const u of trafficPool) { u.active = false; u.m.visible = false; }
    for (const c of coinPool) { c.active = false; c.m.visible = false; }
    for (let i = 0; i < SPARK_N; i++) { sparkLife[i] = 0; sparkPos[i * 3 + 1] = -100; }
    for (let i = 0; i < SPRAY_N; i++) { sprayLife[i] = 0; sprayPos[i * 3 + 1] = -100; }
    sparkGeoRef.attributes.position.needsUpdate = true;
    sprayGeoRef.attributes.position.needsUpdate = true;
    coinCursor = 110; coinN = 0; spawnTimer = 0.6;
    applyWeather(wx);
    gameCam.fov = camBaseFov;
    camSnap = true;
    $('menu').classList.add('hidden');
    $('over').classList.add('hidden');
    $('pause').classList.add('hidden');
    $('settings').classList.add('hidden');
    $('contact').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('controls').classList.remove('hidden');
    $('hLevelName').textContent = t('lvl_' + idx);
    $('hWx').textContent = wx.icon + ' ' + t('wx_' + save.weather);
    updateHearts();
    updateHud();
    state.mode = 'playing';
    lastTs = 0; hudAcc = 0;
    showToast(t('toastGo'), 'good', 900);
  }
  function pauseGame() {
    if (state.mode !== 'playing') return;
    state.mode = 'paused';
    input.left = input.right = input.gas = input.brake = false;
    document.querySelectorAll('.tb.on').forEach((b) => b.classList.remove('on'));
    $('controls').classList.add('hidden');
    $('pause').classList.remove('hidden');
  }
  function resumeGame() {
    if (state.mode !== 'paused') return;
    $('pause').classList.add('hidden');
    $('settings').classList.add('hidden');
    $('contact').classList.add('hidden');
    $('controls').classList.remove('hidden');
    lastTs = 0;
    state.mode = 'playing';
  }
  function toMenu() {
    state.mode = 'menu';
    $('over').classList.add('hidden'); $('pause').classList.add('hidden');
    $('settings').classList.add('hidden'); $('contact').classList.add('hidden');
    $('hud').classList.add('hidden'); $('controls').classList.add('hidden');
    $('menu').classList.remove('hidden');
    input.left = input.right = input.gas = input.brake = false;
    renderMenu(); refreshShowCar();
  }
  function endGame(win, reasonKey) {
    if (state.mode !== 'playing') return;
    state.mode = 'over';
    const idx = state.levelIdx;
    if (win) {
      state.score += 500 + Math.round(Math.max(0, state.time) * 10);
      save.coins = (save.coins || 0) + state.coins;
      save.unlocked = Math.max(save.unlocked || 1, Math.min(LEVELS.length, idx + 2));
      const b = save.best[idx] || 0;
      if (state.score > b) save.best[idx] = state.score;
    } else {
      save.coins = (save.coins || 0) + Math.floor(state.coins * 0.5);
    }
    saveAll();
    lastEnd = { win: win, reasonKey: reasonKey };
    renderOver(win, reasonKey);
    $('hud').classList.add('hidden'); $('controls').classList.add('hidden');
    $('over').classList.remove('hidden');
  }

  // ------------------------------------------------------------------ crash
  function crash() {
    const st = state;
    if (st.invuln > 0 || st.mode !== 'playing') return;
    st.health--; st.invuln = 2.0; st.speed *= 0.3; st.shake = 0.8;
    AudioSys.crash();
    if (playerCar) spawnSparks(playerCar.position.x, playerCar.position.y + 0.5, playerCar.position.z - 1.4, 30);
    updateHearts();
    showToast(t('toastCrash'), 'bad', 700);
    if (st.health <= 0) endGame(false, 'reasonCrash');
  }

  // ------------------------------------------------------------------ update: player
  function updatePlayer(dt) {
    const st = state, wx = st.wx, spec = st.spec;
    if (st.invuln > 0) st.invuln -= dt;
    if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 2.6);
    const maxV = st.maxV;
    const ratio = clamp(st.speed / maxV, 0, 1);
    if (input.gas) st.speed += spec.accel * 1.28 * (1 - Math.pow(ratio, 1.9)) * dt;
    if (st.speed > maxV) st.speed -= (st.speed - maxV) * 1.5 * dt;
    if (input.brake) st.speed -= spec.brake * dt;
    if (!input.gas) st.speed -= (st.speed * 0.28 + 1.2) * dt;
    if (roadCfg.hAmp) st.speed -= (-roadDYDZ(st.z)) * 7 * dt;
    if (st.speed < 0) st.speed = 0;
    // walls
    if (st.x > WALL_X) { st.x = WALL_X; if (st.speed > 12) { st.speed -= 26 * dt; st.shake = Math.max(st.shake, 0.12); } st.yaw *= 0.5; }
    if (st.x < -WALL_X) { st.x = -WALL_X; if (st.speed > 12) { st.speed -= 26 * dt; st.shake = Math.max(st.shake, 0.12); } st.yaw *= 0.5; }
    // steering
    const steerIn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    st.steer = lerp(st.steer, steerIn, 1 - Math.exp(-14 * dt));
    const speedF = clamp(st.speed / 7, 0, 1);
    const grip = 1 - wx.wet * 0.1;
    const maxYaw = 0.115 * spec.handling * grip * (1 - 0.38 * ratio);
    st.yaw = lerp(st.yaw, st.steer * maxYaw * speedF, 1 - Math.exp(-9 * dt));
    st.x += Math.sin(st.yaw) * st.speed * dt;
    st.z -= Math.cos(st.yaw) * st.speed * dt;
    if (-st.z > st.dist) st.dist = -st.z;
    if (st.speed > st.topSpeed) st.topSpeed = st.speed;

    const car = playerCar, ch = car.userData.chassis;
    placeAt(car, st.x, st.z);
    car.rotation.y = roadYaw(st.z) - st.yaw;
    const slope = roadCfg.hAmp ? -roadDYDZ(st.z) : 0;
    const pitchT = (st.speed > 2 ? Math.atan(slope) : 0) + (input.gas ? 0.014 : 0) + (input.brake ? -0.03 : 0);
    ch.rotation.x = lerp(ch.rotation.x, pitchT, 1 - Math.exp(-6 * dt));
    ch.rotation.z = lerp(ch.rotation.z, st.steer * 0.075 * (st.speed / 40), 1 - Math.exp(-6 * dt));
    const wd = WHEEL_DIMS[spec.style];
    for (const w of car.userData.wheels) {
      w.m.rotation.x -= (st.speed * dt) / wd.r;
      if (w.front) w.g.rotation.y = -st.steer * 0.42;
    }
    const u = car.userData;
    const braking = input.brake && st.speed > 1;
    u.tailMat.emissiveIntensity = lerp(u.tailMat.emissiveIntensity, braking ? 3.2 : (wx.night ? 1.7 : 0.9), 1 - Math.exp(-12 * dt));
    if (u.tailGlow) u.tailGlow.material.opacity = lerp(u.tailGlow.material.opacity, braking ? 0.6 : (wx.night ? 0.22 : 0), 1 - Math.exp(-10 * dt));
    car.visible = st.invuln > 0 ? (Math.floor(performance.now() / 90) % 2 === 0) : true;
    if (wx.wet > 0.5 && st.speed > 9) spawnSpray(2);
    if (st.dist >= st.goal) { state.score += 500; endGame(true, null); }
  }

  // ------------------------------------------------------------------ update: traffic / coins
  function updateTraffic(dt) {
    const st = state;
    for (const u of trafficPool) {
      if (!u.active) continue;
      u.z -= u.speed * dt;
      placeAt(u.m, u.x, u.z);
      u.m.rotation.y = roadYaw(u.z);
      const wl = u.m.userData.wheels;
      for (const w of wl) w.m.rotation.x -= (u.speed * dt) / u.wr;
      if (u.z > st.z + 30) { u.active = false; u.m.visible = false; continue; }
      const dx = Math.abs(u.x - st.x), dz = Math.abs(u.z - st.z);
      if (!u.passed && u.z > st.z) {
        u.passed = true;
        if (dx > 1.72 && dx < 4.1 && st.speed > 14 && st.mode === 'playing') { addScore(150, t('toastNear'), 'gold'); AudioSys.whoosh(); }
      }
      if (st.mode === 'playing' && dx < 1.72 && dz < 4.1) crash();
    }
    let active = 0;
    for (const u of trafficPool) if (u.active) active++;
    const want = Math.min(gfx.trafficMax, Math.round(7 * st.diff.traffic * st.level.traffic));
    spawnTimer -= dt;
    if (active < want && spawnTimer <= 0) {
      spawnTimer = 0.35;
      const zs = st.z - (215 + Math.random() * 110);
      let ok = true;
      for (const u of trafficPool) if (u.active && Math.abs(u.z - zs) < 14) { ok = false; break; }
      if (ok) {
        const slot = trafficPool.find((u) => !u.active);
        if (slot) {
          slot.active = true; slot.passed = false;
          slot.x = LANES[Math.floor(Math.random() * LANES.length)];
          slot.z = zs;
          slot.speed = (st.diff.speedMin + Math.random() * (st.diff.speedMax - st.diff.speedMin)) / 3.6;
          slot.m.visible = true;
          placeAt(slot.m, slot.x, slot.z); slot.m.rotation.y = roadYaw(slot.z);
        }
      }
    }
  }
  function updateCoins() {
    const st = state;
    while (coinCursor < st.dist + 330) {
      const li = Math.min(3, Math.floor(hash01(coinN + 5, currentSeed) * 4));
      const z = -(coinCursor + hash01(coinN + 9, currentSeed) * 25);
      const slot = coinPool.find((c) => !c.active);
      if (slot) {
        slot.active = true; slot.lane = LANES[li]; slot.z = z;
        slot.m.visible = true;
        placeAt(slot.m, slot.lane, z, 1.15);
      }
      coinCursor += 85 + hash01(coinN + 3, currentSeed) * 35; coinN++;
    }
    const now = performance.now() * 0.004;
    for (const c of coinPool) {
      if (!c.active) continue;
      if (c.z > st.z + 14) { c.active = false; c.m.visible = false; continue; }
      c.m.rotation.y = now + c.z * 0.02;
      if (Math.abs(c.lane - st.x) < 1.35 && Math.abs(c.z - st.z) < 2.4) {
        c.active = false; c.m.visible = false;
        st.coins++; addScore(75); AudioSys.coin();
      }
    }
  }

  // ------------------------------------------------------------------ update: environment / camera
  function updateEnvironment(dt) {
    const wx = state.wx, car = playerCar;
    sky.position.copy(gameCam.position);
    stars.position.copy(gameCam.position);
    sun.position.set(car.position.x + wx.sunPos[0], car.position.y + wx.sunPos[1], car.position.z + wx.sunPos[2]);
    sunTarget.position.set(car.position.x, car.position.y, car.position.z - 20);
    sunTarget.updateMatrixWorld();
    const tile = 1400 / 60;
    ground.position.x = Math.round(gameCam.position.x / tile) * tile;
    ground.position.z = Math.round(state.z / tile) * tile;
    applyLightning(dt);
  }
  function updateCamera(dt) {
    const st = state, car = playerCar;
    const f = clamp(st.speed / st.maxV, 0, 1);
    const ry = car.rotation.y;
    const back = 7.4 - f * 0.9, high = 3.05 + f * 0.2;
    const px = car.position.x, py = car.position.y, pz = car.position.z;
    const cx = px + Math.sin(ry) * back, cz = pz + Math.cos(ry) * back;
    const cy = roadY(st.z + back * 0.75) + high;
    const lx = px - Math.sin(ry) * 10, ly = py + 1.15, lz = pz - Math.cos(ry) * 10;
    if (camSnap) {
      gameCam.position.set(cx, cy, cz);
      lookSmoothed.set(lx, ly, lz);
      camSnap = false;
    } else {
      const k = 1 - Math.exp(-8 * dt), k2 = 1 - Math.exp(-10 * dt);
      gameCam.position.x = lerp(gameCam.position.x, cx, k);
      gameCam.position.y = lerp(gameCam.position.y, cy, k);
      gameCam.position.z = lerp(gameCam.position.z, cz, k);
      lookSmoothed.x = lerp(lookSmoothed.x, lx, k2);
      lookSmoothed.y = lerp(lookSmoothed.y, ly, k2);
      lookSmoothed.z = lerp(lookSmoothed.z, lz, k2);
    }
    let sx = 0, sy = 0;
    if (st.shake > 0) { sx = (Math.random() - 0.5) * st.shake * 0.5; sy = (Math.random() - 0.5) * st.shake * 0.35; }
    const hs = f > 0.75 ? (f - 0.75) * 0.035 : 0;
    gameCam.position.x += sx + (Math.random() - 0.5) * hs;
    gameCam.position.y += sy + (Math.random() - 0.5) * hs * 0.5;
    gameCam.lookAt(lookSmoothed.x, lookSmoothed.y, lookSmoothed.z);
    const fovT = camBaseFov + 20 * f + (input.gas ? 2 : 0);
    gameCam.fov = lerp(gameCam.fov, fovT, 1 - Math.exp(-3.5 * dt));
    gameCam.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------ main update / frame
  function updateGame(dt) {
    updatePlayer(dt);
    if (state.mode !== 'playing') return;
    updateTraffic(dt);
    if (state.mode !== 'playing') return;
    updateCoins();
    updateChunks();
    updateSparks(dt); updateSpray(dt); updateRain(dt);
    updateEnvironment(dt);
    updateCamera(dt);
    state.time -= dt;
    hudAcc += dt;
    if (hudAcc > 0.08) { hudAcc = 0; updateHud(); }
    if (state.time <= 0) { showToast(t('reasonTime'), 'bad', 1400); endGame(false, 'reasonTime'); }
  }
  let frameAcc = 0, frameN = 0, frameFailed = false;
  function adaptRes(dt) {
    if (navigator.webdriver || state.mode !== 'playing') return;
    frameAcc += dt; frameN++;
    if (frameN >= 50) {
      const avg = frameAcc / frameN; frameAcc = 0; frameN = 0;
      if (avg > 0.034 && resScale > 0.61) { resScale = Math.max(0.6, resScale - 0.1); applyPixelRatio(); }
      else if (avg < 0.021 && resScale < 1) { resScale = Math.min(1, resScale + 0.05); applyPixelRatio(); }
    }
  }
  function frame(ts) {
    requestAnimationFrame(frame);
    if (frameFailed) return;
    if (!lastTs) lastTs = ts;
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (!(dt > 0)) dt = 0;
    if (dt > 0.05) dt = 0.05;
    try {
      if (state.mode === 'playing') { updateGame(dt); adaptRes(dt); }
      else if (state.mode === 'menu' && showCar) { showCar.rotation.y += dt * 0.5; }
      AudioSys.tick();
      if (state.mode === 'menu') {
        renderer.toneMappingExposure = 1.0;
        renderer.render(showScene, showCam);
      } else {
        renderer.render(gameScene, gameCam);
      }
    } catch (e) {
      frameFailed = true;
      fatal(t('fatalBoot') + (e && e.message ? e.message : e));
    }
  }

  // ------------------------------------------------------------------ input
  function bindHold(id, prop) {
    const el = $(id); if (!el) return;
    const on = (e) => {
      if (e.cancelable) e.preventDefault();
      input[prop] = true; el.classList.add('on'); AudioSys.init();
      try { if (el.setPointerCapture && e.pointerId != null) el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    };
    const off = () => { input[prop] = false; el.classList.remove('on'); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('lostpointercapture', off);
  }
  function onKeyDown(e) {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { input.left = true; if (e.cancelable) e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { input.right = true; if (e.cancelable) e.preventDefault(); }
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') { input.gas = true; if (e.cancelable) e.preventDefault(); }
    else if (k === 'ArrowDown' || k === 's' || k === 'S' || k === ' ') { input.brake = true; if (e.cancelable) e.preventDefault(); }
    else if (k === 'p' || k === 'P' || k === 'Escape') {
      if (state.mode === 'playing') pauseGame();
      else if (state.mode === 'paused') {
        if (!$('settings').classList.contains('hidden') || !$('contact').classList.contains('hidden')) {
          $('settings').classList.add('hidden'); $('contact').classList.add('hidden');
        } else resumeGame();
      }
    } else if (k === 'Enter' && state.mode === 'menu' && $('settings').classList.contains('hidden') && $('contact').classList.contains('hidden')) {
      startLevel(selLevel);
    }
    AudioSys.init();
  }
  function onKeyUp(e) {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') input.left = false;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') input.right = false;
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') input.gas = false;
    else if (k === 'ArrowDown' || k === 's' || k === 'S' || k === ' ') input.brake = false;
  }
  function bindUI() {
    $('btnPause').onclick = pauseGame;
    $('btnResume').onclick = resumeGame;
    $('btnRestartP').onclick = () => { $('pause').classList.add('hidden'); startLevel(state.levelIdx); };
    $('btnMenuP').onclick = () => { $('pause').classList.add('hidden'); toMenu(); };
    $('btnSettingsP').onclick = openSettings;
    $('btnSetClose').onclick = () => $('settings').classList.add('hidden');
    $('btnContactClose').onclick = () => $('contact').classList.add('hidden');
    $('muteBtn').onclick = () => {
      save.muted = !save.muted; saveAll(); syncMute(); AudioSys.init(); AudioSys.setVolume();
      if (!$('settings').classList.contains('hidden')) renderSettings();
    };
    $('btnCopy').onclick = copyContact;
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => setTimeout(onResize, 250));
    document.addEventListener('visibilitychange', () => { if (document.hidden && state.mode === 'playing') pauseGame(); });
    window.addEventListener('blur', () => { if (state.mode === 'playing') pauseGame(); });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    bindHold('bLeft', 'left'); bindHold('bRight', 'right'); bindHold('bGas', 'gas'); bindHold('bBrake', 'brake');
  }

  // ------------------------------------------------------------------ boot
  function boot() {
    applyLang();
    applyControls();
    initProtos();
    initInst();
    buildShowroom();
    for (let i = 0; i < N_CHUNKS; i++) {
      const g = new THREE.Group();
      g.userData.idx = i;
      gameScene.add(g);
      chunks.push(g);
    }
    initTraffic();
    initCoins();
    applyQuality();
    applyStaticTexts();
    syncMute();
    renderMenu();
    refreshShowCar();
    bindUI();
    onResize();
    requestAnimationFrame(frame);
    setTimeout(() => { const s = $('splash'); if (s) s.classList.add('hide'); }, 650);
  }
  window.__pauseOnBlur = function () { try { if (state.mode === 'playing') pauseGame(); } catch (e) {} };
  try { boot(); } catch (e) { fatal(t('fatalBoot') + (e && e.message ? e.message : e)); }
})();
