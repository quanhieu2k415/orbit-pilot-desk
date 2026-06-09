export interface AgentTraceEvent {
  trace_id: string;
  sequence: number;
  timestamp: string;
  event: string;
  details: Record<string, unknown>;
}

export interface AgentTrace {
  id: string;
  events: AgentTraceEvent[];
  record: (event: string, details?: Record<string, unknown>) => void;
}

// Per-event console logging is opt-in: it floods the dev server stdout (~8
// events per chat request). The structured `events` array is always populated
// and is the real consumer (eval/debug). Set AGENT_TRACE_LOG=1 to also print.
const TRACE_LOG_ENABLED = process.env.AGENT_TRACE_LOG === "1";

export function createAgentTrace(): AgentTrace {
  const id = createTraceId();
  const events: AgentTraceEvent[] = [];

  return {
    id,
    events,
    record(event, details = {}) {
      const traceEvent = {
        trace_id: id,
        sequence: events.length + 1,
        timestamp: new Date().toISOString(),
        event,
        details,
      };
      events.push(traceEvent);
      if (TRACE_LOG_ENABLED) console.info("[AgentTrace]", JSON.stringify(traceEvent));
    },
  };
}

function createTraceId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.randomUUID) return `trace_${cryptoApi.randomUUID()}`;
  return `trace_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
