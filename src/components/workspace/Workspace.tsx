import { useEffect, useState } from "react";
import { Topbar } from "./Topbar";
import { LeftSidebar } from "./LeftSidebar";
import { ChatPane } from "@/components/chat/ChatPane";
import { RightSidebar } from "@/components/dashboard/RightSidebar";
import { ChatStoreProvider, useChatStore } from "@/lib/chat-store";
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
  return (
    <MemoryStoreProvider>
      <ChatStoreProvider>
        <WorkspaceInner />
      </ChatStoreProvider>
    </MemoryStoreProvider>
  );
}

function WorkspaceInner() {
  const w = useViewport();
  const isMobile = w < 768;
  const leftCollapsed = w >= 768 && w < 1280;
  const rightFloating = w < 1024;
  const [rightOpen, setRightOpen] = useState(false);
  const [leftMobileOpen, setLeftMobileOpen] = useState(false);
  const [leftDesktopHidden, setLeftDesktopHidden] = useState(false);
  const { newChat } = useChatStore();

  // ⌘\ toggle sidebar, ⌘N new chat
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key === "\\") {
        e.preventDefault();
        if (isMobile) setLeftMobileOpen((v) => !v);
        else setLeftDesktopHidden((v) => !v);
      }
      if (e.key.toLowerCase() === "n" && !e.shiftKey) {
        // Avoid hijacking browser new-window with shift
        e.preventDefault();
        newChat();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isMobile, newChat]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground">
      <Topbar
        onToggleRight={rightFloating ? () => setRightOpen((v) => !v) : undefined}
        onToggleLeft={isMobile ? () => setLeftMobileOpen((v) => !v) : () => setLeftDesktopHidden((v) => !v)}
      />

      <div className="flex flex-1 overflow-hidden">
        {/* Desktop sidebar */}
        {!isMobile && !leftDesktopHidden && <LeftSidebar collapsed={leftCollapsed} />}

        {/* Mobile drawer */}
        {isMobile && (
          <>
            <div
              className={cn(
                "fixed inset-0 z-40 bg-black/50 transition-opacity md:hidden",
                leftMobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
              )}
              onClick={() => setLeftMobileOpen(false)}
            />
            <div
              className={cn(
                "fixed inset-y-0 left-0 z-50 transform transition-transform duration-200 md:hidden",
                leftMobileOpen ? "translate-x-0" : "-translate-x-full",
              )}
            >
              <LeftSidebar onCloseMobile={() => setLeftMobileOpen(false)} />
            </div>
          </>
        )}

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
  );
}
