// src/stores/workflow-runner.store.ts
// State management for executing the single-button step-by-step automated architect workflow & inspection.
import { create } from "zustand";

export type StepStatus = "pending" | "running" | "completed" | "failed";

export interface WorkflowStepDef {
  id: string;
  n: number;
  label: string;
  category: string;
  detail: string;
  estimatedSec: number;
  routeLink: string;
}

export const WORKFLOW_STEPS: WorkflowStepDef[] = [
  {
    id: "repo-inspection",
    n: 1,
    label: "Repository Codebase Inspection",
    category: "Understand",
    detail: "Scans repository structure, ORM models, controllers, API routes & auth strategy",
    estimatedSec: 2,
    routeLink: "/architect/repository",
  },
  {
    id: "schema-extraction",
    n: 2,
    label: "Live Schema Extraction",
    category: "Understand",
    detail: "Reads live tables, columns, indexes, foreign keys, RLS policies, views & triggers",
    estimatedSec: 2,
    routeLink: "/architect/analysis",
  },
  {
    id: "correlation-check",
    n: 3,
    label: "AI Code-to-Database Correlation",
    category: "Understand",
    detail: "Matches repository entities against schema reality; flags orphan tables & unlinked models",
    estimatedSec: 2,
    routeLink: "/architect/correlation",
  },
  {
    id: "performance-audit",
    n: 4,
    label: "Performance & Index Audit",
    category: "Decide",
    detail: "Identifies missing primary keys, unindexed foreign keys, table bloat & scan bottlenecks",
    estimatedSec: 2,
    routeLink: "/architect/query",
  },
  {
    id: "security-compliance",
    n: 5,
    label: "Security & Compliance Audit",
    category: "Decide",
    detail: "Scans for exposed PII fields, missing RLS policies, unencrypted data & permission risks",
    estimatedSec: 2,
    routeLink: "/architect/security",
  },
  {
    id: "health-scoring",
    n: 6,
    label: "Health Scoring & Recommendations",
    category: "Decide",
    detail: "Calculates scores across 6 dimensions & ranks database improvements by business impact",
    estimatedSec: 2,
    routeLink: "/architect/improvements",
  },
  {
    id: "migration-planning",
    n: 7,
    label: "Migration & Rollback Generation",
    category: "Evolve",
    detail: "Generates forward SQL, rollback scripts, zero-downtime instructions & locking risk warnings",
    estimatedSec: 2,
    routeLink: "/architect/migration",
  },
  {
    id: "docs-regeneration",
    n: 8,
    label: "Documentation & ERD Regeneration",
    category: "Evolve",
    detail: "Regenerates live schema dictionary, ER diagram structure, and migration release notes",
    estimatedSec: 2,
    routeLink: "/architect/docs",
  },
];

export interface StepLog {
  timestamp: string;
  level: "info" | "success" | "warning" | "error";
  message: string;
}

export interface StepMetrics {
  [key: string]: string | number | boolean;
}

export interface StepState {
  status: StepStatus;
  logs: StepLog[];
  metrics: StepMetrics;
  completedAt?: string;
}

interface WorkflowRunnerStore {
  isOpen: boolean;
  status: "idle" | "running" | "paused" | "completed";
  currentStepIndex: number;
  autoAdvance: boolean;
  elapsedSeconds: number;
  stepsState: Record<string, StepState>;
  
  // Actions
  openModal: () => void;
  closeModal: () => void;
  startWorkflow: () => void;
  pauseWorkflow: () => void;
  resumeWorkflow: () => void;
  restartWorkflow: () => void;
  nextStep: () => void;
  prevStep: () => void;
  setStepIndex: (index: number) => void;
  toggleAutoAdvance: () => void;
  updateStepProgress: (stepId: string, log: StepLog, metrics?: StepMetrics) => void;
  completeStep: (stepId: string, metrics?: StepMetrics) => void;
  tickTimer: () => void;
}

const initialStepStates = (): Record<string, StepState> => {
  const map: Record<string, StepState> = {};
  for (const s of WORKFLOW_STEPS) {
    map[s.id] = {
      status: "pending",
      logs: [],
      metrics: {},
    };
  }
  return map;
};

export const useWorkflowRunnerStore = create<WorkflowRunnerStore>((set, get) => ({
  isOpen: false,
  status: "idle",
  currentStepIndex: 0,
  autoAdvance: true,
  elapsedSeconds: 0,
  stepsState: initialStepStates(),

  openModal: () => set({ isOpen: true }),
  closeModal: () => set({ isOpen: false }),

  startWorkflow: () => {
    set({
      isOpen: true,
      status: "running",
      currentStepIndex: 0,
      elapsedSeconds: 0,
      stepsState: initialStepStates(),
    });
  },

  pauseWorkflow: () => set({ status: "paused" }),
  resumeWorkflow: () => set({ status: "running" }),

  restartWorkflow: () => {
    set({
      status: "running",
      currentStepIndex: 0,
      elapsedSeconds: 0,
      stepsState: initialStepStates(),
    });
  },

  nextStep: () => {
    const { currentStepIndex } = get();
    if (currentStepIndex < WORKFLOW_STEPS.length - 1) {
      set({ currentStepIndex: currentStepIndex + 1 });
    } else {
      set({ status: "completed" });
    }
  },

  prevStep: () => {
    const { currentStepIndex } = get();
    if (currentStepIndex > 0) {
      set({ currentStepIndex: currentStepIndex - 1 });
    }
  },

  setStepIndex: (index: number) => {
    if (index >= 0 && index < WORKFLOW_STEPS.length) {
      set({ currentStepIndex: index });
    }
  },

  toggleAutoAdvance: () => set((state) => ({ autoAdvance: !state.autoAdvance })),

  updateStepProgress: (stepId, log, metrics) => {
    set((state) => {
      const prev = state.stepsState[stepId] || { status: "pending", logs: [], metrics: {} };
      return {
        stepsState: {
          ...state.stepsState,
          [stepId]: {
            ...prev,
            status: prev.status === "pending" ? "running" : prev.status,
            logs: [...prev.logs, log],
            metrics: metrics ? { ...prev.metrics, ...metrics } : prev.metrics,
          },
        },
      };
    });
  },

  completeStep: (stepId, metrics) => {
    set((state) => {
      const prev = state.stepsState[stepId] || { status: "pending", logs: [], metrics: {} };
      return {
        stepsState: {
          ...state.stepsState,
          [stepId]: {
            ...prev,
            status: "completed",
            completedAt: new Date().toLocaleTimeString(),
            metrics: metrics ? { ...prev.metrics, ...metrics } : prev.metrics,
          },
        },
      };
    });
  },

  tickTimer: () => {
    set((state) => {
      if (state.status === "running") {
        return { elapsedSeconds: state.elapsedSeconds + 1 };
      }
      return state;
    });
  },
}));
