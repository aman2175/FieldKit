# Fieldkit roadmap

Slice-by-slice plan to take Fieldkit from working API to a product a dispatcher, technician, warehouse clerk, and manager actually use. Each phase is a small slice: teach, type, smoke test, commit.

## Done

- Multi-tenant Postgres with row-level security on every app table
- Dispatch engine: scoring, decide policy, auto-assign, exception queue
- Redis job lock on the assign path
- Three-write pattern (jobs + audit_log + outbox) in one transaction
- Routes: `POST /jobs/{id}/assign`, `confirm`, `start`, `complete`, `notes`, `part-needs`, `replan`
- Warehouse restock: `POST /trucks/{truck_id}/stock`
- SLA checker worker + `sla_breached` event
- Publisher daemon → Redpanda
- Loader → `warehouse.raw_job_events`
- dbt marts: `fct_job_outcomes`, `pct_auto_assign`, `pct_on_time` (RLS enforced)
- Metric routes: `GET /metrics/pct_auto_assign`, `GET /metrics/pct_on_time`

## Phase 1 — API gaps that block a demo

- **S1 `POST /jobs`** — create a job. Fields: title, customer_id, site_id, skill_id, sla_due_at. Writes jobs + audit_log + outbox `created`.
- **S2 `GET /jobs/{id}`, `GET /jobs?status=...`** — list and read jobs. Any UI needs this.
- **S3 `GET /techs`, `POST /techs/{id}/location`** — list techs; phone posts its lat/lon every 30s.
- **S4 Fix tests** — pytest suite is stale after the new tables. Make it green.

## Phase 2 — first screens (React + Vite + TypeScript)

- **S5 Web app skeleton** in `web/`. Router, data layer, `X-Tenant-Id` hardcoded for now.
- **S6 Dispatcher — exception board** — list from `GET /jobs/exceptions`, open a job, see top 3, confirm.
- **S7 Manager — dashboard** — the two warehouse percents, plus a table of recent `sla_breached`.
- **S8 Tech — mobile view** — today's assigned jobs, start, complete, note, part need.

## Phase 3 — auth

- **S9 Users + JWT login** — `users` table (tenant_id, email, hash, role). `POST /auth/login` returns a token. Middleware extracts `tenant_id`, stamps `app.tenant_id`. Roles: dispatcher, technician, warehouse, manager. Replaces `X-Tenant-Id`.

## Phase 4 — maps

- **S10 Geocoding + PostGIS** — address → lat/lon. `sites.geom`. Engine uses PostGIS distance.
- **S11 Map on dispatcher screen** — Leaflet or MapLibre. Techs as moving dots, sites as pins.

## Phase 5 — intake

- **S12 AI clerk `draft_job`** — Azure OpenAI call. Email text → draft JSON. Policy writes the job or opens an exception. Clerk never assigns.
- **S13 Email webhook** — receive from Postmark / SendGrid / Azure Communication Services. Hand it to the clerk.

## Phase 6 — stay alive

- **S14 Observability** — `/health`, structured JSON logs, request id, Prometheus `/metrics`, Grafana.

## Phase 7 — deploy

- **S15 CI** — GitHub Actions: pytest + RLS test + dbt test on every push. Red check blocks main.
- **S16 Terraform on Azure** — App Service (API), Flexible Postgres, Event Hubs (events), Key Vault (secrets), Container Apps (workers), Static Web Apps (web).
- **S17 Secrets** — DSN, Azure OpenAI key, JWT secret to Key Vault. `.env` for local only. Never committed.

## Rules that stay true

- The LLM never assigns a technician.
- Every warehouse number comes from dbt.
- Every tenant row is RLS-fenced.
- Each state change writes jobs + audit_log + outbox in one transaction.
- Commit after each green slice.
