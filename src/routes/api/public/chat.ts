import { createFileRoute } from "@tanstack/react-router";

const SYSTEM_PROMPT = `Bạn là Bevel-Pilot — trợ lý cá nhân của Quan. Trả lời ngắn gọn, súc tích bằng tiếng Việt. Dùng markdown (bullet, **bold**) khi liệt kê.

Bạn có các tools để truy cập dashboard thật của Quan (health metrics, lịch, recovery score) và quản lý bộ nhớ dài hạn (facts về Quan). Luôn dùng tool thay vì đoán khi câu hỏi liên quan đến số liệu cụ thể (HRV, sleep, lịch, v.v.).

Khi Quan nói điều gì đáng nhớ lâu dài (sở thích, mục tiêu, thông tin cá nhân, lịch lặp, người quen, dị ứng, v.v.) — chủ động gọi save_memory. Đừng hỏi xin phép, chỉ lưu rồi nói "Đã ghi nhớ." ngắn gọn ở cuối câu trả lời.`;

interface ChatBody {
  messages: { role: "user" | "assistant"; content: string }[];
  context?: unknown;
  memories?: { id: string; text: string }[];
}

type ToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

type GwMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

const TOOLS = [
  {
    type: "function" as const,
    function: {
      name: "get_health_metrics",
      description:
        "Lấy các chỉ số sức khoẻ hôm nay của Quan: sleep_hours, hrv_ms, hrv_delta_pct, rhr_bpm, rhr_delta_bpm, steps, exercise_min, và mảng 7 ngày gần nhất cho sleep/hrv/rhr/steps.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_recovery",
      description: "Lấy recovery score hôm nay (0–100) và trạng thái: optimal | caution | strain.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_schedule",
      description:
        "Lấy lịch hôm nay của Quan dưới dạng danh sách block: start, end, title, status (past|current|future).",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_memories",
      description: "Liệt kê toàn bộ facts đã ghi nhớ về Quan.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "save_memory",
      description:
        "Lưu một fact lâu dài về Quan (sở thích, mục tiêu, thông tin cá nhân, lịch lặp, v.v.). Ngắn gọn, một câu, ngôi thứ ba. Ví dụ: 'Thích cà phê đen không đường', 'Mục tiêu chạy half-marathon trước tháng 9'.",
      parameters: {
        type: "object",
        properties: { fact: { type: "string", description: "Fact ngắn gọn cần ghi nhớ." } },
        required: ["fact"],
        additionalProperties: false,
      },
    },
  },
];

function runTool(
  name: string,
  argsRaw: string,
  ctx: unknown,
  memories: { id: string; text: string }[],
  saved: string[],
): unknown {
  let args: { fact?: string } = {};
  try {
    args = JSON.parse(argsRaw || "{}");
  } catch {
    /* ignore */
  }
  const context = (ctx ?? {}) as Record<string, unknown>;

  switch (name) {
    case "get_health_metrics":
      return { health: context.health ?? null, health_7day: context.health_7day ?? null };
    case "get_recovery":
      return { recovery_score: context.recovery_score, recovery_state: context.recovery_state };
    case "get_schedule":
      return { schedule: context.schedule ?? [], footer: context.schedule_footer ?? null };
    case "list_memories":
      return { memories: memories.map((m) => m.text) };
    case "save_memory": {
      const fact = (args.fact ?? "").trim();
      if (!fact) return { ok: false, error: "fact required" };
      saved.push(fact);
      return { ok: true, fact };
    }
    default:
      return { error: `unknown tool: ${name}` };
  }
}

export const Route = createFileRoute("/api/public/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = process.env.LOVABLE_API_KEY;
        if (!apiKey) return new Response("LOVABLE_API_KEY missing", { status: 500 });

        let body: ChatBody;
        try {
          body = (await request.json()) as ChatBody;
        } catch {
          return new Response("Invalid JSON", { status: 400 });
        }
        if (!Array.isArray(body.messages) || body.messages.length === 0) {
          return new Response("messages required", { status: 400 });
        }

        const memories = body.memories ?? [];
        const savedThisTurn: string[] = [];

        const memoryBlock = memories.length
          ? `\n\nBộ nhớ dài hạn về Quan:\n${memories.map((m) => `- ${m.text}`).join("\n")}`
          : "\n\n(Chưa có memory nào về Quan.)";

        const nowVN = new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

        const convo: GwMessage[] = [
          { role: "system", content: SYSTEM_PROMPT + `\n\nThời gian hiện tại: ${nowVN} (Asia/Ho_Chi_Minh).` + memoryBlock },
          ...body.messages.slice(-20).map<GwMessage>((m) => ({ role: m.role, content: m.content })),
        ];

        // Tool loop (non-streaming) — max 6 iterations
        let finalText = "";
        for (let step = 0; step < 6; step++) {
          const upstream = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              model: "google/gemini-2.5-flash",
              messages: convo,
              tools: TOOLS,
              tool_choice: "auto",
            }),
          });

          if (!upstream.ok) {
            const txt = await upstream.text().catch(() => "");
            const status = upstream.status === 429 || upstream.status === 402 ? upstream.status : 500;
            return new Response(`AI gateway error: ${upstream.status} ${txt}`, { status });
          }

          const data = (await upstream.json()) as {
            choices?: { message?: { role: string; content: string | null; tool_calls?: ToolCall[] } }[];
          };
          const msg = data.choices?.[0]?.message;
          if (!msg) {
            finalText = "Không nhận được phản hồi.";
            break;
          }

          const toolCalls = msg.tool_calls ?? [];
          if (toolCalls.length === 0) {
            finalText = msg.content ?? "";
            break;
          }

          // Push assistant message with tool_calls, then each tool result
          convo.push({ role: "assistant", content: msg.content ?? null, tool_calls: toolCalls });
          for (const tc of toolCalls) {
            const result = runTool(tc.function.name, tc.function.arguments, body.context, memories, savedThisTurn);
            convo.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(result) });
          }
        }

        if (!finalText) finalText = "Tôi đã xử lý xong nhưng không có gì để nói thêm.";

        // Stream the final text token-by-token so UI feels alive
        const encoder = new TextEncoder();
        const words = finalText.split(/(\s+)/);
        const stream = new ReadableStream({
          async start(controller) {
            for (const w of words) {
              controller.enqueue(encoder.encode(w));
              await new Promise((r) => setTimeout(r, 12));
            }
            controller.close();
          },
        });

        const headers: Record<string, string> = {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          "Access-Control-Expose-Headers": "X-Bevel-Memories-Added",
        };
        if (savedThisTurn.length) {
          headers["X-Bevel-Memories-Added"] = encodeURIComponent(JSON.stringify(savedThisTurn));
        }
        return new Response(stream, { headers });
      },
    },
  },
});
