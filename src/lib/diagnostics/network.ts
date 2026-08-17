import { execSync } from "child_process";
import * as net from "net";
import * as dns from "dns";
import * as os from "os";
import { promisify } from "util";

const dnsResolve = promisify(dns.resolve);
const dnsResolve4 = promisify(dns.resolve4);

export interface DNSResult {
  status: "PASS" | "FAIL";
  resolved_ip?: string;
  error?: string;
  latency_ms?: number;
}

export interface PortResult {
  status: "OPEN" | "CLOSED" | "TIMEOUT" | "ERROR";
  latency_ms?: number;
}

export interface HTTPResult {
  status: "PASS" | "FAIL";
  status_code?: number;
  latency_ms?: number;
  error?: string;
}

export interface PingResult {
  status: "PASS" | "FAIL";
  latency_ms?: number;
  error?: string;
}

export interface NetworkDiagnosticResult {
  target: string;
  timestamp: string;
  local_info: {
    hostname: string;
    local_ip: string;
    platform: string;
  };
  dns: DNSResult;
  ports: Record<string, PortResult>;
  http?: HTTPResult;
  https?: HTTPResult;
  ping?: PingResult;
}

export async function checkDNS(hostname: string): Promise<DNSResult> {
  const start = Date.now();
  try {
    // First try to parse as IP — if it's already an IP, skip DNS
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
    if (ipRegex.test(hostname)) {
      return {
        status: "PASS",
        resolved_ip: hostname,
        latency_ms: 0
      };
    }

    const addresses = await dnsResolve4(hostname);
    const latency = Date.now() - start;
    return {
      status: "PASS",
      resolved_ip: addresses[0],
      latency_ms: latency
    };
  } catch (error) {
    return {
      status: "FAIL",
      error: error instanceof Error ? error.message : "DNS resolution failed",
      latency_ms: Date.now() - start
    };
  }
}

export async function checkTCPPort(
  host: string,
  port: number,
  timeoutMs = 5000
): Promise<PortResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    const socket = new net.Socket();
    let resolved = false;

    const cleanup = (result: PortResult) => {
      if (!resolved) {
        resolved = true;
        socket.destroy();
        resolve(result);
      }
    };

    socket.setTimeout(timeoutMs);

    socket.connect(port, host, () => {
      cleanup({
        status: "OPEN",
        latency_ms: Date.now() - start
      });
    });

    socket.on("error", (err) => {
      const errMsg = err.message.toLowerCase();
      if (errMsg.includes("refused") || errMsg.includes("econnrefused")) {
        cleanup({ status: "CLOSED", latency_ms: Date.now() - start });
      } else {
        cleanup({ status: "ERROR", latency_ms: Date.now() - start });
      }
    });

    socket.on("timeout", () => {
      cleanup({ status: "TIMEOUT", latency_ms: timeoutMs });
    });
  });
}

export async function checkHTTP(
  url: string,
  timeoutMs = 10000
): Promise<HTTPResult> {
  const start = Date.now();
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "IT-Helpdesk-Diagnostics/1.0"
      }
    });

    clearTimeout(timeoutId);
    return {
      status: "PASS",
      status_code: response.status,
      latency_ms: Date.now() - start
    };
  } catch (error) {
    return {
      status: "FAIL",
      latency_ms: Date.now() - start,
      error: error instanceof Error ? error.message : "HTTP check failed"
    };
  }
}

export async function getLocalNetworkInfo() {
  const hostname = os.hostname();
  const platform = `${os.platform()} ${os.release()}`;

  // Get primary non-loopback IPv4 address
  let localIp = "Unknown";
  const interfaces = os.networkInterfaces();
  for (const [, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.family === "IPv4" && !addr.internal) {
        localIp = addr.address;
        break;
      }
    }
    if (localIp !== "Unknown") break;
  }

  return { hostname, local_ip: localIp, platform };
}

export async function runNetworkDiagnostics(
  target: string,
  ports: number[] = [80, 443]
): Promise<NetworkDiagnosticResult> {
  // Sanitize target - extract hostname from URL if needed
  let hostname = target;
  try {
    const url = new URL(target.startsWith("http") ? target : `https://${target}`);
    hostname = url.hostname;
  } catch {
    hostname = target.replace(/^https?:\/\//, "").split("/")[0];
  }

  const localInfo = await getLocalNetworkInfo();
  const dnsResult = await checkDNS(hostname);

  // Check TCP ports
  const portResults: Record<string, PortResult> = {};
  const resolvedHost = dnsResult.resolved_ip || hostname;

  for (const port of ports) {
    portResults[String(port)] = await checkTCPPort(resolvedHost, port);
  }

  // Check HTTP/HTTPS if ports include 80 or 443
  let httpResult: HTTPResult | undefined;
  let httpsResult: HTTPResult | undefined;

  if (ports.includes(80) || ports.length === 0) {
    httpResult = await checkHTTP(`http://${hostname}`);
  }
  if (ports.includes(443) || ports.length === 0) {
    httpsResult = await checkHTTP(`https://${hostname}`);
  }

  return {
    target: hostname,
    timestamp: new Date().toISOString(),
    local_info: localInfo,
    dns: dnsResult,
    ports: portResults,
    http: httpResult,
    https: httpsResult
  };
}

export async function getSystemDiagnostics() {
  const uptime = os.uptime();
  const hostname = os.hostname();
  const platform = os.platform();
  const release = os.release();
  const arch = os.arch();
  const cpus = os.cpus();
  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();
  const usedMemory = totalMemory - freeMemory;

  // CPU usage is not trivially available via os module — provide core info
  const cpuModel = cpus[0]?.model || "Unknown";
  const cpuCores = cpus.length;

  const memoryUsagePercent = Math.round((usedMemory / totalMemory) * 100);

  const uptimeFormatted = formatUptime(uptime);

  // Node.js process memory
  const processMemory = process.memoryUsage();

  return {
    hostname,
    os: `${platform} ${release} (${arch})`,
    cpu: {
      model: cpuModel,
      cores: cpuCores,
    },
    memory: {
      total_gb: +(totalMemory / 1024 / 1024 / 1024).toFixed(2),
      used_gb: +(usedMemory / 1024 / 1024 / 1024).toFixed(2),
      free_gb: +(freeMemory / 1024 / 1024 / 1024).toFixed(2),
      usage_percent: memoryUsagePercent
    },
    uptime: {
      seconds: uptime,
      formatted: uptimeFormatted
    },
    process: {
      heap_used_mb: +(processMemory.heapUsed / 1024 / 1024).toFixed(2),
      heap_total_mb: +(processMemory.heapTotal / 1024 / 1024).toFixed(2),
      rss_mb: +(processMemory.rss / 1024 / 1024).toFixed(2),
      node_version: process.version
    },
    timestamp: new Date().toISOString()
  };
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  parts.push(`${minutes}m`);
  return parts.join(" ");
}
