import uuid

import psycopg

from dispatch_engine.decide import DecideFacts
from dispatch_engine.scoring import ScoredCandidate
from services.assign_job import assign_job
from services.postgres_assign_store import PostgresAssignStore

ADMIN_DSN = "postgresql://fieldkit:fieldkit@localhost:5434/fieldkit"
APP_DSN = "postgresql://app_user:app_user@localhost:5434/fieldkit"


class FakeRedis:
    def __init__(self):
        self.store = {}

    def set(self, key, value, nx=False, ex=None):
        if nx and key in self.store:
            return None
        self.store[key] = value
        return True

    def eval(self, script, numkeys, key, token):
        if self.store.get(key) == token:
            del self.store[key]
            return 1
        return 0


def seed(tenant_id, job_id, tech_id):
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


def candidate(tech_id, score, part):
    return ScoredCandidate(
        technician_id=tech_id,
        score=score,
        reasons={"skill": 40, "shift": 20, "part": part, "distance": 0, "load": 0, "sla": 0},
    )


def test_assign_job_writes_through_the_real_store():
    tenant_id = uuid.uuid4()
    job_id = uuid.uuid4()
    tech_id = uuid.uuid4()
    seed(tenant_id, job_id, tech_id)
    facts = DecideFacts(
        customer_known=True, site_ready=True, is_vip=False,
        is_emergency=False, is_suspected_duplicate=False, job_requires_part=True,
    )
    redis = FakeRedis()

    with psycopg.connect(APP_DSN) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT set_config('app.tenant_id', %s, true)", (str(tenant_id),))
        result = assign_job(
            job_id,
            [candidate(tech_id, 90, 20), candidate(uuid.uuid4(), 50, 0)],
            facts,
            redis,
            PostgresAssignStore(conn, actor="dispatch_engine"),
            "my-token",
        )

    assert result.locked is True
    assert result.decision.auto_assign is True
    assert f"job:{job_id}:assign" not in redis.store

    with psycopg.connect(ADMIN_DSN) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT status, assigned_tech_id FROM jobs WHERE id = %s", (job_id,))
            assert cur.fetchone() == ("assigned", tech_id)