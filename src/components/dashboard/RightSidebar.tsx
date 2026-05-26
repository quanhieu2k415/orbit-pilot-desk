import { RecoveryCard } from "./RecoveryCard";
import { MetricGrid } from "./MetricGrid";
import { ScheduleList } from "./ScheduleList";
import { StreakStrip } from "./StreakStrip";

export function RightSidebar() {
  return (
    <aside className="bp-scroll flex h-full w-full shrink-0 flex-col gap-5 overflow-y-auto border-l border-border bg-background p-4 xl:w-[360px]">
      <Section label="Hôm nay">
        <RecoveryCard />
      </Section>

      <Section>
        <MetricGrid />
      </Section>

      <Section>
        <div className="rounded-[14px] border border-border bg-card p-4">
          <ScheduleList />
        </div>
      </Section>

      <Section>
        <StreakStrip />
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
