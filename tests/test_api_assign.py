from datetime import datetime, timedelta, timezone
from uuid import uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient

from api.app import app
from api.redis_client import client as redis_client


ADMIN_DSN = "postgresql://fieldkit:fieldkit@localhost:5434/fieldkit"

TABLES_IN_WIPE_ORDER = (
    "outbox",
    "audit_log",
    "jobs",              # refs customers, sites, skills, technicians, parts
    "shifts",            # refs technicians
    "technician_skills", # refs technicians, skills
    "van_stock",         # refs trucks, parts
    "technicians",       # refs trucks  ← BEFORE trucks
    "trucks",
    "parts",
    "sites",             # refs customers
    "customers",
    "skills",
)


def _wipe(cur):
    for t in TABLES_IN_WIPE_ORDER:
        cur.execute(f"DELETE FROM {t}")


@pytest.fixture
def scenario():
    """Seed one tenant with a scorable job and one clearly best tech.
    Yields the ids the test needs; cleans up after."""
    tenant_id = uuid4()
    customer_id = uuid4()
    site_id = uuid4()
    skill_id = uuid4()
    truck_id = uuid4()
    good_tech_id = uuid4()
    bad_tech_id = uuid4()
    job_id = uuid4()
    now = datetime.now(timezone.utc)

    conn = psycopg.connect(ADMIN_DSN, autocommit=True)
    try:
        with conn.cursor() as cur:
            _wipe(cur)

            cur.execute(
                "INSERT INTO skills (id, tenant_id, name) VALUES (%s, %s, %s)",
                (skill_id, tenant_id, "hvac"),
            )
            cur.execute(
                "INSERT INTO customers (id, tenant_id, name) VALUES (%s, %s, %s)",
                (customer_id, tenant_id, "Mrs Patel"),
            )
            cur.execute(
                """
                INSERT INTO sites (id, tenant_id, customer_id, address, lat, lon, ready)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                (site_id, tenant_id, customer_id, "42 Oak Ave", 37.77, -122.42, True),
            )
            cur.execute(
                "INSERT INTO trucks (id, tenant_id, label) VALUES (%s, %s, %s)",
                (truck_id, tenant_id, "Van 1"),
            )

            # Good tech: right skill, on shift, same spot as the site, has a truck.
            cur.execute(
                """
                INSERT INTO technicians
                  (id, tenant_id, name, email, phone, active,
                   current_lat, current_lon, truck_id)
                VALUES (%s, %s, %s, %s, %s, TRUE, %s, %s, %s)
                """,
                (good_tech_id, tenant_id, "Priya", "p@f.co", "555-1",
                 37.77, -122.42, truck_id),
            )
            cur.execute(
                "INSERT INTO technician_skills (tenant_id, technician_id, skill_id) VALUES (%s, %s, %s)",
                (tenant_id, good_tech_id, skill_id),
            )
            cur.execute(
                """
                INSERT INTO shifts (id, tenant_id, technician_id, starts_at, ends_at)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (uuid4(), tenant_id, good_tech_id,
                 now - timedelta(hours=1), now + timedelta(hours=6)),
            )

            # Bad tech: no matching skill, far away. Should not be picked.
            cur.execute(
                """
                INSERT INTO technicians
                  (id, tenant_id, name, email, phone, active,
                   current_lat, current_lon)
                VALUES (%s, %s, %s, %s, %s, TRUE, %s, %s)
                """,
                (bad_tech_id, tenant_id, "Raj", "r@f.co", "555-2", 40.0, -74.0),
            )
            cur.execute(
                """
                INSERT INTO shifts (id, tenant_id, technician_id, starts_at, ends_at)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (uuid4(), tenant_id, bad_tech_id,
                 now - timedelta(hours=1), now + timedelta(hours=6)),
            )

            # The job to assign.
            cur.execute(
                """
                INSERT INTO jobs
                  (id, tenant_id, customer_id, site_id, skill_id, sla_due_at, title)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                (job_id, tenant_id, customer_id, site_id, skill_id,
                 now + timedelta(hours=8), "AC not cooling"),
            )

        yield {
            "tenant_id": tenant_id,
            "job_id": job_id,
            "good_tech_id": good_tech_id,
        }
    finally:
        with conn.cursor() as cur:
            _wipe(cur)
        conn.close()


def test_assign_route_auto_assigns(scenario):
    """The route picks the good tech, writes jobs + outbox, returns JSON."""
    redis_client.flushdb()  # clean lock state

    http = TestClient(app)
    response = http.post(
        f"/jobs/{scenario['job_id']}/assign",
        headers={"X-Tenant-Id": str(scenario["tenant_id"])},
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["locked"] is True
    assert body["auto_assign"] is True
    assert body["reason"] == "all green"
    assert body["technician_id"] == str(scenario["good_tech_id"])

    # DB side-effects: job marked assigned, outbox has one event.
    conn = psycopg.connect(ADMIN_DSN)
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT status, assigned_tech_id FROM jobs WHERE id = %s",
                (scenario["job_id"],),
            )
            status, tech = cur.fetchone()
            assert status == "assigned"
            assert str(tech) == str(scenario["good_tech_id"])

            cur.execute(
                "SELECT event_type FROM outbox WHERE aggregate_id = %s",
                (scenario["job_id"],),
            )
            events = [row[0] for row in cur.fetchall()]
            assert events == ["auto_assigned"]
    finally:
        conn.close()

def test_publish_batch_sends_outbox(scenario):
    redis_client.flushdb()  # clean lock state
    http=TestClient(app)
    response=http.post(f"/jobs/{scenario['job_id']}/assign",
        headers={"X-Tenant-Id": str(scenario["tenant_id"])},
    )
    assert response.status_code == 200, response.text
    from workers.publish_outbox import publish_batch
    assert publish_batch()==1

    conn= psycopg.connect(ADMIN_DSN)
    try:
        with conn.cursor() as cur:
            cur.execute(

                """
                SELECT published_at IS NOT NULL FROM outbox WHERE aggregate_id = %s
                """,
                (scenario["job_id"],),# just check the job is published
            )
            assert cur.fetchone()[0] is True
    finally:
        conn.close()
