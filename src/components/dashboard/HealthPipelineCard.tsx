import { Activity, AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { useHealthStatus } from "@/lib/api";

// Full literal class strings per tone — never interpolate Tailwind class names
// (the JIT purges anything it can't see as a complete string).
const TONE = {
  emerald: { dot: "bg-emerald", text: "text-emerald", ring: "border-emerald/30" },
  amber: { dot: "bg-amber", text: "text-amber", ring: "border-amber/30" },
  red: { dot: "bg-red", text: "text-red", ring: "border-red/30" },
} as const;

function formatAge(ageHours: number | null): string {
  if (ageHours === null) return "không rõ";
  if (ageHours < 1) return "vừa cập nhật";
  if (ageHours < 24) return `${Math.round(ageHours)}h trước`;
  return `~${(ageHours / 24).toFixed(1)} ngày trước`;
}

export function HealthPipelineCard() {
  const { data, isLoading } = useHealthStatus();

  if (isLoading || !data) {
    return (
      <div className="flex items-center gap-2 rounded-[14px] border border-border bg-card px-4 py-3 text-[13px] text-tertiary">
        <RefreshCw size={14} className="animate-spin" aria-hidden="true" />
        Đang kiểm tra đồng bộ…
      </div>
    );
  }

  const down = !data.available || Boolean(data.error);
  const stale = data.available && !data.fresh;
  const tone = down ? "red" : stale ? "amber" : "emerald";
  const t = TONE[tone];
  const label = down ? "Sức khoẻ ngừng đồng bộ" : stale ? "Đồng bộ trễ" : "Đồng bộ OK";
  const Icon = down ? AlertTriangle : stale ? Activity : CheckCircle2;
  const hint = down
    ? "Mở Health Auto Export trên iPhone → tap Export."
    : stale
      ? `Cập nhật ${formatAge(data.age_hours)} — nên export lại.`
      : `Cập nhật ${formatAge(data.age_hours)}.`;

  return (
    <div className={`rounded-[14px] border bg-card px-4 py-3 ${t.ring}`}>
      <div className="flex items-center gap-2">
        <span className={`inline-block h-2 w-2 rounded-full ${t.dot}`} aria-hidden="true" />
        <Icon size={15} className={t.text} aria-hidden="true" />
        <span className="text-[13px] font-semibold text-foreground">{label}</span>
      </div>
      <p className="mt-1.5 text-[12px] leading-snug text-tertiary">{hint}</p>
    </div>
  );
}
