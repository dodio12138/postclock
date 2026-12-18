import { offsetAt } from './time';

// Representative coordinates and city names for common zones,
// used for sunrise/sunset on the dial and the "you are in" label.
const ZONES: Record<string, [number, number, string, string]> = {
  'Europe/London': [51.5, -0.13, 'London', '伦敦'],
  'Europe/Dublin': [53.35, -6.26, 'Dublin', '都柏林'],
  'Europe/Lisbon': [38.72, -9.14, 'Lisbon', '里斯本'],
  'Europe/Paris': [48.86, 2.35, 'Paris', '巴黎'],
  'Europe/Berlin': [52.52, 13.4, 'Berlin', '柏林'],
  'Europe/Amsterdam': [52.37, 4.9, 'Amsterdam', '阿姆斯特丹'],
  'Europe/Madrid': [40.42, -3.7, 'Madrid', '马德里'],
  'Europe/Rome': [41.9, 12.5, 'Rome', '罗马'],
  'Europe/Stockholm': [59.33, 18.07, 'Stockholm', '斯德哥尔摩'],
  'Europe/Warsaw': [52.23, 21.01, 'Warsaw', '华沙'],
  'Europe/Zurich': [47.37, 8.54, 'Zurich', '苏黎世'],
  'Europe/Helsinki': [60.17, 24.94, 'Helsinki', '赫尔辛基'],
  'Europe/Istanbul': [41.01, 28.98, 'Istanbul', '伊斯坦布尔'],
  'Europe/Moscow': [55.76, 37.62, 'Moscow', '莫斯科'],
  'Asia/Shanghai': [31.23, 121.47, 'Shanghai', '上海'],
  'Asia/Hong_Kong': [22.32, 114.17, 'Hong Kong', '香港'],
  'Asia/Taipei': [25.03, 121.57, 'Taipei', '台北'],
  'Asia/Singapore': [1.35, 103.82, 'Singapore', '新加坡'],
  'Asia/Tokyo': [35.68, 139.69, 'Tokyo', '东京'],
  'Asia/Seoul': [37.57, 126.98, 'Seoul', '首尔'],
  'Asia/Kolkata': [19.08, 72.88, 'Mumbai', '孟买'],
  'Asia/Kathmandu': [27.72, 85.32, 'Kathmandu', '加德满都'],
  'Asia/Dubai': [25.2, 55.27, 'Dubai', '迪拜'],
  'Asia/Bangkok': [13.76, 100.5, 'Bangkok', '曼谷'],
  'Asia/Jakarta': [-6.2, 106.85, 'Jakarta', '雅加达'],
  'Australia/Sydney': [-33.87, 151.21, 'Sydney', '悉尼'],
  'Australia/Melbourne': [-37.81, 144.96, 'Melbourne', '墨尔本'],
  'Australia/Perth': [-31.95, 115.86, 'Perth', '珀斯'],
  'Pacific/Auckland': [-36.85, 174.76, 'Auckland', '奥克兰'],
  'America/New_York': [40.71, -74.01, 'New York', '纽约'],
  'America/Toronto': [43.65, -79.38, 'Toronto', '多伦多'],
  'America/Chicago': [41.88, -87.63, 'Chicago', '芝加哥'],
  'America/Denver': [39.74, -104.99, 'Denver', '丹佛'],
  'America/Los_Angeles': [34.05, -118.24, 'Los Angeles', '洛杉矶'],
  'America/Vancouver': [49.28, -123.12, 'Vancouver', '温哥华'],
  'America/St_Johns': [47.56, -52.71, "St. John's", '圣约翰斯'],
  'America/Mexico_City': [19.43, -99.13, 'Mexico City', '墨西哥城'],
  'America/Sao_Paulo': [-23.55, -46.63, 'São Paulo', '圣保罗'],
  'America/Buenos_Aires': [-34.6, -58.38, 'Buenos Aires', '布宜诺斯艾利斯'],
  'Africa/Cairo': [30.04, 31.24, 'Cairo', '开罗'],
  'Africa/Lagos': [6.52, 3.38, 'Lagos', '拉各斯'],
  'Africa/Johannesburg': [-26.2, 28.05, 'Johannesburg', '约翰内斯堡'],
  UTC: [51.48, 0, 'UTC', 'UTC'],
};

export function cityName(tz: string, lang: 'en' | 'zh'): string {
  const z = ZONES[tz];
  if (z) return lang === 'zh' ? z[3] : z[2];
  const last = tz.split('/').pop() ?? tz;
  return last.replace(/_/g, ' ');
}

/** Approximate location for a zone; falls back to its UTC offset. */
export function coords(tz: string, t: number): [number, number] {
  const z = ZONES[tz];
  if (z) return [z[0], z[1]];
  return [40, (offsetAt(t, tz) / 3_600_000) * 15];
}

export function browserTz(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function isValidTz(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function allTimeZones(): string[] {
  const f = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf;
  return f ? f('timeZone') : Object.keys(ZONES);
}

/** [lon, lat] where the sun is overhead at instant t (low-precision solar position, < 0.5°). */
export function subsolarPoint(t: number): [number, number] {
  const rad = Math.PI / 180;
  const n = t / 86_400_000 + 2440587.5 - 2451545.0; // days since J2000
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = (357.528 + 0.9856003 * n) * rad;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const eps = (23.439 - 0.0000004 * n) * rad;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)) / rad;
  const gmst = (280.46061837 + 360.98564736629 * n) % 360;
  let lon = (ra - gmst) % 360;
  if (lon < -180) lon += 360;
  if (lon > 180) lon -= 360;
  return [lon, dec / rad];
}
