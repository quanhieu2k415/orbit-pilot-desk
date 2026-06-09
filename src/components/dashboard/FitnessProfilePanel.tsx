import { useEffect, useState } from "react";
import { Check, Dumbbell, Loader2 } from "lucide-react";
import {
  useFitnessProfile,
  useSaveFitnessProfile,
  type FitnessBuild,
  type FitnessEquipment,
  type FitnessExperience,
  type FitnessPhase,
  type FitnessProfile,
  type FitnessSex,
} from "@/lib/api";

type Props = Record<string, never>;

/** Local edit state: numeric fields are strings so an empty input → null on save. */
type FormState = {
  weight_kg: string;
  height_cm: string;
  age: string;
  sex: FitnessSex | "";
  experience: FitnessExperience | "";
  goal: string;
  training_style: string;
  days_per_week: string;
  martial_arts_days: string;
  phase: FitnessPhase | "";
  injuries: string;
  body_build: FitnessBuild | "";
  weak_points: string;
  equipment: FitnessEquipment | "";
  session_minutes: string;
  notes: string;
};

const EMPTY_FORM: FormState = {
  weight_kg: "",
  height_cm: "",
  age: "",
  sex: "",
  experience: "",
  goal: "",
  training_style: "",
  days_per_week: "",
  martial_arts_days: "",
  phase: "",
  injuries: "",
  body_build: "",
  weak_points: "",
  equipment: "",
  session_minutes: "",
  notes: "",
};

const SEX_OPTIONS: { value: FitnessSex; label: string }[] = [
  { value: "nam", label: "Nam" },
  { value: "nữ", label: "Nữ" },
  { value: "khác", label: "Khác" },
];

const EXPERIENCE_OPTIONS: { value: FitnessExperience; label: string }[] = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

const PHASE_OPTIONS: { value: FitnessPhase; label: string }[] = [
  { value: "bulk", label: "Tăng cân" },
  { value: "cut", label: "Giảm mỡ" },
  { value: "maintain", label: "Duy trì" },
];

const BUILD_OPTIONS: { value: FitnessBuild; label: string }[] = [
  { value: "gầy", label: "Gầy" },
  { value: "trung bình", label: "Trung bình" },
  { value: "có mỡ", label: "Có mỡ" },
];

const EQUIPMENT_OPTIONS: { value: FitnessEquipment; label: string }[] = [
  { value: "gym đầy đủ", label: "Gym đầy đủ" },
  { value: "tạ tự do", label: "Tạ tự do" },
  { value: "hạn chế", label: "Hạn chế" },
];

/** Empty string → null; otherwise the parsed finite number (never 0 from blank). */
function numOrNull(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function numToStr(value: number | null): string {
  return value === null ? "" : String(value);
}

function profileToForm(profile: FitnessProfile): FormState {
  return {
    weight_kg: numToStr(profile.weight_kg),
    height_cm: numToStr(profile.height_cm),
    age: numToStr(profile.age),
    sex: profile.sex ?? "",
    experience: profile.experience ?? "",
    goal: profile.goal ?? "",
    training_style: profile.training_style ?? "",
    days_per_week: numToStr(profile.days_per_week),
    martial_arts_days: numToStr(profile.martial_arts_days),
    phase: profile.phase ?? "",
    injuries: profile.injuries ?? "",
    body_build: profile.body_build ?? "",
    weak_points: profile.weak_points ?? "",
    equipment: profile.equipment ?? "",
    session_minutes: numToStr(profile.session_minutes),
    notes: profile.notes ?? "",
  };
}

function formToProfile(form: FormState): FitnessProfile {
  return {
    weight_kg: numOrNull(form.weight_kg),
    height_cm: numOrNull(form.height_cm),
    age: numOrNull(form.age),
    sex: form.sex === "" ? null : form.sex,
    experience: form.experience === "" ? null : form.experience,
    goal: form.goal.trim(),
    training_style: form.training_style.trim(),
    days_per_week: numOrNull(form.days_per_week),
    martial_arts_days: numOrNull(form.martial_arts_days),
    phase: form.phase === "" ? null : form.phase,
    injuries: form.injuries.trim(),
    body_build: form.body_build === "" ? null : form.body_build,
    weak_points: form.weak_points.trim(),
    equipment: form.equipment === "" ? null : form.equipment,
    session_minutes: numOrNull(form.session_minutes),
    notes: form.notes.trim(),
    updated_at: null,
  };
}

function formatUpdatedAt(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const LABEL_CLS = "text-[10px] font-medium uppercase tracking-wide text-tertiary";
const FIELD_CLS =
  "h-7 w-full rounded border border-border bg-background px-2 text-[11px] text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40";
const SELECT_CLS =
  "h-7 w-full cursor-pointer rounded border border-border bg-background px-1.5 text-[11px] text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40";

export function FitnessProfilePanel(_props: Props) {
  const { data, isLoading, error } = useFitnessProfile();
  const save = useSaveFitnessProfile();

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [seeded, setSeeded] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  // Seed the form once from the loaded profile so user edits aren't clobbered
  // by background refetches.
  useEffect(() => {
    if (data && !seeded) {
      setForm(profileToForm(data));
      setSavedAt(data.updated_at);
      setSeeded(true);
    }
  }, [data, seeded]);

  // Auto-clear the "✓ Đã lưu" flash.
  useEffect(() => {
    if (!justSaved) return;
    const id = setTimeout(() => setJustSaved(false), 2500);
    return () => clearTimeout(id);
  }, [justSaved]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.mutate(formToProfile(form), {
      onSuccess: (result) => {
        setSavedAt(result.updated_at);
        setJustSaved(true);
      },
    });
  };

  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-card p-4">
      <header className="flex items-center gap-2">
        <Dumbbell className="h-4 w-4 text-emerald-400" />
        <h3 className="text-[13px] font-semibold text-foreground">Hồ sơ tập</h3>
      </header>

      {isLoading ? (
        <div className="flex items-center justify-center py-6 text-[11px] text-tertiary">
          <Loader2 className="mr-2 h-3 w-3 animate-spin" /> Đang tải…
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {error && (
            <div className="rounded-md border border-rose-400/30 bg-rose-400/5 px-3 py-2 text-[11px] text-rose-200">
              {(error as Error).message}
            </div>
          )}

          {/* weight / height */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="fp-weight" className={LABEL_CLS}>
                Cân nặng (kg)
              </label>
              <input
                id="fp-weight"
                type="number"
                inputMode="decimal"
                min={20}
                max={300}
                step="0.1"
                value={form.weight_kg}
                onChange={(e) => update("weight_kg", e.target.value)}
                placeholder="vd 70"
                className={FIELD_CLS}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="fp-height" className={LABEL_CLS}>
                Chiều cao (cm)
              </label>
              <input
                id="fp-height"
                type="number"
                inputMode="decimal"
                min={100}
                max={250}
                step="0.1"
                value={form.height_cm}
                onChange={(e) => update("height_cm", e.target.value)}
                placeholder="vd 172"
                className={FIELD_CLS}
              />
            </div>
          </div>

          {/* age / sex */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="fp-age" className={LABEL_CLS}>
                Tuổi
              </label>
              <input
                id="fp-age"
                type="number"
                inputMode="numeric"
                min={10}
                max={100}
                value={form.age}
                onChange={(e) => update("age", e.target.value)}
                placeholder="vd 28"
                className={FIELD_CLS}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="fp-sex" className={LABEL_CLS}>
                Giới
              </label>
              <select
                id="fp-sex"
                value={form.sex}
                onChange={(e) => update("sex", e.target.value as FitnessSex | "")}
                aria-label="Giới tính"
                className={SELECT_CLS}
              >
                <option value="">—</option>
                {SEX_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* days / martial arts days */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="fp-days" className={LABEL_CLS}>
                Số buổi/tuần
              </label>
              <input
                id="fp-days"
                type="number"
                inputMode="numeric"
                min={1}
                max={7}
                value={form.days_per_week}
                onChange={(e) => update("days_per_week", e.target.value)}
                placeholder="1–7"
                className={FIELD_CLS}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="fp-martial" className={LABEL_CLS}>
                Buổi võ/tuần
              </label>
              <input
                id="fp-martial"
                type="number"
                inputMode="numeric"
                min={0}
                max={7}
                value={form.martial_arts_days}
                onChange={(e) => update("martial_arts_days", e.target.value)}
                placeholder="0–7"
                className={FIELD_CLS}
              />
            </div>
          </div>

          {/* experience / phase */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="fp-experience" className={LABEL_CLS}>
                Kinh nghiệm
              </label>
              <select
                id="fp-experience"
                value={form.experience}
                onChange={(e) =>
                  update("experience", e.target.value as FitnessExperience | "")
                }
                aria-label="Kinh nghiệm tập luyện"
                className={SELECT_CLS}
              >
                <option value="">—</option>
                {EXPERIENCE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="fp-phase" className={LABEL_CLS}>
                Giai đoạn
              </label>
              <select
                id="fp-phase"
                value={form.phase}
                onChange={(e) => update("phase", e.target.value as FitnessPhase | "")}
                aria-label="Giai đoạn tập"
                className={SELECT_CLS}
              >
                <option value="">—</option>
                {PHASE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* goal */}
          <div className="flex flex-col gap-1">
            <label htmlFor="fp-goal" className={LABEL_CLS}>
              Mục tiêu
            </label>
            <input
              id="fp-goal"
              type="text"
              value={form.goal}
              onChange={(e) => update("goal", e.target.value)}
              placeholder="vd tăng cơ, giữ sức bền cho võ"
              className={FIELD_CLS}
            />
          </div>

          {/* training style */}
          <div className="flex flex-col gap-1">
            <label htmlFor="fp-style" className={LABEL_CLS}>
              Kiểu tập
            </label>
            <input
              id="fp-style"
              type="text"
              value={form.training_style}
              onChange={(e) => update("training_style", e.target.value)}
              placeholder="vd push/pull/legs, full body"
              className={FIELD_CLS}
            />
          </div>

          {/* injuries */}
          <div className="flex flex-col gap-1">
            <label htmlFor="fp-injuries" className={LABEL_CLS}>
              Chấn thương
            </label>
            <textarea
              id="fp-injuries"
              rows={2}
              value={form.injuries}
              onChange={(e) => update("injuries", e.target.value)}
              placeholder="vd đau vai phải, gối trái yếu"
              className="w-full resize-none rounded border border-border bg-background px-2 py-1.5 text-[11px] leading-snug text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40"
            />
          </div>

          {/* body build / equipment — feed the program generator */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="fp-build" className={LABEL_CLS}>
                Dáng hiện tại
              </label>
              <select
                id="fp-build"
                value={form.body_build}
                onChange={(e) => update("body_build", e.target.value as FormState["body_build"])}
                className={SELECT_CLS}
              >
                <option value="">—</option>
                {BUILD_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="fp-equipment" className={LABEL_CLS}>
                Dụng cụ
              </label>
              <select
                id="fp-equipment"
                value={form.equipment}
                onChange={(e) => update("equipment", e.target.value as FormState["equipment"])}
                className={SELECT_CLS}
              >
                <option value="">—</option>
                {EQUIPMENT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* weak points / session length */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="fp-weak" className={LABEL_CLS}>
                Nhóm cơ yếu
              </label>
              <input
                id="fp-weak"
                type="text"
                value={form.weak_points}
                onChange={(e) => update("weak_points", e.target.value)}
                placeholder="vd vai, lưng trên"
                className={FIELD_CLS}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="fp-session" className={LABEL_CLS}>
                Phút/buổi
              </label>
              <input
                id="fp-session"
                type="number"
                inputMode="numeric"
                min={15}
                max={180}
                value={form.session_minutes}
                onChange={(e) => update("session_minutes", e.target.value)}
                placeholder="vd 60"
                className={FIELD_CLS}
              />
            </div>
          </div>

          {/* notes */}
          <div className="flex flex-col gap-1">
            <label htmlFor="fp-notes" className={LABEL_CLS}>
              Ghi chú
            </label>
            <textarea
              id="fp-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => update("notes", e.target.value)}
              placeholder="Tuỳ chọn"
              className="w-full resize-none rounded border border-border bg-background px-2 py-1.5 text-[11px] leading-snug text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40"
            />
          </div>

          {save.isError && (
            <div className="rounded-md border border-rose-400/30 bg-rose-400/5 px-3 py-2 text-[11px] text-rose-200">
              {(save.error as Error).message}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <button
              type="submit"
              disabled={save.isPending}
              className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-emerald-500 px-3 text-[12px] font-semibold text-white transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {save.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              Lưu hồ sơ
            </button>

            {justSaved && (
              <span className="text-[11px] font-medium text-emerald-400">✓ Đã lưu</span>
            )}
          </div>

          {savedAt && (
            <p className="text-[10px] text-tertiary">
              Cập nhật: {formatUpdatedAt(savedAt)}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
