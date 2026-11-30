"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "react-qr-code";
import { supabase } from "../lib/supabase";
import {
  activeJumuah, addDays, adhanTime, ARABIC_NAMES, displayCopy, formatCountdown, hhmm, isRtl, LOCALES,
  nextPrayer, PRAYERS, prayerProgress, resolveLang, toMinutes, zonedNow,
  type JumuahRow, type PrayerRow,
} from "../lib/display";
import { SKY_PHASES, skyPhase, skyPhaseFromHour, type SkyPhase } from "../lib/sky";
import "./display.css";

type Masjid = {
  id: string; slug?: string | null; official_name: string; short_name?: string | null;
  city: string | null; timezone: string | null; country_code?: string | null;
  latitude?: number | null; longitude?: number | null;
};
type Announcement = { id: number; title: string; body: string | null; is_pinned: boolean };
type Snapshot = { masjid: Masjid; prayers: PrayerRow[]; announcements: Announcement[]; jumuah: JumuahRow[]; slideSeconds: number };
type Panel = { kind: "jumuah" } | { kind: "announcement"; item: Announcement };

const CACHE_PREFIX = "ummahway:display:v2:";
const REFRESH_MS = 5 * 60 * 1000;

function readSnapshot(masjidId: string): Snapshot | null {
  try {
    const raw = window.localStorage.getItem(CACHE_PREFIX + masjidId);
    return raw ? (JSON.parse(raw) as Snapshot) : null;
  } catch {
    return null;
  }
}

type DisplayProps = { masjidId: string; langParam: string | null; tzParam: string | null; skyParam: string | null };

export default function Display({ masjidId, langParam, tzParam, skyParam }: DisplayProps) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(() => Date.now());
  const [panelIndex, setPanelIndex] = useState(0);
  const [active, setActive] = useState(false);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const timeZone = tzParam || snapshot?.masjid.timezone || "Europe/Rome";
  const now = useMemo(() => zonedNow(timeZone, new Date(tick)), [timeZone, tick]);
  const lang = resolveLang(langParam, snapshot?.masjid.country_code);
  const copy = displayCopy[lang];

  // The sky follows the sun at the masjid, checked once a minute.
  // ?sky=dusk forces a phase; ?sky=off keeps the night sky all day.
  const minute = Math.floor(tick / 60_000);
  const latitude = snapshot?.masjid.latitude;
  const longitude = snapshot?.masjid.longitude;
  const sky = useMemo<SkyPhase>(() => {
    if (skyParam === "off") return "night";
    if (SKY_PHASES.includes(skyParam as SkyPhase)) return skyParam as SkyPhase;
    return latitude != null && longitude != null
      ? skyPhase(new Date(minute * 60_000), Number(latitude), Number(longitude))
      : skyPhaseFromHour(now.hour);
  }, [skyParam, latitude, longitude, minute, now.hour]);

  useEffect(() => {
    const id = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const load = useCallback(async () => {
    try {
      if (!supabase) throw new Error("Missing Supabase configuration.");
      const { data: masjid, error: masjidError } = await supabase
        .from("public_masjids").select("*").eq("id", masjidId).maybeSingle();
      if (masjidError) throw masjidError;
      if (!masjid) {
        setError("Masjid not found");
        return;
      }
      const zone = tzParam || (masjid as Masjid).timezone || "Europe/Rome";
      const today = zonedNow(zone).date;
      const nowIso = new Date().toISOString();
      const [prayers, announcements, jumuah, settings] = await Promise.all([
        supabase.from("masjid_prayer_times")
          .select("prayer,date,start_time,asr_start_time_shafi,asr_start_time_hanafi,jamaat_time")
          .eq("masjid_id", masjidId).in("date", [today, addDays(today, 1)]),
        supabase.from("masjid_announcements").select("id,title,body,is_pinned")
          .eq("masjid_id", masjidId)
          .or(`starts_at.is.null,starts_at.lte.${nowIso}`).or(`ends_at.is.null,ends_at.gte.${nowIso}`)
          .order("is_pinned", { ascending: false }).order("created_at", { ascending: false }).limit(5),
        supabase.from("masjid_jumuah_times")
          .select("id,slot,khutbah_time,jamaat_time,language,notes,valid_from,valid_to")
          .eq("masjid_id", masjidId).order("slot").limit(12),
        supabase.from("masjid_tv_settings").select("slide_duration_seconds").eq("masjid_id", masjidId).maybeSingle(),
      ]);
      if (prayers.error) throw prayers.error;
      const next: Snapshot = {
        masjid: masjid as Masjid,
        prayers: (prayers.data ?? []) as PrayerRow[],
        announcements: (announcements.data ?? []) as Announcement[],
        jumuah: (jumuah.data ?? []) as JumuahRow[],
        slideSeconds: Math.min(60, Math.max(8, Number(settings.data?.slide_duration_seconds) || 12)),
      };
      setSnapshot(next);
      setOffline(false);
      setError(null);
      try {
        window.localStorage.setItem(CACHE_PREFIX + masjidId, JSON.stringify(next));
      } catch {
        /* cache is best effort */
      }
    } catch {
      // Keep showing the last good data; fall back to the saved copy.
      setSnapshot((current) => current ?? readSnapshot(masjidId));
      setOffline(true);
    }
  }, [masjidId, tzParam]);

  // Load now, every five minutes, and when the date changes.
  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), REFRESH_MS);
    return () => clearInterval(id);
  }, [load, now.date]);

  const jumuah = useMemo(() => activeJumuah(snapshot?.jumuah ?? [], now.date), [snapshot, now.date]);
  const panels = useMemo<Panel[]>(() => {
    const list: Panel[] = [];
    if (jumuah.length > 0) list.push({ kind: "jumuah" });
    for (const item of snapshot?.announcements ?? []) list.push({ kind: "announcement", item });
    return list;
  }, [jumuah, snapshot]);

  useEffect(() => {
    if (panels.length < 2) return;
    const id = setInterval(() => setPanelIndex((index) => index + 1), (snapshot?.slideSeconds ?? 12) * 1000);
    return () => clearInterval(id);
  }, [panels.length, snapshot?.slideSeconds]);

  // Controls appear only while someone is moving a pointer or pressing keys.
  useEffect(() => {
    const wake = () => {
      setActive(true);
      if (idleTimer.current) clearTimeout(idleTimer.current);
      idleTimer.current = setTimeout(() => setActive(false), 4000);
    };
    const onKey = (event: KeyboardEvent) => {
      wake();
      if (event.key === "f" || event.key === "F") void toggleFullscreen();
    };
    window.addEventListener("pointermove", wake);
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", onKey);
      if (idleTimer.current) clearTimeout(idleTimer.current);
    };
  }, []);

  if (error && !snapshot) {
    return (
      <main className="uw-tv is-active" data-sky="night" style={{ placeItems: "center", gridTemplateRows: "1fr" }}>
        <Sky />
        <div style={{ textAlign: "center" }}>
          <p className="display" style={{ fontSize: "2.2rem" }}>{error}</p>
          <div className="uw-controls" style={{ position: "static", opacity: 1, justifyContent: "center", marginTop: "1.5rem" }}>
            <button type="button" onClick={() => router.push("/")}>{copy.change}</button>
          </div>
        </div>
      </main>
    );
  }
  if (!snapshot) return <main className="uw-tv" data-sky="night" aria-busy="true"><Sky /></main>;

  const { masjid } = snapshot;
  const todayRows = snapshot.prayers.filter((row) => row.date === now.date);
  const upcoming = nextPrayer(snapshot.prayers, now);
  const nowMinutes = now.hour * 60 + now.minute;
  const locale = LOCALES[lang];
  const gregorian = new Intl.DateTimeFormat(locale, { timeZone, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(tick));
  const hijri = new Intl.DateTimeFormat(`${locale}-u-ca-islamic-umalqura`, { timeZone, day: "numeric", month: "long", year: "numeric" }).format(new Date(tick));
  const panel = panels.length > 0 ? panels[panelIndex % panels.length] : null;
  const pageUrl = masjid.slug ? `https://ummahway.com/masjids/${encodeURIComponent(masjid.slug)}?ref=tv` : "https://ummahway.com/masjids";
  const two = (value: number) => String(value).padStart(2, "0");
  const progress = prayerProgress(snapshot.prayers, now, upcoming);

  return (
    <main className={`uw-tv${active ? " is-active" : ""}`} data-sky={sky} dir={isRtl(lang) ? "rtl" : "ltr"} lang={lang}>
      <Sky />
      {offline && <p className="uw-status" role="status">{copy.offline}</p>}

      <header className="uw-head">
        <div>
          <h1 className="uw-name display" dir="auto">{masjid.official_name}</h1>
          {masjid.city && <p className="uw-city" dir="auto">{masjid.city}</p>}
        </div>
        <p className="uw-dates">
          <strong>{gregorian}</strong>
          {hijri}
        </p>
      </header>

      <div className="uw-now">
        <p className="uw-clock num" aria-label={`${two(now.hour)}:${two(now.minute)}`}>
          {two(now.hour)}:{two(now.minute)}
          <small>{two(now.second)}</small>
        </p>
        <section className="uw-next uw-glass" aria-live="off">
          {upcoming ? (
            <>
              <div className="uw-next-main">
                <div>
                  <p className="uw-label">{copy.next}</p>
                  <p className="uw-next-name display">
                    {copy.prayers[upcoming.key]}
                    {upcoming.tomorrow && <span> · {copy.tomorrow}</span>}
                  </p>
                  <p className="uw-next-left">{formatCountdown(upcoming.secondsLeft, copy)}</p>
                </div>
                <p className="uw-next-time num">{hhmm(upcoming.time)}</p>
              </div>
              <div className="uw-bar" aria-hidden="true"><i style={{ inlineSize: `${(progress * 100).toFixed(1)}%` }} /></div>
            </>
          ) : (
            <div className="uw-next-main">
              <p className="uw-label">{copy.next}</p>
              <p className="uw-next-time is-empty num">--:--</p>
            </div>
          )}
        </section>
      </div>

      <section className="uw-tiles" aria-label={copy.jamaah}>
        {todayRows.length === 0 ? (
          <p className="uw-empty uw-glass">{copy.noTimes}</p>
        ) : (
          PRAYERS.map((key) => {
            const row = todayRows.find((r) => r.prayer === key);
            const jamaahMinutes = toMinutes(row?.jamaat_time);
            const isNext = Boolean(upcoming && !upcoming.tomorrow && upcoming.key === key);
            const isPast = !isNext && !upcoming?.tomorrow && jamaahMinutes != null && jamaahMinutes < nowMinutes;
            return (
              <article key={key} className={`uw-tile uw-glass${isNext ? " is-next" : ""}${isPast ? " is-past" : ""}`}>
                <h2 className="uw-prayer display">
                  {copy.prayers[key]}
                  {!isRtl(lang) && <span lang="ar" dir="rtl">{ARABIC_NAMES[key]}</span>}
                </h2>
                <p className="uw-adhan">
                  <span className="uw-label">{copy.adhan}</span>
                  <span className="num">{hhmm(adhanTime(row))}</span>
                </p>
                <p className="uw-jamaah">
                  <span className="uw-label">{copy.jamaah}</span>
                  <span className="num">{hhmm(row?.jamaat_time)}</span>
                </p>
              </article>
            );
          })
        )}
      </section>

      <footer className="uw-strip uw-glass">
        {panel ? (
          <div className="uw-panel" key={panelIndex % panels.length}>
            {panel.kind === "jumuah" ? (
              <>
                <p className="uw-label">{copy.jumuah}</p>
                <div className="uw-slots">
                  {jumuah.slice(0, 4).map((slot) => (
                    <p key={slot.id} className="uw-slot">
                      <span className="num">{hhmm(slot.jamaat_time)}</span>
                      <small>
                        {slot.khutbah_time ? <>{copy.khutbah} <span className="num">{hhmm(slot.khutbah_time)}</span></> : null}
                        {slot.language ? `${slot.khutbah_time ? " · " : ""}${slot.language}` : ""}
                      </small>
                    </p>
                  ))}
                </div>
              </>
            ) : (
              <>
                <p className="uw-label">{copy.announcements}</p>
                <h2 className="display" dir="auto">{panel.item.title}</h2>
                {panel.item.body && <p className="uw-text" dir="auto">{panel.item.body}</p>}
              </>
            )}
            {panels.length > 1 && (
              <div className="uw-dots" aria-hidden="true">
                {panels.map((_, index) => <i key={index} className={index === panelIndex % panels.length ? "on" : ""} />)}
              </div>
            )}
          </div>
        ) : (
          <div className="uw-panel">
            <p className="uw-label">UmmahWay</p>
            <h2 className="display" dir="ltr">{pageUrl.replace("https://", "").replace("?ref=tv", "")}</h2>
          </div>
        )}
        <div className="uw-qr">
          <div><QRCode value={pageUrl} size={160} /></div>
          <div>
            <strong>{copy.scan}</strong>
            <span>{copy.scanText}</span>
          </div>
        </div>
      </footer>

      <div className="uw-controls">
        <button type="button" onClick={() => void toggleFullscreen()}>{copy.fullscreen} (F)</button>
        <button type="button" onClick={() => router.push("/")}>{copy.change}</button>
      </div>
    </main>
  );
}

/** The sky layers: stars, the sun or moon, and a veil that keeps text readable. */
function Sky() {
  return (
    <div className="uw-sky" aria-hidden="true">
      <span className="uw-sky-stars" />
      <span className="uw-sky-orb" />
      <span className="uw-sky-veil" />
    </div>
  );
}

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    /* Kiosk browsers are already full screen. */
  }
}
