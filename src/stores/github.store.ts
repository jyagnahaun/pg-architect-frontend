// src/stores/github.store.ts
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { AIGenerationOutput } from "@/types/migration.types";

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
  setAuth: (token: string, user: { login: string; avatar_url: string }) => void;
  setSelectedRepo: (repo: GithubRepo | null) => void;
  setSelectedRepos: (repos: GithubRepo[]) => void;
  setScan: (scan: ScanResult | null) => void;
  setProposal: (proposal: ProposalOutput | null) => void;
  setExtraPrompt: (prompt: string) => void;
  signOut: () => void;
}

export const useGithubStore = create<GithubState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      selectedRepo: null,
      selectedRepos: [],
      scan: null,
      proposal: null,
      extraPrompt: "",
      setAuth: (token, user) => set({ token, user }),
      setSelectedRepo: (repo) => set({ selectedRepo: repo }),
      setSelectedRepos: (selectedRepos) => set({ selectedRepos }),
      setScan: (scan) => set({ scan }),
      setProposal: (proposal) => set({ proposal }),
      setExtraPrompt: (extraPrompt) => set({ extraPrompt }),
      signOut: () => set({ token: null, user: null, selectedRepo: null, selectedRepos: [], scan: null, proposal: null, extraPrompt: "" }),
    }),
    {
      name: "schemapilot-github",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
