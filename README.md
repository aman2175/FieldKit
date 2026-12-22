# Fieldkit

[![Python](https://img.shields.io/badge/python-3.12-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688.svg)](https://fastapi.tiangolo.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791.svg)](https://www.postgresql.org/)
[![dbt](https://img.shields.io/badge/dbt-1.9-FF694B.svg)](https://www.getdbt.com/)

A multi-tenant dispatch platform for field-service operations. Inbound requests become jobs, a scoring engine auto-assigns the safe cases, and dispatchers handle only the exceptions. Tenants are isolated at the database layer with PostgreSQL row-level security, and every dashboard metric is computed in the warehouse by dbt.

---

## Table of contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [API](#api)
- [Testing](#testing)
- [Design principles](#design-principles)

---

## Overview

| Capability                | Implementation |
|---------------------------|----------------|
| Multi-tenancy             | PostgreSQL row-level security on every application table, enforced via `app.tenant_id` session setting. |
| Dispatch engine           | Deterministic scoring on skill, shift coverage, travel distance, current load, van stock, and SLA headroom. |
| Auto-assignment policy    | Explicit written policy; assigns only when every check passes. Everything else enters the exception queue with a reason. |
| Transactional outbox      | Each state change commits `jobs`, `audit_log`, and `outbox` in a single transaction. |
| Event streaming           | Publisher drains the outbox to Redpanda. Event types: `created`, `scored`, `auto_assigned`, `assigned`, `started`, `completed`, `sla_breached`, `exception_opened`, `replanned`. |
| Warehouse                 | Airflow DAG loads events into `raw_job_events`. dbt builds `fct_job_outcomes`, `pct_auto_assign`, `pct_on_time` marts with RLS enforced on the mart tables. |
| SLA monitoring            | Background worker scans active jobs and emits `sla_breached` on first breach. |
| Concurrency control       | Redis `SET NX` lock on the assign path prevents double-assignment. |
| AI clerk                  | Fixed toolset: `draft_job`, `get_metric`, `list_exceptions`, `explain_score`. The clerk never assigns technicians and has no SQL access. |

## Architecture

```mermaid
flowchart LR
  intake[Email / form] --> clerk[AI clerk]
  clerk --> policy{Create-job policy}
  policy -->|known customer, high confidence| db[(Postgres + RLS)]
  policy -->|low confidence| queue[Exception queue]
  db --> engine[Dispatch engine]
  engine -->|all green| auto[Auto-assign]
  engine -->|otherwise| queue
  queue --> dispatcher[Dispatcher]
  db --> outbox[Outbox]
  outbox --> publisher[Publisher] --> bus[Redpanda]
  bus --> airflow[Airflow] --> raw[raw_job_events]
  raw --> dbt[dbt marts] --> metrics[Metric API]
```

## Technology stack

**Backend** &nbsp; Python 3.12 · FastAPI · psycopg 3 · Alembic · Pydantic v2
**Data**  &nbsp;&nbsp;&nbsp;&nbsp; PostgreSQL 16 · PostGIS · Redis · Redpanda
**Warehouse** &nbsp; Airflow · dbt
**AI** &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; Azure OpenAI
**Infrastructure** &nbsp; Terraform · Azure (App Service, Flexible PostgreSQL, Key Vault, Event Hubs)

## Repository layout

```
api/              FastAPI application and HTTP routes
dispatch_engine/  Scoring logic and decide policy
services/         Postgres-backed stores (assignment, parts, notes)
workers/          Background daemons (SLA checker, outbox publisher)
dags/             Airflow DAGs for warehouse ingestion
fieldkit_dbt/     dbt project (staging and marts)
alembic/          Database migrations
tests/            Unit tests and RLS isolation tests
compose.yml       Local development stack
```

## Getting started

**Prerequisites:** Docker, Python 3.12.

```bash
# Start Postgres, Redis, and Redpanda
docker compose -f compose.yml up -d

# Install dependencies
pip install -r requirements.txt

# Apply migrations
alembic upgrade head

# Start the API
uvicorn api.app:app --reload --port 8001

# In separate terminals, start the workers
python -m workers.run_publisher
python -m workers.run_sla_checker
```

## API

All requests must identify the tenant:

```bash
curl -H "X-Tenant-Id: <uuid>" http://localhost:8001/metrics/pct_auto_assign
```

| Method | Path                               | Purpose                                      |
|--------|------------------------------------|----------------------------------------------|
| POST   | `/jobs/{id}/assign`                | Run the engine and assign a technician.      |
| POST   | `/jobs/{id}/confirm`               | Dispatcher confirms a suggested technician.  |
| POST   | `/jobs/{id}/start`                 | Technician starts the visit.                 |
| POST   | `/jobs/{id}/complete`              | Technician completes the visit.              |
| POST   | `/jobs/{id}/notes`                 | Append a note to the job.                    |
| POST   | `/jobs/{id}/part-needs`            | Record a missing part during the visit.      |
| POST   | `/jobs/{id}/replan`                | Re-score a started job after van restock.    |
| POST   | `/trucks/{id}/stock`               | Warehouse upserts van inventory.             |
| GET    | `/metrics/pct_auto_assign`         | Warehouse metric from `pct_auto_assign` mart.|
| GET    | `/metrics/pct_on_time`             | Warehouse metric from `pct_on_time` mart.    |

## Testing

```bash
pytest                       # unit tests and RLS isolation
cd fieldkit_dbt && dbt test  # warehouse constraints
```

Continuous integration runs the same suite on every push; a failing check blocks merges to `main`.

## Design principles

1. The LLM never writes `assigned_tech_id` and has no `run_sql` tool.
2. Every dashboard figure is served from a dbt mart. The API does not count rows for metrics.
3. Every tenant row is RLS-fenced, including warehouse marts.
4. Every state change writes `jobs`, `audit_log`, and `outbox` in a single transaction.
