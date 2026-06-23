// src/lib/core/code-scan/index.ts
// Lightweight symbol search across a fetched repo file set.
// Classifies hits by surface: api / orm / sql / component / other.

export type CodeSurface = "api" | "orm" | "sql" | "component" | "other";

export interface RepoFile {
  path: string;
  content: string;
}

export interface CodeHit {
  file: string;
  line: number;
  surface: CodeSurface;
  symbol: string;       // the symbol that matched (e.g. "users", "customer_name")
  snippet: string;
}

function classify(path: string, snippet: string): CodeSurface {
  const p = path.toLowerCase();
  if (/\.sql$|migrations?\//.test(p)) return "sql";
  if (/routes?\/api\/|\/api\/|controllers?\/|handlers?\//.test(p)) return "api";
  if (/models?\/|prisma|drizzle|typeorm|sequelize|knex|\.schema\./.test(p)) return "orm";
  if (/\.(tsx|jsx)$|components?\/|pages?\//.test(p)) return "component";
  if (/select |insert |update |delete /i.test(snippet)) return "sql";
  return "other";
}

/** Build a regex that matches a symbol as a word boundary, snake or camel. */
function symbolRegex(symbol: string): RegExp {
  const escaped = symbol.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![A-Za-z0-9_])${escaped}(?![A-Za-z0-9_])`);
}

export function searchCodebase(files: RepoFile[], symbols: string[]): CodeHit[] {
  const hits: CodeHit[] = [];
  const regexes = symbols.map((s) => ({ symbol: s, re: symbolRegex(s) }));
  for (const f of files) {
    if (!f.content) continue;
    const lines = f.content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const { symbol, re } of regexes) {
        if (re.test(line)) {
          hits.push({
            file: f.path,
            line: i + 1,
            surface: classify(f.path, line),
            symbol,
            snippet: line.trim().slice(0, 240),
          });
        }
      }
    }
  }
  return hits;
}

export function summarizeImpact(hits: CodeHit[]) {
  const bySurface: Record<CodeSurface, number> = { api: 0, orm: 0, sql: 0, component: 0, other: 0 };
  const fileSet = new Set<string>();
  for (const h of hits) {
    bySurface[h.surface]++;
    fileSet.add(h.file);
  }
  return { totalHits: hits.length, fileCount: fileSet.size, bySurface };
}
