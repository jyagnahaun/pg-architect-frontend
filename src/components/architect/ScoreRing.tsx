// src/components/architect/ScoreRing.tsx
import { cn } from "@/lib/cn";

export function scoreColor(score: number): string {
  if (score >= 85) return "#22c55e";
  if (score >= 70) return "#84cc16";
  if (score >= 50) return "#f59e0b";
  if (score >= 30) return "#f97316";
  return "#ef4444";
}

export function ScoreRing({
  score,
  size = 128,
  label,
  sublabel,
}: {
  score: number;
  size?: number;
  label?: string;
  sublabel?: string;
}) {
  const stroke = size >= 100 ? 9 : 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = scoreColor(score);
  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} stroke="rgba(255,255,255,0.06)" fill="none" />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            strokeWidth={stroke}
            stroke={color}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c - (c * Math.max(0, Math.min(100, score))) / 100}
            style={{ transition: "stroke-dashoffset 700ms ease", filter: `drop-shadow(0 0 8px ${color}66)` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-display font-semibold tracking-tight"
            style={{ color, fontSize: size / 3.6 }}
          >
            {score}
          </span>
          {label && <span className="text-[10px] uppercase tracking-[0.14em] text-[#6e7681]">{label}</span>}
        </div>
      </div>
      {sublabel && <span className="text-[11px] text-[#8b949e] mt-2">{sublabel}</span>}
    </div>
  );
}

export function ScoreBar({
  label,
  score,
  why,
  className,
}: {
  label: string;
  score: number;
  why: string;
  className?: string;
}) {
  const color = scoreColor(score);
  return (
    <div className={cn("rounded-xl border border-white/[0.06] bg-white/[0.015] p-4", className)}>
      <div className="flex items-baseline justify-between">
        <span className="text-[13px] font-medium text-[#e6edf3]">{label}</span>
        <span className="font-display text-[15px] font-semibold" style={{ color }}>
          {score}
        </span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-white/[0.05] overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{ width: `${score}%`, background: color, boxShadow: `0 0 10px ${color}77`, transition: "width 700ms ease" }}
        />
      </div>
      <p className="text-[11px] text-[#8b949e] mt-2.5 leading-relaxed">{why}</p>
    </div>
  );
}
