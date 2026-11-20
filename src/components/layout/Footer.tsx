// src/components/layout/Footer.tsx
import { Radio, Heart, Cpu } from "lucide-react";
import { useAiSettingsStore } from "@/stores/ai-settings.store";

export function Footer() {
  const provider = useAiSettingsStore((s) => s.provider);
  const model = useAiSettingsStore((s) => s.model);

  const formatAiEngine = () => {
    if (!provider) return "No AI Engine Configured";
    const provName = provider.toUpperCase();
    const modelName = model ? model.split("/").pop() : "";
    return `${provName} (${modelName || "default"})`;
  };

  return (
    <footer className="h-8 shrink-0 border-t border-border-subtle bg-bg-surface flex items-center justify-between px-3 md:px-6 z-30 text-[10px] text-text-muted font-mono">
      {/* Left: Copyright */}
      <div className="flex items-center gap-1.5">
        <span>© 2026 SchemaPilot.</span>
        <span className="hidden lg:flex items-center gap-1">
          Made with <Heart className="h-2.5 w-2.5 text-[#ef4444] fill-[#ef4444]" /> for database engineers.
        </span>
      </div>

      {/* Right: Service Statuses */}
      <div className="hidden lg:flex items-center gap-4">
        {/* AI Provider Status */}
        <div className="flex items-center gap-1.5">
          <Cpu className="h-3 w-3 text-[#3b82f6]" />
          <span>AI Engine:</span>
          <span className="text-[#e6edf3]">{formatAiEngine()}</span>
        </div>

        <div className="h-3.5 w-px bg-white/8" />

        {/* API Health */}
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e] animate-pulse" />
          <span>Services:</span>
          <span className="text-[#e6edf3]">Online</span>
        </div>
      </div>
    </footer>
  );
}
