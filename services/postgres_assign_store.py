import json
from uuid import UUID, uuid4
from dispatch_engine.decide import Decision

class PostgresAssignStore:
    def __init__(self,conn: , actor: str):
        self.actor=actor
        self.conn=conn

    def apply(self, job_id: UUID, decision:Decision) -> None:
        #validate decision for if auto assign and technician id is not set
        if decision.auto_assign and decision.technician_id = None:
            raise ValueError("Technician ID is required for auto-assign")
        with self.conn.transaction():
            with self.conn.cursor() as csr:
                self.update_job(csr, job_id, decision)
                self.insert_audit(csr, job_id, decision)
                self.insert_outbox(csr, job_id, decision)