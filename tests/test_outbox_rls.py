import uuid
import psycopg
import pytest

ADMIN_DSN = "postgresql://fieldkit:fieldkit@localhost:5434/fieldkit"
APP_DSN = "postgresql://app_user:app_user@localhost:5434/fieldkit"


def test_outbox_hides_other_tenant_and_rejects_their_write():
    tenant_a = uuid.uuid4()
    tenant_b = uuid.uuid4()
    event_b = uuid.uuid4()

    with psycopg.connect(ADMIN_DSN) as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM outbox")
            cur.execute(
                """
                INSERT INTO outbox (id, tenant_id, aggregate_id, event_type, payload)
                VALUES (%s, %s, %s, 'created', '{}')
                """,
                (event_b, tenant_b, uuid.uuid4()),
            )
        conn.commit()

    with psycopg.connect(APP_DSN) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT set_config('app.tenant_id', %s, true)", (str(tenant_a),))
            cur.execute("SELECT id FROM outbox")
            assert cur.fetchall() == []

            with pytest.raises(psycopg.errors.InsufficientPrivilege):
                cur.execute(
                    """
                    INSERT INTO outbox (id, tenant_id, aggregate_id, event_type, payload)
                    VALUES (%s, %s, %s, 'created', '{}')
                    """,
                    (uuid.uuid4(), tenant_b, uuid.uuid4()),
                )