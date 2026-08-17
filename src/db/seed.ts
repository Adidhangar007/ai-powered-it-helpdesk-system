import { db } from "./index";
import { users, tickets, comments, activityLogs } from "./schema";
import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";

async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

async function seed() {
  console.log("🌱 Starting database seed...");

  // Clear existing data
  await db.execute(sql`TRUNCATE activity_logs, ai_diagnoses, comments, tickets, users RESTART IDENTITY CASCADE`);
  console.log("✅ Cleared existing data");

  // Create users
  const [admin, tech1, tech2, emp1, emp2, emp3] = await db.insert(users).values([
    {
      fullName: "Admin User",
      email: "admin@helpdesk.com",
      passwordHash: await hashPassword("Admin@123"),
      role: "ADMIN",
      isActive: true
    },
    {
      fullName: "Sarah Mitchell",
      email: "sarah.mitchell@helpdesk.com",
      passwordHash: await hashPassword("Tech@123"),
      role: "TECHNICIAN",
      isActive: true
    },
    {
      fullName: "James Rodriguez",
      email: "james.rodriguez@helpdesk.com",
      passwordHash: await hashPassword("Tech@123"),
      role: "TECHNICIAN",
      isActive: true
    },
    {
      fullName: "Alice Johnson",
      email: "alice.johnson@company.com",
      passwordHash: await hashPassword("Employee@123"),
      role: "EMPLOYEE",
      isActive: true
    },
    {
      fullName: "Bob Williams",
      email: "bob.williams@company.com",
      passwordHash: await hashPassword("Employee@123"),
      role: "EMPLOYEE",
      isActive: true
    },
    {
      fullName: "Carol Davis",
      email: "carol.davis@company.com",
      passwordHash: await hashPassword("Employee@123"),
      role: "EMPLOYEE",
      isActive: true
    }
  ]).returning();

  console.log("✅ Created users");

  // Create tickets
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
  const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);

  const ticketData = [
    {
      ticketNumber: "TKT-00001",
      title: "WiFi connected but internet not working",
      description: "My laptop connects to the office WiFi network but I cannot access any websites or services. The WiFi icon shows connected but browsers show no connection. This started this morning after I came in. Other colleagues seem to be working fine on their connections. I've tried restarting the laptop but the issue persists.",
      category: "NETWORK" as const,
      priority: "HIGH" as const,
      status: "IN_PROGRESS" as const,
      createdBy: emp1.id,
      assignedTo: tech1.id,
      aiSummary: "User connected to WiFi but has no internet - likely DNS or gateway issue",
      aiSeverity: "HIGH",
      createdAt: twoDaysAgo,
      updatedAt: yesterday
    },
    {
      ticketNumber: "TKT-00002",
      title: "Cannot connect to company VPN from home",
      description: "I am working from home and unable to connect to the company VPN. I get an error message saying 'Connection failed: timeout'. I was able to connect yesterday without issues. My home internet is working fine - I can browse the web normally. I have not made any changes to my computer. Running Windows 11 with GlobalProtect VPN client version 5.2.",
      category: "NETWORK" as const,
      priority: "HIGH" as const,
      status: "ASSIGNED" as const,
      createdBy: emp2.id,
      assignedTo: tech2.id,
      createdAt: yesterday,
      updatedAt: yesterday
    },
    {
      ticketNumber: "TKT-00003",
      title: "Network printer not printing - shows offline",
      description: "The shared network printer HP LaserJet 4015 on the 3rd floor is showing as offline on all computers in the department. We cannot print any documents. This has been an issue since this morning. The printer has power and no error lights are showing on the device itself. Last successful print was yesterday afternoon.",
      category: "HARDWARE" as const,
      priority: "MEDIUM" as const,
      status: "RESOLVED" as const,
      createdBy: emp3.id,
      assignedTo: tech1.id,
      aiSummary: "Printer showing offline due to IP address change or spooler issue",
      aiSeverity: "MEDIUM",
      resolvedAt: yesterday,
      createdAt: threeDaysAgo,
      updatedAt: yesterday
    },
    {
      ticketNumber: "TKT-00004",
      title: "Microsoft Teams crashes immediately on startup",
      description: "Teams application crashes every time I try to open it. I see the splash screen briefly and then the app closes without any error message. This started after the Windows update last Tuesday. I have tried reinstalling Teams but the issue continues. I need Teams for all my meetings and project communication. Running Windows 11, Teams version 1.5.00.",
      category: "SOFTWARE" as const,
      priority: "MEDIUM" as const,
      status: "OPEN" as const,
      createdBy: emp1.id,
      createdAt: yesterday,
      updatedAt: yesterday
    },
    {
      ticketNumber: "TKT-00005",
      title: "Account locked out - cannot login to workstation",
      description: "I cannot log in to my work computer. Getting error 'Your account has been locked out'. I was on vacation for 2 weeks and when I came back I couldn't log in. I have not shared my credentials with anyone. I need access urgently as I have important files on my desktop and meetings starting in 1 hour.",
      category: "ACCESS" as const,
      priority: "CRITICAL" as const,
      status: "RESOLVED" as const,
      createdBy: emp2.id,
      assignedTo: tech1.id,
      resolvedAt: yesterday,
      createdAt: twoDaysAgo,
      updatedAt: yesterday
    },
    {
      ticketNumber: "TKT-00006",
      title: "Slow computer performance - takes 15+ minutes to boot",
      description: "My desktop computer is extremely slow. It takes over 15 minutes to boot up and applications take several minutes to open. Excel files that used to open instantly now take 5+ minutes. The computer is a Dell OptiPlex 7050 running Windows 10. This has been getting progressively worse over the past 2 weeks. CPU usage shows as very high even when no applications are open.",
      category: "HARDWARE" as const,
      priority: "MEDIUM" as const,
      status: "PENDING" as const,
      createdBy: emp3.id,
      assignedTo: tech2.id,
      createdAt: threeDaysAgo,
      updatedAt: yesterday
    },
    {
      ticketNumber: "TKT-00007",
      title: "DNS resolution failure for internal servers",
      description: "Cannot resolve internal server names. Commands like 'ping server01' return 'Unknown host'. External websites work fine. This is affecting about 10 users in the marketing department. Started after network maintenance last night. We cannot access file shares, internal websites, or connect to the print server by name. Direct IP access works for some services.",
      category: "NETWORK" as const,
      priority: "CRITICAL" as const,
      status: "IN_PROGRESS" as const,
      createdBy: emp1.id,
      assignedTo: tech1.id,
      aiSummary: "Internal DNS resolution failure affecting multiple users after network maintenance",
      aiSeverity: "CRITICAL",
      createdAt: yesterday,
      updatedAt: now
    },
    {
      ticketNumber: "TKT-00008",
      title: "Suspicious email received with malware attachment",
      description: "I received an email from what appeared to be our CEO asking me to open an urgent attachment. The email looked suspicious - the sender address was ceo@company.com.ru. I did not open the attachment but forwarded it to IT. Some colleagues in my team may have already opened it. Need urgent security assessment. I have the original email in my inbox.",
      category: "SECURITY" as const,
      priority: "CRITICAL" as const,
      status: "IN_PROGRESS" as const,
      createdBy: emp2.id,
      assignedTo: tech2.id,
      createdAt: now,
      updatedAt: now
    },
    {
      ticketNumber: "TKT-00009",
      title: "Cannot access SharePoint - permissions error",
      description: "Getting 'Access Denied' error when trying to open SharePoint project documents folder. I was able to access this folder last week. My manager confirmed I should still have access. Other team members can access the same folder without issues. Error code shown: 403 Forbidden. I need these documents for a client presentation tomorrow morning.",
      category: "ACCESS" as const,
      priority: "HIGH" as const,
      status: "OPEN" as const,
      createdBy: emp3.id,
      createdAt: now,
      updatedAt: now
    },
    {
      ticketNumber: "TKT-00010",
      title: "Company website returning 502 Bad Gateway error",
      description: "Our company website www.acmecorp.com is returning a 502 Bad Gateway error. Customers are unable to access our portal and we are receiving complaints. The error started approximately 30 minutes ago. The web server appears to be up based on ping tests but HTTP requests are failing. We have a scheduled product launch today and this needs to be resolved immediately.",
      category: "NETWORK" as const,
      priority: "CRITICAL" as const,
      status: "ASSIGNED" as const,
      createdBy: emp1.id,
      assignedTo: tech1.id,
      createdAt: now,
      updatedAt: now
    }
  ];

  const createdTickets = await db.insert(tickets).values(ticketData).returning();
  console.log(`✅ Created ${createdTickets.length} tickets`);

  // Add comments
  const commentsData = [
    {
      ticketId: createdTickets[0].id,
      userId: tech1.id,
      comment: "I've investigated the issue. The laptop is getting a valid IP address from DHCP but DNS resolution is failing. Running 'nslookup google.com' times out. Going to check the DNS configuration on the machine.",
      createdAt: yesterday
    },
    {
      ticketId: createdTickets[0].id,
      userId: emp1.id,
      comment: "Thanks for looking into this. I have an important video call in 2 hours - is there anything I can do in the meantime?",
      createdAt: yesterday
    },
    {
      ticketId: createdTickets[0].id,
      userId: tech1.id,
      comment: "I found the issue - the DNS server addresses were incorrect (pointing to an old server that was decommissioned). I've updated the DNS settings to use our primary and secondary DNS servers. Please test your connection now.",
      createdAt: now
    },
    {
      ticketId: createdTickets[2].id,
      userId: tech1.id,
      comment: "Printer IP had changed due to DHCP lease renewal. Updated the TCP/IP port on all workstations to the new IP address. Also added a DHCP reservation to prevent this from happening again.",
      createdAt: yesterday
    },
    {
      ticketId: createdTickets[4].id,
      userId: tech1.id,
      comment: "Account unlocked in Active Directory. Account was locked due to VPN connection attempts with cached old credentials from a previous password change. Advised user to clear cached credentials. Password reset also performed as precaution.",
      createdAt: yesterday
    },
    {
      ticketId: createdTickets[6].id,
      userId: tech1.id,
      comment: "Network team has confirmed that the DHCP scope options were incorrectly modified during maintenance. DNS server addresses were overwritten with test values. Correcting the DHCP scope now. Affected machines will need to renew their DHCP lease.",
      createdAt: now
    },
    {
      ticketId: createdTickets[7].id,
      userId: tech2.id,
      comment: "This appears to be a sophisticated phishing attack. I have isolated the email and am scanning affected workstations. IT Security team has been notified. Please ask all staff not to open any recent suspicious emails.",
      createdAt: now
    }
  ];

  await db.insert(comments).values(commentsData);
  console.log("✅ Created comments");

  // Add activity logs
  const activitiesData = [
    { ticketId: createdTickets[0].id, userId: emp1.id, action: "TICKET_CREATED", metadata: { ticketNumber: "TKT-00001" }, createdAt: twoDaysAgo },
    { ticketId: createdTickets[0].id, userId: admin.id, action: "TICKET_ASSIGNED", metadata: { assigneeName: "Sarah Mitchell" }, createdAt: twoDaysAgo },
    { ticketId: createdTickets[0].id, userId: tech1.id, action: "STATUS_CHANGED", metadata: { from: "ASSIGNED", to: "IN_PROGRESS" }, createdAt: yesterday },
    { ticketId: createdTickets[0].id, userId: tech1.id, action: "AI_DIAGNOSIS_RUN", metadata: { provider: "mock", severity: "HIGH" }, createdAt: yesterday },
    { ticketId: createdTickets[0].id, userId: tech1.id, action: "COMMENT_ADDED", metadata: {}, createdAt: yesterday },
    { ticketId: createdTickets[2].id, userId: emp3.id, action: "TICKET_CREATED", metadata: { ticketNumber: "TKT-00003" }, createdAt: threeDaysAgo },
    { ticketId: createdTickets[2].id, userId: tech1.id, action: "STATUS_CHANGED", metadata: { from: "OPEN", to: "RESOLVED" }, createdAt: yesterday },
    { ticketId: createdTickets[4].id, userId: emp2.id, action: "TICKET_CREATED", metadata: { ticketNumber: "TKT-00005" }, createdAt: twoDaysAgo },
    { ticketId: createdTickets[4].id, userId: tech1.id, action: "STATUS_CHANGED", metadata: { from: "OPEN", to: "RESOLVED" }, createdAt: yesterday },
    { ticketId: createdTickets[6].id, userId: emp1.id, action: "TICKET_CREATED", metadata: { ticketNumber: "TKT-00007" }, createdAt: yesterday },
    { ticketId: createdTickets[6].id, userId: tech1.id, action: "AI_DIAGNOSIS_RUN", metadata: { provider: "mock", severity: "CRITICAL" }, createdAt: now },
    { ticketId: createdTickets[7].id, userId: emp2.id, action: "TICKET_CREATED", metadata: { ticketNumber: "TKT-00008" }, createdAt: now },
    { ticketId: createdTickets[9].id, userId: emp1.id, action: "TICKET_CREATED", metadata: { ticketNumber: "TKT-00010" }, createdAt: now }
  ];

  await db.insert(activityLogs).values(activitiesData);
  console.log("✅ Created activity logs");

  console.log("\n🎉 Seed complete!\n");
  console.log("Demo Credentials:");
  console.log("─────────────────────────────────────────────");
  console.log("Admin:      admin@helpdesk.com / Admin@123");
  console.log("Technician: sarah.mitchell@helpdesk.com / Tech@123");
  console.log("Technician: james.rodriguez@helpdesk.com / Tech@123");
  console.log("Employee:   alice.johnson@company.com / Employee@123");
  console.log("Employee:   bob.williams@company.com / Employee@123");
  console.log("Employee:   carol.davis@company.com / Employee@123");
  console.log("─────────────────────────────────────────────");
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
}).finally(() => {
  process.exit(0);
});
