# Interview Notes — AI IT Helpdesk

Comprehensive Q&A for IT Internship Technical Interview

---

## Technology Choices

**Q1: Why Next.js instead of separate React + FastAPI?**
> This implementation uses Next.js App Router as a full-stack framework. The API routes (`/api/...`) act as the backend, while the React pages are the frontend. This allows a single codebase, simplified deployment, and removes CORS complexity. The architecture still demonstrates clear separation of concerns: API routes, database layer, AI service layer, and UI components are all separate modules.

**Q2: Why PostgreSQL over MySQL or SQLite?**
> PostgreSQL provides JSONB storage (used for AI diagnosis results), strong ACID compliance, advanced indexing, and is the industry standard for enterprise applications. SQLite lacks concurrent write support. MySQL lacks some PostgreSQL advanced features. PostgreSQL scales from development to production without architecture changes.

**Q3: Why Drizzle ORM instead of raw SQL or Prisma?**
> Drizzle ORM provides TypeScript type safety directly from the schema definition. It generates SQL-like queries (not hidden magic), has excellent PostgreSQL support, is lightweight, and integrates well with Next.js. The schema definition in `schema.ts` serves as the single source of truth for both database structure and TypeScript types.

**Q4: Why OpenRouter instead of calling OpenAI directly?**
> OpenRouter provides model-agnostic access to 200+ LLMs via a single API. This means:
> - Switch from GPT-3.5 to GPT-4o by changing one environment variable
> - Cost optimization by using cheaper models for basic tasks
> - No vendor lock-in
> - A single API key for multiple providers
> - The application works with any compatible model

**Q5: Why not call OpenRouter directly from React?**
> This would expose the API key in the browser — anyone could steal it and use your credits. All AI calls go through the Next.js API route (`/api/tickets/[id]/diagnose`), which reads the key from `process.env.OPENROUTER_API_KEY` (server-side only). The frontend never sees the key.

**Q6: Why create an AI provider abstraction?**
> The abstraction (`AIProvider` abstract class → `OpenRouterProvider` + `MockAIProvider`) follows the Strategy pattern. Benefits:
> - Swap providers without changing application code
> - Run in mock mode during demos or when offline
> - Easy to add new providers (Anthropic, Azure OpenAI, etc.)
> - Better testability — inject mock provider in tests

**Q7: Why bcrypt for password hashing?**
> bcrypt is specifically designed for password hashing. It includes a configurable cost factor (work factor), built-in salting to prevent rainbow table attacks, and is intentionally slow to prevent brute force. SHA or MD5 are NOT acceptable for passwords.

**Q8: Why JWT for authentication?**
> JWT tokens are stateless — the server doesn't need to store session data. The token contains the user's ID, email, and role, signed with a secret key. This allows horizontal scaling (multiple server instances) without shared session storage. The downside is tokens cannot be invalidated before expiry without additional infrastructure (e.g., a token blacklist).

---

## Security

**Q9: How is the OpenRouter API key protected?**
> It only exists in the `.env` file on the server. Next.js API routes run server-side (Node.js), so `process.env.OPENROUTER_API_KEY` is never included in the client bundle. The `.gitignore` prevents `.env` from being committed. The frontend only communicates with `/api/tickets/[id]/diagnose`, which never returns the key.

**Q10: How are passwords stored?**
> Passwords are hashed using bcrypt with cost factor 12 before storage. Only the hash is stored in the database. During login, the provided password is compared to the hash using `bcrypt.compare()`. Plain-text passwords are never stored, logged, or transmitted.

**Q11: How does role-based authorization work?**
> Every API route checks the JWT payload for the user's role. The `requireRole()` function throws an error if the user's role is not in the allowed list. Employees can only see their own tickets. Technicians can manage all tickets but not users. Admins have full access.

**Q12: What security measures prevent network diagnostic misuse?**
> The `isSafeTarget()` function blocks:
> - `localhost` / `127.x.x.x` (loopback)
> - `10.x.x.x`, `192.168.x.x`, `172.16-31.x.x` (private ranges)
> - `169.254.169.254` (AWS/cloud metadata endpoint)
> Only technicians and admins can run diagnostics (employee role is blocked).

**Q13: How does input validation work?**
> All API inputs are validated using Zod schemas before any database operation. Example: ticket creation validates title length (5-500 chars), description minimum (10 chars), and enum values for category and priority. Invalid requests return 400 with specific error messages.

**Q14: What sensitive data is never logged?**
> - Passwords (plain text or hashes)
> - JWT tokens
> - OpenRouter API key
> - Database credentials
> The logger only records events (login success/failure, ticket creation, AI calls) without sensitive payload content.

---

## Architecture

**Q15: How does the ticket workflow work?**
> OPEN → ASSIGNED → IN_PROGRESS → PENDING → RESOLVED → CLOSED
> Status transitions are validated server-side in `VALID_TRANSITIONS`. For example, a CLOSED ticket cannot be reopened. Every status change creates an activity log entry for audit trail purposes.

**Q16: How does the AI service work?**
> 1. Technician clicks "Run AI Diagnosis" on a ticket
> 2. Frontend calls `POST /api/tickets/{id}/diagnose`
> 3. API route authenticates user and checks role
> 4. Loads ticket details, recent comments
> 5. Calls `AIService.diagnoseTicket()` with structured input
> 6. `AIService` delegates to the configured provider (Mock or OpenRouter)
> 7. OpenRouter sends a structured prompt to the LLM
> 8. Response is parsed and validated with Pydantic-equivalent logic
> 9. Result saved to `ai_diagnoses` table
> 10. Activity log entry created
> 11. Ticket AI fields updated
> 12. Structured result returned to frontend

**Q17: How is the AI response validated?**
> The `validateDiagnosisResult()` function checks:
> - All required fields exist
> - `severity` is one of: LOW/MEDIUM/HIGH/CRITICAL
> - `confidence` is one of: LOW/MEDIUM/HIGH
> - `possible_causes`, `diagnostic_steps`, `recommended_resolution` are arrays
> - `escalation_required` is a boolean
> If validation fails, the function returns a structured error rather than crashing.

**Q18: How are AI provider errors handled?**
> Each HTTP error code maps to a specific user-friendly message:
> - 401 → "Invalid API key"
> - 429 → "Rate limit reached, please wait"
> - 503 → "Service temporarily unavailable"
> - Timeout → "Request timed out"
> - Invalid JSON → "Unexpected response format"
> Error codes are application-level (not raw HTTP codes) and are never exposed to users.

**Q19: What is the Mock AI provider?**
> `MockAIProvider` returns pre-written realistic responses based on keyword matching in the ticket title/description/category. It covers 8 common IT scenarios: WiFi, DNS, VPN, printer, application crash, password/access, slow computer, and website down. This allows the full application to work without internet or API credits during demos.

**Q20: How does pagination work?**
> The tickets API accepts `page` and `limit` query parameters. It executes two queries: one for the data page with `LIMIT` and `OFFSET`, and one for the total count. The response includes pagination metadata (`page`, `limit`, `total`, `totalPages`) so the frontend can render navigation controls.

---

## Database

**Q21: Why use indexes on the tickets table?**
> Indexes on `status`, `priority`, `created_by`, and `assigned_to` columns dramatically speed up common queries: filtering by status (dashboard charts), filtering by priority (urgent ticket views), and finding tickets by creator or assignee. Without indexes, PostgreSQL performs full table scans.

**Q22: Why store AI results as JSONB?**
> The AI diagnosis result is a complex nested structure (arrays, booleans, nested objects). JSONB storage avoids creating a complex relational schema for AI data that is primarily read, not queried. JSONB also allows partial querying if needed in future.

**Q23: What are foreign key constraints used for?**
> Foreign keys enforce referential integrity:
> - `tickets.created_by` references `users.id` — can't create a ticket for a non-existent user
> - `comments.ticket_id` with `ON DELETE CASCADE` — deleting a ticket deletes its comments
> - `ai_diagnoses.ticket_id` with `ON DELETE CASCADE` — AI results clean up automatically

**Q24: Why track activity logs?**
> Activity logs provide a complete audit trail of all ticket lifecycle events. This is essential in IT operations for:
> - Accountability (who changed what and when)
> - SLA measurement (time from open to resolved)
> - Security audits
> - Post-incident analysis

---

## Testing

**Q25: How would you test the AI service?**
> - Unit test `MockAIProvider.diagnoseTicket()` with various inputs
> - Unit test `validateDiagnosisResult()` with valid and invalid JSON
> - Integration test the `/api/tickets/{id}/diagnose` endpoint
> - Mock the OpenRouter HTTP call using `nock` or `jest.mock()` to test error scenarios (401, 429, 503, timeout, invalid JSON)

**Q26: How would you test authentication?**
> - Test registration with valid and invalid inputs
> - Test login with correct and incorrect credentials
> - Test JWT token verification with expired tokens
> - Test role authorization — employee accessing technician-only endpoint should return 403

**Q27: What is the difference between unit and integration tests?**
> - **Unit tests**: Test individual functions in isolation (e.g., `validateDiagnosisResult()`, `hashPassword()`)
> - **Integration tests**: Test multiple layers together (e.g., calling the `/api/tickets` API route, which involves authentication, database queries, and response formatting)

**Q28: How do you use Postman for API testing?**
> 1. Import the `AI-IT-Helpdesk.postman_collection.json` file
> 2. The Login request has a test script that automatically saves the token to the `access_token` collection variable
> 3. All subsequent requests use `Bearer {{access_token}}` for authorization
> 4. Create ticket saves the ticket ID to `ticket_id` variable for use in other requests

---

## Networking

**Q29: What network diagnostics does the application perform?**
> 1. **DNS Resolution** — Resolves hostname to IP using Node.js `dns` module
> 2. **TCP Port Check** — Opens a TCP socket to check if a port is reachable
> 3. **HTTP Check** — Makes an HTTP GET request and records the status code and latency
> 4. **HTTPS Check** — Same as HTTP but using HTTPS

**Q30: What is the difference between DNS failure and no internet?**
> - **DNS failure**: `nslookup google.com` fails, but `ping 8.8.8.8` succeeds — DNS server is unreachable
> - **No internet**: Both DNS and direct IP pings fail — gateway or ISP issue
> - **WiFi connected, no internet**: DHCP assigned IP, can reach gateway, but no internet routing

**Q31: Why are private IP ranges blocked in network diagnostics?**
> Allowing users to scan `10.x.x.x` or `192.168.x.x` ranges could reveal internal network topology, scan for open internal services, or probe cloud infrastructure metadata endpoints (`169.254.169.254` is used by AWS, GCP, Azure for instance metadata).

---

## Scalability and Deployment

**Q32: How would you scale this application?**
> - **Database**: Connection pooling (already implemented), read replicas for dashboard queries, database partitioning for large ticket tables
> - **Application**: Deploy multiple Next.js instances behind a load balancer (JWT is stateless, no session affinity needed)
> - **AI calls**: Queue long-running AI requests with a job queue (BullMQ + Redis) to prevent HTTP timeouts
> - **Caching**: Cache dashboard aggregations in Redis (5-minute TTL)

**Q33: What are the limitations of AI diagnosis?**
> 1. The AI cannot access real-time network data — it only analyzes text
> 2. Diagnosis is probabilistic — "possible cause" not "confirmed cause"
> 3. LLM hallucination risk — the model may suggest incorrect steps
> 4. Context window limits — very long tickets may be truncated
> 5. Cost per diagnosis — each AI call has an API cost
> **This is why the system is an "assistant" not an "autonomous resolver"**

**Q34: How does Docker help with deployment?**
> Docker containers package the application with all its dependencies, ensuring identical behavior across development, testing, and production environments. Docker Compose orchestrates multiple containers (database + application) as a single unit with defined dependencies and health checks.

**Q35: What environment variables are needed for production?**
> - `DATABASE_URL` — PostgreSQL connection string (use secrets manager in production)
> - `JWT_SECRET` — Strong random secret (minimum 32 characters)
> - `OPENROUTER_API_KEY` — OpenRouter API key (server-side only, never expose)
> - `OPENROUTER_MODEL` — Configured LLM model
> - `AI_PROVIDER` — "openrouter" for production, "mock" for demo

---

## IT Troubleshooting Knowledge

**Q36: What is the OSI model and how does it relate to IT troubleshooting?**
> The OSI model has 7 layers: Physical, Data Link, Network, Transport, Session, Presentation, Application. Troubleshooting starts from the bottom up: check physical connection → check IP (Layer 3) → check TCP (Layer 4) → check DNS (Layer 7) → check HTTP/application.

**Q37: What is DNS and what happens when it fails?**
> DNS (Domain Name System) translates human-readable domains (google.com) to IP addresses (142.250.80.46). When DNS fails: websites become unreachable by name, but may still work via direct IP. Fix: flush DNS cache, use alternative DNS servers (8.8.8.8), restart the DNS client service.

**Q38: What is DHCP and what problems can it cause?**
> DHCP automatically assigns IP configuration to devices. Problems: IP conflicts (two devices with same IP), incorrect DNS server in DHCP scope, DHCP lease not renewing (APIPA address 169.254.x.x), DHCP server unreachable.

**Q39: How do you troubleshoot a VPN connection failure?**
> 1. Verify internet connectivity first
> 2. Check VPN client version and configuration
> 3. Verify credentials and MFA tokens
> 4. Check local firewall (may block VPN protocols: UDP 1194 for OpenVPN, TCP 443 for SSL VPN)
> 5. Test from different network (mobile hotspot)
> 6. Review VPN client logs for error codes
> 7. Check if VPN gateway is reachable from outside

**Q40: What is the difference between a switch, router, and access point?**
> - **Switch**: Connects devices in the same network (Layer 2, MAC addresses)
> - **Router**: Connects different networks together (Layer 3, IP addresses)
> - **Access Point**: Provides wireless connectivity, extends the wired network wirelessly

---

## Advanced Questions

**Q41: How would you add multi-factor authentication?**
> Generate a TOTP secret per user, store securely in the database. During login, after password verification, require a TOTP code from an authenticator app. Use a library like `otplib`. Display a QR code for initial setup. Store recovery codes (hashed) for account recovery.

**Q42: How would you implement SLA tracking?**
> Add `sla_target_at` timestamp to tickets based on priority (CRITICAL: 1h, HIGH: 4h, MEDIUM: 24h, LOW: 72h). Create a scheduled job to flag SLA breaches. Dashboard shows SLA compliance percentage. Automated notifications when SLA is approaching breach.

**Q43: How would you add real-time notifications?**
> WebSockets (via Socket.io or Next.js built-in WebSocket support) for real-time ticket updates. Or use Server-Sent Events (SSE) for one-directional push from server to browser. Alternative: polling dashboard every 30 seconds (simpler, less scalable).

**Q44: How would you implement file attachments for tickets?**
> Store files in object storage (AWS S3, MinIO). Save the file URL in the database. Validate file types and size on upload. Generate pre-signed URLs for secure downloads. Add virus scanning for uploaded files.

**Q45: How would you add knowledge base / automatic ticket resolution suggestions?**
> Vector search on historical resolved tickets. When a new ticket is created, embed the description and search for similar resolved tickets. Surface top matches to the technician. Over time, the system learns from past resolutions.

---

## Code Quality

**Q46: What design patterns are used in this application?**
> - **Strategy Pattern**: AI provider interface (`AIProvider` → `OpenRouterProvider` / `MockAIProvider`)
> - **Repository Pattern**: Separation of database queries from business logic
> - **Factory Pattern**: `getAIProvider()` function creates the correct provider instance
> - **Middleware Pattern**: `getAuthUser()`, `requireRole()` wrap authentication logic

**Q47: How do you ensure API security beyond authentication?**
> - Input validation with Zod on every request body
> - Maximum field lengths to prevent DoS
> - Rate limiting should be added (would use `rate-limiter-flexible` or nginx)
> - CORS configuration to restrict origins
> - Security headers (Content-Security-Policy, X-Frame-Options)
> - Never trust client-provided IDs without authorization check

**Q48: What would you improve with more time?**
> 1. Email notifications for ticket updates
> 2. Real-time updates with WebSocket or SSE
> 3. File attachment support
> 4. SLA tracking and automated escalation
> 5. Advanced search with full-text PostgreSQL search
> 6. Exportable reports (PDF/CSV)
> 7. Two-factor authentication
> 8. Complete pytest/Jest test suite

**Q49: How do you handle database migrations safely in production?**
> Always run migrations in a transaction. Back up the database before applying migrations. Test migrations on a staging environment first. Use Drizzle's migration system (`drizzle-kit migrate`) rather than direct schema pushes. Keep migration files in version control.

**Q50: Why is this system an "assistant" rather than autonomous?**
> IT troubleshooting often involves physical hardware, user-specific context, and safety-critical changes. An AI making autonomous changes to production systems without human oversight could cause outages. The system provides structured guidance that a trained technician verifies and implements — reducing diagnostic time while maintaining human accountability.

---

*These notes were prepared specifically for the IT Internship technical interview based on the actual implementation in this codebase.*
