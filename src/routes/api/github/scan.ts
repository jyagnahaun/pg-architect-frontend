// src/routes/api/github/scan.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const BodySchema = z.object({
  token: z.string().min(10).max(512),
  fullName: z.string().min(3).max(140),
  branch: z.string().min(1).max(140).optional(),
});

const KEY_FILE_PATTERNS = [
  /^readme\.md$/i,
  /^package\.json$/i,
  /^prisma\/schema\.prisma$/i,
  /^drizzle\.config\.[tj]s$/i,
  /^src\/db\/schema\.[tj]s$/i,
  /^schema\.sql$/i,
  /^models?\.py$/i,
];

const SQL_DIRS = [/^migrations?\//i, /^db\//i, /^prisma\/migrations\//i, /^supabase\/migrations\//i, /^sql\//i];

const MAX_FILES = 40;
const MAX_BYTES_PER_FILE = 60_000;

interface CollectedFile {
  path: string;
  content: string;
  truncated: boolean;
  kind: "sql" | "key";
}

export const Route = createFileRoute("/api/github/scan")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.json().catch(() => null);
        const parsed = BodySchema.safeParse(raw);
        if (!parsed.success) {
          return new Response(JSON.stringify({ success: false, error: "Invalid body" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }
        const { token, fullName, branch } = parsed.data;
        const headers = {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "SchemaPilot",
        };

        try {
          // Resolve branch if not given.
          let ref = branch;
          if (!ref) {
            const repoRes = await fetch(`https://api.github.com/repos/${fullName}`, { headers });
            if (!repoRes.ok) {
              return new Response(
                JSON.stringify({ success: false, error: `Repo lookup failed: ${repoRes.status}` }),
                { status: 400, headers: { "Content-Type": "application/json" } },
              );
            }
            const repoData = (await repoRes.json()) as { default_branch: string };
            ref = repoData.default_branch;
          }

          // Get tree recursively
          const treeRes = await fetch(
            `https://api.github.com/repos/${fullName}/git/trees/${ref}?recursive=1`,
            { headers },
          );
          if (!treeRes.ok) {
            return new Response(
              JSON.stringify({ success: false, error: `Tree fetch failed: ${treeRes.status}` }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }
          const treeJson = (await treeRes.json()) as {
            tree: Array<{ path: string; type: string; size?: number }>;
            truncated: boolean;
          };

          const candidates = treeJson.tree.filter((n) => n.type === "blob");
          const sqlPaths = candidates
            .filter(
              (n) =>
                n.path.toLowerCase().endsWith(".sql") &&
                (SQL_DIRS.some((rx) => rx.test(n.path)) || /^schema\.sql$/i.test(n.path)),
            )
            .slice(0, MAX_FILES - 6);
          const keyPaths = candidates.filter((n) => KEY_FILE_PATTERNS.some((rx) => rx.test(n.path)));

          const toFetch = [
            ...keyPaths.map((p) => ({ path: p.path, kind: "key" as const })),
            ...sqlPaths.map((p) => ({ path: p.path, kind: "sql" as const })),
          ].slice(0, MAX_FILES);

          const files: CollectedFile[] = [];
          for (const item of toFetch) {
            try {
              const rawUrl = `https://raw.githubusercontent.com/${fullName}/${ref}/${item.path}`;
              const fileRes = await fetch(rawUrl, { headers: { Authorization: `Bearer ${token}` } });
              if (!fileRes.ok) continue;
              const text = await fileRes.text();
              const truncated = text.length > MAX_BYTES_PER_FILE;
              files.push({
                path: item.path,
                content: truncated ? text.slice(0, MAX_BYTES_PER_FILE) : text,
                truncated,
                kind: item.kind,
              });
            } catch {
              // skip
            }
          }

          // Lightweight top-level tree summary
          const topLevel = Array.from(
            new Set(
              candidates
                .map((n) => n.path.split("/")[0])
                .filter((s) => s && !s.startsWith(".")),
            ),
          ).slice(0, 60);

          return new Response(
            JSON.stringify({
              success: true,
              data: {
                branch: ref,
                fileCount: candidates.length,
                truncated: treeJson.truncated,
                topLevel,
                files,
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return new Response(JSON.stringify({ success: false, error: msg }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
