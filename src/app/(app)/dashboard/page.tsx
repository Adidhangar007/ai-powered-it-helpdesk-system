"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { DashboardData } from "@/types";
import { apiRequest } from "@/hooks/useApi";
import { PageLoading } from "@/components/UI/LoadingSpinner";
import { StatusBadge, PriorityBadge } from "@/components/UI/Badge";
import Link from "next/link";
import {
  BarChart, Bar, PieChart, Pie, Cell, ResponsiveContainer,
  Tooltip, Legend, XAxis, YAxis
} from "recharts";
import {
  Ticket, AlertTriangle, CheckCircle, Clock, TrendingUp,
  Activity, Bot, RefreshCw, ExternalLink, Zap
} from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  OPEN: "#3b82f6",
  ASSIGNED: "#8b5cf6",
  IN_PROGRESS: "#f59e0b",
  PENDING: "#f97316",
  RESOLVED: "#10b981",
  CLOSED: "#6b7280"
};

const PRIORITY_COLORS: Record<string, string> = {
  LOW: "#94a3b8",
  MEDIUM: "#3b82f6",
  HIGH: "#f59e0b",
  CRITICAL: "#ef4444"
};

function StatCard({
  label, value, icon, color, description
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  color: string;
  description?: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500 font-medium">{label}</p>
          <p className="text-3xl font-bold text-slate-900 mt-1">{value}</p>
          {description && <p className="text-xs text-slate-400 mt-0.5">{description}</p>}
        </div>
        <div className={`p-3 rounded-xl ${color}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

function ActionLabel({ action }: { action: string }) {
  const labels: Record<string, string> = {
    TICKET_CREATED: "Created ticket",
    TICKET_UPDATED: "Updated ticket",
    TICKET_ASSIGNED: "Assigned ticket",
    STATUS_CHANGED: "Changed status",
    PRIORITY_CHANGED: "Changed priority",
    AI_DIAGNOSIS_RUN: "Ran AI diagnosis",
    COMMENT_ADDED: "Added comment"
  };
  return <span>{labels[action] || action}</span>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { token, user } = useAuth();
  const { error: showError } = useToast();

  const fetchDashboard = async () => {
    setIsLoading(true);
    try {
      const result = await apiRequest<DashboardData>("/api/dashboard", {}, token);
      setData(result);
    } catch {
      showError("Failed to load dashboard data");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchDashboard(); }, []); // eslint-disable-line

  if (isLoading) return <PageLoading />;

  if (!data) return (
    <div className="text-center py-20">
      <p className="text-slate-500">Failed to load dashboard</p>
      <button onClick={fetchDashboard} className="mt-3 text-blue-600 hover:underline text-sm">Try again</button>
    </div>
  );

  const { summary, charts, recentTickets, recentActivity, aiProvider } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-500 text-sm mt-0.5">Welcome back, {user?.fullName}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm">
            <Bot className="w-4 h-4 text-blue-600" />
            <span className="text-slate-600">AI:</span>
            <span className={`font-medium ${aiProvider.provider === "mock" ? "text-amber-600" : "text-green-600"}`}>
              {aiProvider.provider === "mock" ? "Mock Mode" : "OpenRouter"}
            </span>
          </div>
          <button
            onClick={fetchDashboard}
            className="flex items-center gap-2 bg-white border border-slate-200 text-slate-600 px-3 py-2 rounded-lg text-sm hover:bg-slate-50 transition"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Total Tickets"
          value={summary.total}
          icon={<Ticket className="w-5 h-5 text-blue-600" />}
          color="bg-blue-50"
        />
        <StatCard
          label="Open"
          value={summary.open + summary.assigned + summary.inProgress + summary.pending}
          icon={<Clock className="w-5 h-5 text-amber-600" />}
          color="bg-amber-50"
          description="Open + Active"
        />
        <StatCard
          label="Resolved"
          value={summary.resolved}
          icon={<CheckCircle className="w-5 h-5 text-green-600" />}
          color="bg-green-50"
        />
        <StatCard
          label="In Progress"
          value={summary.inProgress}
          icon={<Zap className="w-5 h-5 text-purple-600" />}
          color="bg-purple-50"
        />
      </div>

      {/* Secondary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="New (Open)" value={summary.open} icon={<TrendingUp className="w-5 h-5 text-blue-500" />} color="bg-blue-50" />
        <StatCard label="Assigned" value={summary.assigned} icon={<Activity className="w-5 h-5 text-purple-500" />} color="bg-purple-50" />
        <StatCard label="Pending" value={summary.pending} icon={<Clock className="w-5 h-5 text-orange-500" />} color="bg-orange-50" />
        <StatCard label="Closed" value={summary.closed} icon={<CheckCircle className="w-5 h-5 text-slate-500" />} color="bg-slate-50" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Status Pie Chart */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="font-semibold text-slate-900 mb-4">Tickets by Status</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={charts.byStatus}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={75}
                label={false}
                labelLine={false}
              >
                {charts.byStatus.map((entry) => (
                  <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || "#94a3b8"} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Priority Bar Chart */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="font-semibold text-slate-900 mb-4">Tickets by Priority</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={charts.byPriority} layout="vertical">
              <XAxis type="number" tick={{ fontSize: 12 }} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 12 }} width={70} />
              <Tooltip />
              <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                {charts.byPriority.map((entry) => (
                  <Cell key={entry.name} fill={PRIORITY_COLORS[entry.name] || "#94a3b8"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Category Bar Chart */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="font-semibold text-slate-900 mb-4">Tickets by Category</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={charts.byCategory} layout="vertical">
              <XAxis type="number" tick={{ fontSize: 12 }} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 12 }} width={90} />
              <Tooltip />
              <Bar dataKey="value" fill="#3b82f6" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Tickets + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Tickets */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">Recent Tickets</h3>
            <Link href="/tickets" className="text-sm text-blue-600 hover:underline flex items-center gap-1">
              View all <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-50">
            {recentTickets.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-sm">No tickets yet</div>
            ) : (
              recentTickets.map(ticket => (
                <Link
                  key={ticket.id}
                  href={`/tickets/${ticket.id}`}
                  className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50 transition"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono text-slate-400">{ticket.ticketNumber}</span>
                      <PriorityBadge priority={ticket.priority} />
                    </div>
                    <p className="text-sm font-medium text-slate-900 truncate">{ticket.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{ticket.creatorName}</p>
                  </div>
                  <StatusBadge status={ticket.status} />
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">Recent Activity</h3>
          </div>
          <div className="divide-y divide-slate-50">
            {recentActivity.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-sm">No activity yet</div>
            ) : (
              recentActivity.map(log => (
                <div key={log.id} className="flex items-start gap-3 px-5 py-3.5">
                  <div className="w-7 h-7 bg-slate-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Activity className="w-3.5 h-3.5 text-slate-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-700">
                      <span className="font-medium">{log.userName}</span>{" "}
                      <ActionLabel action={log.action} />
                      {log.ticketNumber && (
                        <> on <span className="text-blue-600 font-mono text-xs">{log.ticketNumber}</span></>
                      )}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {new Date(log.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
