import { useEffect, useState } from "react";
import { useReducedMotion } from "./useReducedMotion";

export function useStreamText(full: string, cadenceMs = 25): { text: string; done: boolean } {
  const reduced = useReducedMotion();
  const [text, setText] = useState(reduced ? full : "");
  const [done, setDone] = useState(reduced);

  useEffect(() => {
    if (reduced) {
      setText(full);
      setDone(true);
      return;
    }
    setText("");
    setDone(false);
    const tokens = full.split(/(\s+)/);
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      if (i >= tokens.length) {
        setText(full);
        setDone(true);
        window.clearInterval(id);
        return;
      }
      setText(tokens.slice(0, i).join(""));
    }, cadenceMs);
    return () => window.clearInterval(id);
  }, [full, cadenceMs, reduced]);

  return { text, done };
}
