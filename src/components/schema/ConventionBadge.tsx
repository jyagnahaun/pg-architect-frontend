// src/components/schema/ConventionBadge.tsx
import { Sparkles } from "lucide-react";
import type { SchemaProfile } from "@/lib/convention-detector";

interface Props {
  profile: SchemaProfile;
}

function Pill({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col rounded-md border border-border bg-background px-3 py-2">
      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="text-xs font-mono text-foreground mt-0.5">{value}</span>
    </div>
  );
}

export function ConventionBadge({ profile }: Props) {
  const ts = [
    profile.timestamps.createdAt ? "created_at" : null,
    profile.timestamps.updatedAt ? "updated_at" : null,
  ]
    .filter(Boolean)
    .join(" + ") || "none";
  return (
    <div className="glass-card p-4">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="h-4 w-4 text-[#3b82f6]" />
        <h3 className="text-sm font-semibold">Detected Conventions</h3>
        <span className="ml-auto text-[10px] text-[#8b949e]">
          {profile.totalTables} tables analyzed · these will be applied to AI-generated migrations
        </span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <Pill label="Primary keys" value={profile.pkStrategy} />
        <Pill label="Naming" value={profile.naming} />
        <Pill label="FK style" value={profile.fkStyle} />
        <Pill label="Pluralization" value={profile.pluralization} />
        <Pill label="Timestamps" value={ts} />
        <Pill
          label="Soft delete"
          value={profile.softDelete ? "deleted_at" : "no"}
        />
        <Pill label="RLS adoption" value={`${profile.rlsAdoptionPct}%`} />
        <Pill
          label="PK default"
          value={profile.pkDefault ? profile.pkDefault.slice(0, 22) : "—"}
        />
      </div>
    </div>
  );
}
