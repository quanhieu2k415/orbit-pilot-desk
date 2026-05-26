import { forwardRef } from "react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { mock } from "@/lib/mock";
import { MessageSquare, Sparkles } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export const CommandPalette = forwardRef<HTMLInputElement, Props>(function CommandPalette(
  { open, onOpenChange },
  _ref,
) {
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Hỏi hoặc ra lệnh..." />
      <CommandList>
        <CommandEmpty>Không có kết quả.</CommandEmpty>
        <CommandGroup heading="Gợi ý">
          {mock.suggestions.map((s) => (
            <CommandItem key={s} onSelect={() => onOpenChange(false)}>
              <Sparkles className="h-3.5 w-3.5 text-violet" />
              {s}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Gần đây">
          {mock.chat_history.map((c) => (
            <CommandItem key={c.id} onSelect={() => onOpenChange(false)}>
              <MessageSquare className="h-3.5 w-3.5 text-tertiary" />
              {c.title}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
});
