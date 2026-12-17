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
        with psycopg.connect(ADMIN_DSN) as conn:
            with conn.cursor() as cur:
                loaded=0
                for _ in range(limit):# load up to limit messages
                    msg=consumer.poll(1.0)# wait a second for a message
                    if msg is None:
                        break
                    if msg.error():
                        raise RuntimeError(f"Error: {msg.error()}")
                    try:
                        body=json.loads(msg.value())
                    except json.JSONDecodeError:
                        continue
                    cur.execute("""
                    INSERT INTO warehouse.raw_job_events
                    (id, tenant_id, aggregate_id, event_type, payload, occurred_at)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    ON CONFLICT (id) DO NOTHING
                    """,
                    (
                    body["id"],
                    body["tenant_id"],
                    msg.key().decode(),# in producer, we use the aggregate_id as the key, job id we need to decode that here 
                    body["event_type"],
                    Json(body["payload"]),
                    body["occurred_at"],
                    ),
                    )
                    loaded+=1
            conn.commit()
        consumer.commit()
    finally:
        consumer.close()
    return loaded
                    
                