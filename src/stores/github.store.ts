// src/stores/github.store.ts
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { AIGenerationOutput } from "@/types/migration.types";
import apiClient from "@/types/apiClient";

export interface GithubRepo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  default_branch: string;
  description: string | null;
}

export interface ScanResult {
  branch: string;
  fileCount: number;
  truncated: boolean;
  topLevel: string[];
  files: Array<{ path: string; content: string; truncated: boolean; kind: "sql" | "key" }>;
}

export interface ProposalOutput extends AIGenerationOutput {
  sourceFiles?: string[];
}

interface GithubState {
  token: string | null;
  user: { login: string; avatar_url: string } | null;
  selectedRepo: GithubRepo | null;
  selectedRepos: GithubRepo[];
  scan: ScanResult | null;
  proposal: ProposalOutput | null;
  extraPrompt: string;
  dbRepoId: string | null; // Database linked repo ID
  initialize: () => Promise<void>;
  setAuth: (token: string, user: { login: string; avatar_url: string }) => void;
  setSelectedRepo: (repo: GithubRepo | null) => void;
  setSelectedRepos: (repos: GithubRepo[]) => Promise<void>;
  setScan: (scan: ScanResult | null) => Promise<void>;
  setProposal: (proposal: ProposalOutput | null) => void;
  setExtraPrompt: (prompt: string) => void;
  signOut: () => void;
}

export const useGithubStore = create<GithubState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      selectedRepo: null,
      selectedRepos: [],
      scan: null,
      proposal: null,
      extraPrompt: "",
      dbRepoId: null,
      initialize: async () => {
        // Remove any legacy GitHub token that older builds stored in localStorage.
        try {
          if (typeof window !== "undefined") {
            const raw = window.localStorage.getItem("schemapilot-github");
            if (raw) {
              const parsed = JSON.parse(raw) as { state?: Record<string, unknown> };
              if (parsed?.state && ("token" in parsed.state || "user" in parsed.state)) {
                delete parsed.state.token;
                delete parsed.state.user;
                window.localStorage.setItem("schemapilot-github", JSON.stringify(parsed));
              }
            }
          }
        } catch {
          // ignore cleanup errors
        }
        const token = get().token;
        const selected = get().selectedRepo;
        if (!token || !selected) return;

        try {
          // Verify if this repo is linked in the database
          const res = await apiClient.get("/github/repos");
          if (res.data?.success) {
            const found = res.data.data.find(
              (r: any) => r.owner === selected.full_name.split("/")[0] && r.name === selected.name
            );
            if (found) {
              set({ dbRepoId: found.id });
            }
          }
        } catch (err) {
          console.error("Failed to initialize github repo state:", err);
        }
      },
      setAuth: (token, user) => set({ token, user }),
      setSelectedRepo: (repo) => {
        set({ selectedRepo: repo });
        if (repo) {
          // Link this repo to the database
          const token = get().token;
          if (token) {
            const [owner, name] = repo.full_name.split("/");
            apiClient.post("/github/repos", {
              owner,
              name,
              accessToken: token,
              installationId: 0
            }).then((res) => {
              if (res.data?.success) {
                set({ dbRepoId: res.data.data.id });
              }
            }).catch((err) => console.error("Failed to link repo to DB:", err));
          }
        } else {
          set({ dbRepoId: null });
        }
      },
      setSelectedRepos: async (selectedRepos) => {
        set({ selectedRepos });
      },
      setScan: async (scan) => {
        set({ scan });
        const dbRepoId = get().dbRepoId;
        if (dbRepoId && scan) {
          try {
            // Save scan results to backend database
            await apiClient.post(`/github/repos/${dbRepoId}/scans`, {
              repo_graph: scan,
              schema_graph: { branch: scan.branch, fileCount: scan.fileCount },
              analysis_result: { topLevel: scan.topLevel }
            });
          } catch (err) {
            console.error("Failed to save repo scan result in database:", err);
          }
        }
      },
      setProposal: (proposal) => set({ proposal }),
      setExtraPrompt: (extraPrompt) => set({ extraPrompt }),
      signOut: () => set({ token: null, user: null, selectedRepo: null, selectedRepos: [], scan: null, proposal: null, extraPrompt: "", dbRepoId: null }),
    }),
    {
      name: "schemapilot-github",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        // Never persist the GitHub token in localStorage.
        selectedRepo: state.selectedRepo,
        selectedRepos: state.selectedRepos,
        scan: state.scan,
        proposal: state.proposal,
        extraPrompt: state.extraPrompt,
        dbRepoId: state.dbRepoId,
      }),
    },
  ),
);
