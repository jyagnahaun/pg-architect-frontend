import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Database, Check, ChevronDown, Plus, AlertCircle, Server } from "lucide-react";
import { useConnectionStore, type ConnectionEntry } from "@/stores/connection.store";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ConnectionSelectorProps {
  variant?: "toolbar" | "sidebar" | "card";
  onSelect?: (connectionId: string) => void;
  className?: string;
  filterPostgresOnly?: boolean;
}

export function ConnectionSelector({
  variant = "sidebar",
  onSelect,
  className,
  filterPostgresOnly = false,
}: ConnectionSelectorProps) {
  const connections = useConnectionStore((s) => s.connections);
  const activeId = useConnectionStore((s) => s.activeConnectionId);
  const setActive = useConnectionStore((s) => s.setActive);

  const active = useMemo(
    () => connections.find((c) => c.id === activeId) ?? null,
    [connections, activeId],
  );

  const handleSelect = (conn: ConnectionEntry) => {
    if (conn.id === activeId) return;
    if (onSelect) {
      onSelect(conn.id);
    } else {
      setActive(conn.id);
    }
  };

  const visibleConnections = useMemo(() => {
    if (!filterPostgresOnly) return connections;
    return connections.filter((c) => !c.dbType || c.dbType === "postgresql");
  }, [connections, filterPostgresOnly]);

  if (variant === "card") {
    return (
      <div className={cn("space-y-3", className)}>
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          <span>Available Database Connections</span>
          <Link to="/connections" className="text-primary hover:underline lowercase font-normal flex items-center gap-1">
            <Plus className="h-3 w-3" /> new connection
          </Link>
        </div>
        <div className="grid gap-2 max-h-60 overflow-y-auto pr-1">
          {visibleConnections.length === 0 ? (
            <div className="rounded-lg border border-border/70 p-4 text-center text-xs text-muted-foreground">
              No database connections found.
              <div className="mt-2">
                <Button size="sm" asChild>
                  <Link to="/connections">Add Connection</Link>
                </Button>
              </div>
            </div>
          ) : (
            visibleConnections.map((conn) => {
              const isSelected = conn.id === activeId;
              const isPg = !conn.dbType || conn.dbType === "postgresql";
              return (
                <button
                  key={conn.id}
                  type="button"
                  onClick={() => handleSelect(conn)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg border p-2.5 text-left text-xs transition",
                    isSelected
                      ? "border-primary/60 bg-primary/10 text-foreground"
                      : "border-border/60 bg-card hover:bg-muted/50 text-foreground/80 hover:text-foreground",
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={cn(
                        "h-7 w-7 rounded-md flex items-center justify-center shrink-0",
                        isSelected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                      )}
                    >
                      <Database className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold truncate flex items-center gap-1.5">
                        {conn.label}
                        {!isPg && (
                          <span className="text-[10px] text-amber-500 font-normal">({conn.dbType})</span>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground font-mono truncate">
                        {conn.database} · {conn.host}:{conn.port}
                      </div>
                    </div>
                  </div>
                  {isSelected && <Check className="h-4 w-4 text-primary shrink-0 ml-2" />}
                </button>
              );
            })
          )}
        </div>
      </div>
    );
  }

  if (variant === "toolbar") {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={cn(
              "flex items-center gap-1.5 rounded-md border border-border bg-background/60 hover:bg-muted/70 px-2 py-1 text-xs font-medium text-foreground transition shrink-0 cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary/40",
              className,
            )}
            title="Switch Database Connection"
          >
            <div className="relative flex items-center justify-center">
              <Database className="h-3.5 w-3.5 text-primary" />
              {active && (
                <span className="absolute -bottom-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-emerald-500 ring-1 ring-background" />
              )}
            </div>
            <span className="max-w-[120px] truncate font-medium">
              {active ? active.label : "Select Database"}
            </span>
            {active && (
              <span className="rounded bg-muted px-1 py-0.2 text-[10px] font-mono text-muted-foreground max-w-[90px] truncate">
                {active.database}
              </span>
            )}
            <ChevronDown className="h-3 w-3 opacity-60 ml-0.5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            <span>Database Connections</span>
            <span className="text-[10px] font-mono lowercase text-muted-foreground">({visibleConnections.length})</span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {visibleConnections.length === 0 ? (
            <div className="px-2 py-3 text-center text-xs text-muted-foreground">
              No connections configured
            </div>
          ) : (
            <div className="max-h-56 overflow-y-auto">
              {visibleConnections.map((conn) => {
                const isSelected = conn.id === activeId;
                const isPg = !conn.dbType || conn.dbType === "postgresql";
                const hasPassword = Boolean(conn.password || conn.dbType === "sqlite");

                return (
                  <DropdownMenuItem
                    key={conn.id}
                    onClick={() => handleSelect(conn)}
                    className={cn(
                      "flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs cursor-pointer",
                      isSelected && "bg-primary/10 text-primary font-medium",
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="h-2 w-2 rounded-full shrink-0 bg-emerald-500" />
                      <div className="min-w-0">
                        <div className="truncate font-semibold flex items-center gap-1">
                          {conn.label}
                          {!isPg && (
                            <span className="text-[9px] px-1 rounded bg-amber-500/10 text-amber-500 font-normal">
                              {conn.dbType}
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[10px] font-mono text-muted-foreground">
                          {conn.database}
                          {!hasPassword && (
                            <span className="text-amber-500 ml-1">· no pwd</span>
                          )}
                        </div>
                      </div>
                    </div>
                    {isSelected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                  </DropdownMenuItem>
                );
              })}
            </div>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link to="/connections" className="flex items-center gap-1.5 text-xs text-primary font-medium cursor-pointer">
              <Plus className="h-3.5 w-3.5" />
              Manage Connections...
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  // Default: "sidebar" variant
  return (
    <div className={cn("space-y-1", className)}>
      <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-0.5">
        <span className="flex items-center gap-1">
          <Server className="h-3 w-3 text-primary" />
          Active Database
        </span>
        <Link
          to="/connections"
          className="text-primary hover:underline lowercase font-normal flex items-center gap-0.5"
          title="Manage connections"
        >
          <Plus className="h-2.5 w-2.5" /> manage
        </Link>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 rounded-md border border-border/80 bg-background hover:bg-muted/50 px-2 py-1.5 text-xs text-foreground transition text-left cursor-pointer group focus:outline-none focus:ring-1 focus:ring-primary/40 shadow-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="relative flex items-center justify-center shrink-0">
                <Database className="h-3.5 w-3.5 text-primary" />
                {active && (
                  <span className="absolute -bottom-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-emerald-500 ring-1 ring-background" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold truncate leading-tight text-foreground">
                  {active ? active.label : "Select Database"}
                </div>
                <div className="text-[10px] font-mono text-muted-foreground truncate leading-none mt-0.5">
                  {active ? active.database : "No connection selected"}
                </div>
              </div>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground shrink-0 transition" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64 max-h-72 overflow-y-auto">
          <DropdownMenuLabel className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            <span>Switch Connection</span>
            <span className="text-[10px] font-mono lowercase text-muted-foreground">({visibleConnections.length})</span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {visibleConnections.length === 0 ? (
            <div className="px-2 py-3 text-center text-xs text-muted-foreground">
              No database connections available.
            </div>
          ) : (
            visibleConnections.map((conn) => {
              const isSelected = conn.id === activeId;
              const isPg = !conn.dbType || conn.dbType === "postgresql";
              const hasPassword = Boolean(conn.password || conn.dbType === "sqlite");

              return (
                <DropdownMenuItem
                  key={conn.id}
                  onClick={() => handleSelect(conn)}
                  className={cn(
                    "flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs cursor-pointer",
                    isSelected && "bg-primary/10 text-primary font-medium",
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={cn(
                        "h-2 w-2 rounded-full shrink-0",
                        isSelected ? "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.6)]" : "bg-muted-foreground/40",
                      )}
                    />
                    <div className="min-w-0">
                      <div className="truncate font-semibold flex items-center gap-1.5">
                        {conn.label}
                        {!isPg && (
                          <span className="text-[9px] px-1 py-0.2 rounded bg-amber-500/10 text-amber-500 font-normal">
                            {conn.dbType}
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[10px] font-mono text-muted-foreground">
                        {conn.database} · {conn.host}:{conn.port}
                        {!hasPassword && (
                          <span className="text-amber-500 ml-1">· no pwd</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {isSelected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                </DropdownMenuItem>
              );
            })
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link to="/connections" className="flex items-center gap-1.5 text-xs text-primary font-medium cursor-pointer">
              <Plus className="h-3.5 w-3.5" />
              Manage All Connections...
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
