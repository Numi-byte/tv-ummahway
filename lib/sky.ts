// The sky behind the wall display follows the sun where the masjid is
// (same maths as the website's shared/sky.ts): dawn around Fajr, daylight, a warm late afternoon, dusk at
// Maghrib and night after ʿIshāʾ. Pure maths, no network.

export type SkyPhase = "night" | "dawn" | "day" | "golden" | "dusk";
export const SKY_PHASES: SkyPhase[] = ["night", "dawn", "day", "golden", "dusk"];

const RAD = Math.PI / 180;
const J2000 = Date.UTC(2000, 0, 1, 12);

/** Sun height above the horizon in degrees, and whether it is still climbing. */
export function solarElevation(at: Date, latitude: number, longitude: number) {
  const days = (at.getTime() - J2000) / 86_400_000;
  const anomaly = (357.529 + 0.98560028 * days) * RAD;
  const meanLongitude = 280.459 + 0.98564736 * days;
  const ecliptic = (meanLongitude + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = (23.439 - 0.00000036 * days) * RAD;
  const declination = Math.asin(Math.sin(tilt) * Math.sin(ecliptic));
  const rightAscension = Math.atan2(Math.cos(tilt) * Math.sin(ecliptic), Math.cos(ecliptic));
  const siderealHours = 18.697374558 + 24.06570982441908 * days;
  const hourAngleRaw = (siderealHours * 15 + longitude) * RAD - rightAscension;
  const hourAngle = Math.atan2(Math.sin(hourAngleRaw), Math.cos(hourAngleRaw));
  const lat = latitude * RAD;
  const elevation =
    Math.asin(Math.sin(lat) * Math.sin(declination) + Math.cos(lat) * Math.cos(declination) * Math.cos(hourAngle)) / RAD;
  return { elevation, rising: hourAngle < 0 };
}

export function skyPhase(at: Date, latitude: number, longitude: number): SkyPhase {
  const { elevation, rising } = solarElevation(at, latitude, longitude);
  if (elevation < -12) return "night";
  if (rising) return elevation < 4 ? "dawn" : "day";
  if (elevation < 0) return "dusk";
  return elevation < 10 ? "golden" : "day";
}

/** Fallback when no coordinates are known: a plain clock-based guess. */
export function skyPhaseFromHour(hour: number): SkyPhase {
  if (hour < 5 || hour >= 21) return "night";
  if (hour < 7) return "dawn";
  if (hour < 17) return "day";
  if (hour < 19) return "golden";
  return "dusk";
}
