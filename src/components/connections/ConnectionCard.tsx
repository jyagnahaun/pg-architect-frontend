// src/components/connections/ConnectionCard.tsx
import { Check, Trash2 } from "lucide-react";
import { useConnectionStore, type ConnectionEntry } from "@/stores/connection.store";
import { cn } from "@/lib/cn";

interface Props {
  connection: ConnectionEntry;
}

export function ConnectionCard({ connection }: Props) {
  const activeId = useConnectionStore((s) => s.activeConnectionId);
  const setActive = useConnectionStore((s) => s.setActive);
  const remove = useConnectionStore((s) => s.removeConnection);
  const isActive = activeId === connection.id;
  const needsPassword = !connection.password;

  return (
    <div
      className={cn(
        "glass-card p-4 flex items-center justify-between",
        isActive && "border-[#3b82f6]/60",
      )}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <div className="text-sm font-medium truncate">{connection.label}</div>
          {isActive && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#3b82f6]/20 text-[#3b82f6]">
              ACTIVE
            </span>
          )}
          {needsPassword && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#f59e0b]/20 text-[#f59e0b]">
              PASSWORD NEEDED
            </span>
          )}
        </div>
        <div className="text-xs text-[#8b949e] mt-1 truncate">
          {connection.username}@{connection.host}:{connection.port}/{connection.database}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActive(connection.id)}
          className="rounded-md border border-white/8 bg-[#161b22] px-2 py-1 text-xs hover:bg-[#1f2937]"
        >
          <Check className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => remove(connection.id)}
          className="rounded-md border border-white/8 bg-[#161b22] px-2 py-1 text-xs text-[#ef4444] hover:bg-[#1f2937]"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
