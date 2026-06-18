// src/lib/architecture-analyzer.ts
import { generateText, type LanguageModel } from "ai";

export interface RepoFile {
  path: string;
  content: string;
  kind: "sql" | "key";
}

export function buildRepositoryGraph(files: RepoFile[]) {
  const repoGraph: Array<{
    file: string;
    imports: string[];
    exports: string[];
    functions: string[];
    classes: string[];
  }> = [];

  for (const f of files) {
    const content = f.content || "";
    const path = f.path;

    const imports: string[] = [];
    const exports: string[] = [];
    const functions: string[] = [];
    const classes: string[] = [];

    // Simple robust regex parsing
    // Imports
    const importRegex = /import\s+.*?from\s+['"](.*?)['"]/g;
    let match;
    while ((match = importRegex.exec(content)) !== null) {
      imports.push(match[1]);
    }
    // Python imports
    const pyImportRegex = /^(?:from\s+(\S+)\s+)?import\s+(.+)$/gm;
    while ((match = pyImportRegex.exec(content)) !== null) {
      imports.push(match[1] || match[2]);
    }

    // Exports (JS/TS)
    const exportRegex = /export\s+(?:const|function|class|type|interface|default)\s+([a-zA-Z0-9_]+)/g;
    while ((match = exportRegex.exec(content)) !== null) {
      exports.push(match[1]);
    }

    // Functions
    const functionRegex = /(?:async\s+)?function\s+([a-zA-Z0-9_]+)/g;
    while ((match = functionRegex.exec(content)) !== null) {
      functions.push(match[1]);
    }
    // Arrow functions
    const arrowFnRegex = /(?:const|let|var)\s+([a-zA-Z0-9_]+)\s*=\s*(?:async\s*)?\([\s\S]*?\)\s*=>/g;
    while ((match = arrowFnRegex.exec(content)) !== null) {
      functions.push(match[1]);
    }
    // Python defs
    const pyDefRegex = /def\s+([a-zA-Z0-9_]+)\s*\(/g;
    while ((match = pyDefRegex.exec(content)) !== null) {
      functions.push(match[1]);
    }

    // Classes
    const classRegex = /class\s+([a-zA-Z0-9_]+)/g;
    while ((match = classRegex.exec(content)) !== null) {
      classes.push(match[1]);
    }

    repoGraph.push({
      file: path,
      imports: [...new Set(imports)].slice(0, 15),
      exports: [...new Set(exports)].slice(0, 15),
      functions: [...new Set(functions)].slice(0, 15),
      classes: [...new Set(classes)].slice(0, 15),
    });
  }

  return repoGraph;
}

export function buildSchemaGraph(schema: any, files: RepoFile[] = []) {
  if (!schema) return null;

  const tables = schema.tables?.map((t: any) => t.name) || [];
  const columns: string[] = [];
  const foreignKeys: string[] = [];
  const indexes: string[] = [];
  const constraints: string[] = [];
  const triggers: string[] = [];

  const relationships: Record<string, {
    dependsOn: string[];
    usedBy: string[];
  }> = {};

  if (schema.tables) {
    for (const t of schema.tables) {
      relationships[t.name] = {
        dependsOn: [],
        usedBy: [],
      };

      if (t.columns) {
        for (const col of t.columns) {
          columns.push(`${t.name}.${col.name}`);
          if (col.foreignKeyRef && col.foreignKeyRef.table) {
            foreignKeys.push(`${t.name}.${col.name} -> ${col.foreignKeyRef.table}.${col.foreignKeyRef.column}`);
            if (!relationships[t.name].dependsOn.includes(col.foreignKeyRef.table)) {
              relationships[t.name].dependsOn.push(col.foreignKeyRef.table);
            }
          }
        }
      }

      if (t.indexes) {
        for (const idx of t.indexes) {
          indexes.push(`${t.name}.${idx.name}`);
        }
      }

      if (t.constraints) {
        for (const c of t.constraints) {
          constraints.push(`${t.name}.${c.name} (${c.type})`);
        }
      }

      if (t.triggers) {
        for (const tr of t.triggers) {
          triggers.push(`${t.name}.${tr.name}`);
        }
      }

      const tableName = t.name;
      const tableRegex = new RegExp(`\\b${tableName}\\b`, "i");
      for (const f of files) {
        if (f.content && tableRegex.test(f.content)) {
          relationships[tableName].usedBy.push(f.path);
        }
      }
    }
  }

  return {
    inventory: {
      tables,
      columns: columns.slice(0, 100),
      foreignKeys,
      indexes: indexes.slice(0, 50),
      constraints: constraints.slice(0, 50),
      triggers: triggers.slice(0, 50),
    },
    relationships,
  };
}

export async function runArchitectureAnalysis(
  model: any,
  promptText: string,
  schema: any,
  repo: { fullName: string; branch: string; files: RepoFile[] } | null,
): Promise<{
  architectureAnalysis: string;
  repoGraph: string;
  schemaGraph: string;
}> {
  const files = repo?.files || [];
  const repoGraphObj = buildRepositoryGraph(files);
  const schemaGraphObj = buildSchemaGraph(schema, files);

  const repoGraph = JSON.stringify(repoGraphObj, null, 2);
  const schemaGraph = JSON.stringify(schemaGraphObj, null, 2);

  const analysisPrompt = `
You are an elite software architect performing a pre-generation analysis.

User Request: "${promptText}"

Repository Graph:
${repoGraph}

Schema Graph:
${schemaGraph}

Determine:
1. Affected tables (directly affected vs indirectly affected)
2. Related tables (dependencies via foreign keys)
3. Affected files (directly modified or referenced)
4. Related files (which depend on or use the affected schema or files)
5. Risks (migration risks, locking, breaking changes, data loss, downtime)
6. Existing patterns/conventions (naming, PK strategies, FK conventions, etc.)

DO NOT GENERATE ANY CODE, DDL, OR MIGRATION SQL.
ONLY PROVIDE THE DETAILED ARCHITECTURAL ANALYSIS AND UNDERSTANDING.
`;

  try {
    const { text } = await generateText({
      model,
      prompt: analysisPrompt,
    });
    return {
      architectureAnalysis: text,
      repoGraph,
      schemaGraph,
    };
  } catch (err) {
    console.error("[runArchitectureAnalysis] error:", err);
    return {
      architectureAnalysis: "Architecture analysis pass failed or timed out. Proceeding with standard generation.",
      repoGraph,
      schemaGraph,
    };
  }
}
