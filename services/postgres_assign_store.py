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
                self.updatr()
                self.inser_Audit()
                self.insert_outbox()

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
            
        
    def insert_audit():
        pass
    def insert_outbox():
        pass