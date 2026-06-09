import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { FitnessCoachCard } from "@/components/dashboard/FitnessCoachCard";
import { FitnessProgramCard } from "@/components/dashboard/FitnessProgramCard";
import { FitnessProfilePanel } from "@/components/dashboard/FitnessProfilePanel";
import { NutritionCard } from "@/components/dashboard/NutritionCard";
import { ProgressChartsCard } from "@/components/dashboard/ProgressChartsCard";
import { StrengthLogPanel } from "@/components/dashboard/StrengthLogPanel";
import { TodaySessionCard } from "@/components/dashboard/TodaySessionCard";
import { WorkoutsPanel } from "@/components/dashboard/WorkoutsPanel";

export const Route = createFileRoute("/fitness")({
  head: () => ({
    meta: [
      { title: "Thể chất — Buddy Pilot" },
      {
        name: "description",
        content: "HLV thể chất, hồ sơ tập, nhật ký tạ và buổi tập gần đây.",
      },
    ],
  }),
  component: FitnessPage,
});

function FitnessPage() {
  return (
    <div className="min-h-screen w-full bg-background text-foreground">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
        <header className="mb-6">
          <nav
            aria-label="Breadcrumb"
            className="mb-2 flex items-center gap-1 text-[11px] text-tertiary"
          >
            <Link
              to="/"
              className="inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 transition-colors hover:text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40"
            >
              <ChevronLeft className="h-3 w-3" />
              <span>Dashboard</span>
            </Link>
            <span aria-hidden>·</span>
            <span className="text-muted-foreground">Thể chất</span>
          </nav>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground sm:text-[22px]">
            Thể chất & HLV
          </h1>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Lời khuyên tập luyện dựa bằng chứng, hồ sơ, nhật ký tạ và buổi tập gần đây.
          </p>
        </header>

        {/* Left: coach + program + tracking visuals. Right: the input-heavy
            profile, nutrition, and strength log. */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-6">
            <FitnessCoachCard />
            <TodaySessionCard />
            <FitnessProgramCard />
            <ProgressChartsCard />
            <WorkoutsPanel />
          </div>
          <div className="flex flex-col gap-6">
            <FitnessProfilePanel />
            <NutritionCard />
            <StrengthLogPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
