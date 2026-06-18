// src/stores/custom-conventions.store.ts
// User-defined schema conventions the AI must enforce.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export interface CustomConventions {
  enabled: boolean;
  pkType: string; // e.g. "uuid", "bigserial", "" (unset)
  namingPattern: string; // e.g. "snake_case", "camelCase", ""
  requiredAuditColumns: string[]; // e.g. ["created_at", "updated_at", "created_by"]
  rules: string; // free-form additional rules
}

interface State extends CustomConventions {
  setAll: (c: Partial<CustomConventions>) => void;
  reset: () => void;
}

const DEFAULTS: CustomConventions = {
  enabled: false,
  pkType: "",
  namingPattern: "",
  requiredAuditColumns: [],
  rules: "",
};

export const useCustomConventionsStore = create<State>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      setAll: (c) => set((s) => ({ ...s, ...c })),
      reset: () => set({ ...DEFAULTS }),
    }),
    {
      name: "db-architect-custom-conventions",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);

export function formatCustomConventionsForPrompt(c: CustomConventions): string | null {
  if (!c.enabled) return null;
  const lines: string[] = ["USER-DEFINED CUSTOM CONVENTIONS (MANDATORY — override auto-detected conventions):"];
  if (c.pkType) lines.push(`- Primary key type: ${c.pkType}`);
  if (c.namingPattern) lines.push(`- Naming pattern: ${c.namingPattern}`);
  if (c.requiredAuditColumns.length > 0)
    lines.push(`- Required audit columns on every new table: ${c.requiredAuditColumns.join(", ")}`);
  if (c.rules.trim()) lines.push(`- Additional rules:\n${c.rules.trim()}`);
  if (lines.length === 1) return null;
  lines.push(
    "You MUST validate every proposed migration against these rules. If a request would violate them, point it out before calling propose_sql, and either adjust the DDL to comply or ask the user how to proceed.",
  );
  return lines.join("\n");
}
