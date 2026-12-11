import json
from confluent_kafka import Producer
import psycopg
from psycopg.rows import dict_row

ADMIN_DSN = "postgresql://fieldkit:fieldkit@localhost:5434/fieldkit"
TOPIC = "job_events"

def publish_batch(limit: int = 100) -> int:
    producer = Producer({"bootstrap.servers": "localhost:9092"})
    with psycopg.connect(ADMIN_DSN, row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, tenant_id, aggregate_id, event_type, payload, occurred_at
                FROM outbox
                WHERE published_at IS NULL
                ORDER BY occurred_at
                LIMIT %s
                """,
                (limit,),
            )
            rows = cur.fetchall()

        for row in rows:
            producer.produce(
                TOPIC,
                key=str(row["aggregate_id"]),
                value=json.dumps(
                    {
                        "id": str(row["id"]),
                        "tenant_id": str(row["tenant_id"]),
                        "event_type": row["event_type"],
                        "payload": row["payload"],
                        "occurred_at": row["occurred_at"].isoformat(),
                    }
                ),
            )
        producer.flush()

        with conn.cursor() as cur:
            cur.execute(
                "UPDATE outbox SET published_at = now() WHERE id = ANY(%s)",
                ([row["id"] for row in rows],),
            )
        conn.commit()
    return len(rows)