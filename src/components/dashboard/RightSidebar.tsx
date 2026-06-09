import { Link } from "@tanstack/react-router";
import { Wallet, ArrowRight, Activity, Dumbbell } from "lucide-react";
import { BrainCard } from "./BrainCard";
import { RecoveryCard } from "./RecoveryCard";
import { HealthPipelineCard } from "./HealthPipelineCard";
import { HabitsCard } from "./HabitsCard";
import { HealthReadinessCard } from "./HealthReadinessCard";
import { HealthNudgesPanel } from "./HealthNudgesPanel";
import { MetricGrid } from "./MetricGrid";
import { JournalCard } from "./JournalCard";
import { ScheduleList } from "./ScheduleList";
import { StreakStrip } from "./StreakStrip";
import { EpisodesPanel } from "./EpisodesPanel";
import { WeeklySynthesisCard } from "./WeeklySynthesisCard";
import { NotificationsPanel } from "./NotificationsPanel";
import { EmailTriagePanel } from "./EmailTriagePanel";
import { PersonalizationPanel } from "./PersonalizationPanel";
import { TaskPanel } from "./TaskPanel";
import { ActionReviewPanel } from "./ActionReviewPanel";
import { AssistantReadinessPanel } from "./AssistantReadinessPanel";
import { WorkflowAutomationPanel } from "./WorkflowAutomationPanel";
import { ProactiveBriefingPanel } from "./ProactiveBriefingPanel";
import { AnalyticsPanel } from "./AnalyticsPanel";
import { TransactionsPanel } from "@/components/TransactionsPanel";

export function RightSidebar() {
  return (
    <aside className="bp-scroll flex h-full w-full shrink-0 flex-col gap-5 overflow-y-auto border-l border-border bg-background p-4 xl:w-[360px]">
      <Section>
        <BrainCard />
      </Section>

      <Section label="Readiness">
        <AssistantReadinessPanel />
      </Section>

      <Section label="Thông báo">
        <NotificationsPanel />
      </Section>

      <Section label="Chủ động">
        <ProactiveBriefingPanel />
      </Section>

      <Section label="Approval">
        <ActionReviewPanel />
      </Section>

      <Section label="Automation">
        <WorkflowAutomationPanel />
      </Section>

      <Section label="Tasks">
        <TaskPanel />
      </Section>

      <Section label="Chi tiêu">
        <Link
          to="/spending"
          className="group flex items-center justify-between gap-2 rounded-[14px] border border-border bg-card px-4 py-3 transition-colors hover:bg-foreground/[0.04] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald/50"
        >
          <span className="flex items-center gap-2">
            <Wallet size={15} className="text-emerald" aria-hidden="true" />
            <span className="text-[13px] font-semibold text-foreground">Mở trang Chi tiêu</span>
          </span>
          <ArrowRight
            size={14}
            className="text-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
            aria-hidden="true"
          />
        </Link>
        <TransactionsPanel />
      </Section>

      <Section label="Hôm nay">
        <HealthPipelineCard />
        <RecoveryCard />
      </Section>

      <Section label="Thể trạng">
        <HealthReadinessCard />
      </Section>

      <Section label="Thói quen">
        <HabitsCard />
      </Section>

      <Section label="Thể chất">
        <Link
          to="/fitness"
          className="group flex items-center justify-between gap-2 rounded-[14px] border border-border bg-card px-4 py-3 transition-colors hover:bg-foreground/[0.04] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald/50"
        >
          <span className="flex items-center gap-2">
            <Dumbbell size={15} className="text-emerald" aria-hidden="true" />
            <span className="text-[13px] font-semibold text-foreground">HLV & nhật ký tập</span>
          </span>
          <ArrowRight
            size={14}
            className="text-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
            aria-hidden="true"
          />
        </Link>
      </Section>

      <Section label="Gợi ý sức khoẻ">
        <HealthNudgesPanel />
      </Section>

      <Section label="Phân tích">
        <Link
          to="/insights"
          className="group flex items-center justify-between gap-2 rounded-[14px] border border-border bg-card px-4 py-3 transition-colors hover:bg-foreground/[0.04] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-violet/50"
        >
          <span className="flex items-center gap-2">
            <Activity size={15} className="text-violet" aria-hidden="true" />
            <span className="text-[13px] font-semibold text-foreground">Mở trang Phân tích</span>
          </span>
          <ArrowRight
            size={14}
            className="text-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
            aria-hidden="true"
          />
        </Link>
      </Section>

      <Section>
        <MetricGrid />
      </Section>

      <Section>
        <JournalCard />
      </Section>

      <Section label="Cá nhân hoá">
        <PersonalizationPanel />
      </Section>

      <Section>
        {/* id used by ProactiveBriefingPanel's "Xem lịch" action to scroll/focus here. */}
        <div
          id="schedule-panel"
          tabIndex={-1}
          className="scroll-mt-4 rounded-[14px] border border-border bg-card p-4 outline-none focus-visible:ring-1 focus-visible:ring-emerald/50"
        >
          <ScheduleList />
        </div>
      </Section>

      <Section>
        <StreakStrip />
      </Section>

      <Section label="AI đã học">
        <EpisodesPanel />
      </Section>

      <Section label="Inbox">
        <EmailTriagePanel />
      </Section>

      <Section label="Tuần qua">
        <WeeklySynthesisCard />
      </Section>

      <Section label="Thống kê">
        <AnalyticsPanel />
      </Section>

      <div className="pt-2">
        <p className="font-serif text-[15px] italic leading-snug text-muted-foreground">
          "Recovery cao — đẩy mạnh deep work buổi chiều."
        </p>
      </div>
    </aside>
  );
}

function Section({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      {label && (
        <div className="px-1 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
          {label}
        </div>
      )}
      {children}
    </section>
  );
}
