from uuid import UUID, uuid4

from psycopg.types.json import Json

from dispatch_engine.decide import Decision
from datetime import datetime

class PostgresAssignStore:
    """Write one decision. Job, audit, and outbox share one transaction."""

    def __init__(self, conn, actor: str):
        self.conn = conn
        self.actor = actor

    def apply(self, job_id: UUID, decision: Decision) -> None:
        if decision.auto_assign and decision.technician_id is None:
            raise ValueError("auto_assign requires a technician_id")

        with self.conn.transaction():
            with self.conn.cursor() as cur:
                self._update_job(cur, job_id, decision)
                self._insert_audit(cur, job_id, decision)
                self._insert_outbox(cur, job_id, decision)

    def _update_job(self, cur, job_id: UUID, decision: Decision) -> None:
        if decision.auto_assign:
            cur.execute(
                """
                UPDATE jobs
                SET status = 'assigned', assigned_tech_id = %s
                WHERE id = %s
                """,
                (decision.technician_id, job_id),
            )
        else:
            cur.execute(
                "UPDATE jobs SET status = 'exception' WHERE id = %s",
                (job_id,),
            )
        if cur.rowcount != 1:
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

    def _insert_outbox(self, cur, job_id: UUID, decision: Decision) -> None:
        event_type = "auto_assigned" if decision.auto_assign else "exception_opened"
        payload = {
            "reason": decision.reason,
            "technician_id": str(decision.technician_id) if decision.technician_id else None,
            "top_3": [str(c.technician_id) for c in decision.top_3],
        }
        cur.execute(
            """
            INSERT INTO outbox (id, tenant_id, aggregate_id, event_type, payload)
            VALUES (%s, current_setting('app.tenant_id', true)::uuid, %s, %s, %s)
            """,
            (uuid4(), job_id, event_type, Json(payload)),
        )
    def confirm(self, job_id: UUID, technician_id: UUID)-> None:
        with self.conn.transaction():
            with self.conn.cursor() as cur:
                cur.execute(
                    "SELECT id FROM technicians WHERE id=%s",
                    (technician_id,),
                )
                if cur.fetchone() is None:
                    raise LookupError("technician not visible")
                cur.execute(
                    """
                    SELECT payload->'top_3'
                    FROM outbox
                    WHERE aggregate_id = %s
                      AND event_type = 'exception_opened'
                    ORDER BY occurred_at DESC
                    LIMIT 1
                    """,
                    (job_id,),
                )
                top_row = cur.fetchone()
                top_3 = [str(tech_id) for tech_id in (top_row[0] or [])] if top_row else []
                if str(technician_id) not in top_3:
                    raise ValueError("technician is not in this job's top 3")
                cur.execute(
                    """
                    UPDATE jobs
                    SET status = 'assigned', assigned_tech_id = %s
                    WHERE id =%s AND status = 'exception'
                    """,
                    (technician_id, job_id),
                )
                if cur.rowcount != 1:
                    raise LookupError("job is not an opne exception for this tenanat; is already assigned or not an exception")
                cur.execute(
                    """
                    INSERT INTO audit_log(id, tenant_id, actor, action, entity, entity_id)
                    VALUES(%s, current_setting('app.tenant_id', true)::uuid, %s,'assigned','job',%s)
                    """,
                    (uuid4(),self.actor, job_id),
                )# this self.actor comes from api endpoint 

                cur.execute(
                    """
                    INSERT INTO outbox(id,tenant_id, aggregate_id, event_type, payload)
                    VALUES(%s, current_setting('app.tenant_id', true)::uuid, %s, 'assigned', %s)
                    """,
                    (uuid4(), job_id, Json({"reason": "dispatcher_confirmed", "technician_id": str(technician_id)})),
                )


    def start(self, job_id: UUID) -> None:
        with self.conn.transaction():
            with self.conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE jobs
                    SET status = 'started', started_at = now()
                    WHERE id = %s AND status = 'assigned'
                    """,
                    (job_id,),
                )
                if cur.rowcount != 1:
                    raise LookupError("job is not assigned for this tenant")
                cur.execute(
                    """
                    INSERT INTO audit_log (id, tenant_id, actor, action, entity, entity_id)
                    VALUES (%s, current_setting('app.tenant_id', true)::uuid, %s, 'started', 'job', %s)
                    """,
                    (uuid4(), self.actor, job_id),
                )
                cur.execute(
                    """
                    INSERT INTO outbox (id, tenant_id, aggregate_id, event_type, payload)
                    VALUES (%s, current_setting('app.tenant_id', true)::uuid, %s, 'started', %s)
                    """,
                    (uuid4(), job_id, Json({"reason": "technician_started"})),
                )

    def complete(self, job_id: UUID) -> None:
        with self.conn.transaction():
            with self.conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE jobs
                    SET status = 'completed', completed_at = now()
                    WHERE id = %s AND status = 'started'
                    """,
                    (job_id,),
                )
                if cur.rowcount != 1:
                    raise LookupError("job is not started for this tenant")
                cur.execute(
                    """
                    INSERT INTO audit_log (id, tenant_id, actor, action, entity, entity_id)
                    VALUES (%s, current_setting('app.tenant_id', true)::uuid, %s, 'completed', 'job', %s)
                    """,
                    (uuid4(), self.actor, job_id),
                )
                cur.execute(
                    """
                    INSERT INTO outbox (id, tenant_id, aggregate_id, event_type, payload)
                    VALUES (%s, current_setting('app.tenant_id', true)::uuid, %s,'completed', %s)
                    """,
                    (uuid4(), job_id, Json({"reason": "technician_completed"})),
                )

    def add_note(self, job_id: UUID, body: str) -> UUID:
        with self.conn.transaction():
            with self.conn.cursor() as cur:
                note_id = uuid4()
                cur.execute(
                """
                INSERT INTO job_notes (id, tenant_id, job_id, actor, body)
                VALUES (%s, current_setting('app.tenant_id', true)::uuid, %s, %s, %s)
                """,
                (note_id, job_id, self.actor, body),
                )
        return note_id    
    def add_part_need(self, job_id: UUID, part_id: UUID) -> UUID:
        with self.conn.transaction():
            with self.conn.cursor() as cur:
                need_id = uuid4()
                cur.execute(
                """
                INSERT INTO job_part_needs (id, tenant_id, job_id, part_id)
                VALUES (%s, current_setting('app.tenant_id', true)::uuid, %s, %s)
                """,
                (need_id, job_id, part_id),
                )
        return need_id

    def restock(self, truck_id: UUID, part_id: UUID, qty: int) -> None:
        with self.conn.transaction():
            with self.conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO van_stock (tenant_id, truck_id, part_id, qty)
                    VALUES (current_setting('app.tenant_id', true)::uuid, %s, %s, %s)
                    ON CONFLICT (truck_id, part_id)
                    DO UPDATE SET qty = van_stock.qty + EXCLUDED.qty
                    """,
                    (truck_id, part_id, qty),
                )

    def replan(self, job_id: UUID, decision: Decision) -> None:
        if decision.auto_assign and decision.technician_id is None:
            raise ValueError("auto_assign requires a technician_id")

        with self.conn.transaction():
            with self.conn.cursor() as cur:
                if decision.auto_assign:
                    cur.execute(
                        """
                        UPDATE jobs
                        SET status = 'assigned', assigned_tech_id = %s
                        WHERE id = %s AND status IN ('started', 'exception')
                        """,
                        (decision.technician_id, job_id),
                    )
                else:
                    cur.execute(
                        """
                        UPDATE jobs
                        SET status = 'exception'
                        WHERE id = %s AND status IN ('started', 'exception')
                        """,
                        (job_id,),
                    )
                if cur.rowcount != 1:
                    raise LookupError("job is not started or exception for this tenant")
                action = "replanned" if decision.auto_assign else "exception_opened"
                cur.execute(
                    """
                    INSERT INTO audit_log (id, tenant_id, actor, action, entity, entity_id)
                    VALUES (%s, current_setting('app.tenant_id', true)::uuid, %s, %s, 'job', %s)
                    """,
                    (uuid4(), self.actor, action, job_id),
                )
                cur.execute(
                    """
                    INSERT INTO outbox (id, tenant_id, aggregate_id, event_type, payload)
                    VALUES (%s, current_setting('app.tenant_id', true)::uuid, %s, %s, %s)
                    """,
                    (
                        uuid4(),
                        job_id,
                        action,
                        Json({
                            "reason": decision.reason,
                            "technician_id": str(decision.technician_id) if decision.technician_id else None,
                            "top_3": [str(c.technician_id) for c in decision.top_3],
                        }),
                    ),
                )
    def create_job(
        self,
        title: str,
        customer_id: UUID,
        site_id: UUID,
        skill_id: UUID,
        sla_due_at: datetime,
        job_type: str = "repair",
    ) -> UUID:
        job_id = uuid4()
        with self.conn.transaction():
            with self.conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO jobs
                        (id, tenant_id, title, customer_id, site_id,
                         skill_id, sla_due_at, job_type, status)
                    VALUES
                        (%s, current_setting('app.tenant_id', true)::uuid,
                         %s, %s, %s, %s, %s, %s, 'open')
                    """,
                    (job_id, title, customer_id, site_id,
                     skill_id, sla_due_at, job_type),
                )
                cur.execute(
                    """
                    INSERT INTO audit_log
                        (id, tenant_id, actor, action, entity, entity_id)
                    VALUES
                        (%s, current_setting('app.tenant_id', true)::uuid,
                         %s, 'created', 'job', %s)
                    """,
                    (uuid4(), self.actor, job_id),
                )
                cur.execute(
                    """
                    INSERT INTO outbox
                        (id, tenant_id, aggregate_id, event_type, payload)
                    VALUES
                        (%s, current_setting('app.tenant_id', true)::uuid,
                         %s, 'created', %s)
                    """,
                    (uuid4(), job_id,
                     Json({"title": title, "job_type": job_type})),
                )
        return job_id

