// src/components/connections/ConnectionCard.tsx
import { useState } from "react";
import { Check, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useConnectionStore, type ConnectionEntry } from "@/stores/connection.store";
import { cn } from "@/lib/cn";

interface Props {
  connection: ConnectionEntry;
}

export function ConnectionCard({ connection }: Props) {
  const activeId = useConnectionStore((s) => s.activeConnectionId);
  const setActive = useConnectionStore((s) => s.setActive);
  const remove = useConnectionStore((s) => s.removeConnection);
  const updateConnection = useConnectionStore((s) => s.updateConnection);
  const [pwd, setPwd] = useState("");

  const isActive = activeId === connection.id;
  const needsPassword = !connection.password;

  return (
    <div
  onClick={() => setActive(connection.id)}
  className={cn(
    "group glass-card p-4 flex flex-col gap-3 cursor-pointer transition-all duration-200",
    isActive
      ? "border-[#3b82f6]/60 shadow-[0_0_0_1px_rgba(59,130,246,0.4)]"
      : "hover:border-[#3b82f6]/30 hover:shadow-lg hover:-translate-y-0.5",
  )}
>
  <div className="flex items-center justify-between">
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <div
          className={cn(
            "h-2 w-2 rounded-full transition-colors flex-shrink-0",
            isActive
              ? "bg-green-500"
              : "bg-[#6b7280] group-hover:bg-[#3b82f6]",
          )}
        />

        <div className="text-sm font-medium truncate">
          {connection.label}
        </div>

        <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-white/5 border border-white/8 text-[#8b949e]">
          {connection.dbType ?? "postgresql"}
        </span>

        {isActive && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#3b82f6]/20 text-[#3b82f6]">
            ACTIVE
          </span>
        )}

        {needsPassword && connection.dbType !== "sqlite" && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#f59e0b]/20 text-[#f59e0b]">
            PASSWORD NEEDED
          </span>
        )}
      </div>

      <div className="text-xs text-[#8b949e] mt-1 truncate">
        {connection.dbType === "sqlite"
          ? connection.database
          : `${connection.username}@${connection.host}:${connection.port}/${connection.database}`}
      </div>
    </div>

    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          remove(connection.id);
        }}
        className="rounded-md border border-white/8 bg-[#161b22] px-2 py-1 text-xs text-[#ef4444] hover:bg-[#1f2937] transition cursor-pointer"
      >
        <Trash2 className="h-3 w-3" />
      </button>
    </div>
  </div>

  {needsPassword && connection.dbType !== "sqlite" && (
    <div
      onClick={(e) => e.stopPropagation()}
      className="pt-2 border-t border-white/5 flex gap-2 items-center"
    >
      <input
        type="password"
        placeholder="Enter password for this session..."
        value={pwd}
        onChange={(e) => setPwd(e.target.value)}
        className="flex-1 rounded bg-[#0a0c10] border border-white/8 px-2 py-1.5 text-xs focus:outline-none focus:border-[#3b82f6] text-[#e6edf3] transition"
      />

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();

          if (pwd) {
            updateConnection(connection.id, { password: pwd });
            toast.success("Password set for this session");
          }
        }}
        className="rounded bg-[#3b82f6] text-white px-3 py-1.5 text-[11px] font-medium hover:bg-[#2563eb] transition cursor-pointer"
      >
        Connect to DB
      </button>
    </div>
  )}
</div>
  );
}
