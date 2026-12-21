import json
import time
import psycopg
import uuid
from psycopg.types.json import Json


ADMIN_DSN = "postgresql://fieldkit:fieldkit@localhost:5434/fieldkit"

def check_sla(conn: psycopg.Connection)-> int:
    written=0
    with conn.cursor() as cur:
        cur.execute("""
        SELECT id, tenant_id
        FROM jobs
        WHERE sla_due_At IS NOT NULL
        AND sla_due_at < now() 
        AND status <> 'completed'
        """
        )
        rows=cur.fetchall()

        for row in rows:
            job_id=row[0]
            tenant_id=row[1]
            cur.execute("""
            SELECT 1 FROM outbox 
            WHERE aggregate_id=%s and event_type='sla_breached'
            """,
            (job_id,),
            )
            if cur.fetchone() is not None:# just to check if the event is already in the outbox
                continue
            cur.execute("""

            INSERT INTO audit_log(id,tenant_id, actor, action, entity, entity_id)
            VALUES (%s,%s,'sla_checker','sla_breached','job',%s)
            """,
            (uuid.uuid4(), tenant_id, job_id),
            )
            cur.execute("""

            INSERT INTO outbox(id, tenant_id, aggregate_id, event_type, payload)
            VALUES (%s, %s, %s, 'sla_breached', %s)
            """,
            (uuid.uuid4(),tenant_id,job_id,Json({"reason":"sla_due_passed"}),)
        
            )
            written+=1
    conn.commit()

    return written
        
        


