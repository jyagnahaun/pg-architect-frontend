import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Background,
  ConnectionMode,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { toast } from "sonner";
import type { CatalogMeta, TableMeta } from "@/lib/query-builder/definition";
import { useQueryBuilder } from "@/stores/query-builder.store";
import { TableNode, type TableNodeData } from "./TableNode";
import { JoinEditorDialog } from "./JoinEditorDialog";

const nodeTypes = { table: TableNode };
const colOf = (h: string | null | undefined) => (h ?? "").split("::")[0];

function useIsDark() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const el = document.documentElement;
    const read = () => setDark(el.classList.contains("dark") || (!el.classList.contains("light-theme") && document.body.classList.contains("dark")));
    read();
    const mo = new MutationObserver(read);
    mo.observe(el, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);
  return dark;
}

function CanvasInner({ meta, fitSignal }: { meta: CatalogMeta | null; fitSignal: number }) {
  const def = useQueryBuilder((s) => s.def);
  const addTable = useQueryBuilder((s) => s.addTable);
  const moveTable = useQueryBuilder((s) => s.moveTable);
  const addJoin = useQueryBuilder((s) => s.addJoin);
  const { screenToFlowPosition, fitView } = useReactFlow();
  const [editJoin, setEditJoin] = useState<string | null>(null);
  const dark = useIsDark();

  const findMeta = useCallback(
    (schema: string, name: string): TableMeta | null => meta?.tables.find((t) => t.schema === schema && t.name === name) ?? null,
    [meta],
  );

  const [nodes, setNodes] = useState<Node[]>([]);
  useEffect(() => {
    setNodes((prev) =>
      def.tables.map((t) => {
        const old = prev.find((n) => n.id === t.alias);
        return {
          id: t.alias,
          type: "table",
          position: old?.dragging ? old.position : t.position,
          dragHandle: undefined,
          data: { alias: t.alias, meta: findMeta(t.schema, t.name), schema: t.schema, name: t.name } satisfies TableNodeData,
        };
      }),
    );
  }, [def.tables, findMeta]);

  useEffect(() => {
    if (fitSignal) void fitView({ padding: 0.2, duration: 300 });
  }, [fitSignal, fitView]);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      setNodes((ns) =>
        ns.map((n) => {
          const c = changes.find((x) => "id" in x && x.id === n.id);
          if (c?.type === "position" && c.position) return { ...n, position: c.position, dragging: c.dragging };
          if (c?.type === "select") return { ...n, selected: c.selected };
          if (c?.type === "dimensions" && c.dimensions) return { ...n, measured: c.dimensions };
          return n;
        }),
      );
      for (const c of changes) if (c.type === "position" && c.position && c.dragging === false) moveTable(c.id, c.position);
    },
    [moveTable],
  );

  // Foreign keys between tables already on the canvas that are not yet joined.
  const suggestions = useMemo(() => {
    const out: Array<{ id: string; la: string; lc: string; ra: string; rc: string }> = [];
    for (const a of def.tables) {
      const m = findMeta(a.schema, a.name);
      for (const c of m?.columns ?? []) {
        if (!c.fk) continue;
        for (const b of def.tables) {
          if (b.alias === a.alias || b.schema !== c.fk.schema || b.name !== c.fk.table) continue;
          const exists = def.joins.some((j) =>
            j.conditions.some(
              (k) => (j.leftAlias === a.alias && j.rightAlias === b.alias && k.leftColumn === c.name && k.rightColumn === c.fk!.column) ||
                (j.leftAlias === b.alias && j.rightAlias === a.alias && k.rightColumn === c.name && k.leftColumn === c.fk!.column),
            ),
          );
          if (!exists) out.push({ id: `sug:${a.alias}.${c.name}:${b.alias}.${c.fk.column}`, la: a.alias, lc: c.name, ra: b.alias, rc: c.fk.column });
        }
      }
    }
    return out;
  }, [def.tables, def.joins, findMeta]);

  const edges: Edge[] = useMemo(() => {
    const list: Edge[] = [];
    for (const j of def.joins) {
      if (j.type === "CROSS" || j.conditions.length === 0) {
        list.push({ id: `${j.id}:x`, source: j.leftAlias, target: j.rightAlias, label: "CROSS", data: { joinId: j.id }, style: { strokeDasharray: "2 4" } });
        continue;
      }
      j.conditions.forEach((c, i) =>
        list.push({
          id: `${j.id}:${i}`,
          source: j.leftAlias,
          sourceHandle: `${c.leftColumn}::r`,
          target: j.rightAlias,
          targetHandle: `${c.rightColumn}::l`,
          label: i === 0 ? j.type : undefined,
          data: { joinId: j.id },
          markerEnd: j.type === "LEFT" || j.type === "FULL" ? { type: MarkerType.ArrowClosed } : undefined,
          markerStart: j.type === "RIGHT" || j.type === "FULL" ? { type: MarkerType.ArrowClosed } : undefined,
          style: { strokeWidth: 2, stroke: "var(--primary)" },
          labelBgStyle: { fill: "var(--card)" },
          labelStyle: { fill: "var(--foreground)", fontSize: 10, fontWeight: 600 },
        }),
      );
    }
    for (const s of suggestions) {
      list.push({
        id: s.id, source: s.la, sourceHandle: `${s.lc}::r`, target: s.ra, targetHandle: `${s.rc}::l`,
        label: "FK · click to join", data: { suggestion: s }, animated: true,
        style: { strokeDasharray: "6 4", stroke: "var(--muted-foreground)", opacity: 0.7 },
        labelBgStyle: { fill: "var(--card)" }, labelStyle: { fill: "var(--muted-foreground)", fontSize: 9 },
      });
    }
    return list;
  }, [def.joins, suggestions]);

  const onConnect = useCallback(
    (c: Connection) => {
      if (!c.source || !c.target || c.source === c.target) {
        toast.message("To join a table to itself, drag it onto the canvas again to get a second alias.");
        return;
      }
      addJoin(c.source, colOf(c.sourceHandle), c.target, colOf(c.targetHandle), "INNER");
    },
    [addJoin],
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData("application/x-qb-table");
    if (!raw) return;
    const { schema, name } = JSON.parse(raw) as { schema: string; name: string };
    const m = findMeta(schema, name);
    if (!m) return;
    addTable(m, screenToFlowPosition({ x: e.clientX, y: e.clientY }));
  };

  return (
    <div className="h-full w-full" onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }} onDrop={onDrop}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onConnect={onConnect}
        connectionMode={ConnectionMode.Loose}
        colorMode={dark ? "dark" : "light"}
        onEdgeClick={(_, edge) => {
          const d = edge.data as { joinId?: string; suggestion?: { la: string; lc: string; ra: string; rc: string } };
          if (d.suggestion) addJoin(d.suggestion.la, d.suggestion.lc, d.suggestion.ra, d.suggestion.rc, "INNER");
          else if (d.joinId) setEditJoin(d.joinId);
        }}
        minZoom={0.2}
        maxZoom={2}
        deleteKeyCode={null}
        proOptions={{ hideAttribution: true }}
        style={{ background: "transparent" }}
      >
        <Background gap={20} size={1} />
        <Controls showInteractive={false} />
        <MiniMap pannable zoomable className="!bg-card" />
      </ReactFlow>
      {def.tables.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="rounded-xl border border-dashed border-border bg-card/80 px-6 py-5 text-center text-sm text-muted-foreground">
            Drag tables here from the explorer.<br />Then drag from one column's dot to another table's column to join them.
          </div>
        </div>
      )}
      <JoinEditorDialog joinId={editJoin} meta={meta} onClose={() => setEditJoin(null)} />
    </div>
  );
}

export function QueryCanvas(props: { meta: CatalogMeta | null; fitSignal: number }) {
  return (
    <ReactFlowProvider>
      <div className="relative h-full w-full">
        <CanvasInner {...props} />
      </div>
    </ReactFlowProvider>
  );
}
