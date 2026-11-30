// Pure helpers for the wall display: language, time maths and data shaping.

export type Lang = "it" | "en" | "de" | "ar" | "ur";
export type PrayerKey = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";
export const PRAYERS: PrayerKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];

export type PrayerRow = {
  prayer: PrayerKey;
  date: string;
  start_time: string | null;
  asr_start_time_shafi?: string | null;
  asr_start_time_hanafi?: string | null;
  jamaat_time: string | null;
};

export type DisplayCopy = {
  prayers: Record<PrayerKey, string>;
  adhan: string;
  jamaah: string;
  next: string;
  in: string;
  now: string;
  tomorrow: string;
  jumuah: string;
  khutbah: string;
  announcements: string;
  scan: string;
  scanText: string;
  noTimes: string;
  offline: string;
  fullscreen: string;
  change: string;
  hours: string;
  minutes: string;
};

export const displayCopy: Record<Lang, DisplayCopy> = {
  it: {
    prayers: { fajr: "Fajr", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha" },
    adhan: "Adhan", jamaah: "Jamaʿah", next: "Prossima preghiera", in: "tra", now: "adesso", tomorrow: "domani",
    jumuah: "Jumuʿah", khutbah: "Khutbah", announcements: "Avvisi",
    scan: "Orari sul telefono", scanText: "Inquadra il codice per orari e avvisi della moschea.",
    noTimes: "Gli orari di oggi non sono ancora stati pubblicati.", offline: "Senza connessione · ultimi orari salvati",
    fullscreen: "Schermo intero", change: "Cambia moschea", hours: "h", minutes: "min",
  },
  en: {
    prayers: { fajr: "Fajr", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha" },
    adhan: "Adhan", jamaah: "Jamaʿah", next: "Next prayer", in: "in", now: "now", tomorrow: "tomorrow",
    jumuah: "Jumuʿah", khutbah: "Khutbah", announcements: "Announcements",
    scan: "Times on your phone", scanText: "Scan the code for this masjid's times and announcements.",
    noTimes: "Today's times have not been published yet.", offline: "Offline · showing the last saved times",
    fullscreen: "Full screen", change: "Change masjid", hours: "h", minutes: "min",
  },
  de: {
    prayers: { fajr: "Fajr", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha" },
    adhan: "Adhan", jamaah: "Jamaʿah", next: "Nächstes Gebet", in: "in", now: "jetzt", tomorrow: "morgen",
    jumuah: "Jumuʿah", khutbah: "Khutbah", announcements: "Ankündigungen",
    scan: "Zeiten auf dem Handy", scanText: "Code scannen für Zeiten und Ankündigungen der Moschee.",
    noTimes: "Die heutigen Zeiten wurden noch nicht veröffentlicht.", offline: "Offline · zuletzt gespeicherte Zeiten",
    fullscreen: "Vollbild", change: "Moschee wechseln", hours: "Std.", minutes: "Min.",
  },
  ar: {
    prayers: { fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء" },
    adhan: "الأذان", jamaah: "الإقامة", next: "الصلاة القادمة", in: "بعد", now: "الآن", tomorrow: "غدًا",
    jumuah: "الجمعة", khutbah: "الخطبة", announcements: "الإعلانات",
    scan: "المواقيت على هاتفك", scanText: "امسح الرمز لمواقيت المسجد وإعلاناته.",
    noTimes: "لم تُنشر مواقيت اليوم بعد.", offline: "بلا اتصال · آخر مواقيت محفوظة",
    fullscreen: "ملء الشاشة", change: "تغيير المسجد", hours: "س", minutes: "د",
  },
  ur: {
    prayers: { fajr: "فجر", dhuhr: "ظہر", asr: "عصر", maghrib: "مغرب", isha: "عشاء" },
    adhan: "اذان", jamaah: "جماعت", next: "اگلی نماز", in: "", now: "ابھی", tomorrow: "کل",
    jumuah: "جمعہ", khutbah: "خطبہ", announcements: "اعلانات",
    scan: "اوقات اپنے فون پر", scanText: "مسجد کے اوقات اور اعلانات کے لیے کوڈ اسکین کریں۔",
    noTimes: "آج کے اوقات ابھی شائع نہیں ہوئے۔", offline: "آف لائن · آخری محفوظ اوقات",
    fullscreen: "پوری اسکرین", change: "مسجد تبدیل کریں", hours: "گھنٹے", minutes: "منٹ",
  },
};

export const ARABIC_NAMES: Record<PrayerKey, string> = {
  fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء",
};

const COUNTRY_LANG: Record<string, Lang> = {
  IT: "it", DE: "de", AT: "de", CH: "de", GB: "en", US: "en", CA: "en", NL: "en", BE: "en", FR: "en", ES: "en",
  PK: "ur", SA: "ar", AE: "ar",
};

/** ?lang= wins; otherwise the language of the masjid's country; Italian by default. */
export function resolveLang(param: string | null, countryCode?: string | null): Lang {
  if (param && param in displayCopy) return param as Lang;
  return COUNTRY_LANG[(countryCode ?? "").toUpperCase()] ?? "it";
}

export const LOCALES: Record<Lang, string> = { it: "it-IT", en: "en-GB", de: "de-DE", ar: "ar", ur: "ur" };
export const isRtl = (lang: Lang) => lang === "ar" || lang === "ur";

/** "05:30:00" → "05:30" (24-hour, as stored). */
export function hhmm(time: string | null | undefined) {
  return time ? time.slice(0, 5) : "—";
}

export function toMinutes(time: string | null | undefined) {
  if (!time) return null;
  const [h, m] = time.split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
}

export function adhanTime(row: PrayerRow | undefined) {
  return row ? row.start_time ?? row.asr_start_time_shafi ?? row.asr_start_time_hanafi ?? null : null;
}

export function zonedNow(timeZone: string, at = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", weekday: "short",
  }).formatToParts(at);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  return {
    date,
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    second: Number(get("second")),
    isFriday: get("weekday") === "Fri",
  };
}

export function addDays(isoDate: string, days: number) {
  const date = new Date(isoDate + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export type NextPrayer = { key: PrayerKey; time: string; secondsLeft: number; tomorrow: boolean };

/** The next jamaʿah: later today, or tomorrow's first one after ʿIshāʾ. */
export function nextPrayer(
  rows: PrayerRow[],
  now: { date: string; hour: number; minute: number; second: number },
): NextPrayer | null {
  const nowSeconds = now.hour * 3600 + now.minute * 60 + now.second;
  const tomorrowDate = addDays(now.date, 1);
  for (const [date, offset] of [[now.date, 0], [tomorrowDate, 86400]] as const) {
    for (const key of PRAYERS) {
      const row = rows.find((r) => r.date === date && r.prayer === key);
      const minutes = toMinutes(row?.jamaat_time);
      if (minutes == null) continue;
      const secondsLeft = minutes * 60 + offset - nowSeconds;
      if (secondsLeft >= 0) return { key, time: row!.jamaat_time!, secondsLeft, tomorrow: offset > 0 };
    }
  }
  return null;
}

/** How far we are between the previous jamaʿah and the next one, from 0 to 1. */
export function prayerProgress(
  rows: PrayerRow[],
  now: { date: string; hour: number; minute: number; second: number },
  upcoming: NextPrayer | null,
) {
  if (!upcoming) return 0;
  const nowSeconds = now.hour * 3600 + now.minute * 60 + now.second;
  const today = PRAYERS
    .map((key) => toMinutes(rows.find((r) => r.date === now.date && r.prayer === key)?.jamaat_time))
    .filter((minutes): minutes is number => minutes != null)
    .map((minutes) => minutes * 60);
  const earlier = today.filter((seconds) => seconds <= nowSeconds);
  // Before Fajr the previous jamaʿah was last night's ʿIshāʾ; today's time is close enough.
  const previous = earlier.length > 0 ? Math.max(...earlier) : today.length > 0 ? Math.max(...today) - 86400 : null;
  if (previous == null) return 0;
  const span = nowSeconds - previous + upcoming.secondsLeft;
  return span > 0 ? Math.min(1, Math.max(0, (nowSeconds - previous) / span)) : 0;
}

/** "1 h 25 min", "25 min", or the "now" word in the last minute. */
export function formatCountdown(secondsLeft: number, copy: DisplayCopy) {
  if (secondsLeft < 60) return copy.now;
  const totalMinutes = Math.ceil(secondsLeft / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const text = hours > 0 ? `${hours} ${copy.hours}${minutes ? ` ${minutes} ${copy.minutes}` : ""}` : `${minutes} ${copy.minutes}`;
  return copy.in ? `${copy.in} ${text}` : text;
}

export type JumuahRow = {
  id: number; slot: number; khutbah_time: string | null; jamaat_time: string | null;
  language: string | null; notes: string | null; valid_from: string | null; valid_to: string | null;
};

export function activeJumuah(rows: JumuahRow[], today: string) {
  return rows
    .filter((row) => (!row.valid_from || row.valid_from <= today) && (!row.valid_to || row.valid_to >= today))
    .sort((a, b) => a.slot - b.slot);
}
