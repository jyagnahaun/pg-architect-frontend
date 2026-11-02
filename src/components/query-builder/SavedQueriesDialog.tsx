import { useCallback, useEffect, useState } from "react";
import { Copy, FolderOpen, Loader2, Pencil, Play, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { qbApi, type SavedQuery } from "@/lib/query-builder/api";

export function SaveQueryDialog({
  open, onOpenChange, initialName, initialDescription, onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initialName: string;
  initialDescription: string;
  onSave: (name: string, description: string, asNew: boolean) => Promise<void>;
}) {
  const [name, setName] = useState(initialName);
  const [desc, setDesc] = useState(initialDescription);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setName(initialName);
      setDesc(initialDescription);
    }
  }, [open, initialName, initialDescription]);
  const submit = async (asNew: boolean) => {
    if (!name.trim()) return toast.error("Give the query a name.");
    setBusy(true);
    try {
      await onSave(name.trim(), desc, asNew);
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Save query</DialogTitle>
          <DialogDescription>Saves tables, positions, joins, columns, filters and sorting — not raw SQL.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Query name" aria-label="Query name" maxLength={120} />
          <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description (optional)" aria-label="Description" maxLength={2000} />
        </div>
        <DialogFooter>
          {initialName && <Button variant="outline" disabled={busy} onClick={() => submit(true)}>Save as new</Button>}
          <Button disabled={busy} onClick={() => submit(false)}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function OpenQueryDialog({
  open, onOpenChange, connectionString, onOpen,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  connectionString: string | null;
  onOpen: (q: SavedQuery, run: boolean) => void;
}) {
  const [items, setItems] = useState<SavedQuery[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState("");

  const load = useCallback(async () => {
    if (!connectionString) return;
    setLoading(true);
    setError(null);
    try {
      setItems(await qbApi.saved.list(connectionString, search));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [connectionString, search]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => void load(), 250);
    return () => clearTimeout(t);
  }, [open, load]);

  const act = async (fn: () => Promise<unknown>, msg: string) => {
    try {
      await fn();
      toast.success(msg);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Saved queries</DialogTitle>
          <DialogDescription>Only your own saved queries are listed.</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search saved queries" aria-label="Search saved queries" />
        </div>
        <div className="max-h-96 space-y-1 overflow-y-auto">
          {loading && <div className="flex justify-center p-4"><Loader2 className="h-5 w-5 animate-spin" /></div>}
          {error && <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-sm text-destructive">{error}</div>}
          {!loading && !error && items.length === 0 && <div className="p-4 text-center text-sm text-muted-foreground">No saved queries yet.</div>}
          {items.map((q) => (
            <div key={q.id} className="flex items-center gap-2 rounded-md border border-border p-2">
              <div className="min-w-0 flex-1">
                {renaming === q.id ? (
                  <Input
                    autoFocus
                    value={renameVal}
                    onChange={(e) => setRenameVal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && renameVal.trim()) {
                        setRenaming(null);
                        void act(() => qbApi.saved.update(connectionString!, q.id, { name: renameVal.trim() }), "Renamed");
                      }
                      if (e.key === "Escape") setRenaming(null);
                    }}
                    aria-label="New name"
                  />
                ) : (
                  <>
                    <div className="truncate text-sm font-medium">{q.name}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {q.description || `${q.definition.tables.length} table(s) · ${q.definition.fields.length} field(s)`} · {new Date(q.updatedAt).toLocaleString()}
                    </div>
                  </>
                )}
              </div>
              <Button size="icon" variant="ghost" title="Run" onClick={() => { onOpen(q, true); onOpenChange(false); }}><Play className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" title="Open" onClick={() => { onOpen(q, false); onOpenChange(false); }}><FolderOpen className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" title="Rename" onClick={() => { setRenaming(q.id); setRenameVal(q.name); }}><Pencil className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" title="Duplicate" onClick={() => act(() => qbApi.saved.duplicate(connectionString!, q.id), "Duplicated")}><Copy className="h-4 w-4" /></Button>
              <Button
                size="icon"
                variant="ghost"
                title="Delete"
                onClick={() => confirm(`Delete "${q.name}"?`) && act(() => qbApi.saved.remove(connectionString!, q.id), "Deleted")}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
