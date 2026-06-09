import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { TransactionsPanel } from "@/components/TransactionsPanel";
import { TransactionInsightsPanel } from "@/components/TransactionInsightsPanel";
import { TransactionChatPanel } from "@/components/TransactionChatPanel";
import { BudgetsPanel } from "@/components/BudgetsPanel";
import { SpendingForecastPanel } from "@/components/SpendingForecastPanel";
import { RecurringPanel } from "@/components/RecurringPanel";
import { AnomaliesPanel } from "@/components/AnomaliesPanel";
import { GoalsPanel } from "@/components/GoalsPanel";
import { NudgesPanel } from "@/components/NudgesPanel";

export const Route = createFileRoute("/spending")({
  head: () => ({
    meta: [
      { title: "Chi tiêu — Buddy Pilot" },
      {
        name: "description",
        content: "Theo dõi chi tiêu, số dư và AI phân tích tháng từ Gmail (MB / TCB).",
      },
    ],
  }),
  component: SpendingPage,
});

function SpendingPage() {
  return (
    <div className="min-h-screen w-full bg-background text-foreground">
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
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
            <span className="text-muted-foreground">Chi tiêu</span>
          </nav>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground sm:text-[22px]">
            Chi tiêu của bạn
          </h1>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Số dư hiện tại, giao dịch theo Gmail (MB / TCB) và AI phân tích tháng.
          </p>
        </header>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <TransactionsPanel />
          <div className="flex flex-col gap-6">
            <NudgesPanel />
            <SpendingForecastPanel />
            <BudgetsPanel />
            <AnomaliesPanel />
            <GoalsPanel />
            <RecurringPanel />
            <TransactionInsightsPanel />
            <TransactionChatPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
