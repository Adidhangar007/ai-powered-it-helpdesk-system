export type Role = "EMPLOYEE" | "TECHNICIAN" | "ADMIN";
export type TicketStatus = "OPEN" | "ASSIGNED" | "IN_PROGRESS" | "PENDING" | "RESOLVED" | "CLOSED";
export type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type TicketCategory = "NETWORK" | "HARDWARE" | "SOFTWARE" | "APPLICATION" | "ACCESS" | "SECURITY" | "OTHER";

export interface User {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface Ticket {
  id: number;
  ticketNumber: string;
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  createdBy: number;
  assignedTo?: number | null;
  aiSummary?: string | null;
  aiSeverity?: string | null;
  aiRootCause?: string | null;
  aiRecommendations?: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string | null;
  creator?: User | null;
  assignee?: User | null;
  creatorName?: string | null;
  assigneeName?: string | null;
  comments?: Comment[];
  activityHistory?: ActivityLog[];
  aiDiagnoses?: AiDiagnosis[];
}

export interface Comment {
  id: number;
  ticketId?: number;
  userId: number;
  comment: string;
  createdAt: string;
  authorName?: string | null;
  authorRole?: string | null;
}

export interface AiDiagnosis {
  id: number;
  ticketId: number;
  provider: string;
  model: string;
  inputText: string;
  resultJson: AiDiagnosisResult;
  createdBy: number;
  createdAt: string;
}

export interface AiDiagnosisResult {
  summary: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  possible_causes: string[];
  diagnostic_steps: string[];
  recommended_resolution: string[];
  escalation_required: boolean;
  confidence: "LOW" | "MEDIUM" | "HIGH";
}

export interface ActivityLog {
  id: number;
  ticketId: number;
  userId: number;
  action: string;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  userName?: string | null;
  userRole?: string | null;
  ticketNumber?: string | null;
}

export interface DashboardData {
  summary: {
    total: number;
    open: number;
    assigned: number;
    inProgress: number;
    pending: number;
    resolved: number;
    closed: number;
  };
  charts: {
    byStatus: Array<{ name: string; value: number }>;
    byPriority: Array<{ name: string; value: number }>;
    byCategory: Array<{ name: string; value: number }>;
  };
  recentTickets: Ticket[];
  recentActivity: ActivityLog[];
  userStats?: Array<{ role: string; count: number }>;
  aiProvider: {
    provider: string;
    model: string;
  };
}

export interface NetworkDiagnosticResult {
  target: string;
  timestamp: string;
  local_info: {
    hostname: string;
    local_ip: string;
    platform: string;
  };
  dns: {
    status: "PASS" | "FAIL";
    resolved_ip?: string;
    error?: string;
    latency_ms?: number;
  };
  ports: Record<string, {
    status: "OPEN" | "CLOSED" | "TIMEOUT" | "ERROR";
    latency_ms?: number;
  }>;
  http?: {
    status: "PASS" | "FAIL";
    status_code?: number;
    latency_ms?: number;
    error?: string;
  };
  https?: {
    status: "PASS" | "FAIL";
    status_code?: number;
    latency_ms?: number;
    error?: string;
  };
}

export interface SystemDiagnostics {
  hostname: string;
  os: string;
  cpu: {
    model: string;
    cores: number;
  };
  memory: {
    total_gb: number;
    used_gb: number;
    free_gb: number;
    usage_percent: number;
  };
  uptime: {
    seconds: number;
    formatted: string;
  };
  process: {
    heap_used_mb: number;
    heap_total_mb: number;
    rss_mb: number;
    node_version: string;
  };
  timestamp: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
