import { useEffect, useState } from "react";
import { Topbar } from "./Topbar";
import { LeftSidebar } from "./LeftSidebar";
import { ChatPane } from "@/components/chat/ChatPane";
import { RightSidebar } from "@/components/dashboard/RightSidebar";
import { ChatStoreProvider } from "@/lib/chat-store";
import { MemoryStoreProvider } from "@/lib/memory-store";

import { cn } from "@/lib/utils";

function useViewport() {
  const [w, setW] = useState<number>(() => (typeof window !== "undefined" ? window.innerWidth : 1440));
  useEffect(() => {
    const fn = () => setW(window.innerWidth);
    window.addEventListener("resize", fn);
    return () => window.removeEventListener("resize", fn);
  }, []);
  return w;
}

export function Workspace() {
  const w = useViewport();
  const leftCollapsed = w < 1280;
  const rightFloating = w < 1024;
  const [rightOpen, setRightOpen] = useState(false);

  return (
    <MemoryStoreProvider>
      <ChatStoreProvider>

      <div className="flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground">
        <Topbar onToggleRight={rightFloating ? () => setRightOpen((v) => !v) : undefined} />

        <div className="flex flex-1 overflow-hidden">
          <LeftSidebar collapsed={leftCollapsed} />

          <ChatPane />

          {!rightFloating && <RightSidebar />}

          {rightFloating && (
            <>
              <div
                className={cn(
                  "fixed inset-0 z-40 bg-black/40 transition-opacity",
                  rightOpen ? "opacity-100" : "pointer-events-none opacity-0",
                )}
                onClick={() => setRightOpen(false)}
              />
              <div
                className={cn(
                  "fixed inset-y-0 right-0 z-50 w-[340px] max-w-[90vw] transform transition-transform duration-200",
                  rightOpen ? "translate-x-0" : "translate-x-full",
                )}
              >
                <RightSidebar />
              </div>
            </>
          )}
        </div>
      </div>
      </ChatStoreProvider>
    </MemoryStoreProvider>

  );
}
