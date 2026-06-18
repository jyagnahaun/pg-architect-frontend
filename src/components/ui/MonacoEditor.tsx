// src/components/ui/MonacoEditor.tsx
import type { ReactElement } from "react";
import { lazy, Suspense, useCallback, useRef } from "react";
import { Copy, Download, Play } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { copyToClipboard } from "@/lib/utils";

interface MonacoModule {
  default: React.ComponentType<{
    height?: string;
    defaultLanguage?: string;
    language?: string;
    value: string;
    onChange?: (value: string | undefined) => void;
    theme?: string;
    options?: Record<string, unknown>;
    beforeMount?: (monaco: MonacoInstance) => void;
    onMount?: (editor: unknown, monaco: MonacoInstance) => void;
  }>;
}

interface MonacoInstance {
  editor: {
    defineTheme: (name: string, theme: Record<string, unknown>) => void;
  };
}

const Editor = lazy<MonacoModule["default"]>(async () => {
  const mod = await import("@monaco-editor/react");
  return { default: mod.default };
});

interface MonacoEditorProps {
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  language?: "sql" | "json" | "plaintext";
  height?: string;
  onRun?: () => void;
  filename?: string;
}

function defineDbArchitectTheme(monaco: MonacoInstance): void {
  monaco.editor.defineTheme("db-architect-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "ff7b72" },
      { token: "keyword.sql", foreground: "ff7b72" },
      { token: "string", foreground: "a5d6ff" },
      { token: "string.sql", foreground: "a5d6ff" },
      { token: "comment", foreground: "8b949e", fontStyle: "italic" },
      { token: "number", foreground: "79c0ff" },
      { token: "operator", foreground: "e6edf3" },
    ],
    colors: {
      "editor.background": "#0d1117",
      "editor.foreground": "#e6edf3",
      "editorLineNumber.foreground": "#484f58",
      "editorLineNumber.activeForeground": "#8b949e",
      "editor.selectionBackground": "#264f78",
      "editorCursor.foreground": "#3b82f6",
      "editor.lineHighlightBackground": "#161b22",
    },
  });
}

export function MonacoEditor({
  value,
  onChange,
  readOnly = false,
  language = "sql",
  height = "320px",
  onRun,
  filename = "migration.sql",
}: MonacoEditorProps): ReactElement {
  const valueRef = useRef(value);
  valueRef.current = value;

  const handleCopy = useCallback(async (): Promise<void> => {
    try {
      const success = await copyToClipboard(valueRef.current);
      if (success) {
        toast.success("Copied to clipboard");
      } else {
        throw new Error("Copy failed");
      }
    } catch {
      toast.error("Copy failed");
    }
  }, []);

  const handleDownload = useCallback((): void => {
    try {
      const blob = new Blob([valueRef.current], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(`Download failed: ${msg}`);
    }
  }, [filename]);

  return (
    <div className="relative rounded-lg border border-white/8 bg-[#0d1117] overflow-hidden">
      <div className="absolute right-2 top-2 z-10 flex gap-1">
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 rounded-md bg-[#161b22] px-2 py-1 text-xs text-[#e6edf3] border border-white/8 hover:bg-[#1f2937] transition"
          title="Copy"
        >
          <Copy className="h-3 w-3" />
          Copy
        </button>
        <button
          type="button"
          onClick={handleDownload}
          className="flex items-center gap-1 rounded-md bg-[#161b22] px-2 py-1 text-xs text-[#e6edf3] border border-white/8 hover:bg-[#1f2937] transition"
          title="Download"
        >
          <Download className="h-3 w-3" />
          .sql
        </button>
        <button
          type="button"
          onClick={() => onRun?.()}
          disabled={readOnly || !onRun}
          className={cn(
            "flex items-center gap-1 rounded-md px-2 py-1 text-xs border transition",
            readOnly || !onRun
              ? "bg-[#161b22] border-white/8 text-[#484f58] cursor-not-allowed"
              : "bg-[#3b82f6] border-[#3b82f6] text-white hover:bg-[#2563eb]",
          )}
          title="Run"
        >
          <Play className="h-3 w-3" />
          Run
        </button>
      </div>
      <Suspense
        fallback={
          <div
            className="flex items-center justify-center text-xs text-[#8b949e]"
            style={{ height }}
          >
            Loading editor…
          </div>
        }
      >
        <Editor
          height={height}
          language={language}
          value={value}
          onChange={(v) => onChange?.(v ?? "")}
          theme="db-architect-dark"
          beforeMount={defineDbArchitectTheme}
          options={{
            readOnly,
            minimap: { enabled: false },
            automaticLayout: true,
            wordWrap: "on",
            lineNumbers: "on",
            smoothScrolling: true,
            scrollBeyondLastLine: false,
            fontSize: 13,
            fontFamily: "Geist Mono, ui-monospace, monospace",
            padding: { top: 12, bottom: 12 },
          }}
        />
      </Suspense>
    </div>
  );
}

export default MonacoEditor;
