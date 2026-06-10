// src/components/architect/StepLoader.tsx
import { motion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

interface Props {
  currentStep: number;
  steps: string[];
}

export function StepLoader({ currentStep, steps }: Props) {
  return (
    <div className="glass-card p-4 space-y-2">
      {steps.map((label, i) => {
        const done = i < currentStep;
        const active = i === currentStep;
        return (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.15 }}
            className="flex items-center gap-3 text-sm"
          >
            <div className="w-5 h-5 flex items-center justify-center shrink-0">
              {done ? (
                <Check className="h-4 w-4 text-[#22c55e]" />
              ) : active ? (
                <Loader2 className="h-4 w-4 text-[#3b82f6] animate-spin" />
              ) : (
                <div className="h-2 w-2 rounded-full bg-[#484f58]" />
              )}
            </div>
            <span className={cn(done ? "text-[#e6edf3]" : active ? "text-[#e6edf3]" : "text-[#484f58]")}>
              {label}
            </span>
          </motion.div>
        );
      })}
    </div>
  );
}
