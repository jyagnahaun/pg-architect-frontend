// src/stores/chat-thread.store.ts
// Shared, persisted chat thread.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { UIMessage } from "ai";
import apiClient from "@/types/apiClient";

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
  currentThreadId: string | null;
  messages: UIMessage[];
  pendingPrompt: string | null;
  contextSource: ContextSource;
  repoScan: RepoScanContext | null;
  initialize: () => Promise<void>;
  syncMessages: () => Promise<void>;
  setMessages: (messages: UIMessage[]) => void;
  setPendingPrompt: (p: string | null) => void;
  setContextSource: (s: ContextSource) => void;
  setRepoScan: (r: RepoScanContext | null) => void;
  reset: () => void;
}

export const useChatThreadStore = create<ChatThreadState>()(
  persist(
    (set, get) => ({
      currentThreadId: null,
      messages: [],
      pendingPrompt: null,
      contextSource: "schema",
      repoScan: null,
      initialize: async () => {
        try {
          const res = await apiClient.get("/chat/threads");
          if (res.data?.success && res.data.data.length > 0) {
            // Use the most recent thread
            const thread = res.data.data[0];
            const msgRes = await apiClient.get(`/chat/threads/${thread.id}/messages`);
            set({
              currentThreadId: thread.id,
              messages: msgRes.data?.success ? msgRes.data.data : []
            });
          } else {
            // Create default thread
            const newThreadRes = await apiClient.post("/chat/threads", { name: "Main Chat Thread" });
            if (newThreadRes.data?.success) {
              set({
                currentThreadId: newThreadRes.data.data.id,
                messages: []
              });
            }
          }
        } catch (err) {
          console.error("Failed to load chat history from database:", err);
        }
      },
      syncMessages: async () => {
        const threadId = get().currentThreadId;
        const messages = get().messages;
        if (!threadId || messages.length === 0) return;

        try {
          // Fetch existing messages to find out what we need to append
          const existingRes = await apiClient.get(`/chat/threads/${threadId}/messages`);
          const existingCount = existingRes.data?.success ? existingRes.data.data.length : 0;

          if (messages.length > existingCount) {
            const newMsgs = messages.slice(existingCount);
            for (const msg of newMsgs) {
              await apiClient.post(`/chat/threads/${threadId}/messages`, {
                role: msg.role,
                content: msg.parts
                  ? msg.parts
                      .filter((p) => p.type === "text")
                      .map((p) => (p as any).text)
                      .join("\n")
                  : (msg as any).content || "",
                message_type: msg.role === 'user' ? 'text' : 'assistant',
                tool_calls: (msg as any).toolCalls,
                tool_outputs: (msg as any).toolOutputs
              });
            }
          }
        } catch (err) {
          console.error("Failed to sync chat messages to database:", err);
        }
      },
      setMessages: (messages) => set({ messages }),
      setPendingPrompt: (pendingPrompt) => set({ pendingPrompt }),
      setContextSource: (contextSource) => set({ contextSource }),
      setRepoScan: (repoScan) => set({ repoScan }),
      reset: async () => {
        const threadId = get().currentThreadId;
        set({ messages: [], pendingPrompt: null });
        if (threadId) {
          try {
            await apiClient.delete(`/chat/threads/${threadId}`);
            // Create a new active thread
            const newThreadRes = await apiClient.post("/chat/threads", { name: "Main Chat Thread" });
            if (newThreadRes.data?.success) {
              set({ currentThreadId: newThreadRes.data.data.id });
            }
          } catch (err) {
            console.error("Failed to reset chat thread on backend:", err);
          }
        }
      },
    }),
    {
      name: "db-architect-chat-thread",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        currentThreadId: state.currentThreadId,
        contextSource: state.contextSource,
        repoScan: state.repoScan,
      }),
    }
  )
);
