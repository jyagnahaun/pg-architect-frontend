// src/stores/chat-thread.store.ts
// Shared, in-memory chat thread (no persistence).
import { create } from "zustand";
import type { UIMessage } from "ai";

export type ContextSource = "schema" | "repo" | "both";

interface ScanFile {
  path: string;
  content: string;
  kind: "sql" | "key";
  truncated: boolean;
}

export interface RepoScanContext {
  fullName: string;
  branch: string;
  files: ScanFile[];
}

interface ChatThreadState {
  messages: UIMessage[];
  pendingPrompt: string | null;
  contextSource: ContextSource;
  repoScan: RepoScanContext | null;
  setMessages: (messages: UIMessage[]) => void;
  setPendingPrompt: (p: string | null) => void;
  setContextSource: (s: ContextSource) => void;
  setRepoScan: (r: RepoScanContext | null) => void;
  reset: () => void;
}

export const useChatThreadStore = create<ChatThreadState>((set) => ({
  messages: [],
  pendingPrompt: null,
  contextSource: "schema",
  repoScan: null,
  setMessages: (messages) => set({ messages }),
  setPendingPrompt: (pendingPrompt) => set({ pendingPrompt }),
  setContextSource: (contextSource) => set({ contextSource }),
  setRepoScan: (repoScan) => set({ repoScan }),
  reset: () => set({ messages: [], pendingPrompt: null }),
}));
