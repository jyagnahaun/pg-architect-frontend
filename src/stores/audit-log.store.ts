// src/stores/audit-log.store.ts
// Append-only, hash-chained audit log persisted to localStorage.
// No update/delete API exposed. Tamper is detectable via verifyChain().
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { nanoid } from "nanoid";

export type AuditKind =
  | "suggestion"        // AI produced a migration / index / policy suggestion
  | "simulation"        // Migration Simulator was run
  | "review"            // Auto Reviewer ran against a migration
  | "audit"             // DB Auditor produced a report
  | "drift-detected"    // Drift Monitor raised an alert
  | "approval"          // Human approved a suggested action
  | "rejection"         // Human rejected a suggested action
  | "execution"         // A previously approved migration was executed (Phase 5)
  | "pr-opened";        // A PR was opened to the repo

export interface AuditEntry {
  id: string;
  ts: string;
  actor: string;            // user identifier or "system"
  kind: AuditKind;
  connectionId?: string;
  payload: unknown;         // structured per kind
  prevHash: string;         // hash of previous entry (or "GENESIS")
  hash: string;             // hash(prevHash + canonical(payload) + ts + id + kind)
}

function cyrb53(str: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

function computeHash(e: Omit<AuditEntry, "hash">): string {
  return cyrb53(`${e.prevHash}|${e.id}|${e.ts}|${e.kind}|${e.actor}|${JSON.stringify(e.payload)}`);
}

interface AuditLogState {
  entries: AuditEntry[];
  append: (input: { kind: AuditKind; actor?: string; connectionId?: string; payload: unknown }) => AuditEntry;
  list: (filter?: { kind?: AuditKind; connectionId?: string; from?: string; to?: string }) => AuditEntry[];
  /** Verify the hash chain. Returns { ok, brokenAt? }. */
  verifyChain: () => { ok: boolean; brokenAt?: string };
}

export const useAuditLogStore = create<AuditLogState>()(
  persist(
    immer((set, get) => ({
      entries: [],
      append: ({ kind, actor = "user", connectionId, payload }) => {
        const id = nanoid();
        const ts = new Date().toISOString();
        const prev = get().entries[get().entries.length - 1];
        const prevHash = prev ? prev.hash : "GENESIS";
        const base = { id, ts, actor, kind, connectionId, payload, prevHash };
        const entry: AuditEntry = { ...base, hash: computeHash(base) };
        set((state) => {
          state.entries.push(entry);
        });
        return entry;
      },
      list: (filter) => {
        const from = filter?.from ? Date.parse(filter.from) : -Infinity;
        const to = filter?.to ? Date.parse(filter.to) : Infinity;
        return get().entries.filter((e) => {
          if (filter?.kind && e.kind !== filter.kind) return false;
          if (filter?.connectionId && e.connectionId !== filter.connectionId) return false;
          const t = Date.parse(e.ts);
          return t >= from && t <= to;
        });
      },
      verifyChain: () => {
        let prev = "GENESIS";
        for (const e of get().entries) {
          if (e.prevHash !== prev) return { ok: false, brokenAt: e.id };
          const expected = computeHash({
            id: e.id, ts: e.ts, actor: e.actor, kind: e.kind,
            connectionId: e.connectionId, payload: e.payload, prevHash: e.prevHash,
          });
          if (expected !== e.hash) return { ok: false, brokenAt: e.id };
          prev = e.hash;
        }
        return { ok: true };
      },
    })),
    {
      name: "schemapilot-audit-log",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
