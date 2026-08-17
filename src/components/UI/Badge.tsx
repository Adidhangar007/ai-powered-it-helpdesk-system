"use client";

import { TicketStatus, TicketPriority, TicketCategory } from "@/types";

const STATUS_CONFIG: Record<TicketStatus, { label: string; className: string }> = {
  OPEN: { label: "Open", className: "bg-blue-100 text-blue-700 border border-blue-200" },
  ASSIGNED: { label: "Assigned", className: "bg-purple-100 text-purple-700 border border-purple-200" },
  IN_PROGRESS: { label: "In Progress", className: "bg-amber-100 text-amber-700 border border-amber-200" },
  PENDING: { label: "Pending", className: "bg-orange-100 text-orange-700 border border-orange-200" },
  RESOLVED: { label: "Resolved", className: "bg-green-100 text-green-700 border border-green-200" },
  CLOSED: { label: "Closed", className: "bg-slate-100 text-slate-600 border border-slate-200" }
};

const PRIORITY_CONFIG: Record<TicketPriority, { label: string; className: string; dot: string }> = {
  LOW: { label: "Low", className: "bg-slate-100 text-slate-600 border border-slate-200", dot: "bg-slate-400" },
  MEDIUM: { label: "Medium", className: "bg-blue-100 text-blue-700 border border-blue-200", dot: "bg-blue-500" },
  HIGH: { label: "High", className: "bg-amber-100 text-amber-700 border border-amber-200", dot: "bg-amber-500" },
  CRITICAL: { label: "Critical", className: "bg-red-100 text-red-700 border border-red-200", dot: "bg-red-500" }
};

const CATEGORY_CONFIG: Record<TicketCategory, { label: string; className: string }> = {
  NETWORK: { label: "Network", className: "bg-cyan-100 text-cyan-700" },
  HARDWARE: { label: "Hardware", className: "bg-orange-100 text-orange-700" },
  SOFTWARE: { label: "Software", className: "bg-indigo-100 text-indigo-700" },
  APPLICATION: { label: "Application", className: "bg-violet-100 text-violet-700" },
  ACCESS: { label: "Access", className: "bg-pink-100 text-pink-700" },
  SECURITY: { label: "Security", className: "bg-red-100 text-red-700" },
  OTHER: { label: "Other", className: "bg-slate-100 text-slate-600" }
};

export function StatusBadge({ status }: { status: TicketStatus }) {
  const config = STATUS_CONFIG[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.className}`}>
      {config.label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  const config = PRIORITY_CONFIG[priority];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${config.className}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}

export function CategoryBadge({ category }: { category: TicketCategory }) {
  const config = CATEGORY_CONFIG[category];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium ${config.className}`}>
      {config.label}
    </span>
  );
}

export function AISeverityBadge({ severity }: { severity: string }) {
  const configs: Record<string, string> = {
    LOW: "bg-green-100 text-green-700 border border-green-200",
    MEDIUM: "bg-amber-100 text-amber-700 border border-amber-200",
    HIGH: "bg-orange-100 text-orange-700 border border-orange-200",
    CRITICAL: "bg-red-100 text-red-700 border border-red-200"
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${configs[severity] || "bg-slate-100 text-slate-600"}`}>
      {severity}
    </span>
  );
}
