from confluent_kafka import Consumer
import psycopg
import json
from psycopg.types.json import Json

ADMIN_DSN = "postgresql://fieldkit:fieldkit@localhost:5434/fieldkit"
TOPIC = "job_events"

def load_batch(limit: int =1000) -> int:
    consumer =Consumer(
        {
            "bootstrap.servers": "localhost:9092",
            "group.id": "fieldkit-raw-loader",
            "auto.offset.reset": "earliest",
            "enable.auto.commit": False,
        }
    )

    consumer.subscribe([TOPIC])
    try:
        with pscopg.connect(ADMIN_DSN) as conn:
            with conn.cursor() as cur:
                for _ in range(limit):
                    msg=consumer.poll(1.0)
                    if msg is None:
                        break
                    if msg.error():
                        raise RuntimeError(f"Error: {msg.error()}")
                    body=json.loads(msg.value())
                    cur.execute("""
                    INSERT INTO warehouse.raw_job_events
                    (id, tenant_id, aggregate_id, event_type, payload, occurred_at)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    ON CONFLICT (id) DO NOTHING
                    """,
                    (
                    body["id"],
                    body["tenant_id"],
                    body["aggregate_id"],
                    body["event_type"],
                    Json(body["payload"]),
                    body["occurred_at"],
                    ),
                    )
                loadded+=1
            conn.commit()
        consumer.commit()
    finally:
        consumer.close()
    return loaded
                    
                