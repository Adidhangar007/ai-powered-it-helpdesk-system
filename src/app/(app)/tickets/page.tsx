"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { Ticket, TicketStatus, TicketPriority, TicketCategory } from "@/types";
import { apiRequest } from "@/hooks/useApi";
import { PageLoading } from "@/components/UI/LoadingSpinner";
import { StatusBadge, PriorityBadge, CategoryBadge } from "@/components/UI/Badge";
import Link from "next/link";
import { Search, Plus, Filter, ChevronLeft, ChevronRight } from "lucide-react";

interface TicketsResponse {
  tickets: Ticket[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

const STATUS_OPTIONS: TicketStatus[] = ["OPEN", "ASSIGNED", "IN_PROGRESS", "PENDING", "RESOLVED", "CLOSED"];
const PRIORITY_OPTIONS: TicketPriority[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const CATEGORY_OPTIONS: TicketCategory[] = ["NETWORK", "HARDWARE", "SOFTWARE", "APPLICATION", "ACCESS", "SECURITY", "OTHER"];

export default function TicketsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [page, setPage] = useState(1);
  const { token, user } = useAuth();
  const { error: showError } = useToast();

  const fetchTickets = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (statusFilter) params.set("status", statusFilter);
      if (priorityFilter) params.set("priority", priorityFilter);
      if (categoryFilter) params.set("category", categoryFilter);
      params.set("page", String(page));
      params.set("limit", "20");

      const result = await apiRequest<TicketsResponse>(
        `/api/tickets?${params.toString()}`,
        {},
        token
      );
      setTickets(result.tickets);
      setPagination(result.pagination);
    } catch {
      showError("Failed to load tickets");
    } finally {
      setIsLoading(false);
    }
  }, [token, search, statusFilter, priorityFilter, categoryFilter, page]); // eslint-disable-line

  useEffect(() => { fetchTickets(); }, [fetchTickets]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchTickets();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {user?.role === "EMPLOYEE" ? "My Tickets" : "All Tickets"}
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">{pagination.total} tickets found</p>
        </div>
        <Link
          href="/tickets/new"
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New Ticket
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <div className="flex flex-wrap gap-3">
          <form onSubmit={handleSearch} className="flex gap-2 flex-1 min-w-48">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search tickets..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button type="submit" className="px-3 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition">
              <Search className="w-4 h-4" />
            </button>
          </form>

          <select
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
          </select>

          <select
            value={priorityFilter}
            onChange={e => { setPriorityFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">All Priorities</option>
            {PRIORITY_OPTIONS.map(p => <option key={p} value={p}>{p}</option>)}
          </select>

          <select
            value={categoryFilter}
            onChange={e => { setCategoryFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">All Categories</option>
            {CATEGORY_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {/* Tickets Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="py-20"><PageLoading /></div>
        ) : tickets.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-12 h-12 bg-slate-100 rounded-xl mx-auto flex items-center justify-center mb-4">
              <Filter className="w-6 h-6 text-slate-400" />
            </div>
            <p className="text-slate-600 font-medium">No tickets found</p>
            <p className="text-slate-400 text-sm mt-1">Try adjusting your filters</p>
            <Link href="/tickets/new" className="inline-flex items-center gap-2 mt-4 text-blue-600 text-sm hover:underline">
              <Plus className="w-4 h-4" /> Create a ticket
            </Link>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50">
                    <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Ticket</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Category</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Priority</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Status</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Reporter</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {tickets.map(ticket => (
                    <tr key={ticket.id} className="hover:bg-slate-50 transition group">
                      <td className="px-5 py-3.5">
                        <Link href={`/tickets/${ticket.id}`} className="block">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-slate-400">{ticket.ticketNumber}</span>
                            {ticket.aiSeverity && <span className="w-2 h-2 rounded-full bg-purple-400" title="AI analyzed" />}
                          </div>
                          <p className="font-medium text-slate-900 group-hover:text-blue-600 transition mt-0.5 max-w-xs truncate">{ticket.title}</p>
                        </Link>
                      </td>
                      <td className="px-4 py-3.5"><CategoryBadge category={ticket.category} /></td>
                      <td className="px-4 py-3.5"><PriorityBadge priority={ticket.priority} /></td>
                      <td className="px-4 py-3.5"><StatusBadge status={ticket.status} /></td>
                      <td className="px-4 py-3.5 text-slate-600">{ticket.creatorName || "—"}</td>
                      <td className="px-4 py-3.5 text-slate-400 text-xs whitespace-nowrap">
                        {new Date(ticket.updatedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-100">
                <p className="text-sm text-slate-500">
                  Showing {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage(p => p - 1)}
                    disabled={page === 1}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-3 py-1.5 text-sm text-slate-600">
                    {page} / {pagination.totalPages}
                  </span>
                  <button
                    onClick={() => setPage(p => p + 1)}
                    disabled={page === pagination.totalPages}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
