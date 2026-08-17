"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { Ticket } from "@/types";
import { apiRequest } from "@/hooks/useApi";
import { PageLoading } from "@/components/UI/LoadingSpinner";
import { StatusBadge, PriorityBadge, CategoryBadge } from "@/components/UI/Badge";
import Link from "next/link";
import { Wrench, Plus } from "lucide-react";

interface TicketsResponse {
  tickets: Ticket[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export default function AssignedTicketsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { token, user } = useAuth();
  const { error: showError } = useToast();

  const fetchTickets = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await apiRequest<TicketsResponse>(
        `/api/tickets?limit=50`,
        {},
        token
      );
      // Filter to tickets assigned to current user
      const assigned = result.tickets.filter(t => t.assignedTo === user?.id);
      setTickets(assigned);
    } catch {
      showError("Failed to load assigned tickets");
    } finally {
      setIsLoading(false);
    }
  }, [token, user?.id]); // eslint-disable-line

  useEffect(() => { fetchTickets(); }, [fetchTickets]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Assigned to Me</h1>
          <p className="text-slate-500 text-sm mt-0.5">{tickets.length} tickets assigned to you</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="py-20"><PageLoading /></div>
        ) : tickets.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-12 h-12 bg-slate-100 rounded-xl mx-auto flex items-center justify-center mb-4">
              <Wrench className="w-6 h-6 text-slate-400" />
            </div>
            <p className="text-slate-600 font-medium">No tickets assigned to you</p>
            <p className="text-slate-400 text-sm mt-1">Tickets assigned to you will appear here</p>
          </div>
        ) : (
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
                      <span className="text-xs font-mono text-slate-400">{ticket.ticketNumber}</span>
                      <p className="font-medium text-slate-900 group-hover:text-blue-600 transition mt-0.5 max-w-xs truncate">{ticket.title}</p>
                    </Link>
                  </td>
                  <td className="px-4 py-3.5"><CategoryBadge category={ticket.category} /></td>
                  <td className="px-4 py-3.5"><PriorityBadge priority={ticket.priority} /></td>
                  <td className="px-4 py-3.5"><StatusBadge status={ticket.status} /></td>
                  <td className="px-4 py-3.5 text-slate-600">{ticket.creatorName || "—"}</td>
                  <td className="px-4 py-3.5 text-slate-400 text-xs">{new Date(ticket.updatedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
