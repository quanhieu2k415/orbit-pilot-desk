export type AgentRiskTier = "low" | "moderate" | "high" | "destructive";

export type MutatingAgentToolName =
  | "save_memory"
  | "create_task"
  | "create_reminder"
  | "capture_note"
  | "cal_create_event"
  | "cal_update_event"
  | "cal_delete_event"
  | "journal_log";

export interface AgentActionProposal {
  action_id: string;
  tool_name: MutatingAgentToolName;
  risk_tier: AgentRiskTier;
  payload: Record<string, unknown>;
  requires_approval: boolean;
  reason: string;
}

export interface AgentActionSummary {
  action_id: string;
  tool_name: MutatingAgentToolName;
  risk_tier: AgentRiskTier;
  requires_approval: boolean;
  reason: string;
  payload_fields: string[];
  payload: Record<string, unknown>;
  /** Set when a non-approval action was already run server-side. */
  executed?: boolean;
}

const MUTATING_TOOL_RISKS: Record<MutatingAgentToolName, AgentRiskTier> = {
  save_memory: "low",
  create_task: "moderate",
  create_reminder: "moderate",
  capture_note: "moderate",
  cal_create_event: "high",
  cal_update_event: "high",
  cal_delete_event: "destructive",
  journal_log: "moderate",
};

// Approval gating follows the user's "việc nhẹ tự làm, việc nặng hỏi" rule:
// low/moderate-risk mutations run immediately; only high/destructive ones
// (calendar writes/deletes that touch the real Google Calendar) need a click.
const TIER_REQUIRES_APPROVAL: Record<AgentRiskTier, boolean> = {
  low: false,
  moderate: false,
  high: true,
  destructive: true,
};

const MUTATING_TOOL_REASONS: Record<MutatingAgentToolName, string> = {
  save_memory: "Lưu fact dài hạn về Quan — chạy tự động.",
  create_task: "Tạo task — chạy tự động.",
  create_reminder: "Tạo Apple Reminder — chạy tự động.",
  capture_note: "Ghi note nhanh — chạy tự động.",
  cal_create_event: "Tạo event Google Calendar — cần Quan duyệt trước.",
  cal_update_event: "Sửa event Google Calendar — cần Quan duyệt trước.",
  cal_delete_event: "Xoá event Google Calendar — không undo được, cần Quan duyệt.",
  journal_log: "Ghi journal trạng thái — chạy tự động.",
};

export function isMutatingAgentTool(name: string): name is MutatingAgentToolName {
  return Object.prototype.hasOwnProperty.call(MUTATING_TOOL_RISKS, name);
}

export function parseToolPayload(argsRaw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(argsRaw || "{}") as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    /* fall through */
  }
  return {};
}

export function createActionProposal(
  toolName: MutatingAgentToolName,
  argsRaw: string,
): AgentActionProposal {
  const riskTier = MUTATING_TOOL_RISKS[toolName];
  return {
    action_id: createActionId(),
    tool_name: toolName,
    risk_tier: riskTier,
    payload: parseToolPayload(argsRaw),
    requires_approval: TIER_REQUIRES_APPROVAL[riskTier],
    reason: MUTATING_TOOL_REASONS[toolName],
  };
}

export function summarizeActionForHeader(proposal: AgentActionProposal): AgentActionSummary {
  return {
    action_id: proposal.action_id,
    tool_name: proposal.tool_name,
    risk_tier: proposal.risk_tier,
    requires_approval: proposal.requires_approval,
    reason: proposal.reason,
    payload_fields: Object.keys(proposal.payload).sort(),
    payload: proposal.payload,
  };
}

export function summarizePayloadShape(payload: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(payload)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => [key, describeValue(value)]),
  );
}

function describeValue(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return `array:${value.length}`;
  return typeof value;
}

function createActionId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.randomUUID) return `act_${cryptoApi.randomUUID()}`;
  return `act_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
