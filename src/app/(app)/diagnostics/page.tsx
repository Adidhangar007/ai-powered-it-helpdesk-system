"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/hooks/useApi";
import { SystemDiagnostics, NetworkDiagnosticResult } from "@/types";
import { PageLoading } from "@/components/UI/LoadingSpinner";
import {
  Network, Monitor, CheckCircle, XCircle, Loader2,
  RefreshCw, HardDrive, Cpu, MemoryStick, Clock, Server
} from "lucide-react";

function CheckBadge({ status }: { status: "PASS" | "FAIL" | "OPEN" | "CLOSED" | "TIMEOUT" | "ERROR" }) {
  const isGood = status === "PASS" || status === "OPEN";
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
      isGood ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
    }`}>
      {isGood ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
      {status}
    </span>
  );
}

export default function DiagnosticsPage() {
  const [systemData, setSystemData] = useState<SystemDiagnostics | null>(null);
  const [networkTarget, setNetworkTarget] = useState("google.com");
  const [networkPorts, setNetworkPorts] = useState("80,443");
  const [networkResult, setNetworkResult] = useState<NetworkDiagnosticResult | null>(null);
  const [isLoadingSystem, setIsLoadingSystem] = useState(true);
  const [isRunningNetwork, setIsRunningNetwork] = useState(false);
  const { token } = useAuth();
  const { error: showError, success } = useToast();

  const fetchSystemInfo = async () => {
    setIsLoadingSystem(true);
    try {
      const result = await apiRequest<{ system: SystemDiagnostics }>("/api/diagnostics/system", {}, token);
      setSystemData(result.system);
    } catch {
      showError("Failed to load system diagnostics");
    } finally {
      setIsLoadingSystem(false);
    }
  };

  useEffect(() => { fetchSystemInfo(); }, []); // eslint-disable-line

  const handleNetworkDiag = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsRunningNetwork(true);
    setNetworkResult(null);
    try {
      const ports = networkPorts.split(",").map(p => parseInt(p.trim())).filter(p => !isNaN(p) && p > 0 && p <= 65535);
      const result = await apiRequest<{ diagnostics: NetworkDiagnosticResult }>(
        "/api/diagnostics/network",
        { method: "POST", body: JSON.stringify({ target: networkTarget, ports }) },
        token
      );
      setNetworkResult(result.diagnostics);
      success("Network diagnostic complete");
    } catch (err) {
      showError(err instanceof Error ? err.message : "Network diagnostic failed");
    } finally {
      setIsRunningNetwork(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">System Diagnostics</h1>
          <p className="text-slate-500 text-sm mt-0.5">Network and system health monitoring tools</p>
        </div>
        <button onClick={fetchSystemInfo} className="flex items-center gap-2 bg-white border border-slate-200 text-slate-600 px-3 py-2 rounded-lg text-sm hover:bg-slate-50 transition">
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* System Info */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-100">
          <Monitor className="w-5 h-5 text-blue-600" />
          <h2 className="font-semibold text-slate-900">Server System Information</h2>
        </div>

        {isLoadingSystem ? (
          <div className="py-12"><PageLoading /></div>
        ) : systemData ? (
          <div className="p-5">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-slate-50 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Cpu className="w-4 h-4 text-blue-600" />
                  <span className="text-xs font-semibold text-slate-500 uppercase">CPU</span>
                </div>
                <p className="text-sm font-medium text-slate-900">{systemData.cpu.cores} cores</p>
                <p className="text-xs text-slate-500 mt-0.5 truncate">{systemData.cpu.model}</p>
              </div>

              <div className="bg-slate-50 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <MemoryStick className="w-4 h-4 text-purple-600" />
                  <span className="text-xs font-semibold text-slate-500 uppercase">Memory</span>
                </div>
                <p className="text-sm font-medium text-slate-900">{systemData.memory.usage_percent}% used</p>
                <p className="text-xs text-slate-500 mt-0.5">{systemData.memory.used_gb}GB / {systemData.memory.total_gb}GB</p>
                <div className="mt-2 h-1.5 bg-slate-200 rounded-full">
                  <div
                    className={`h-1.5 rounded-full ${systemData.memory.usage_percent > 80 ? "bg-red-500" : systemData.memory.usage_percent > 60 ? "bg-amber-500" : "bg-green-500"}`}
                    style={{ width: `${systemData.memory.usage_percent}%` }}
                  />
                </div>
              </div>

              <div className="bg-slate-50 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Clock className="w-4 h-4 text-green-600" />
                  <span className="text-xs font-semibold text-slate-500 uppercase">Uptime</span>
                </div>
                <p className="text-sm font-medium text-slate-900">{systemData.uptime.formatted}</p>
                <p className="text-xs text-slate-500 mt-0.5">Server uptime</p>
              </div>

              <div className="bg-slate-50 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Server className="w-4 h-4 text-indigo-600" />
                  <span className="text-xs font-semibold text-slate-500 uppercase">Node.js</span>
                </div>
                <p className="text-sm font-medium text-slate-900">{systemData.process.node_version}</p>
                <p className="text-xs text-slate-500 mt-0.5">Heap: {systemData.process.heap_used_mb}MB</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-slate-500 mb-0.5">Hostname</p>
                <p className="text-sm font-medium text-slate-900">{systemData.hostname}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-0.5">Operating System</p>
                <p className="text-sm font-medium text-slate-900">{systemData.os}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-0.5">RSS Memory</p>
                <p className="text-sm font-medium text-slate-900">{systemData.process.rss_mb} MB</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-0.5">Last Updated</p>
                <p className="text-sm font-medium text-slate-900">{new Date(systemData.timestamp).toLocaleTimeString()}</p>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-center py-8 text-slate-400 text-sm">Failed to load system info</p>
        )}
      </div>

      {/* Network Diagnostics */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-100">
          <Network className="w-5 h-5 text-blue-600" />
          <h2 className="font-semibold text-slate-900">Network Connectivity Check</h2>
        </div>

        <div className="p-5">
          <form onSubmit={handleNetworkDiag} className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Target Hostname or Domain</label>
              <input
                type="text"
                value={networkTarget}
                onChange={e => setNetworkTarget(e.target.value)}
                placeholder="e.g., google.com or 8.8.8.8"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Ports (comma separated)</label>
              <input
                type="text"
                value={networkPorts}
                onChange={e => setNetworkPorts(e.target.value)}
                placeholder="80,443,22"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={isRunningNetwork || !networkTarget.trim()}
              className="md:col-span-3 flex items-center justify-center gap-2 bg-blue-600 text-white py-2.5 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {isRunningNetwork ? <Loader2 className="w-4 h-4 animate-spin" /> : <Network className="w-4 h-4" />}
              {isRunningNetwork ? "Running diagnostics..." : "Run Network Diagnostic"}
            </button>
          </form>

          {/* Quick targets */}
          <div className="flex flex-wrap gap-2 mb-6">
            <p className="text-xs text-slate-500 w-full">Quick targets:</p>
            {["google.com", "cloudflare.com", "8.8.8.8", "1.1.1.1", "github.com"].map(t => (
              <button
                key={t}
                onClick={() => setNetworkTarget(t)}
                className="px-3 py-1 text-xs bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition font-mono"
              >
                {t}
              </button>
            ))}
          </div>

          {/* Results */}
          {networkResult && (
            <div className="space-y-4 border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-slate-900">Results for: <span className="text-blue-600 font-mono">{networkResult.target}</span></h3>
                <span className="text-xs text-slate-400">{new Date(networkResult.timestamp).toLocaleString()}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* DNS */}
                <div className={`rounded-xl p-4 border ${networkResult.dns.status === "PASS" ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-semibold text-slate-700">DNS Resolution</p>
                    <CheckBadge status={networkResult.dns.status} />
                  </div>
                  {networkResult.dns.resolved_ip && (
                    <p className="text-xs text-slate-600">IP: <span className="font-mono">{networkResult.dns.resolved_ip}</span></p>
                  )}
                  {networkResult.dns.latency_ms !== undefined && (
                    <p className="text-xs text-slate-500 mt-0.5">Latency: {networkResult.dns.latency_ms}ms</p>
                  )}
                  {networkResult.dns.error && (
                    <p className="text-xs text-red-600 mt-0.5">{networkResult.dns.error}</p>
                  )}
                </div>

                {/* HTTP */}
                {networkResult.http && (
                  <div className={`rounded-xl p-4 border ${networkResult.http.status === "PASS" ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-semibold text-slate-700">HTTP (Port 80)</p>
                      <CheckBadge status={networkResult.http.status} />
                    </div>
                    {networkResult.http.status_code && (
                      <p className="text-xs text-slate-600">Status: <span className="font-mono">{networkResult.http.status_code}</span></p>
                    )}
                    {networkResult.http.latency_ms !== undefined && (
                      <p className="text-xs text-slate-500 mt-0.5">Latency: {networkResult.http.latency_ms}ms</p>
                    )}
                  </div>
                )}

                {/* HTTPS */}
                {networkResult.https && (
                  <div className={`rounded-xl p-4 border ${networkResult.https.status === "PASS" ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-semibold text-slate-700">HTTPS (Port 443)</p>
                      <CheckBadge status={networkResult.https.status} />
                    </div>
                    {networkResult.https.status_code && (
                      <p className="text-xs text-slate-600">Status: <span className="font-mono">{networkResult.https.status_code}</span></p>
                    )}
                    {networkResult.https.latency_ms !== undefined && (
                      <p className="text-xs text-slate-500 mt-0.5">Latency: {networkResult.https.latency_ms}ms</p>
                    )}
                  </div>
                )}
              </div>

              {/* Port Results */}
              {Object.keys(networkResult.ports).length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-3">Port Scan Results</p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {Object.entries(networkResult.ports).map(([port, result]) => (
                      <div
                        key={port}
                        className={`rounded-lg p-3 border text-center ${
                          result.status === "OPEN" ? "bg-green-50 border-green-200" : "bg-slate-50 border-slate-200"
                        }`}
                      >
                        <p className="text-lg font-mono font-bold text-slate-900">{port}</p>
                        <CheckBadge status={result.status} />
                        {result.latency_ms !== undefined && (
                          <p className="text-xs text-slate-400 mt-1">{result.latency_ms}ms</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Local Info */}
              <div className="bg-slate-50 rounded-lg p-4">
                <p className="text-xs font-semibold text-slate-600 mb-2">Server Info</p>
                <div className="grid grid-cols-3 gap-4 text-xs">
                  <div>
                    <p className="text-slate-500">Hostname</p>
                    <p className="font-mono font-medium text-slate-800">{networkResult.local_info.hostname}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Server IP</p>
                    <p className="font-mono font-medium text-slate-800">{networkResult.local_info.local_ip}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Platform</p>
                    <p className="font-mono font-medium text-slate-800">{networkResult.local_info.platform}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
