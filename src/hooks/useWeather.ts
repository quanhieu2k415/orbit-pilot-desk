import { useEffect, useState } from "react";
import { BACKEND_URL } from "@/lib/api";

interface Weather {
  temp_c: number | null;
  icon: string;
  label: string;
  loading: boolean;
  updatedAt: number | null;
}

// WMO weather code → emoji + short label (Vietnamese). The backend forecast
// (Open-Meteo) returns WMO codes; map them to a glanceable icon + label.
function wmoToVisual(code: number, isDay: boolean): { icon: string; label: string } {
  if (code === 0) return { icon: isDay ? "☀️" : "🌙", label: "Quang đãng" };
  if (code === 1) return { icon: isDay ? "🌤" : "🌙", label: "Phần lớn quang" };
  if (code === 2) return { icon: "⛅", label: "Có mây" };
  if (code === 3) return { icon: "☁️", label: "Nhiều mây" };
  if (code === 45 || code === 48) return { icon: "🌫", label: "Sương mù" };
  if (code >= 51 && code <= 57) return { icon: "🌦", label: "Mưa phùn" };
  if (code >= 61 && code <= 67) return { icon: "🌧", label: "Mưa" };
  if (code >= 71 && code <= 77) return { icon: "🌨", label: "Tuyết" };
  if (code >= 80 && code <= 82) return { icon: "🌧", label: "Mưa rào" };
  if (code >= 95 && code <= 99) return { icon: "⛈", label: "Dông" };
  return { icon: "🌡", label: "—" };
}

interface BackendWeatherHour {
  time: string;
  temp_c: number | null;
  weather_code: number | null;
  condition: string;
  rainy: boolean;
}

interface BackendWeatherTimeline {
  location: string;
  timezone: string;
  generated_at: string;
  hours: BackendWeatherHour[];
}

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const ctrl = new AbortController();
  const t = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { cache: "no-store", signal: ctrl.signal });
  } finally {
    window.clearTimeout(t);
  }
}

// Pick the timeline hour closest to now. The backend returns local-time ISO
// strings without an offset, so compare against the local wall-clock hour.
function pickCurrentHour(hours: BackendWeatherHour[]): BackendWeatherHour | null {
  if (hours.length === 0) return null;
  const now = Date.now();
  let best: { diff: number; hour: BackendWeatherHour } | null = null;
  for (const h of hours) {
    const t = new Date(h.time).getTime();
    if (Number.isNaN(t)) continue;
    const diff = Math.abs(t - now);
    if (best === null || diff < best.diff) best = { diff, hour: h };
  }
  return best?.hour ?? null;
}

// Single source: the backend weather endpoint. It is location-aware (follows
// the iPhone Shortcut location override) and avoids the browser CORS failures
// that direct wttr.in / Open-Meteo CDN calls hit from localhost.
async function fromBackend(): Promise<Weather | null> {
  const res = await fetchWithTimeout(`${BACKEND_URL}/api/weather/timeline`, 8000);
  if (!res.ok) return null;
  const data = (await res.json()) as BackendWeatherTimeline;
  const cur = pickCurrentHour(data.hours);
  if (!cur || typeof cur.temp_c !== "number") return null;
  const hour = new Date(cur.time).getHours();
  const isDay = hour >= 6 && hour < 18;
  const v = wmoToVisual(cur.weather_code ?? 0, isDay);
  // Prefer the backend's localized condition text when present.
  const label = cur.condition && cur.condition !== "không rõ" ? capitalize(cur.condition) : v.label;
  return {
    temp_c: Math.round(cur.temp_c),
    icon: v.icon,
    label,
    loading: false,
    updatedAt: Date.now(),
  };
}

function capitalize(s: string): string {
  return s.length ? s[0].toUpperCase() + s.slice(1) : s;
}

export function useWeather(intervalMs = 5 * 60 * 1000): Weather {
  const [state, setState] = useState<Weather>({
    temp_c: null,
    icon: "🌤",
    label: "Đang tải",
    loading: true,
    updatedAt: null,
  });

  useEffect(() => {
    let cancelled = false;

    const fetchOnce = async () => {
      try {
        const result = await fromBackend();
        if (cancelled) return;
        if (result) {
          setState(result);
          return;
        }
      } catch {
        // network/backend hiccup — keep the last good reading, just drop loading.
      }
      if (!cancelled) setState((s) => ({ ...s, loading: false }));
    };

    fetchOnce();
    const id = window.setInterval(fetchOnce, intervalMs);
    const onFocus = () => fetchOnce();
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [intervalMs]);

  return state;
}
