# Fieldkit

Multi-tenant dispatch system for a field-service company. Inbound requests become jobs, a scoring engine auto-assigns the safe ones, and dispatchers only touch the exceptions. Every tenant is isolated at the database level by Postgres row-level security, and every dashboard number is computed in the warehouse by dbt.

## Features

- **Multi-tenant Postgres with RLS.** The API connects as a non-owner role; each transaction sets `app.tenant_id`. If the setting is missing, policies return no rows. An isolation test proves tenant A cannot read tenant B by primary key.
- **Dispatch engine.** Scores technicians on skill, shift, travel, load, van stock, and SLA headroom. An explicit policy auto-assigns the easy cases and routes everything else to the exception queue with a reason.
- **Three-write transaction.** Every state change commits the row, an `audit_log` entry, and an outbox event together.
- **Event stream.** A publisher drains the outbox to Redpanda (`created`, `scored`, `auto_assigned`, `assigned`, `started`, `completed`, `sla_breached`, `exception_opened`, `replanned`).
- **Warehouse metrics.** An Airflow DAG loads events into `raw_job_events`. dbt builds marts (`fct_job_outcomes`, `pct_auto_assign`, `pct_on_time`) with RLS enforced on the marts too.
- **SLA checker.** A worker scans active jobs and emits `sla_breached` on first breach.
- **Job lock.** Redis `SET NX` on the assign path prevents two dispatchers from taking the same job.
- **Assistant.** A clerk with a fixed toolset: draft a job, `get_metric`, `list_exceptions`, `explain_score`. It never assigns a technician and has no text-to-SQL.

## Architecture

```mermaid
flowchart LR
  intake[Email / form] --> clerk[AI clerk]
  clerk --> policy{Create-job policy}
  policy -->|known customer, high confidence| db[(Postgres + RLS)]
  policy -->|low confidence| queue[Exception queue]
  db --> engine[Dispatch engine]
  engine -->|all green| auto[Auto-assign]
  engine -->|else| queue
  queue --> dispatcher[Dispatcher]
  db --> outbox[Outbox]
  outbox --> publisher[Publisher] --> bus[Redpanda]
  bus --> airflow[Airflow] --> raw[raw_job_events]
  raw --> dbt[dbt marts] --> api[Metric API]
```

## Tech stack

Python 3.12 · FastAPI · psycopg 3 · Alembic · PostgreSQL 16 / PostGIS · Redis · Redpanda · dbt · Airflow · Azure OpenAI · Terraform (Azure).

## Repository layout

```
api/              FastAPI app and routes
dispatch_engine/  Scoring and decide policy
services/         Postgres-backed stores (assign, parts, notes)
workers/          sla_checker, publisher daemons
dags/             Airflow DAGs (event ingest)
fieldkit_dbt/     dbt project (staging, marts)
alembic/          Database migrations
tests/            Unit + RLS isolation tests
compose.yml       Local Postgres, Redis, Redpanda
```

## Local development

Requirements: Docker, Python 3.12, `uv` or `pip`.

```bash
# 1. Start Postgres, Redis, Redpanda
docker compose -f compose.yml up -d

# 2. Install dependencies
pip install -r requirements.txt

# 3. Run migrations
alembic upgrade head

# 4. Start the API
uvicorn api.app:app --reload --port 8001

# 5. In separate terminals, start the workers
python -m workers.run_publisher
python -m workers.run_sla_checker
```

Every request must include a tenant header:

```bash
curl -H "X-Tenant-Id: <uuid>" http://localhost:8001/metrics/pct_auto_assign
```

## Tests

```bash
pytest                                  # unit + RLS isolation
cd fieldkit_dbt && dbt test             # warehouse constraints
```

CI runs the same suite on every push. A red check blocks main.

## Design rules

- The LLM never writes `assigned_tech_id` and has no `run_sql`.
- Every dashboard figure comes from a dbt mart, never counted in the API.
- Every tenant row is RLS-fenced, including the warehouse marts.
- Every state change writes `jobs` + `audit_log` + `outbox` in one transaction.
