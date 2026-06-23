// src/lib/core/git/index.ts
// Thin wrapper over the existing /api/github/* routes.
// The ONLY mutation primitive is openPullRequest — no direct pushes / commits to default.

export interface RepoRef { owner: string; name: string; branch: string }

export interface CommitInfo {
  sha: string;
  message: string;
  author: string;
  date: string;
  files: string[];
}

export interface PullRequestInput {
  repo: RepoRef;
  baseBranch: string;          // usually "main"
  headBranch: string;          // new branch name; created if missing
  title: string;
  body: string;
  files: Array<{ path: string; content: string }>;
}

export interface PullRequestResult {
  url: string;
  number: number;
  headBranch: string;
}

/** List files in the migrations dir of a connected repo (via /api/github/scan). */
export async function readMigrationsDir(repo: RepoRef, dir = "migrations"): Promise<Array<{ path: string; content: string }>> {
  const res = await fetch(`/api/github/scan?owner=${encodeURIComponent(repo.owner)}&name=${encodeURIComponent(repo.name)}&branch=${encodeURIComponent(repo.branch)}&dir=${encodeURIComponent(dir)}`);
  if (!res.ok) throw new Error(`readMigrationsDir failed: ${res.status}`);
  return res.json();
}

/** Commit log for a repo path. */
export async function getCommitLog(repo: RepoRef, path?: string, range?: { since?: string; until?: string }): Promise<CommitInfo[]> {
  const qs = new URLSearchParams({ owner: repo.owner, name: repo.name, branch: repo.branch });
  if (path) qs.set("path", path);
  if (range?.since) qs.set("since", range.since);
  if (range?.until) qs.set("until", range.until);
  const res = await fetch(`/api/github/analyze?${qs.toString()}`);
  if (!res.ok) throw new Error(`getCommitLog failed: ${res.status}`);
  return res.json();
}

/** Stage proposed files as a Pull Request. This is the ONLY way SchemaPilot writes to a repo. */
export async function openPullRequest(input: PullRequestInput): Promise<PullRequestResult> {
  const res = await fetch(`/api/github/apply`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "pull-request", ...input }),
  });
  if (!res.ok) throw new Error(`openPullRequest failed: ${res.status}`);
  return res.json();
}
