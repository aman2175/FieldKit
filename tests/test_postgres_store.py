import uuid

import psycopg

from dispatch_engine.decide import Decision
from services.postgres_assign_store import PostgresAssignStore

ADMIN_DSN = "postgresql://fieldkit:fieldkit@localhost:5434/fieldkit"
APP_DSN = "postgresql://app_user:app_user@localhost:5434/fieldkit"


def seed_job(tenant_id, job_id, tech_id):
    with psycopg.connect(ADMIN_DSN) as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM outbox")
            cur.execute("DELETE FROM audit_log")
            cur.execute("DELETE FROM jobs")
            cur.execute("DELETE FROM technicians")
            cur.execute(
                "INSERT INTO technicians (id, tenant_id, name, email, phone) VALUES (%s, %s, 'A', 'a@x.com', '1')",
                (tech_id, tenant_id),
            )
            cur.execute(
                "INSERT INTO jobs (id, tenant_id, title) VALUES (%s, %s, 'HVAC')",
                (job_id, tenant_id),
            )
        conn.commit()


def test_auto_assign_writes_job_audit_and_outbox():
    tenant_id = uuid.uuid4()
    job_id = uuid.uuid4()
    tech_id = uuid.uuid4()
    seed_job(tenant_id, job_id, tech_id)
    decision = Decision(auto_assign=True, reason="all green", technician_id=tech_id)

    with psycopg.connect(APP_DSN) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT set_config('app.tenant_id', %s, true)", (str(tenant_id),))
        PostgresAssignStore(conn, actor="dispatch_engine").apply(job_id, decision)

    with psycopg.connect(ADMIN_DSN) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT status, assigned_tech_id FROM jobs WHERE id = %s", (job_id,))
            assert cur.fetchone() == ("assigned", tech_id)
            cur.execute("SELECT action FROM audit_log WHERE entity_id = %s", (job_id,))
            assert cur.fetchone() == ("auto_assigned",)
            cur.execute(
                "SELECT event_type, published_at IS NULL FROM outbox WHERE aggregate_id = %s",
                (job_id,),
            )
            assert cur.fetchone() == ("auto_assigned", True)


def test_exception_does_not_set_a_tech():
    tenant_id = uuid.uuid4()
    job_id = uuid.uuid4()
    tech_id = uuid.uuid4()
    seed_job(tenant_id, job_id, tech_id)
    decision = Decision(auto_assign=False, reason="vip_requires_human_review", technician_id=tech_id)

    with psycopg.connect(APP_DSN) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT set_config('app.tenant_id', %s, true)", (str(tenant_id),))
        PostgresAssignStore(conn, actor="dispatch_engine").apply(job_id, decision)

    with psycopg.connect(ADMIN_DSN) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT status, assigned_tech_id FROM jobs WHERE id = %s", (job_id,))
            assert cur.fetchone() == ("exception", None)
            cur.execute("SELECT event_type FROM outbox WHERE aggregate_id = %s", (job_id,))
            assert cur.fetchone() == ("exception_opened",)
