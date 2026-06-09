import { createFileRoute } from "@tanstack/react-router";
import { Workspace } from "@/components/workspace/Workspace";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Buddy Pilot — Personal AI Workspace" },
      {
        name: "description",
        content:
          "Chat with your AI assistant while your health metrics and today's schedule stay in view.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  return <Workspace />;
}
