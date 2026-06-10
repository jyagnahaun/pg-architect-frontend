// src/components/analyzer/ExplainPlanTree.tsx
import type { ReactElement } from "react";
import { cn } from "@/lib/cn";

interface PlanNode {
  "Node Type"?: string;
  "Actual Total Time"?: number;
  "Actual Rows"?: number;
  "Actual Loops"?: number;
  "Total Cost"?: number;
  "Sort Method"?: string;
  "Sort Space Type"?: string;
  Plans?: PlanNode[];
  [key: string]: unknown;
}

interface RootPlan {
  Plan?: PlanNode;
  [key: string]: unknown;
}

interface Props {
  plan: unknown;
}

function colorFor(nodeType: string, totalCost: number): string {
  if (nodeType === "Seq Scan") return "text-amber-400 bg-amber-950/30";
  if (nodeType === "Index Scan" || nodeType === "Index Only Scan")
    return "text-emerald-400 bg-emerald-950/30";
  if (nodeType === "Hash Join" || nodeType === "Merge Join")
    return "text-blue-400 bg-blue-950/30";
  if (nodeType === "Sort" && totalCost > 1000) return "text-red-400 bg-red-950/30";
  return "text-slate-300";
}

function renderNode(node: PlanNode, depth: number, key: string): ReactElement {
  const nodeType = node["Node Type"] ?? "Unknown";
  const cost = node["Total Cost"] ?? 0;
  return (
    <div key={key} className="space-y-2" style={{ marginLeft: depth * 16 }}>
      <div className={cn("rounded-md border border-white/8 p-3 text-xs", colorFor(nodeType, cost))}>
        <div className="font-semibold">{nodeType}</div>
        <div className="text-[11px] text-[#8b949e] mt-1 flex flex-wrap gap-3">
          <span>time: {node["Actual Total Time"]?.toFixed?.(2) ?? "—"}ms</span>
          <span>rows: {node["Actual Rows"] ?? "—"}</span>
          <span>loops: {node["Actual Loops"] ?? "—"}</span>
        </div>
      </div>
      {(node.Plans ?? []).map((child, i) => renderNode(child, depth + 1, `${key}-${i}`))}
    </div>
  );
}

function collectSuggestions(node: PlanNode, acc: string[]): void {
  const nodeType = node["Node Type"] ?? "";
  const rows = node["Actual Rows"] ?? 0;
  if (nodeType === "Seq Scan" && rows > 1000) {
    acc.push(`Sequential scan over ${rows} rows — consider adding an index.`);
  }
  if (nodeType === "Sort" && node["Sort Space Type"] === "Disk") {
    acc.push("Sort spilled to disk — increase work_mem or add a covering index.");
  }
  if (nodeType === "Nested Loop" && (node["Actual Loops"] ?? 0) > 10) {
    acc.push("Nested Loop with many iterations — evaluate switching to a Hash Join.");
  }
  for (const child of node.Plans ?? []) collectSuggestions(child, acc);
}

export function ExplainPlanTree({ plan }: Props) {
  const root = (plan as RootPlan | null)?.Plan;
  if (!root) {
    return <div className="text-xs text-[#8b949e]">No plan available.</div>;
  }
  const totalCost = root["Total Cost"] ?? 0;
  const suggestions: string[] = [];
  collectSuggestions(root, suggestions);
  return (
    <div className="space-y-4">
      <div className="glass-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Execution Plan</h3>
          <span className="text-xs px-2 py-0.5 rounded bg-[#161b22] border border-white/8 text-[#8b949e]">
            cost: {totalCost.toFixed(2)}
          </span>
        </div>
        {renderNode(root, 0, "root")}
      </div>
      {suggestions.length > 0 && (
        <div className="glass-card p-4">
          <h3 className="text-sm font-semibold mb-2">Automated Suggestions</h3>
          <ul className="space-y-1 text-xs text-[#8b949e] list-disc pl-4">
            {suggestions.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
