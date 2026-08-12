// src/components/architect/RecommendationCard.tsx
// The atomic unit of Database Architect AI:
// Review -> Approve -> Generate Migration -> Apply -> Document.
import { useState } from "react";
import { motion } from "framer-motion";
import { Link } from "@tanstack/react-router";
import {
  Check,
  ChevronDown,
  Copy,
  ShieldAlert,
  Gauge,
  Briefcase,
  Clock,
  X,
  AlertTriangle,
  Code2,
} from "lucide-react";
import { severityColor, impactScore } from "@/lib/core/architect/correlate";
import { CATEGORY_META, type Recommendation } from "@/lib/core/architect/types";
import { useRecommendationStore } from "@/stores/recommendation.store";
import { cn } from "@/lib/cn";

export function RecommendationCard({ r }: { r: Recommendation }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const status = useRecommendationStore((s) => s.status[r.id] ?? "new");
  const setStatus = useRecommendationStore((s) => s.setStatus);
  const color = severityColor(r.severity);
  const cat = CATEGORY_META[r.category];

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "rounded-xl border bg-white/[0.015] overflow-hidden transition-colors",
        status === "dismissed" ? "border-white/[0.04] opacity-45" : "border-white/[0.07]",
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full text-left p-4 flex items-start gap-3 hover:bg-white/[0.02] transition"
      >
        <span
          className="mt-1 h-2 w-2 rounded-full shrink-0"
          style={{ background: color, boxShadow: `0 0 8px ${color}` }}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="text-[9px] uppercase tracking-[0.12em] font-semibold px-1.5 py-0.5 rounded"
              style={{ color, background: `${color}18`, border: `1px solid ${color}33` }}
            >
              {r.severity}
            </span>
            <span
              className="text-[9px] uppercase tracking-[0.12em] font-semibold px-1.5 py-0.5 rounded"
              style={{ color: cat.accent, background: `${cat.accent}14` }}
            >
              {cat.label}
            </span>
            {r.breaking && (
              <span className="text-[9px] uppercase tracking-[0.12em] font-semibold text-[#f97316] flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" /> breaking
              </span>
            )}
            {status !== "new" && (
              <span className="text-[9px] uppercase tracking-[0.12em] font-semibold text-[#22c55e]">
                {status}
              </span>
            )}
          </div>
          <h3 className="text-[13.5px] font-medium text-[#e6edf3] mt-1.5 leading-snug">{r.title}</h3>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-[11px] text-[#6e7681] font-mono">
            <span>{r.target}</span>
            <span>impact {Math.round(impactScore(r))}</span>
            <span>confidence {Math.round(r.confidence * 100)}%</span>
            <span>complexity {r.migrationComplexity}/5</span>
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" /> {r.effort}
            </span>
          </div>
        </div>
        <ChevronDown
          className={cn("h-4 w-4 text-[#6e7681] shrink-0 transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <div className="px-4 pb-4 pt-1 space-y-3 border-t border-white/[0.05]">
          <p className="text-[12.5px] text-[#8b949e] leading-relaxed pt-3">{r.reason}</p>

          <div className="grid gap-2 sm:grid-cols-3">
            <ImpactCell icon={Briefcase} label="Business" text={r.businessImpact} accent="#f59e0b" />
            <ImpactCell icon={Gauge} label="Performance" text={r.performanceImpact} accent="#06b6d4" />
            <ImpactCell icon={ShieldAlert} label="Security" text={r.securityImpact} accent="#ef4444" />
          </div>

          {r.migrationSql && (
            <SqlBlock
              title="Migration SQL"
              sql={r.migrationSql}
              onCopy={() => copy(r.migrationSql!, "up")}
              copied={copied === "up"}
            />
          )}
          {r.rollbackSql && (
            <SqlBlock
              title="Rollback SQL"
              sql={r.rollbackSql}
              onCopy={() => copy(r.rollbackSql!, "down")}
              copied={copied === "down"}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setStatus(r.id, status === "approved" ? "new" : "approved")}
                className="text-[11px] font-medium px-3 py-1.5 rounded-lg border border-[#22c55e]/40 text-[#22c55e] bg-[#22c55e]/10 hover:bg-[#22c55e]/20 transition flex items-center gap-1.5"
              >
                <Check className="h-3.5 w-3.5" />
                {status === "approved" ? "Approved" : "Approve"}
              </button>
              <button
                type="button"
                onClick={() => setStatus(r.id, "applied")}
                className="text-[11px] font-medium px-3 py-1.5 rounded-lg border border-white/10 text-[#e6edf3] hover:bg-white/[0.05] transition"
              >
                Mark applied
              </button>
              <button
                type="button"
                onClick={() => setStatus(r.id, status === "dismissed" ? "new" : "dismissed")}
                className="text-[11px] font-medium px-3 py-1.5 rounded-lg border border-white/10 text-[#8b949e] hover:bg-white/[0.05] transition flex items-center gap-1.5"
              >
                <X className="h-3.5 w-3.5" />
                {status === "dismissed" ? "Restore" : "Dismiss"}
              </button>
            </div>

            <Link
              to="/backend"
              className="text-[11px] font-semibold px-3 py-1.5 rounded-lg bg-[#3b82f6]/15 border border-[#3b82f6]/40 text-[#60a5fa] hover:bg-[#3b82f6]/25 transition flex items-center gap-1.5"
            >
              <Code2 className="h-3.5 w-3.5 text-[#60a5fa]" />
              <span>Generate Backend APIs</span>
            </Link>
          </div>
        </div>
      )}
    </motion.div>
  );
}

function ImpactCell({
  icon: Icon,
  label,
  text,
  accent,
}: {
  icon: typeof Gauge;
  label: string;
  text: string;
  accent: string;
}) {
  return (
    <div className="rounded-lg border border-white/[0.05] bg-white/[0.015] p-3">
      <div className="flex items-center gap-1.5 mb-1">
        <Icon className="h-3 w-3" style={{ color: accent }} />
        <span className="text-[10px] uppercase tracking-[0.12em] font-semibold text-[#6e7681]">
          {label}
        </span>
      </div>
      <p className="text-[11.5px] text-[#8b949e] leading-relaxed">{text}</p>
    </div>
  );
}

function SqlBlock({
  title,
  sql,
  onCopy,
  copied,
}: {
  title: string;
  sql: string;
  onCopy: () => void;
  copied: boolean;
}) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-black/40 overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/[0.05]">
        <span className="text-[10px] uppercase tracking-[0.12em] font-semibold text-[#6e7681]">
          {title}
        </span>
        <button
          type="button"
          onClick={onCopy}
          className="text-[10px] text-[#8b949e] hover:text-[#e6edf3] flex items-center gap-1 transition"
        >
          {copied ? <Check className="h-3 w-3 text-[#22c55e]" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="p-3 text-[11.5px] leading-relaxed font-mono text-[#c9d1d9] overflow-x-auto whitespace-pre">
        {sql}
      </pre>
    </div>
  );
}
