from uuid import UUID
from dispatch_engine.decide import Decision

class PostgresAssignStore::
    def __init_self(self,conn,actor: str):
        self.conn=conn
        self.actor=actor
    def apply(self,job_id:UUID, decision: Decision):
        if decision.auto_assign and decision.technician_id is None:
            raise ValueError("there is an issue")
        
        with self.conn.transaction():
            with self.conn.cursor() as cursor:
                self._update_job(cur, job_id, decision)
                self._insert_audit(cur, job_id, decision)
                self._insert_outbox(cur, job_id, decision)

    def updat(self, cursor, jod:UUID, decision: Decision):
        if auto_assign:
            cursor.execute("""
            UPDATE jobs
            SET technician_id = %s,
            WHERE id = %s
        """, (decision.technician_id, job_id))

        else:
            cursor.execute("""
            UPDATE jobs
            SET staus = 'execption'
            WHERE id = %s
            """, (job_id))

        if cur.rowcount !=1:
            raise LookupError(f"job {job_id} not visible for this tenant")
        
     def _insert_audit(self, cur, job_id: UUID, decision: Decision) -> None:
        action = "auto_assigned" if decision.auto_assign else "exception_opened"
        cur.execute(
            """
            INSERT INTO audit_log (id, tenant_id, actor, action, entity, entity_id)
            VALUES (%s, current_setting('app.tenant_id', true)::uuid, %s, %s, 'job', %s)
            """,
            (uuid4(), self.actor, action, job_id),
        )
    def insert_outbox(self, cur, jod_id:UUID, decision: Decision):
        if decison.auto_assign:
            event_type="auto_assigned"
        else:
            event_type="exception_opened"
        payload={
            "reason":decison.reason,
            "technician_id":str(decision.technician_id) if decision.technician_id else None,
            top_3=[str(c.technician_id) for c in decision.top_3],
        }
        cur.execute(
            """
            INSERT INTO outbox (id, tenant_id, aggregate_id, event_type, payload)
            VALUES (%s, current_setting('app.tenant_id', true)::uuid, %s, %s, %s)
            """,
            (uuid4(), job_id, event_type, json.dumps(payload)),
        )
