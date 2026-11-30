"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";
import "./display.css";
import "./picker.css";

type Option = { id: string; official_name: string; short_name: string | null; city: string | null; region: string | null };

const CACHE_KEY = "ummahway:selector:v2";
const normalise = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Shown when the address has no ?masjid=: choose the masjid for this screen. */
export default function Picker() {
  const router = useRouter();
  const [masjids, setMasjids] = useState<Option[] | null>(null);
  const [query, setQuery] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const cached = window.localStorage.getItem(CACHE_KEY);
        if (cached) setMasjids(JSON.parse(cached) as Option[]);
      } catch {
        /* no cache */
      }
      if (!supabase) return setFailed(true);
      const { data, error } = await supabase
        .from("public_masjids")
        .select("id, official_name, short_name, city, region")
        .order("city")
        .order("official_name");
      if (!active) return;
      if (error) return setFailed(true);
      setMasjids((data ?? []) as Option[]);
      try {
        window.localStorage.setItem(CACHE_KEY, JSON.stringify(data ?? []));
      } catch {
        /* cache is best effort */
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const visible = useMemo(() => {
    const words = normalise(query).split(/\s+/).filter(Boolean);
    return (masjids ?? []).filter((m) => {
      const text = normalise([m.official_name, m.short_name, m.city, m.region].filter(Boolean).join(" "));
      return words.every((word) => text.includes(word));
    });
  }, [masjids, query]);

  return (
    <main className="uw-pick">
      <div className="uw-pick-inner">
        <p className="uw-pick-kicker">UmmahWay TV</p>
        <h1>Scegli la moschea per questo schermo</h1>
        <p className="uw-pick-sub">Choose the masjid for this screen · اختر المسجد لهذه الشاشة</p>
        <label className="uw-pick-search">
          <span>Cerca · Search</span>
          <input type="search" autoFocus dir="auto" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Bolzano, Masjid Via Torino…" />
        </label>
        {failed && !masjids && <p className="uw-pick-note" role="alert">Could not load the list. Check the connection and reload.</p>}
        {!masjids && !failed && <p className="uw-pick-note" aria-busy="true">…</p>}
        <ul>
          {visible.map((masjid) => (
            <li key={masjid.id}>
              <button type="button" onClick={() => router.push(`/?masjid=${masjid.id}`)}>
                <strong dir="auto">{masjid.official_name}</strong>
                <span dir="auto">{[masjid.city, masjid.region].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
        {masjids && visible.length === 0 && <p className="uw-pick-note">Nessuna moschea trovata · No masjid found</p>}
        <p className="uw-pick-help">
          Apri il link, premi <kbd>F</kbd> per lo schermo intero e lascia la pagina aperta: si aggiorna da sola.
        </p>
      </div>
    </main>
  );
}
