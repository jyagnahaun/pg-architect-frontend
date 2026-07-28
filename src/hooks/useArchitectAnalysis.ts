// src/hooks/useArchitectAnalysis.ts
// Single source of truth for "how can we make this database better?".
// Combines the active connection's cached schema with the shared repository
// knowledge and returns the ranked recommendations + health scorecard.
import { useMemo } from "react";
import { useConnectionStore } from "@/stores/connection.store";
import { useProjectKnowledgeStore } from "@/stores/project-knowledge.store";
import { analyzeDatabase } from "@/lib/core/architect/correlate";
import type { ArchitectAnalysis } from "@/lib/core/architect/types";

export function useArchitectAnalysis(): {
  analysis: ArchitectAnalysis;
  hasDatabase: boolean;
  hasRepository: boolean;
  connectionLabel: string | null;
} {
  const activeId = useConnectionStore((s) => s.activeConnectionId);
  const connections = useConnectionStore((s) => s.connections);
  const schemaCache = useConnectionStore((s) => s.schemaCache);
  const knowledge = useProjectKnowledgeStore((s) => s.knowledge);

  const schema = activeId ? (schemaCache[activeId] ?? null) : null;
  const connection = connections.find((c) => c.id === activeId) ?? null;

  const analysis = useMemo(() => analyzeDatabase(schema, knowledge), [schema, knowledge]);

  return {
    analysis,
    hasDatabase: !!schema,
    hasRepository: !!knowledge,
    connectionLabel: connection?.label ?? null,
  };
}
