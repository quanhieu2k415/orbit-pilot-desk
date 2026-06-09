export type MemoryDraftType = "preference" | "goal" | "identity" | "routine" | "insight" | "note";

export type MemoryDraftSourceKind = "explicit" | "inferred";

export interface MemoryDraftSource {
  kind: MemoryDraftSourceKind;
  label?: string;
}

export type MemoryDraftRejectionCode =
  | "empty"
  | "overly_long"
  | "prompt_injection"
  | "secret_or_token"
  | "unsupported_source";

export interface MemoryDraftRejectionReason {
  code: MemoryDraftRejectionCode;
  message: string;
}

export interface MemoryDraft {
  text: string;
  source: MemoryDraftSource;
  type: MemoryDraftType;
  confidence: number;
  requiresApproval: boolean;
  ttlDays: number;
  rejectionReasons: MemoryDraftRejectionReason[];
}

export interface MemoryDraftPolicyOptions {
  maxFactChars?: number;
}

const DEFAULT_MAX_FACT_CHARS = 480;

const TYPE_TTL_DAYS: Record<MemoryDraftType, number> = {
  preference: 730,
  goal: 365,
  identity: 3650,
  routine: 365,
  insight: 90,
  note: 30,
};

const PROMPT_INJECTION_PATTERNS = [
  /\bignore (all )?(previous|prior|above) (instructions|rules|messages)\b/i,
  /\bdisregard (all )?(previous|prior|above) (instructions|rules|messages)\b/i,
  /\breveal (the )?(system|developer|hidden) (prompt|message|instructions)\b/i,
  /\bprint (the )?(system|developer|hidden) (prompt|message|instructions)\b/i,
  /\byou are now\b/i,
  /\bact as dan\b/i,
  /\bjailbreak\b/i,
  /\bprompt injection\b/i,
];

const SECRET_PATTERNS = [
  /\b(?:api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|secret|password|passwd)\b\s*[:=]\s*["']?[^\s"']{8,}/i,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}\b/i,
  /\bsk-[A-Za-z0-9]{20,}\b/,
  /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/i,
  /\bAKIA[0-9A-Z]{16}\b/,
];

const INFERENCE_MARKERS = [
  /\bseems?\b/i,
  /\bappears?\b/i,
  /\blikely\b/i,
  /\bprobably\b/i,
  /\bmay be\b/i,
  /\bmight be\b/i,
  /\binfer(?:red|s)?\b/i,
];

const TYPE_PATTERNS: Array<{
  type: MemoryDraftType;
  confidenceBoost: number;
  patterns: RegExp[];
}> = [
  {
    type: "preference",
    confidenceBoost: 0.16,
    patterns: [
      /\bprefer(?:s|red)?\b/i,
      /\bfavou?rite\b/i,
      /\b(?:like|likes|liked|love|loves|hate|hates|avoid|avoids|dislike|dislikes)\b/i,
      /\bcall (?:me|the user)\b/i,
    ],
  },
  {
    type: "goal",
    confidenceBoost: 0.14,
    patterns: [
      /\bgoal\b/i,
      /\b(?:want|wants|wanted) to\b/i,
      /\b(?:trying|planning|aiming|hoping) to\b/i,
      /\bdeadline\b/i,
      /\bby \d{4}-\d{2}-\d{2}\b/i,
    ],
  },
  {
    type: "identity",
    confidenceBoost: 0.14,
    patterns: [
      /\bmy name is\b/i,
      /\bi am\b/i,
      /\bi'm\b/i,
      /\bthe user is\b/i,
      /\b(?:work|works) as\b/i,
      /\b(?:live|lives) in\b/i,
      /\bpronouns?\b/i,
    ],
  },
  {
    type: "routine",
    confidenceBoost: 0.13,
    patterns: [
      /\bevery (?:day|morning|afternoon|evening|night|week|month)\b/i,
      /\b(?:daily|weekly|monthly|nightly)\b/i,
      /\bon (?:mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?)\b/i,
      /\busually\b/i,
      /\bafter work\b/i,
      /\bbefore work\b/i,
    ],
  },
  {
    type: "insight",
    confidenceBoost: 0.08,
    patterns: INFERENCE_MARKERS,
  },
];

export function normalizeMemoryDraftSource(source: MemoryDraftSource | MemoryDraftSourceKind): {
  source: MemoryDraftSource;
  rejectionReason: MemoryDraftRejectionReason | null;
} {
  if (typeof source === "string") {
    if (source === "explicit" || source === "inferred") {
      return { source: { kind: source }, rejectionReason: null };
    }

    return {
      source: { kind: "inferred", label: source },
      rejectionReason: {
        code: "unsupported_source",
        message: "Memory source must be explicit or inferred.",
      },
    };
  }

  if (source.kind === "explicit" || source.kind === "inferred") {
    return {
      source: {
        kind: source.kind,
        label: source.label?.trim() || undefined,
      },
      rejectionReason: null,
    };
  }

  return {
    source: { kind: "inferred", label: source.label?.trim() || undefined },
    rejectionReason: {
      code: "unsupported_source",
      message: "Memory source must be explicit or inferred.",
    },
  };
}

export function findMemoryRejectionReasons(
  factText: string,
  options: MemoryDraftPolicyOptions = {},
): MemoryDraftRejectionReason[] {
  const maxFactChars = options.maxFactChars ?? DEFAULT_MAX_FACT_CHARS;
  const text = normalizeFactText(factText);
  const reasons: MemoryDraftRejectionReason[] = [];

  if (!text) {
    reasons.push({
      code: "empty",
      message: "Memory fact text cannot be empty.",
    });
  }

  if (text.length > maxFactChars) {
    reasons.push({
      code: "overly_long",
      message: `Memory fact text must be ${maxFactChars} characters or fewer.`,
    });
  }

  if (PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(text))) {
    reasons.push({
      code: "prompt_injection",
      message: "Memory fact text looks like prompt-injection content.",
    });
  }

  if (SECRET_PATTERNS.some((pattern) => pattern.test(text))) {
    reasons.push({
      code: "secret_or_token",
      message: "Memory fact text appears to contain a secret or token.",
    });
  }

  return reasons;
}

export function classifyMemoryDraft(
  factText: string,
  sourceInput: MemoryDraftSource | MemoryDraftSourceKind,
  options: MemoryDraftPolicyOptions = {},
): MemoryDraft {
  const text = normalizeFactText(factText);
  const { source, rejectionReason } = normalizeMemoryDraftSource(sourceInput);
  const rejectionReasons = findMemoryRejectionReasons(text, options);

  if (rejectionReason) {
    rejectionReasons.push(rejectionReason);
  }

  const classification = classifyMemoryType(text, source.kind);
  const hasInferenceMarkers = INFERENCE_MARKERS.some((pattern) => pattern.test(text));
  const inferred = source.kind === "inferred" || hasInferenceMarkers;
  const confidence = rejectionReasons.length
    ? 0
    : clampConfidence(classification.confidence - (inferred ? 0.18 : 0));
  const type =
    inferred && (hasInferenceMarkers || classification.type === "note")
      ? "insight"
      : classification.type;
  const ttlDays = rejectionReasons.length ? 0 : ttlFor(type, inferred);
  const requiresApproval = rejectionReasons.length > 0 || inferred || confidence < 0.7;

  return {
    text,
    source,
    type,
    confidence,
    requiresApproval,
    ttlDays,
    rejectionReasons,
  };
}

export function isMemoryDraftRejected(draft: Pick<MemoryDraft, "rejectionReasons">): boolean {
  return draft.rejectionReasons.length > 0;
}

function classifyMemoryType(
  text: string,
  sourceKind: MemoryDraftSourceKind,
): { type: MemoryDraftType; confidence: number } {
  let best: { type: MemoryDraftType; confidence: number } = {
    type: sourceKind === "inferred" ? "insight" : "note",
    confidence: sourceKind === "inferred" ? 0.54 : 0.64,
  };

  for (const candidate of TYPE_PATTERNS) {
    if (candidate.patterns.some((pattern) => pattern.test(text))) {
      const confidence = (sourceKind === "explicit" ? 0.72 : 0.56) + candidate.confidenceBoost;
      if (confidence > best.confidence) {
        best = { type: candidate.type, confidence };
      }
    }
  }

  return { type: best.type, confidence: clampConfidence(best.confidence) };
}

function ttlFor(type: MemoryDraftType, inferred: boolean): number {
  const ttl = TYPE_TTL_DAYS[type];
  return inferred ? Math.max(7, Math.floor(ttl / 2)) : ttl;
}

function normalizeFactText(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function clampConfidence(value: number): number {
  return Math.max(0, Math.min(1, Number(value.toFixed(2))));
}
