// src/stores/github.store.ts
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export interface GithubRepo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  default_branch: string;
  description: string | null;
}

interface GithubState {
  token: string | null;
  user: { login: string; avatar_url: string } | null;
  selectedRepo: GithubRepo | null;
  setAuth: (token: string, user: { login: string; avatar_url: string }) => void;
  setSelectedRepo: (repo: GithubRepo | null) => void;
  signOut: () => void;
}

export const useGithubStore = create<GithubState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      selectedRepo: null,
      setAuth: (token, user) => set({ token, user }),
      setSelectedRepo: (repo) => set({ selectedRepo: repo }),
      signOut: () => set({ token: null, user: null, selectedRepo: null }),
    }),
    {
      name: "schemapilot-github",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
