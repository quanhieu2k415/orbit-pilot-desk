import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { CorrelationMatrixPanel } from "@/components/dashboard/CorrelationMatrixPanel";
import { WeekdayBaselinePanel } from "@/components/dashboard/WeekdayBaselinePanel";

export const Route = createFileRoute("/insights")({
  head: () => ({
    meta: [
      { title: "Phân tích — Buddy Pilot" },
      {
        name: "description",
        content: "Tương quan tín hiệu sức khoẻ và baseline theo ngày trong tuần.",
      },
    ],
  }),
  component: InsightsPage,
});

function InsightsPage() {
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
            <span className="text-muted-foreground">Phân tích</span>
          </nav>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground sm:text-[22px]">
            Phân tích sức khoẻ
          </h1>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Tương quan giữa các tín hiệu sức khoẻ và baseline theo từng ngày trong tuần.
          </p>
        </header>

        <div className="flex flex-col gap-6">
          <CorrelationMatrixPanel />
          <WeekdayBaselinePanel />
        </div>
      </div>
    </div>
  );
}
