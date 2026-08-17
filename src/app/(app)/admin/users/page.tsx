"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { User } from "@/types";
import { apiRequest } from "@/hooks/useApi";
import { PageLoading, LoadingSpinner } from "@/components/UI/LoadingSpinner";
import { Settings, CheckCircle, XCircle, Loader2 } from "lucide-react";

const ROLE_COLORS: Record<string, string> = {
  ADMIN: "bg-purple-100 text-purple-700",
  TECHNICIAN: "bg-blue-100 text-blue-700",
  EMPLOYEE: "bg-green-100 text-green-700"
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const { token, user: currentUser } = useAuth();
  const { success, error: showError } = useToast();

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await apiRequest<{ users: User[] }>("/api/admin/users", {}, token);
      setUsers(result.users);
    } catch {
      showError("Failed to load users");
    } finally {
      setIsLoading(false);
    }
  }, [token]); // eslint-disable-line

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const handleUpdateUser = async (userId: number, updates: { role?: string; isActive?: boolean }) => {
    setUpdatingId(userId);
    try {
      await apiRequest(`/api/admin/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify(updates)
      }, token);
      success("User updated successfully");
      fetchUsers();
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to update user");
    } finally {
      setUpdatingId(null);
    }
  };

  if (currentUser?.role !== "ADMIN") {
    return (
      <div className="text-center py-20">
        <p className="text-slate-500">Admin access required</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">User Management</h1>
        <p className="text-slate-500 text-sm mt-0.5">{users.length} users in the system</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="py-20"><PageLoading /></div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">User</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Role</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Joined</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {users.map(u => (
                <tr key={u.id} className="hover:bg-slate-50 transition">
                  <td className="px-5 py-4">
                    <p className="font-medium text-slate-900">{u.fullName}</p>
                    <p className="text-xs text-slate-400">{u.email}</p>
                  </td>
                  <td className="px-4 py-4">
                    {u.id === currentUser?.id ? (
                      <span className={`text-xs px-2 py-1 rounded-full ${ROLE_COLORS[u.role]}`}>{u.role}</span>
                    ) : (
                      <select
                        value={u.role}
                        onChange={e => handleUpdateUser(u.id, { role: e.target.value })}
                        disabled={updatingId === u.id}
                        className={`text-xs px-2 py-1 rounded-full border-0 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 ${ROLE_COLORS[u.role]}`}
                      >
                        <option value="EMPLOYEE">EMPLOYEE</option>
                        <option value="TECHNICIAN">TECHNICIAN</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <span className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full ${
                      u.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                    }`}>
                      {u.isActive ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                      {u.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-slate-400 text-xs">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-4">
                    {u.id !== currentUser?.id && (
                      <button
                        onClick={() => handleUpdateUser(u.id, { isActive: !u.isActive })}
                        disabled={updatingId === u.id}
                        className={`text-xs px-3 py-1.5 rounded-lg font-medium transition ${
                          u.isActive
                            ? "bg-red-50 text-red-600 hover:bg-red-100"
                            : "bg-green-50 text-green-600 hover:bg-green-100"
                        } disabled:opacity-50`}
                      >
                        {updatingId === u.id ? (
                          <LoadingSpinner size="sm" />
                        ) : (
                          u.isActive ? "Deactivate" : "Activate"
                        )}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
