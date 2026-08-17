"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { Ticket, User, AiDiagnosis, ActivityLog } from "@/types";
import { apiRequest } from "@/hooks/useApi";
import { PageLoading, LoadingSpinner } from "@/components/UI/LoadingSpinner";
import { StatusBadge, PriorityBadge, CategoryBadge, AISeverityBadge } from "@/components/UI/Badge";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Bot, Network, MessageSquare, User as UserIcon,
  Clock, CheckCircle, AlertTriangle, Loader2, ChevronDown,
  Activity, Send, Shield, Zap, Info, ExternalLink
} from "lucide-react";

interface TicketComment {
  id: number;
  comment: string;
  createdAt: string;
  userId: number;
  authorName: string | null;
  authorRole: string | null;
}

interface TicketDetail extends Omit<Ticket, "comments"> {
  creator: User;
  assignee?: User | null;
  comments: TicketComment[];
  activityHistory: ActivityLog[];
  aiDiagnoses: AiDiagnosis[];
}

interface TechUser {
  id: number;
  fullName: string;
  email: string;
  role: string;
}

const STATUS_OPTIONS = ["OPEN", "ASSIGNED", "IN_PROGRESS", "PENDING", "RESOLVED", "CLOSED"] as const;
const PRIORITY_OPTIONS = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

function ActionLabel({ action, metadata }: { action: string; metadata?: Record<string, unknown> | null }) {
  const labels: Record<string, string | ((m: Record<string, unknown>) => string)> = {
    TICKET_CREATED: "Created this ticket",
    TICKET_UPDATED: "Updated ticket details",
    TICKET_ASSIGNED: (m) => `Assigned to ${(m?.assigneeName as string) || "unassigned"}`,
    STATUS_CHANGED: (m) => `Changed status: ${m?.from} → ${m?.to}`,
    PRIORITY_CHANGED: (m) => `Changed priority: ${m?.from} → ${m?.to}`,
    AI_DIAGNOSIS_RUN: (m) => `Ran AI diagnosis (${m?.provider || "unknown"}, severity: ${m?.severity || "—"})`,
    COMMENT_ADDED: "Added a comment"
  };
  const label = labels[action];
  if (typeof label === "function" && metadata) return <>{label(metadata)}</>;
  if (typeof label === "string") return <>{label}</>;
  return <>{action}</>;
}

export default function TicketDetailPage() {
  const params = useParams();
  const ticketId = params.id as string;
  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [comment, setComment] = useState("");
  const [isAddingComment, setIsAddingComment] = useState(false);
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [showNetworkDiag, setShowNetworkDiag] = useState(false);
  const [networkTarget, setNetworkTarget] = useState("");
  const [networkResult, setNetworkResult] = useState<{
    target?: string;
    timestamp?: string;
    dns?: { status: string; resolved_ip?: string };
    http?: { status: string; status_code?: number };
    https?: { status: string; status_code?: number };
    ports?: Record<string, { status: string; latency_ms?: number }>;
  } | null>(null);
  const [isRunningNetworkDiag, setIsRunningNetworkDiag] = useState(false);
  const [isChangingStatus, setIsChangingStatus] = useState(false);
  const [isChangingPriority, setIsChangingPriority] = useState(false);
  const [technicians, setTechnicians] = useState<TechUser[]>([]);
  const [isAssigning, setIsAssigning] = useState(false);
  const [selectedAssignee, setSelectedAssignee] = useState<number | null>(null);
  const { token, user } = useAuth();
  const { success, error: showError, info } = useToast();
  const router = useRouter();

  const fetchTicket = useCallback(async () => {
    try {
      const result = await apiRequest<{ ticket: TicketDetail }>(`/api/tickets/${ticketId}`, {}, token);
      setTicket(result.ticket);
      setSelectedAssignee(result.ticket.assignedTo ?? null);
    } catch {
      showError("Failed to load ticket");
    } finally {
      setIsLoading(false);
    }
  }, [ticketId, token]); // eslint-disable-line

  const fetchTechnicians = useCallback(async () => {
    if (user?.role === "EMPLOYEE") return;
    try {
      const result = await apiRequest<{ users: TechUser[] }>("/api/admin/users", {}, token);
      setTechnicians(result.users.filter(u => ["TECHNICIAN", "ADMIN"].includes(u.role)));
    } catch {
      // ignore
    }
  }, [token, user?.role]);

  useEffect(() => {
    fetchTicket();
    fetchTechnicians();
  }, [fetchTicket, fetchTechnicians]);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setIsAddingComment(true);
    try {
      await apiRequest(`/api/tickets/${ticketId}/comments`, {
        method: "POST",
        body: JSON.stringify({ comment })
      }, token);
      setComment("");
      success("Comment added");
      fetchTicket();
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to add comment");
    } finally {
      setIsAddingComment(false);
    }
  };

  const handleRunDiagnosis = async () => {
    setIsDiagnosing(true);
    try {
      info("Running AI diagnosis...");
      await apiRequest(`/api/tickets/${ticketId}/diagnose`, { method: "POST" }, token);
      success("AI diagnosis complete!");
      fetchTicket();
    } catch (err) {
      showError(err instanceof Error ? err.message : "AI diagnosis failed");
    } finally {
      setIsDiagnosing(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    setIsChangingStatus(true);
    try {
      await apiRequest(`/api/tickets/${ticketId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus })
      }, token);
      success(`Status changed to ${newStatus}`);
      fetchTicket();
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to change status");
    } finally {
      setIsChangingStatus(false);
    }
  };

  const handlePriorityChange = async (newPriority: string) => {
    setIsChangingPriority(true);
    try {
      await apiRequest(`/api/tickets/${ticketId}/priority`, {
        method: "PATCH",
        body: JSON.stringify({ priority: newPriority })
      }, token);
      success(`Priority changed to ${newPriority}`);
      fetchTicket();
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to change priority");
    } finally {
      setIsChangingPriority(false);
    }
  };

  const handleAssign = async () => {
    setIsAssigning(true);
    try {
      await apiRequest(`/api/tickets/${ticketId}/assign`, {
        method: "PATCH",
        body: JSON.stringify({ assignedTo: selectedAssignee })
      }, token);
      success("Ticket assigned successfully");
      fetchTicket();
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to assign ticket");
    } finally {
      setIsAssigning(false);
    }
  };

  const handleNetworkDiag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!networkTarget.trim()) return;
    setIsRunningNetworkDiag(true);
    setNetworkResult(null);
    try {
      const result = await apiRequest<{ diagnostics: typeof networkResult }>(
        "/api/diagnostics/network",
        { method: "POST", body: JSON.stringify({ target: networkTarget, ports: [80, 443] }) },
        token
      );
      setNetworkResult(result.diagnostics);
    } catch (err) {
      showError(err instanceof Error ? err.message : "Network diagnostic failed");
    } finally {
      setIsRunningNetworkDiag(false);
    }
  };

  if (isLoading) return <PageLoading />;
  if (!ticket) return <div className="text-center py-20 text-slate-500">Ticket not found</div>;

  const canManage = user?.role !== "EMPLOYEE";
  const latestDiagnosis = ticket.aiDiagnoses?.[0];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <Link href="/tickets" className="text-slate-400 hover:text-slate-600 mt-1">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-sm font-mono text-slate-400">{ticket.ticketNumber}</span>
              <CategoryBadge category={ticket.category} />
              <PriorityBadge priority={ticket.priority} />
              <StatusBadge status={ticket.status} />
            </div>
            <h1 className="text-xl font-bold text-slate-900">{ticket.title}</h1>
            <p className="text-sm text-slate-500 mt-1">
              Opened by <span className="font-medium">{ticket.creator?.fullName}</span>{" "}
              on {new Date(ticket.createdAt).toLocaleDateString()}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Description */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-700 mb-3">Problem Description</h2>
            <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">{ticket.description}</p>
          </div>

          {/* AI Diagnosis Card */}
          {latestDiagnosis && latestDiagnosis.resultJson && (
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-200 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-blue-900">AI Diagnosis</h2>
                    <div className="flex items-center gap-2 text-xs text-blue-600 mt-0.5">
                      <span>Provider: <span className="font-medium capitalize">{latestDiagnosis.provider}</span></span>
                      <span>•</span>
                      <span>Model: <span className="font-medium">{latestDiagnosis.model}</span></span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <AISeverityBadge severity={latestDiagnosis.resultJson.severity} />
                  <span className="text-xs text-blue-600 bg-blue-100 px-2 py-1 rounded-full">
                    Confidence: {latestDiagnosis.resultJson.confidence}
                  </span>
                </div>
              </div>

              {/* Summary */}
              <div className="bg-white/80 rounded-lg p-4 mb-4">
                <p className="text-sm text-slate-700 leading-relaxed">{latestDiagnosis.resultJson.summary}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Possible Causes */}
                <div className="bg-white/80 rounded-lg p-4">
                  <h3 className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> Possible Causes
                  </h3>
                  <ul className="space-y-1.5">
                    {latestDiagnosis.resultJson.possible_causes.map((cause, i) => (
                      <li key={i} className="text-sm text-slate-700 flex items-start gap-2">
                        <span className="text-amber-500 mt-0.5 flex-shrink-0">•</span>
                        {cause}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Diagnostic Steps */}
                <div className="bg-white/80 rounded-lg p-4">
                  <h3 className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2 flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-blue-500" /> Diagnostic Steps
                  </h3>
                  <ol className="space-y-1.5">
                    {latestDiagnosis.resultJson.diagnostic_steps.map((step, i) => (
                      <li key={i} className="text-sm text-slate-700 flex items-start gap-2">
                        <span className="text-blue-500 font-mono text-xs mt-0.5 flex-shrink-0">{i + 1}.</span>
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Resolution */}
                <div className="bg-white/80 rounded-lg p-4 md:col-span-2">
                  <h3 className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2 flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5 text-green-500" /> Recommended Resolution
                  </h3>
                  <ol className="space-y-1.5">
                    {latestDiagnosis.resultJson.recommended_resolution.map((res, i) => (
                      <li key={i} className="text-sm text-slate-700 flex items-start gap-2">
                        <span className="text-green-500 flex-shrink-0 mt-0.5">→</span>
                        {res}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              {latestDiagnosis.resultJson.escalation_required && (
                <div className="mt-4 flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <Shield className="w-4 h-4 text-red-600 flex-shrink-0" />
                  <p className="text-sm text-red-700 font-medium">Escalation recommended — this issue may require senior technician or security team involvement.</p>
                </div>
              )}

              <p className="text-xs text-blue-500/70 mt-4 flex items-center gap-1">
                <Info className="w-3.5 h-3.5" />
                AI-generated assistance — technician verification required. Generated {new Date(latestDiagnosis.createdAt).toLocaleString()}
              </p>
            </div>
          )}

          {/* Network Diagnostics */}
          {canManage && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
              <button
                onClick={() => setShowNetworkDiag(!showNetworkDiag)}
                className="w-full flex items-center justify-between p-5 text-left"
              >
                <div className="flex items-center gap-2">
                  <Network className="w-5 h-5 text-blue-600" />
                  <h2 className="font-semibold text-slate-900">Network Diagnostics</h2>
                </div>
                <ChevronDown className={`w-5 h-5 text-slate-400 transition ${showNetworkDiag ? "rotate-180" : ""}`} />
              </button>

              {showNetworkDiag && (
                <div className="px-5 pb-5 border-t border-slate-100">
                  <form onSubmit={handleNetworkDiag} className="flex gap-3 mt-4">
                    <input
                      type="text"
                      value={networkTarget}
                      onChange={e => setNetworkTarget(e.target.value)}
                      placeholder="Enter target hostname or domain (e.g., google.com)"
                      className="flex-1 px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="submit"
                      disabled={isRunningNetworkDiag || !networkTarget.trim()}
                      className="px-4 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition flex items-center gap-2"
                    >
                      {isRunningNetworkDiag ? <Loader2 className="w-4 h-4 animate-spin" /> : <Network className="w-4 h-4" />}
                      Run Diagnostic
                    </button>
                  </form>

                  {networkResult && (
                    <div className="mt-4 space-y-3">
                      <div className="grid grid-cols-3 gap-3">
                        {/* DNS */}
                        <div className={`p-3 rounded-lg border ${networkResult.dns?.status === "PASS" ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
                          <p className="text-xs font-semibold text-slate-600 mb-1">DNS Resolution</p>
                          <p className={`text-sm font-bold ${networkResult.dns?.status === "PASS" ? "text-green-700" : "text-red-700"}`}>
                            {networkResult.dns?.status}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">{networkResult.dns?.resolved_ip || "—"}</p>
                        </div>

                        {/* HTTP */}
                        {networkResult.http && (
                          <div className={`p-3 rounded-lg border ${networkResult.http?.status === "PASS" ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
                            <p className="text-xs font-semibold text-slate-600 mb-1">HTTP</p>
                            <p className={`text-sm font-bold ${networkResult.http?.status === "PASS" ? "text-green-700" : "text-red-700"}`}>
                              {networkResult.http?.status}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">Code: {networkResult.http?.status_code ?? "—"}</p>
                          </div>
                        )}

                        {/* HTTPS */}
                        {networkResult.https && (
                          <div className={`p-3 rounded-lg border ${networkResult.https?.status === "PASS" ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
                            <p className="text-xs font-semibold text-slate-600 mb-1">HTTPS</p>
                            <p className={`text-sm font-bold ${networkResult.https?.status === "PASS" ? "text-green-700" : "text-red-700"}`}>
                              {networkResult.https?.status}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">Code: {networkResult.https?.status_code ?? "—"}</p>
                          </div>
                        )}
                      </div>

                      {/* Port Results */}
                      {networkResult.ports && Object.keys(networkResult.ports).length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-slate-600 mb-2">Port Status</p>
                          <div className="flex gap-2 flex-wrap">
                            {Object.entries(networkResult.ports).map(([port, result]) => (
                              <div
                                key={port}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                                  result.status === "OPEN" ? "bg-green-50 border-green-200 text-green-700" : "bg-red-50 border-red-200 text-red-700"
                                }`}
                              >
                                Port {port}: {result.status} {result.latency_ms ? `(${result.latency_ms}ms)` : ""}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <p className="text-xs text-slate-400">
                        Target: {networkResult.target ?? ""} | {networkResult.timestamp ? new Date(networkResult.timestamp).toLocaleString() : ""}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Comments */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="font-semibold text-slate-900 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-slate-500" />
                Comments ({ticket.comments?.length || 0})
              </h2>
            </div>

            <div className="divide-y divide-slate-50">
              {(ticket.comments || []).length === 0 ? (
                <p className="text-center py-8 text-slate-400 text-sm">No comments yet</p>
              ) : (
                [...(ticket.comments || [])].reverse().map(c => (
                  <div key={c.id} className="px-5 py-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 bg-blue-100 rounded-full flex items-center justify-center">
                        <UserIcon className="w-3.5 h-3.5 text-blue-600" />
                      </div>
                      <span className="text-sm font-medium text-slate-900">{c.authorName || "Unknown"}</span>
                      <span className={`text-xs px-1.5 py-0.5 rounded ${
                        c.authorRole === "TECHNICIAN" ? "bg-blue-100 text-blue-700" :
                        c.authorRole === "ADMIN" ? "bg-purple-100 text-purple-700" :
                        "bg-green-100 text-green-700"
                      }`}>{c.authorRole}</span>
                      <span className="text-xs text-slate-400 ml-auto">{new Date(c.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-sm text-slate-700 ml-9 leading-relaxed whitespace-pre-wrap">{c.comment}</p>
                  </div>
                ))
              )}
            </div>

            {ticket.status !== "CLOSED" && (
              <div className="px-5 py-4 border-t border-slate-100">
                <form onSubmit={handleAddComment} className="flex gap-3">
                  <textarea
                    value={comment}
                    onChange={e => setComment(e.target.value)}
                    placeholder="Add a comment..."
                    rows={3}
                    className="flex-1 px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  />
                  <button
                    type="submit"
                    disabled={isAddingComment || !comment.trim()}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition flex items-center gap-2 self-end h-fit"
                  >
                    {isAddingComment ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    Send
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Activity History */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="font-semibold text-slate-900 flex items-center gap-2">
                <Activity className="w-4 h-4 text-slate-500" />
                Activity History
              </h2>
            </div>
            <div className="divide-y divide-slate-50">
              {(ticket.activityHistory || []).map(log => (
                <div key={log.id} className="flex items-start gap-3 px-5 py-3">
                  <Clock className="w-4 h-4 text-slate-300 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm text-slate-700">
                      <span className="font-medium">{log.userName}</span>{" "}
                      <ActionLabel action={log.action} metadata={log.metadata as Record<string, unknown>} />
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">{new Date(log.createdAt).toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar Actions */}
        <div className="space-y-4">
          {/* AI Diagnosis Button */}
          {canManage && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">AI Analysis</h3>
              <button
                onClick={handleRunDiagnosis}
                disabled={isDiagnosing}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-2.5 rounded-lg text-sm font-medium hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 transition shadow-sm"
              >
                {isDiagnosing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
                {isDiagnosing ? "Analyzing..." : "Run AI Diagnosis"}
              </button>
              {ticket.aiDiagnoses && ticket.aiDiagnoses.length > 0 && (
                <p className="text-xs text-slate-400 mt-2 text-center">
                  Last: {new Date(ticket.aiDiagnoses[0].createdAt).toLocaleString()}
                </p>
              )}
            </div>
          )}

          {/* Status Change */}
          {canManage && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Change Status</h3>
              <div className="space-y-2">
                {STATUS_OPTIONS.map(s => (
                  <button
                    key={s}
                    onClick={() => handleStatusChange(s)}
                    disabled={isChangingStatus || ticket.status === s}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm transition flex items-center justify-between ${
                      ticket.status === s
                        ? "bg-blue-50 border-2 border-blue-500 text-blue-700 font-medium"
                        : "border border-slate-200 hover:bg-slate-50 text-slate-600"
                    } disabled:cursor-not-allowed`}
                  >
                    <span>{s.replace("_", " ")}</span>
                    {isChangingStatus && <LoadingSpinner size="sm" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Priority Change */}
          {canManage && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Priority</h3>
              <div className="grid grid-cols-2 gap-2">
                {PRIORITY_OPTIONS.map(p => (
                  <button
                    key={p}
                    onClick={() => handlePriorityChange(p)}
                    disabled={isChangingPriority || ticket.priority === p}
                    className={`px-3 py-2 rounded-lg text-xs font-medium transition ${
                      ticket.priority === p
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Assign */}
          {canManage && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Assignment</h3>
              <select
                value={selectedAssignee ?? ""}
                onChange={e => setSelectedAssignee(e.target.value ? Number(e.target.value) : null)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="">Unassigned</option>
                {technicians.map(t => (
                  <option key={t.id} value={t.id}>{t.fullName} ({t.role})</option>
                ))}
              </select>
              <button
                onClick={handleAssign}
                disabled={isAssigning}
                className="w-full mt-2 py-2 bg-slate-800 text-white rounded-lg text-sm font-medium hover:bg-slate-900 disabled:opacity-50 transition flex items-center justify-center gap-2"
              >
                {isAssigning ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {isAssigning ? "Assigning..." : "Update Assignment"}
              </button>
            </div>
          )}

          {/* Ticket Info */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-semibold text-slate-700">Ticket Information</h3>
            {[
              { label: "Ticket ID", value: ticket.ticketNumber },
              { label: "Reporter", value: ticket.creator?.fullName },
              { label: "Assignee", value: ticket.assignee?.fullName || "Unassigned" },
              { label: "Category", value: ticket.category },
              { label: "Created", value: new Date(ticket.createdAt).toLocaleDateString() },
              { label: "Updated", value: new Date(ticket.updatedAt).toLocaleDateString() },
              { label: "Resolved", value: ticket.resolvedAt ? new Date(ticket.resolvedAt).toLocaleDateString() : "—" }
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between text-sm">
                <span className="text-slate-500">{label}</span>
                <span className="text-slate-900 font-medium text-right">{value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
