"use client";

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/hooks/useApi";
import { Ticket } from "@/types";
import { TicketIcon, ArrowLeft, Loader2, Info } from "lucide-react";
import Link from "next/link";

const CATEGORY_OPTIONS = [
  { value: "NETWORK", label: "Network", desc: "Connectivity, WiFi, VPN, DNS issues" },
  { value: "HARDWARE", label: "Hardware", desc: "Physical devices, printers, monitors" },
  { value: "SOFTWARE", label: "Software", desc: "Application issues, crashes, errors" },
  { value: "APPLICATION", label: "Application", desc: "Specific app problems, features" },
  { value: "ACCESS", label: "Access", desc: "Passwords, permissions, login issues" },
  { value: "SECURITY", label: "Security", desc: "Security concerns, suspicious activity" },
  { value: "OTHER", label: "Other", desc: "Any other IT issue" }
];

const PRIORITY_OPTIONS = [
  { value: "LOW", label: "Low", desc: "Minor issue, no urgency", color: "border-slate-200" },
  { value: "MEDIUM", label: "Medium", desc: "Affects productivity", color: "border-blue-300" },
  { value: "HIGH", label: "High", desc: "Major impact, same-day resolution needed", color: "border-amber-400" },
  { value: "CRITICAL", label: "Critical", desc: "Business-critical, immediate action", color: "border-red-500" }
];

export default function NewTicketPage() {
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "OTHER",
    priority: "MEDIUM"
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { token } = useAuth();
  const { success, error: showError } = useToast();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.title.length < 5) {
      showError("Title must be at least 5 characters");
      return;
    }
    if (formData.description.length < 10) {
      showError("Description must be at least 10 characters");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await apiRequest<{ ticket: Ticket }>(
        "/api/tickets",
        { method: "POST", body: JSON.stringify(formData) },
        token
      );
      success(`Ticket ${result.ticket.ticketNumber} created successfully!`);
      router.push(`/tickets/${result.ticket.id}`);
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to create ticket");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/tickets" className="text-slate-400 hover:text-slate-600 transition">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Create IT Support Ticket</h1>
          <p className="text-slate-500 text-sm">Describe your IT issue and we&apos;ll get it resolved</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Title */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
            <TicketIcon className="w-4 h-4" /> Ticket Details
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Issue Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={e => setFormData(p => ({ ...p, title: e.target.value }))}
                placeholder="e.g., WiFi connected but no internet access"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                maxLength={500}
                required
              />
              <p className="text-xs text-slate-400 mt-1">{formData.title.length}/500 characters</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Description <span className="text-red-500">*</span>
              </label>
              <textarea
                value={formData.description}
                onChange={e => setFormData(p => ({ ...p, description: e.target.value }))}
                placeholder="Describe the problem in detail. Include:&#10;• What happened exactly&#10;• When it started&#10;• What you have already tried&#10;• Any error messages you see"
                rows={6}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition resize-none"
                required
              />
              <p className="text-xs text-slate-400 mt-1">{formData.description.length} characters (minimum 10)</p>
            </div>
          </div>
        </div>

        {/* Category */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Issue Category</h2>
          <div className="grid grid-cols-2 gap-2">
            {CATEGORY_OPTIONS.map(cat => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setFormData(p => ({ ...p, category: cat.value }))}
                className={`text-left p-3 rounded-lg border transition ${
                  formData.category === cat.value
                    ? "border-blue-500 bg-blue-50 text-blue-700"
                    : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <p className="font-medium text-sm">{cat.label}</p>
                <p className="text-xs text-slate-500 mt-0.5">{cat.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Priority */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Priority Level</h2>
          <div className="grid grid-cols-2 gap-3">
            {PRIORITY_OPTIONS.map(pri => (
              <button
                key={pri.value}
                type="button"
                onClick={() => setFormData(p => ({ ...p, priority: pri.value }))}
                className={`text-left p-4 rounded-lg border-2 transition ${
                  formData.priority === pri.value
                    ? `${pri.color} bg-white shadow-sm`
                    : "border-slate-100 hover:border-slate-200"
                }`}
              >
                <p className="font-semibold text-sm text-slate-900">{pri.label}</p>
                <p className="text-xs text-slate-500 mt-1">{pri.desc}</p>
              </button>
            ))}
          </div>

          <div className="flex items-start gap-2 mt-4 p-3 bg-amber-50 rounded-lg border border-amber-100">
            <Info className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-700">Priority may be adjusted by the IT team based on investigation findings.</p>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-60 transition flex items-center justify-center gap-2 shadow-sm"
        >
          {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <TicketIcon className="w-5 h-5" />}
          {isSubmitting ? "Creating ticket..." : "Submit Support Ticket"}
        </button>
      </form>
    </div>
  );
}
