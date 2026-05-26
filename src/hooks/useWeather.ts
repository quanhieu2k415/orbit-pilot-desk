import { useEffect, useState } from "react";

interface Weather {
  temp_c: number | null;
  icon: string;
  label: string;
  loading: boolean;
  updatedAt: number | null;
}

// WMO weather code → emoji + short label (Vietnamese)
function codeToVisual(code: number, isDay: number): { icon: string; label: string } {
  const day = isDay === 1;
  if (code === 0) return { icon: day ? "☀️" : "🌙", label: "Quang đãng" };
  if (code === 1) return { icon: day ? "🌤" : "🌙", label: "Phần lớn quang" };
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

// Ho Chi Minh City
const LAT = 10.78;
const LON = 106.7;
const URL = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,weather_code,is_day&timezone=Asia%2FHo_Chi_Minh`;

export function useWeather(intervalMs = 10 * 60 * 1000): Weather {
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
        const res = await fetch(URL, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          current?: { temperature_2m?: number; weather_code?: number; is_day?: number };
        };
        const t = data.current?.temperature_2m;
        const code = data.current?.weather_code ?? 0;
        const isDay = data.current?.is_day ?? 1;
        if (cancelled || typeof t !== "number") return;
        const v = codeToVisual(code, isDay);
        setState({
          temp_c: Math.round(t),
          icon: v.icon,
          label: v.label,
          loading: false,
          updatedAt: Date.now(),
        });
      } catch {
        if (!cancelled) setState((s) => ({ ...s, loading: false }));
      }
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
