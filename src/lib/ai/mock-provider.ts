import { AIProvider, AIDiagnosisInput, AIResponse, AIProviderInfo, AIDiagnosisResult } from "./base";

const MOCK_RESPONSES: Record<string, AIDiagnosisResult> = {
  NETWORK_WIFI: {
    summary: "User is connected to WiFi but has no internet access. This is commonly caused by DNS misconfiguration, gateway issues, or ISP-side problems.",
    severity: "MEDIUM",
    possible_causes: [
      "DNS server not responding or misconfigured",
      "Default gateway unreachable or misconfigured",
      "DHCP lease issue causing incorrect network configuration",
      "ISP outage or upstream connectivity problem",
      "WiFi access point connected but not providing internet routing"
    ],
    diagnostic_steps: [
      "Check IP configuration: run 'ipconfig /all' (Windows) or 'ip addr' (Linux/Mac)",
      "Ping the default gateway to verify local network connectivity",
      "Test DNS resolution: run 'nslookup google.com' or 'ping 8.8.8.8'",
      "Test direct IP connectivity to rule out DNS issues",
      "Check if other devices on the same network have internet access",
      "Verify the WiFi router/access point WAN connection status"
    ],
    recommended_resolution: [
      "Flush DNS cache: 'ipconfig /flushdns' (Windows) or 'sudo systemd-resolve --flush-caches' (Linux)",
      "Set DNS to well-known servers (8.8.8.8, 1.1.1.1) temporarily to test",
      "Release and renew DHCP lease: 'ipconfig /release && ipconfig /renew'",
      "Restart the wireless adapter or reconnect to the WiFi network",
      "If problem persists across devices, escalate to network team for AP/router investigation"
    ],
    escalation_required: false,
    confidence: "MEDIUM"
  },
  NETWORK_DNS: {
    summary: "DNS resolution failure is preventing the user from accessing websites by domain name, though direct IP connectivity may still work.",
    severity: "HIGH",
    possible_causes: [
      "DNS server is down or unreachable",
      "Incorrect DNS server configuration pushed via DHCP",
      "DNS cache corruption",
      "Firewall blocking DNS traffic on UDP/TCP port 53",
      "Corporate DNS server experiencing issues"
    ],
    diagnostic_steps: [
      "Test DNS resolution: 'nslookup google.com' — check if it returns an IP",
      "Try alternative DNS: 'nslookup google.com 8.8.8.8' to test with Google DNS",
      "Ping the configured DNS server IP directly to verify reachability",
      "Check firewall rules for DNS traffic on port 53",
      "Review event logs for DNS client errors",
      "Test from another device to determine if issue is isolated or widespread"
    ],
    recommended_resolution: [
      "Temporarily configure manual DNS servers (8.8.8.8, 1.1.1.1) for immediate relief",
      "Flush DNS cache: 'ipconfig /flushdns'",
      "If corporate DNS is affected, notify network team immediately",
      "Restart DNS client service: 'net stop dnscache && net start dnscache'",
      "Check DHCP scope options for correct DNS server assignment"
    ],
    escalation_required: true,
    confidence: "HIGH"
  },
  NETWORK_VPN: {
    summary: "VPN connectivity issue preventing secure remote access. This could be client-side configuration, credential, or server-side issue.",
    severity: "HIGH",
    possible_causes: [
      "VPN client configuration or credentials expired/incorrect",
      "VPN server unreachable or experiencing high load",
      "Local firewall blocking VPN protocols (UDP 1194, TCP 443, etc.)",
      "Split tunneling configuration conflict",
      "MFA token synchronization issue"
    ],
    diagnostic_steps: [
      "Verify VPN client version and check for available updates",
      "Confirm user credentials and MFA token are valid",
      "Test connectivity to the VPN gateway IP/hostname from outside VPN",
      "Check local firewall for VPN protocol blocks",
      "Review VPN client logs for specific error codes",
      "Test from another network (mobile hotspot) to rule out ISP blocking"
    ],
    recommended_resolution: [
      "Re-enter credentials and ensure MFA token is current",
      "Update VPN client to the latest version",
      "Temporarily disable local firewall to test if it is blocking VPN",
      "Clear VPN client cache and re-import configuration",
      "If server-side issue, escalate to network/security team"
    ],
    escalation_required: false,
    confidence: "MEDIUM"
  },
  HARDWARE_PRINTER: {
    summary: "Printer connectivity or driver issue preventing successful print jobs. Common in network-connected enterprise printers.",
    severity: "LOW",
    possible_causes: [
      "Printer offline or in error state",
      "Print spooler service hung or crashed",
      "Driver corruption or incompatibility",
      "Network printer IP address changed",
      "Print queue containing stuck jobs"
    ],
    diagnostic_steps: [
      "Check printer physical status — power, paper, ink/toner, error lights",
      "Verify printer is visible on the network: ping the printer IP",
      "Check Print Spooler service status in Windows Services",
      "Review print queue for stuck or errored jobs",
      "Check printer's built-in web interface for error status",
      "Verify printer IP address matches the configured port on the computer"
    ],
    recommended_resolution: [
      "Clear the print queue: stop spooler, delete files in C:\\Windows\\System32\\spool\\PRINTERS, restart spooler",
      "Restart the printer and allow it to fully initialize",
      "Update or reinstall printer drivers",
      "Re-add the printer using the correct current IP address",
      "If network printer, verify DHCP reservation or set static IP"
    ],
    escalation_required: false,
    confidence: "HIGH"
  },
  SOFTWARE_CRASH: {
    summary: "Application is crashing unexpectedly. This may be caused by software bugs, corrupted files, insufficient resources, or compatibility issues.",
    severity: "MEDIUM",
    possible_causes: [
      "Application or dependency files corrupted",
      "Insufficient system memory causing out-of-memory crash",
      "Software version incompatibility with OS or other applications",
      "Corrupted user profile or application settings",
      "Missing or outdated runtime dependencies (.NET, VC++ redistributables, etc.)"
    ],
    diagnostic_steps: [
      "Check Windows Event Viewer for Application error events at the time of crash",
      "Monitor memory usage when the application is running",
      "Test if the application crashes with a fresh user profile",
      "Check if the issue is reproducible and document exact steps",
      "Verify all Windows updates and application updates are installed",
      "Check application-specific logs in AppData or Program Files"
    ],
    recommended_resolution: [
      "Repair the application installation via Programs and Features",
      "Clear application cache and temporary files",
      "Reinstall the application with a clean uninstall first",
      "Install missing runtime dependencies",
      "If recent update caused the issue, consider rollback"
    ],
    escalation_required: false,
    confidence: "MEDIUM"
  },
  ACCESS_PASSWORD: {
    summary: "User access or authentication issue. Likely account lockout, expired password, or permission problem requiring account administration.",
    severity: "MEDIUM",
    possible_causes: [
      "Account locked out due to multiple failed login attempts",
      "Password has expired and must be reset",
      "Account disabled by administrator",
      "MFA device not enrolled or lost",
      "Insufficient permissions for the requested resource"
    ],
    diagnostic_steps: [
      "Check Active Directory user account status for lockout or disabled state",
      "Verify account password expiration date",
      "Review security logs for failed authentication attempts",
      "Confirm the user is attempting to access a permitted resource",
      "Check group membership for required permissions",
      "Test access from a different device to rule out device-specific issues"
    ],
    recommended_resolution: [
      "Unlock the user account in Active Directory",
      "Reset the user password and force change at next login",
      "Review and update group membership if permissions are insufficient",
      "Re-enroll MFA device if necessary",
      "Document the access request for security audit purposes"
    ],
    escalation_required: false,
    confidence: "HIGH"
  },
  HARDWARE_SLOW: {
    summary: "System performance is degraded. This commonly results from high resource utilization, malware, excessive startup programs, or hardware failure.",
    severity: "LOW",
    possible_causes: [
      "High CPU or memory usage from background processes",
      "Hard drive near capacity or experiencing errors (HDD)",
      "Malware or unwanted software consuming resources",
      "Too many startup programs launching at boot",
      "Thermal throttling due to overheating or dust buildup",
      "Fragmented HDD (not applicable to SSDs)"
    ],
    diagnostic_steps: [
      "Open Task Manager and identify top CPU, memory, and disk consumers",
      "Run disk health check: 'chkdsk /f /r' or use CrystalDiskInfo",
      "Check available disk space — Windows may slow down if under 10% free",
      "Run malware scan with Windows Defender or corporate antivirus",
      "Check system temperatures using HWMonitor or similar tool",
      "Review startup items in Task Manager > Startup tab"
    ],
    recommended_resolution: [
      "Terminate or uninstall resource-heavy background applications",
      "Disable unnecessary startup programs",
      "Clean up disk space: temp files, recycle bin, large unused files",
      "Run full malware scan and quarantine threats",
      "Consider hardware upgrade (RAM, SSD) if hardware is underpowered",
      "If overheating, clean dust from vents and consider thermal paste reapplication"
    ],
    escalation_required: false,
    confidence: "MEDIUM"
  },
  NETWORK_WEBSITE: {
    summary: "Specific website is unavailable. This could be a DNS issue, firewall block, proxy misconfiguration, or the website itself being down.",
    severity: "LOW",
    possible_causes: [
      "Website is experiencing downtime (server-side issue)",
      "Corporate firewall or proxy is blocking the URL",
      "DNS not resolving the domain correctly",
      "SSL/TLS certificate error or mismatch",
      "Browser cache serving stale error page"
    ],
    diagnostic_steps: [
      "Test the website from a mobile device (different network) to determine if site is globally down",
      "Use 'nslookup <domain>' to verify DNS resolution",
      "Check if other websites work normally",
      "Try accessing via IP address directly (if available) to bypass DNS",
      "Clear browser cache and cookies and retry",
      "Check proxy settings and bypass proxy temporarily to test"
    ],
    recommended_resolution: [
      "Clear browser cache: Ctrl+Shift+Delete",
      "Try a different browser to rule out browser-specific issues",
      "If DNS issue: flush DNS cache ('ipconfig /flushdns') and retry",
      "If firewall block: submit a URL unblock request to security team",
      "If site is globally down: advise user to wait and check site status pages"
    ],
    escalation_required: false,
    confidence: "MEDIUM"
  }
};

function selectMockResponse(input: AIDiagnosisInput): AIDiagnosisResult {
  const text = `${input.title} ${input.description}`.toLowerCase();
  const category = input.category.toUpperCase();

  if (category === "NETWORK" || text.includes("wifi") || text.includes("wi-fi") || text.includes("wireless")) {
    if (text.includes("vpn")) return MOCK_RESPONSES.NETWORK_VPN;
    if (text.includes("dns")) return MOCK_RESPONSES.NETWORK_DNS;
    if (text.includes("website") || text.includes("web site") || text.includes("url")) return MOCK_RESPONSES.NETWORK_WEBSITE;
    return MOCK_RESPONSES.NETWORK_WIFI;
  }
  if (category === "HARDWARE" || text.includes("printer") || text.includes("print")) {
    return MOCK_RESPONSES.HARDWARE_PRINTER;
  }
  if (text.includes("slow") || text.includes("performance") || text.includes("freezing")) {
    return MOCK_RESPONSES.HARDWARE_SLOW;
  }
  if (category === "SOFTWARE" || text.includes("crash") || text.includes("application") || text.includes("error")) {
    return MOCK_RESPONSES.SOFTWARE_CRASH;
  }
  if (category === "ACCESS" || text.includes("password") || text.includes("login") || text.includes("access") || text.includes("locked")) {
    return MOCK_RESPONSES.ACCESS_PASSWORD;
  }
  if (text.includes("website") || text.includes("web")) {
    return MOCK_RESPONSES.NETWORK_WEBSITE;
  }

  // Default response
  return {
    summary: `IT issue reported: "${input.title}". A technician will investigate and diagnose the root cause.`,
    severity: input.priority === "CRITICAL" ? "CRITICAL" : input.priority === "HIGH" ? "HIGH" : "MEDIUM",
    possible_causes: [
      "Hardware or software misconfiguration",
      "Recent system update or change",
      "User environment issue",
      "Resource or permission conflict"
    ],
    diagnostic_steps: [
      "Gather detailed information about when the issue started",
      "Check for recent changes to the system or environment",
      "Review system and application event logs",
      "Test in isolation to reproduce the issue",
      "Verify all services and dependencies are running"
    ],
    recommended_resolution: [
      "Document the exact steps to reproduce the issue",
      "Check vendor documentation for known issues",
      "Apply available updates and patches",
      "Escalate to tier 2 if basic troubleshooting does not resolve"
    ],
    escalation_required: input.priority === "CRITICAL",
    confidence: "LOW"
  };
}

export class MockAIProvider extends AIProvider {
  getProviderInfo(): AIProviderInfo {
    return {
      provider: "mock",
      model: "Demo Troubleshooting Engine v1.0"
    };
  }

  async diagnoseTicket(input: AIDiagnosisInput): Promise<AIResponse> {
    // Simulate a short delay to feel realistic
    await new Promise(resolve => setTimeout(resolve, 800));

    const result = selectMockResponse(input);

    return {
      success: true,
      result,
      providerInfo: this.getProviderInfo()
    };
  }
}
