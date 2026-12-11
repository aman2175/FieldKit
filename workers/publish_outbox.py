from confluent_kafka import Producer 
import psycopg
from psycopg.rows import dict_row
import json


ADMIN_DSN = "postgresql://fieldkit:fieldkit@localhost:5434/fieldkit"
TOPIC="job_event"

def publish_batch(limit int = 100) -> int:
    producer=Producer({"bootstrap.services": "localhost:9092"})
    with psycopg.connect(ADMIN_DSN, row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            cur.execute("""
            SELECT id, tenanat_id, aggregate_id, event_type, payload, occured_at
            FROM outbox
            WHERE published_at IS NULL
            LIMIT %s

            """, (limit,)),

        rows=cur.fetchall()
    
    for row in rows:
        producer.produce(
            TOPIC,
            key=str(row["aggregate_id"]),
            value.json.dump(
                {
                     "id":str(row["id"]),
                     "tenanat_id":str(row["tenanat_id"]),
                     "aggregate_id":str(row["aggregate_id"]),
                     "event_type":row["event_type"],
                     "payload":json.loads(row["payload"]),
                     "occured_at":row["occured_at"].isoformat(),
                }
            ),
        )
    producer.flush()

    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE outbox 
            SET published_at = NOW()
            WHERE id = ANY(%s)
            
            """,(row["id" for row in rows,]),
        )
        cur.commit()
    return len(rows)
