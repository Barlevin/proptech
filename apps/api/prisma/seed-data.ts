import { EVEN_YEHUDA_STREETS } from './even-yehuda-streets';

export interface SeedStreet {
  he: string;
  en: string;
  lat: number;
  lng: number;
  /** Relative price level vs. the city average. */
  premium: number;
}

export interface SeedCity {
  slug: string;
  he: string;
  en: string;
  lat: number;
  lng: number;
  /** Average sale price per m² in ILS. */
  pricePerSqm: number;
  dealWeight: number;
  streets: SeedStreet[];
}

/** CBS locality codes, used to query government deal sources. */
export const GOV_CODES: Record<string, number> = {
  'tel-aviv': 5000,
  'ramat-gan': 8600,
  herzliya: 6400,
  raanana: 8700,
  jerusalem: 3000,
  haifa: 4000,
  'rishon-lezion': 8300,
  'petah-tikva': 7900,
  netanya: 7400,
  'beer-sheva': 9000,
  'even-yehuda': 182,
};

export const CITIES: SeedCity[] = [
  {
    slug: 'tel-aviv',
    he: 'תל אביב-יפו',
    en: 'Tel Aviv-Yafo',
    lat: 32.0853,
    lng: 34.7818,
    pricePerSqm: 58000,
    dealWeight: 5,
    streets: [
      { he: 'דיזנגוף', en: 'Dizengoff', lat: 32.08, lng: 34.774, premium: 1.05 },
      { he: 'רוטשילד', en: 'Rothschild Blvd', lat: 32.0636, lng: 34.773, premium: 1.2 },
      { he: 'אבן גבירול', en: 'Ibn Gabirol', lat: 32.082, lng: 34.7815, premium: 1.0 },
      { he: 'בן יהודה', en: 'Ben Yehuda', lat: 32.083, lng: 34.77, premium: 1.08 },
      { he: 'ארלוזורוב', en: 'Arlozorov', lat: 32.087, lng: 34.78, premium: 1.02 },
      { he: 'שינקין', en: 'Sheinkin', lat: 32.07, lng: 34.774, premium: 1.1 },
      { he: 'ויצמן', en: 'Weizmann', lat: 32.088, lng: 34.79, premium: 0.95 },
      { he: 'נחלת בנימין', en: 'Nahalat Binyamin', lat: 32.065, lng: 34.77, premium: 1.06 },
    ],
  },
  {
    slug: 'ramat-gan',
    he: 'רמת גן',
    en: 'Ramat Gan',
    lat: 32.0684,
    lng: 34.8248,
    pricePerSqm: 38000,
    dealWeight: 3,
    streets: [
      { he: 'ביאליק', en: 'Bialik', lat: 32.079, lng: 34.815, premium: 1.0 },
      { he: "ז'בוטינסקי", en: 'Jabotinsky', lat: 32.085, lng: 34.81, premium: 1.05 },
      { he: 'הרואה', en: 'HaRoe', lat: 32.07, lng: 34.827, premium: 1.08 },
      { he: 'קריניצי', en: 'Krinitzi', lat: 32.076, lng: 34.823, premium: 0.98 },
      { he: 'אבא הלל', en: 'Abba Hillel', lat: 32.084, lng: 34.803, premium: 1.1 },
    ],
  },
  {
    slug: 'herzliya',
    he: 'הרצליה',
    en: 'Herzliya',
    lat: 32.1663,
    lng: 34.8436,
    pricePerSqm: 45000,
    dealWeight: 2,
    streets: [
      { he: 'סוקולוב', en: 'Sokolov', lat: 32.163, lng: 34.841, premium: 0.95 },
      { he: 'בן גוריון', en: 'Ben Gurion', lat: 32.165, lng: 34.835, premium: 1.0 },
      { he: 'הנדיב', en: 'HaNadiv', lat: 32.17, lng: 34.815, premium: 1.25 },
      { he: 'אלי כהן', en: 'Eli Cohen', lat: 32.171, lng: 34.85, premium: 0.97 },
    ],
  },
  {
    slug: 'raanana',
    he: 'רעננה',
    en: "Ra'anana",
    lat: 32.1848,
    lng: 34.8713,
    pricePerSqm: 38000,
    dealWeight: 2,
    streets: [
      { he: 'אחוזה', en: 'Ahuza', lat: 32.184, lng: 34.87, premium: 1.0 },
      { he: 'ויצמן', en: 'Weizmann', lat: 32.188, lng: 34.865, premium: 1.05 },
      { he: 'בורוכוב', en: 'Borochov', lat: 32.182, lng: 34.876, premium: 0.98 },
      { he: 'אוסטרובסקי', en: 'Ostrovsky', lat: 32.19, lng: 34.88, premium: 1.04 },
    ],
  },
  {
    slug: 'jerusalem',
    he: 'ירושלים',
    en: 'Jerusalem',
    lat: 31.7683,
    lng: 35.2137,
    pricePerSqm: 42000,
    dealWeight: 3,
    streets: [
      { he: 'עמק רפאים', en: 'Emek Refaim', lat: 31.76, lng: 35.219, premium: 1.2 },
      { he: 'עזה', en: 'Aza', lat: 31.771, lng: 35.211, premium: 1.15 },
      { he: 'קרן היסוד', en: 'Keren HaYesod', lat: 31.772, lng: 35.22, premium: 1.1 },
      { he: 'בית הכרם', en: 'Beit HaKerem', lat: 31.781, lng: 35.19, premium: 0.95 },
      { he: 'הרצל', en: 'Herzl Blvd', lat: 31.78, lng: 35.19, premium: 0.9 },
    ],
  },
  {
    slug: 'haifa',
    he: 'חיפה',
    en: 'Haifa',
    lat: 32.794,
    lng: 34.9896,
    pricePerSqm: 19000,
    dealWeight: 2,
    streets: [
      { he: 'מוריה', en: 'Moriah', lat: 32.785, lng: 35.005, premium: 1.1 },
      { he: 'שדרות הנשיא', en: 'HaNassi Blvd', lat: 32.804, lng: 34.987, premium: 1.2 },
      { he: 'חורב', en: 'Horev', lat: 32.79, lng: 35.005, premium: 1.05 },
      { he: 'הרצל', en: 'Herzl', lat: 32.811, lng: 35.0, premium: 0.8 },
    ],
  },
  {
    slug: 'rishon-lezion',
    he: 'ראשון לציון',
    en: 'Rishon LeZion',
    lat: 31.973,
    lng: 34.7925,
    pricePerSqm: 31000,
    dealWeight: 2,
    streets: [
      { he: 'רוטשילד', en: 'Rothschild', lat: 31.964, lng: 34.805, premium: 1.0 },
      { he: 'הרצל', en: 'Herzl', lat: 31.966, lng: 34.8, premium: 0.95 },
      { he: "ז'בוטינסקי", en: 'Jabotinsky', lat: 31.99, lng: 34.77, premium: 1.08 },
    ],
  },
  {
    slug: 'petah-tikva',
    he: 'פתח תקווה',
    en: 'Petah Tikva',
    lat: 32.084,
    lng: 34.8878,
    pricePerSqm: 30000,
    dealWeight: 2,
    streets: [
      { he: "ז'בוטינסקי", en: 'Jabotinsky', lat: 32.091, lng: 34.875, premium: 1.0 },
      { he: 'רוטשילד', en: 'Rothschild', lat: 32.087, lng: 34.88, premium: 0.97 },
      { he: 'העצמאות', en: 'HaAtzmaut', lat: 32.088, lng: 34.888, premium: 1.02 },
    ],
  },
  {
    slug: 'netanya',
    he: 'נתניה',
    en: 'Netanya',
    lat: 32.3215,
    lng: 34.8532,
    pricePerSqm: 29000,
    dealWeight: 2,
    streets: [
      { he: 'הרצל', en: 'Herzl', lat: 32.329, lng: 34.856, premium: 0.95 },
      { he: 'שדרות בן גוריון', en: 'Ben Gurion Blvd', lat: 32.32, lng: 34.851, premium: 1.05 },
      { he: 'שדרות ניצה', en: 'Nitza Blvd', lat: 32.315, lng: 34.846, premium: 1.15 },
    ],
  },
  {
    slug: 'beer-sheva',
    he: 'באר שבע',
    en: "Be'er Sheva",
    lat: 31.252,
    lng: 34.7915,
    pricePerSqm: 15000,
    dealWeight: 1,
    streets: [
      { he: 'שדרות רגר', en: 'Rager Blvd', lat: 31.25, lng: 34.798, premium: 1.0 },
      { he: 'שדרות טוביהו', en: 'Tuvyahu Blvd', lat: 31.248, lng: 34.772, premium: 1.05 },
      { he: 'הרצל', en: 'Herzl', lat: 31.24, lng: 34.79, premium: 0.92 },
    ],
  },
  {
    // Pilot town. Official street list only; no demo deals are generated (dealWeight 0), so valuations
    // here stay empty until real deals are imported with `pnpm deals:import --city=even-yehuda`.
    // Street coordinates are not published: all streets sit at the town centre until a geocoder is wired in.
    slug: 'even-yehuda',
    he: 'אבן יהודה',
    en: 'Even Yehuda',
    lat: 32.2667,
    lng: 34.8883,
    pricePerSqm: 30000,
    dealWeight: 0,
    streets: EVEN_YEHUDA_STREETS.map((he) => ({ he, en: he, lat: 32.2667, lng: 34.8883, premium: 1 })),
  },
];

const unsplash = (id: string) =>
  `https://images.unsplash.com/photo-${id}?w=1080&q=75&auto=format&fit=crop`;

export const INTERIOR_IMAGES = [
  '1502672260266-1c1ef2d93688',
  '1522708323590-d24dbb6b0267',
  '1560448204-e02f11c3d0e2',
  '1493809842364-78817add7ffb',
  '1586023492125-27b2c045efd7',
  '1600607687939-ce8a6c25118c',
  '1600210492486-724fe5c67fb0',
  '1618221195710-dd6b41faaea6',
  '1616594039964-ae9021a400a0',
  '1554995207-c18c203602cb',
  '1567496898669-ee935f5f647a',
  '1600566753190-17f0baa2a6c3',
].map(unsplash);

export const KITCHEN_IMAGES = ['1484154218962-a197022b5858', '1556909114-f6e7ad7d3136'].map(unsplash);
export const BEDROOM_IMAGES = ['1505691938895-1758d7feb511'].map(unsplash);
export const HOUSE_IMAGES = [
  '1600596542815-ffad4c1539a9',
  '1600585154340-be6161a56a0c',
  '1512917774080-9991f1c4c750',
  '1564013799919-ab600027ffc6',
  '1580587771525-78b9dba3b914',
  '1613490493576-7fde63acd811',
].map(unsplash);
export const BUILDING_IMAGES = [
  '1545324418-cc1a3fa10c00',
  '1460317442991-0ec209397118',
  '1536376072261-38c75010e6c9',
].map(unsplash);

export const DESCRIPTIONS = [
  'דירה מוארת ומרווחת עם סלון פתוח למרפסת שמש, ממוקמת ברחוב שקט במרחק הליכה מבתי קפה ופארקים.',
  'שופצה מהיסוד בסטנדרט גבוה: מטבח מעוצב, חדרי רחצה חדשים ומיזוג בכל החדרים. פשוט להיכנס ולגור.',
  'נוף פתוח מכל החלונות, חלוקה נוחה ומטבח גדול. בניין מטופח עם ועד בית פעיל.',
  'דירה בבניין בוטיק עם תקרות גבוהות וריצוף מקורי. שילוב מושלם בין אופי ישן לנוחות מודרנית.',
  'מיקום מרכזי ליד תחבורה ציבורית, בתי ספר ומרכזי קניות. מתאימה למשפחה צעירה.',
  'בית עם גינה פרטית מטופחת, חנייה כפולה ומרתף מרווח. שכונה שקטה וירוקה.',
  'פנטהאוז מרהיב עם מרפסת גג ענקית, מטבח שף ואבזור יוקרתי לאורך כל הדירה.',
  'דירה מושקעת עם ממ"ד, מחסן וחנייה בטאבו. אור טבעי לאורך כל שעות היום.',
];

export const FIRST_NAMES = [
  'יואב', 'נועה', 'מיכל', 'איתי', 'שירה', 'עומר', 'תמר', 'אורי',
  'רוני', 'גל', 'מאיה', 'דניאל', 'ליאור', 'עדי', 'אלון', 'הילה',
];
export const LAST_NAMES = ['לוי', 'כהן', 'מזרחי', 'פרץ', 'ביטון', 'אברהם', 'פרידמן', 'שפירא', 'גולן', 'רוזן'];
