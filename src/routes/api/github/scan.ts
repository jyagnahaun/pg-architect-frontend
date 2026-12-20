// src/routes/api/github/scan.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { requireUser, authErrorResponse } from "@/lib/auth.server";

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

const IGNORED_PATHS = [
  /node_modules\//i,
  /\.git\//i,
  /\.tanstack\//i,
  /\.lovable\//i,
  /dist\//i,
  /build\//i,
  /out\//i,
  /\.next\//i,
];

const IGNORED_FILES = [
  /^(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lock|bunfig\.toml|tsconfig\.json|eslint\.config\.js|prettier\.config\.js|components\.json|components-config\.json)$/i,
];

const IGNORED_EXTENSIONS = [
  /\.(png|jpe?g|gif|svg|ico|webp|woff2?|ttf|eot|mp[34]|pdf|zip|tar|gz|rar|exe|dll|so|dylib|bin)$/i,
];

const MAX_FILES = 150;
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
        try {
          await requireUser(request);
        } catch (authErr) {
          return authErrorResponse(authErr);
        }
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

          // Filter out ignored paths, files, and extensions
          const filteredCandidates = candidates.filter((n) => {
            const isIgnoredPath = IGNORED_PATHS.some((rx) => rx.test(n.path));
            const fileName = n.path.split("/").pop() || "";
            const isIgnoredFile = IGNORED_FILES.some((rx) => rx.test(fileName));
            const isIgnoredExt = IGNORED_EXTENSIONS.some((rx) => rx.test(fileName));
            return !isIgnoredPath && !isIgnoredFile && !isIgnoredExt;
          });

          // 1. Key files matching KEY_FILE_PATTERNS
          const keyPaths = filteredCandidates.filter((n) =>
            KEY_FILE_PATTERNS.some((rx) => rx.test(n.path))
          );

          // 2. SQL files
          const sqlPaths = filteredCandidates.filter((n) =>
            n.path.toLowerCase().endsWith(".sql") &&
            !keyPaths.some((k) => k.path === n.path)
          );

          // 3. Other source files (JS/TS/TSX/JSX, etc.)
          const otherPaths = filteredCandidates.filter((n) =>
            !keyPaths.some((k) => k.path === n.path) &&
            !sqlPaths.some((s) => s.path === n.path)
          );

          const toFetch = [
            ...keyPaths.map((p) => ({ path: p.path, kind: "key" as const })),
            ...sqlPaths.map((p) => ({ path: p.path, kind: "sql" as const })),
            ...otherPaths.map((p) => ({ path: p.path, kind: "key" as const })),
          ].slice(0, MAX_FILES);

          const fetchPromises = toFetch.map(async (item) => {
            try {
              const rawUrl = `https://raw.githubusercontent.com/${fullName}/${ref}/${item.path}`;
              const fileRes = await fetch(rawUrl, { headers: { Authorization: `Bearer ${token}` } });
              if (!fileRes.ok) return null;
              const text = await fileRes.text();
              const truncated = text.length > MAX_BYTES_PER_FILE;
              return {
                path: item.path,
                content: truncated ? text.slice(0, MAX_BYTES_PER_FILE) : text,
                truncated,
                kind: item.kind,
              };
            } catch {
              return null;
            }
          });

          const fetchedResults = await Promise.all(fetchPromises);
          const files = fetchedResults.filter((f): f is CollectedFile => f !== null);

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
