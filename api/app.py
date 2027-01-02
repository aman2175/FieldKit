from dataclasses import replace
from fastapi import FastAPI, Depends, Header, HTTPException
from pydantic import BaseModel
from uuid import UUID, uuid4
from datetime import datetime, timezone
import psycopg
from api.deps import get_db
from assign_lock import try_acquire, release
from dispatch_engine.decide import decide
from dispatch_engine.scoring import score_job
from services.fetch_data import load_inputs
from services.assign_job import assign_job
from api.redis_client import client as redis_client
from services.postgres_assign_store import PostgresAssignStore
from fastapi.middleware.cors import CORSMiddleware

from urllib.parse import urlencode
from urllib.request import Request, urlopen
import json

def run_replan(job_id: UUID, conn: psycopg.Connection = Depends(get_db)):
    now= datetime.now(timezone.utc)
    job, candidates, facts = load_inputs(conn, job_id, now)

    with conn.cursor() as cur:
        cur.execute(
        """
        SELECT part_id FROM job_part_needs
        WHERE job_id = %s
        ORDER BY created_at DESC
        LIMIT 1
        """,
        (job_id,),
        )
        row=cur.fetchone()
        if row is not None:
            job= replace(job, required_part_id= row[0])
            facts= replace(facts, job_requires_part= True)

            cur.execute(
                """
                UPDATE jobs SET required_part_id = %s
                WHERE id = %s
                """,
                (row[0], job_id),
                )
            
        scored= score_job(job, candidates, now)
        token= str(uuid4())
        if not try_acquire(redis_client, str(job_id), token):
            raise HTTPException(status_code=409, detail="Job busy, try again later!!!")
        try:
            decision=decide(scored, facts)
            store= PostgresAssignStore(conn, actor="dispatch_engine")
            store.replan(job_id, decision)
        finally:
            release(redis_client, str(job_id), token)
        return decision


def geocode(address: str) -> tuple[float, float]:
    query = urlencode({"q": address,"format":"json", "limit":1})
    req= Request(
        f"https://nominatim.openstreetmap.org/search?{query}",
        headers={"User-Agent": "Fieldkit/1.0"}
    )

    with urlopen(req, timeout=10) as resp:
        rows=json.loads(resp.read().decode())
    if not rows:
        raise HTTPException(status_code=422, detail="address not found")
    return float(rows[0]["lat"]), float(rows[0]["lon"])


app=FastAPI(title="Fieldkit")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
                           )

@app.post("/jobs/{job_id}/assign")
def assign_route(
    job_id:UUID,
    conn:psycopg.Connection = Depends(get_db),
    ):

    now=datetime.now(timezone.utc)
    try:
        job, candidates, facts = load_inputs(conn, job_id, now)
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    scored = score_job(job, candidates, now)
    store= PostgresAssignStore(conn, actor="dispatch_engine")

    result = assign_job(
        job_id = job_id,
        scored= scored,
        facts= facts,
        redis=redis_client,
        store=store,
        token=str(uuid4())
    )

    if not result.locked:
        raise HTTPException(status_code=409, detail="Job busy, try again later!!!")
     
    d=result.decision

    return {
        "job_id": str(job_id),
        "locked": True,
        "auto_assign": d.auto_assign,
        "reason": d.reason,
        "technician_id": str(d.technician_id) if d.technician_id else None,
        "top_3": [str(c.technician_id) for c in d.top_3],
    }

@app.get("/metrics/pct_auto_assign")
def get_pct_auto_assign(conn: psycopg.Connection= Depends(get_db)):
    with conn.cursor() as cur:
        cur.execute("""
        SELECT jobs, auto_assigned_jobs, pct_auto_assigned
        FROM warehouse.pct_auto_assign        
        """)
        rows= cur.fetchone()
    if rows is None:
        return {"jobs": 0, "auto_assigned_jobs": 0, "pct_auto_assigned":None}
    return{
        "jobs":rows[0],
        "auto_assigned_jobs":rows[1],
        "pct_auto_assigned":float(rows[2]),
    }


@app.get("/jobs/exceptions")
def list_exceptions(conn: psycopg.Connection= Depends(get_db)):
    with conn.cursor() as cur:
        cur.execute("""
        SELECT j.id, j.title, j.sla_due_at,
               c.name, s.address,
               o.payload->>'reason'
        FROM jobs j
        LEFT JOIN customers c ON c.id = j.customer_id
        LEFT JOIN sites s ON s.id = j.site_id
        LEFT JOIN LATERAL (
            SELECT payload
            FROM outbox
            WHERE aggregate_id = j.id
              AND event_type = 'exception_opened'
            ORDER BY occurred_at DESC
            LIMIT 1
        ) o ON true
        WHERE j.status = 'exception'
        ORDER BY j.sla_due_at NULLS LAST, j.id
        """)
        rows= cur.fetchall()
    return [
        {
            "id": str(row[0]),
            "title": row[1],
            "sla_due_at": row[2].isoformat() if row[2] else None,
            "customer_name": row[3],
            "site_address": row[4],
            "reason": row[5],
        }
        for row in rows
    ]


    
@app.post("/jobs/{job_id}/confirm")
def confirm_job(job_id: UUID, technician_id: UUID, conn: psycopg.Connection= Depends(get_db)):
    store=PostgresAssignStore(conn, actor="dispatcher")
    try:
        store.confirm(job_id, technician_id)
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    
    return {"status": "assigned", "technician_id": str(technician_id), "job_id": str(job_id)}
        
        
@app.post("/jobs/{job_id}/start")
def start_job(job_id: UUID, conn: psycopg.Connection=Depends(get_db)):
    
        store=PostgresAssignStore(conn,actor='technician' )
        try:
            store.start(job_id)
        except LookupError as e:
            raise HTTPException(status_code=404, detail=str(e))
        return {"job_id": str(job_id), "status": "started"}


@app.post("/jobs/{job_id}/complete")
def complete_job(job_id: UUID, conn: psycopg.Connection=Depends(get_db)):
    
        store=PostgresAssignStore(conn,actor='technician')
        try:
            store.complete(job_id)
        except LookupError as e:
            raise HTTPException(status_code=404, detail=str(e))
        return {"job_id": str(job_id), "status": "completed"}


@app.get("/metrics/pct_on_time")
def get_pct_on_time(conn: psycopg.Connection=Depends(get_db)):
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT jobs_completed, on_time, pct_on_time
            FROM warehouse.pct_on_time
            """
        )
        rows=cur.fetchone()
        if rows is None:
            return {"jobs_completed": 0, "on_time": 0, "pct_on_time": None}
        return {
            "jobs_completed":rows[0],
            "on_time":rows[1],
            "pct_on_time": float(rows[2]) if rows[2] is not None else None,
        }


class NoteIn(BaseModel):
    body: str


@app.post("/jobs/{job_id}/notes")
def add_note_route(
    job_id: UUID,
    note: NoteIn,
    x_actor: str = Header(default="technician"),
    conn: psycopg.Connection = Depends(get_db),
):
    store = PostgresAssignStore(conn, actor=x_actor)
    try:
        note_id = store.add_note(job_id, note.body)
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(status_code=404, detail="job not visible for this tenant")
    return {"note_id": str(note_id), "job_id": str(job_id)}


@app.get("/jobs/{job_id}/notes")
def list_notes(job_id: UUID, conn: psycopg.Connection = Depends(get_db)):
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id, actor, body, created_at
            FROM job_notes
            WHERE job_id = %s
            ORDER BY created_at, id
            """,
            (job_id,),
        )
        rows = cur.fetchall()
    return [
        {
            "id": str(r[0]),
            "actor": r[1],
            "body": r[2],
            "created_at": r[3].isoformat(),
        }
        for r in rows
    ]


class PartNeedIn(BaseModel):
    part_id: UUID


class PartNeedIn(BaseModel):
    part_id: UUID#part_id is the id of the part that is needed for the job


@app.post("/jobs/{job_id}/part-needs")
def add_part_need_route(
    job_id: UUID,
    need: PartNeedIn,
    conn: psycopg.Connection = Depends(get_db),
):
    store = PostgresAssignStore(conn, actor="technician")
    try:
        need_id = store.add_part_need(job_id, need.part_id)#`need_id` is the id of the part need that is added for the job
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(status_code=404, detail="job or part not visible for this tenant")
    return {"need_id": str(need_id), "job_id": str(job_id), "part_id": str(need.part_id)}


@app.get("/jobs/{job_id}/part-needs")
def list_part_needs(job_id: UUID, conn: psycopg.Connection = Depends(get_db)):
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT n.id, n.part_id, p.name, n.created_at
            FROM job_part_needs n
            JOIN parts p ON p.id = n.part_id
            WHERE n.job_id = %s
            ORDER BY n.created_at, n.id
            """,
            (job_id,),
        )
        rows = cur.fetchall()
    return [
        {
            "id": str(r[0]),
            "part_id": str(r[1]),
            "part_name": r[2],
            "created_at": r[3].isoformat(),
        }
        for r in rows
    ]


@app.get("/warehouse/part-needs")
def list_warehouse_part_needs(conn: psycopg.Connection = Depends(get_db)):
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT n.id, j.id, j.title, j.status,
                   p.id, p.name,
                   t.name, tr.id, tr.label,
                   o.payload->>'reason' = 'part_missing',
                   n.created_at
            FROM job_part_needs n
            JOIN jobs j ON j.id = n.job_id
            JOIN parts p ON p.id = n.part_id
            LEFT JOIN technicians t ON t.id = j.assigned_tech_id
            LEFT JOIN trucks tr ON tr.id = t.truck_id
            LEFT JOIN LATERAL (
                SELECT payload
                FROM outbox
                WHERE aggregate_id = j.id
                  AND event_type = 'exception_opened'
                ORDER BY occurred_at DESC
                LIMIT 1
            ) o ON true
            WHERE j.status = 'exception'
              AND o.payload->>'reason' = 'part_missing'
              AND t.truck_id IS NOT NULL
            ORDER BY n.created_at DESC, n.id
            """
        )
        rows = cur.fetchall()
    return [
        {
            "id": str(r[0]),
            "job_id": str(r[1]),
            "job_title": r[2],
            "job_status": r[3],
            "part_id": str(r[4]),
            "part_name": r[5],
            "tech_name": r[6],
            "truck_id": str(r[7]) if r[7] else None,
            "van_label": r[8],
            "reason": r[9],
            "created_at": r[10].isoformat(),
        }
        for r in rows
    ]

class RestockIn(BaseModel):
    part_id: UUID
    qty: int


@app.post("/trucks/{truck_id}/stock")
def restock_route(
    truck_id: UUID,
    body: RestockIn,
    conn: psycopg.Connection = Depends(get_db),
):
    store = PostgresAssignStore(conn, actor="warehouse")
    try:
        store.restock(truck_id, body.part_id, body.qty)
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(status_code=404, detail="truck or part not visible for this tenant")
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT DISTINCT j.id
            FROM jobs j
            JOIN job_part_needs n ON n.job_id = j.id
            LEFT JOIN LATERAL(
            SELECT payload
            FROM outbox
            WHERE aggregate_id = j.id
            AND event_type = 'exception_opened'
            ORDER BY occurred_at DESC
            LIMIT 1) o ON true
            WHERE j.status='exception'
            AND o.payload->>'reason' = 'part_missing'
            AND n.part_id = %s
            """,
        (body.part_id,),
        )

        job_ids=[row[0] for row in cur.fetchall()]
    for job_id in job_ids:
        decision=run_replan(job_id, conn)
    return {"truck_id": str(truck_id), "part_id": str(body.part_id), "qty_added": body.qty}
        
    
    


@app.post("/jobs/{job_id}/replan")
def replan_route(
    job_id: UUID,
    conn: psycopg.Connection = Depends(get_db),):

    try:
        decision=run_replan(job_id, conn)
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    return {
        
        job_id: str(job_id),
        "auto_assign": decision.auto_assign,
        "reason": decision.reason,
        "technician_id": str(decision.technician_id) if decision.technician_id else None,
        "top_3": [str(c.technician_id) for c in decision.top_3],
    }
    
from typing import Literal

class JobIn(BaseModel):
    title: str
    customer_id: UUID
    site_id: UUID
    skill_id: UUID
    sla_due_at: datetime
    job_type: Literal["repair", "new_activation"] = "repair"


@app.post("/jobs", status_code=201)
def create_job_route(
    job: JobIn,
    conn: psycopg.Connection = Depends(get_db),
):
    store = PostgresAssignStore(conn, actor="dispatcher")
    try:
        job_id = store.create_job(
            title=job.title,
            customer_id=job.customer_id,
            site_id=job.site_id,
            skill_id=job.skill_id,
            sla_due_at=job.sla_due_at,
            job_type=job.job_type,
        )
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(
            status_code=404,
            detail="customer, site, or skill not visible for this tenant",
        )
    return {"job_id": str(job_id)}


@app.get("/jobs/{job_id}")
def getjob(job_id:UUID, conn: psycopg.Connection= Depends(get_db)):
    with conn.cursor() as csr:
        csr.execute(
            """
            SELECT j.id, j.title, j.status, j.job_type,
                   j.customer_id, j.site_id, j.skill_id,
                   j.assigned_tech_id, j.sla_due_at,
                   c.name, c.phone, c.email,
                   s.address, s.lat, s.lon, s.ready,
                   sk.name,
                   o.payload->>'reason',
                   o.payload->'top_3',
                   t.name,
                   a.event_type,
                   j.started_at, j.completed_at,
                   a.occurred_at
            FROM jobs j
            LEFT JOIN customers c ON c.id = j.customer_id
            LEFT JOIN sites s ON s.id = j.site_id
            LEFT JOIN skills sk ON sk.id = j.skill_id
            LEFT JOIN technicians t ON t.id = j.assigned_tech_id
            LEFT JOIN LATERAL (
                SELECT payload
                FROM outbox
                WHERE aggregate_id = j.id
                  AND event_type = 'exception_opened'
                ORDER BY occurred_at DESC
                LIMIT 1
            ) o ON true
            LEFT JOIN LATERAL (
                SELECT event_type, occurred_at
                FROM outbox
                WHERE aggregate_id = j.id
                  AND event_type IN ('auto_assigned', 'assigned', 'replanned')
                ORDER BY occurred_at DESC
                LIMIT 1
            ) a ON true
            WHERE j.id = %s
            """,
            (job_id,),
        )
        row = csr.fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="job is not visible for this tenant or not found")

    return {
            "id": str(row[0]),
            "title": row[1],
            "status": row[2],
            "job_type": row[3],
            "customer_id": str(row[4]) if row[4] else None,
            "site_id": str(row[5]) if row[5] else None,
            "skill_id": str(row[6]) if row[6] else None,
            "assigned_tech_id": str(row[7]) if row[7] else None,
            "sla_due_at": row[8].isoformat() if row[8] else None,
            "customer_name": row[9],
            "customer_phone": row[10],
            "customer_email": row[11],
            "site_address": row[12],
            "site_lat": row[13],
            "site_lon": row[14],
            "site_ready": row[15],
            "skill_name": row[16],
            "reason": row[17],
            "top_3": [str(tech_id) for tech_id in (row[18] or [])],
            "assigned_tech_name": row[19],
            "assigned_by": _assigned_by(row[7], row[20]),
            "started_at": row[21].isoformat() if row[21] else None,
            "completed_at": row[22].isoformat() if row[22] else None,
            "assigned_at": row[23].isoformat() if row[7] and row[23] else None,
            }


def _assigned_by(tech_id, event_type):
    if tech_id is None:
        return None
    if event_type in ("auto_assigned", "replanned"):
        return "engine"
    if event_type == "assigned":
        return "dispatcher"
    return None



@app.get("/jobs")
def list_jobs(
    status: str | None = None,
    technician_id: UUID | None = None,
    customer_id: UUID | None = None,
    conn: psycopg.Connection= Depends(get_db),
):
    sql = """
        SELECT j.id, j.title, j.status,
               c.name, s.address,
               j.assigned_tech_id, t.name,
               a.event_type,
               j.started_at, j.completed_at,
               a.occurred_at,
               j.sla_due_at
        FROM jobs j
        LEFT JOIN customers c ON c.id = j.customer_id
        LEFT JOIN sites s ON s.id = j.site_id
        LEFT JOIN technicians t ON t.id = j.assigned_tech_id
        LEFT JOIN LATERAL (
            SELECT event_type, occurred_at
            FROM outbox
            WHERE aggregate_id = j.id
              AND event_type IN ('auto_assigned', 'assigned', 'replanned')
            ORDER BY occurred_at DESC
            LIMIT 1
        ) a ON true
    """
    clauses: list[str] = []
    params: list[object] = []
    if status is not None:
        clauses.append("j.status = %s")
        params.append(status)
    if technician_id is not None:
        clauses.append("j.assigned_tech_id = %s")
        params.append(technician_id)
    if customer_id is not None:
        clauses.append("j.customer_id = %s")
        params.append(customer_id)
    if clauses:
        sql += " WHERE " + " AND ".join(clauses)
    sql += " ORDER BY j.sla_due_at NULLS LAST, j.id"
    with conn.cursor() as csr:
        csr.execute(sql, params)
        rows = csr.fetchall()
    return [
        {
            "id": str(row[0]),
            "title": row[1],
            "status": row[2],
            "customer_name": row[3],
            "site_address": row[4],
            "assigned_tech_id": str(row[5]) if row[5] else None,
            "assigned_tech_name": row[6],
            "assigned_by": _assigned_by(row[5], row[7]),
            "started_at": row[8].isoformat() if row[8] else None,
            "completed_at": row[9].isoformat() if row[9] else None,
            "assigned_at": row[10].isoformat() if row[5] and row[10] else None,
            "sla_due_at": row[11].isoformat() if row[11] else None,
        }
        for row in rows
    ]


# insert cusmtomer by dispatcher

class CustomerIn(BaseModel):
    name: str
    phone: str | None=None
    email: str | None=None

@app.post("/customers", status_code=201)
def create_customers(
    body: CustomerIn,
    conn: psycopg.Connection = Depends(get_db),):

    customer_id=uuid4()
    with conn.cursor() as csr:
        csr.execute(
            """
            INSERT INTO customers (id,tenant_id, name, phone, email)
            VALUES
            (%s, current_setting('app.tenant_id', true)::uuid, %s, %s, %s)
            """,
            (customer_id, body.name, body.phone, body.email),
        )
        
        return {"customer_id": str(customer_id)}



@app.get("/customers")
def list_customers(conn: psycopg.Connection = Depends(get_db)):
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id, name, phone, email
            FROM customers
            ORDER BY name, id
            """
        )
        rows = cur.fetchall()
    return [
        {
            "id": str(r[0]),
            "name": r[1],
            "phone": r[2],
            "email": r[3],
        }
        for r in rows
    ]

class SiteIn(BaseModel):
    customer_id: UUID
    address: str
    ready: bool = True


@app.post("/sites", status_code=201)
def create_site(
    body: SiteIn,
    conn: psycopg.Connection = Depends(get_db),
):
    site_id = uuid4()
    lat, lon = geocode(body.address)
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO sites
                    (id, tenant_id, customer_id, address, lat, lon, ready)
                VALUES
                    (%s, current_setting('app.tenant_id', true)::uuid,
                     %s, %s, %s, %s, %s)
                """,
                (site_id, body.customer_id, body.address,
                 lat, lon, body.ready),
            )
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(
            status_code=404,
            detail="customer not visible for this tenant",
        )
    return {"site_id": str(site_id)}


@app.get("/sites")
def list_sites(
    customer_id: UUID | None = None,
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.cursor() as cur:
        if customer_id is None:
            cur.execute(
                """
                SELECT id, customer_id, address, lat, lon, ready
                FROM sites
                ORDER BY address, id
                """
            )
        else:
            cur.execute(
                """
                SELECT id, customer_id, address, lat, lon, ready
                FROM sites
                WHERE customer_id = %s
                ORDER BY address, id
                """,
                (customer_id,),
            )
        rows = cur.fetchall()
    return [
        {
            "id": str(r[0]),
            "customer_id": str(r[1]),
            "address": r[2],
            "lat": r[3],
            "lon": r[4],
            "ready": r[5],
        }
        for r in rows
    ]

## populate the technician table

class TechIn(BaseModel):
    name: str
    email: str
    phone: str
    truck_id: UUID | None = None


class LocationIn(BaseModel):
    lat: float
    lon: float


@app.post("/techs", status_code=201)
def create_tech(
    body: TechIn,
    conn: psycopg.Connection = Depends(get_db),
):
    tech_id = uuid4()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO technicians
                    (id, tenant_id, name, email, phone, truck_id)
                VALUES
                    (%s, current_setting('app.tenant_id', true)::uuid,
                     %s, %s, %s, %s)
                """,
                (tech_id, body.name, body.email, body.phone, body.truck_id),
            )
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(
            status_code=404,
            detail="truck id is not visible for this tenant",
        )
    return {"tech_id": str(tech_id)}


@app.get("/techs")
def list_techs(conn: psycopg.Connection = Depends(get_db)):
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id, name, email, phone, active,
                   current_lat, current_lon, truck_id
            FROM technicians
            ORDER BY name, id
            """
        )
        rows = cur.fetchall()
    return [
        {
            "id": str(r[0]),
            "name": r[1],
            "email": r[2],
            "phone": r[3],
            "active": r[4],
            "lat": r[5],
            "lon": r[6],
            "truck_id": str(r[7]) if r[7] else None,
        }
        for r in rows
    ]


class TechVanIn(BaseModel):
    truck_id: UUID | None = None


@app.post("/techs/{tech_id}/van")
def assign_tech_van(
    tech_id: UUID,
    body: TechVanIn,
    conn: psycopg.Connection = Depends(get_db),
):
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM technicians WHERE id = %s", (tech_id,))
            if cur.fetchone() is None:
                raise HTTPException(status_code=404, detail="tech not visible for this tenant")
            if body.truck_id is not None:
                cur.execute("SELECT id FROM trucks WHERE id = %s", (body.truck_id,))
                if cur.fetchone() is None:
                    raise HTTPException(status_code=404, detail="van not visible for this tenant")
                cur.execute(
                    """
                    UPDATE technicians
                    SET truck_id = NULL
                    WHERE truck_id = %s AND id <> %s
                    """,
                    (body.truck_id, tech_id),
                )
            cur.execute(
                "UPDATE technicians SET truck_id = %s WHERE id = %s",
                (body.truck_id, tech_id),
            )
    except HTTPException:
        raise
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(status_code=404, detail="van not visible for this tenant")
    return {"tech_id": str(tech_id), "truck_id": str(body.truck_id) if body.truck_id else None}


@app.post("/techs/{tech_id}/location")
def update_tech_location(
    tech_id: UUID,
    body: LocationIn,
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE technicians
            SET current_lat = %s, current_lon = %s
            WHERE id = %s
            """,
            (body.lat, body.lon, tech_id),
        )
        if cur.rowcount != 1:
            raise HTTPException(
                status_code=404,
                detail="tech not visible for this tenant",
            )
    return {"tech_id": str(tech_id), "lat": body.lat, "lon": body.lon}


class SkillIn(BaseModel):
    name: str

class TechSkillIn(BaseModel):
    skill_id: UUID

class ShiftIn(BaseModel):
    technician_id: UUID
    starts_at: datetime
    ends_at: datetime
    planned_hours: float | None = None


class ShiftFixIn(BaseModel):
    starts_at: datetime
    ends_at: datetime
# herewe are creating a skill id name is coming from the body indirectly coming  from the user input 
@app.post("/skills", status_code=201)
def create_skill(body: SkillIn, conn:psycopg.Connection= Depends(get_db)):
    skill_id=uuid4()

    try:
        with conn.cursor() as csr:
            csr.execute(
               """
               INSERT INTO skills (id, tenant_id, name)
               VALUES (%s, current_setting('app.tenant_id', true):: uuid, %s)
               """,
               (skill_id, body.name)
            )
    except psycopg.errors.UniqueViolation:
        raise HTTPException(status_code=409, detail="skill already exists for this tenant with this name with uud")
    
    return {"skill_id": str(skill_id)}


@app.get("/skills")
def list_skilld(conn: psycopg.Connection = Depends(get_db)):
    with conn.cursor() as csr:
        csr.execute(
            """
            SELECT id, name
            FROM skills
            ORDER BY name, id
            """
        )
        rows= csr.fetchall()
    return [{"id": str(row[0]), "name": row[1]} for row in rows]

@app.post("/techs/{tech_id}/skills",status_code=201)
def add_skill(
    tech_id: UUID, body: TechSkillIn, conn: psycopg.Connection= Depends(get_db),
):
    try:
        with conn.cursor() as csr:
            csr.execute(
                """
                INSERT INTO technician_skills (tenant_id, technician_id, skill_id)
                VALUES (current_setting('app.tenant_id', true):: uuid, %s, %s)
                """,
                (tech_id, body.skill_id),
            )
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(status_code=404, detail="tech or skill not visible for this tenant")
    except psycopg.errors.UniqueViolation:
        raise HTTPException(status_code=409, detail="skill already added to this technician")
    return {"tech_id": str(tech_id), "skill_id": str(body.skill_id)}

@app.get("/techs/{tech_id}/skills")
def list_tech_skills(tech_id: UUID, conn: psycopg.Connection= Depends(get_db)):
    with conn.cursor() as csr:
        csr.execute(
            """
            SELECT skill_id
            FROM technician_skills
            WHERE technician_id = %s
            ORDER BY skill_id 

            """,
            (tech_id,),
        )
        rows= csr.fetchall()
    return [{"skill_id": str(row[0])} for row in rows]


@app.post("/shifts", status_code=201)
def create_shift(body: ShiftIn, conn: psycopg.Connection = Depends(get_db)):
    if body.ends_at <= body.starts_at:
        raise HTTPException(status_code=422, detail="ends_at must be after starts_at")
    planned_hours = body.planned_hours
    if planned_hours is None:
        planned_hours = round((body.ends_at - body.starts_at).total_seconds() / 3600.0, 2)
    shift_id = uuid4()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO shifts (id, tenant_id, technician_id, starts_at, ends_at, planned_hours)
                VALUES (%s, current_setting('app.tenant_id', true)::uuid, %s, %s, %s, %s)
                """,
                (shift_id, body.technician_id, body.starts_at, body.ends_at, planned_hours),
            )
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(status_code=404, detail="tech not visible for this tenant")
    return {"shift_id": str(shift_id)}


def _worked_hours(starts_at, ends_at):
    now = datetime.now(timezone.utc)
    until = ends_at if ends_at <= now else now
    seconds = (until - starts_at).total_seconds()
    return round(max(seconds, 0) / 3600.0, 2)


@app.get("/shifts")
def list_shifts(
    technician_id: UUID | None = None,
    conn: psycopg.Connection = Depends(get_db),
):
    with conn.cursor() as cur:
        # if skill id is selceted or given from the user input then we will filter the shifts by the skill id
        if technician_id is None:
            cur.execute(
                """
                SELECT id, technician_id, starts_at, ends_at, planned_hours
                FROM shifts
                ORDER BY starts_at, id
                """
            )
        else:
            cur.execute(
                """
                SELECT id, technician_id, starts_at, ends_at, planned_hours
                FROM shifts
                WHERE technician_id = %s
                ORDER BY starts_at, id
                """,
                (technician_id,),
            )
        rows = cur.fetchall()
    return [
        {
            "id": str(r[0]),
            "technician_id": str(r[1]),
            "starts_at": r[2].isoformat(),
            "ends_at": r[3].isoformat(),
            "planned_hours": float(r[4]) if r[4] is not None else None,
            "worked_hours": _worked_hours(r[2], r[3]),
        }
        for r in rows
    ]


@app.patch("/shifts/{shift_id}")
def fix_shift(
    shift_id: UUID,
    body: ShiftFixIn,
    conn: psycopg.Connection = Depends(get_db),
):
    if body.ends_at <= body.starts_at:
        raise HTTPException(status_code=422, detail="ends_at must be after starts_at")
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE shifts
            SET starts_at = %s, ends_at = %s
            WHERE id = %s
            """,
            (body.starts_at, body.ends_at, shift_id),
        )
        if cur.rowcount != 1:
            raise HTTPException(status_code=404, detail="shift not visible for this tenant")
    return {"shift_id": str(shift_id), "fixed": True}


@app.post("/shifts/{shift_id}/end")
def end_shift(shift_id: UUID, conn: psycopg.Connection = Depends(get_db)):
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE shifts
            SET ends_at = now()
            WHERE id = %s
              AND starts_at <= now()
              AND ends_at > now()
            """,
            (shift_id,),
        )
        if cur.rowcount != 1:
            raise HTTPException(status_code=404, detail="active shift not visible for this tenant")
    return {"shift_id": str(shift_id), "ended": True}


# for TruckIn and PartIn classes and routes______-----______--->

class TruckIn(BaseModel):
    label: str


class PartIn(BaseModel):
    name: str


@app.post("/trucks", status_code=201)
def create_truck(body: TruckIn, conn: psycopg.Connection = Depends(get_db)):
    truck_id = uuid4()
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO trucks (id, tenant_id, label)
            VALUES (%s, current_setting('app.tenant_id', true)::uuid, %s)
            """,
            (truck_id, body.label),
        )
    return {"truck_id": str(truck_id)}


@app.get("/trucks")
def list_trucks(conn: psycopg.Connection = Depends(get_db)):
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT t.id, t.label,
                   (SELECT tech.id FROM technicians tech
                    WHERE tech.truck_id = t.id
                    ORDER BY tech.name, tech.id
                    LIMIT 1),
                   (SELECT string_agg(tech.name, ', ' ORDER BY tech.name)
                    FROM technicians tech
                    WHERE tech.truck_id = t.id),
                   COALESCE((SELECT SUM(vs.qty) FROM van_stock vs
                             WHERE vs.truck_id = t.id), 0)
            FROM trucks t
            ORDER BY t.label, t.id
            """
        )
        rows = cur.fetchall()
    return [
        {
            "id": str(r[0]),
            "label": r[1],
            "tech_id": str(r[2]) if r[2] else None,
            "tech_name": r[3],
            "part_qty": int(r[4]),
        }
        for r in rows
    ]


@app.post("/parts", status_code=201)
def create_part(body: PartIn, conn: psycopg.Connection = Depends(get_db)):
    part_id = uuid4()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO parts (id, tenant_id, name)
                VALUES (%s, current_setting('app.tenant_id', true)::uuid, %s)
                """,
                (part_id, body.name),
            )
    except psycopg.errors.UniqueViolation:
        raise HTTPException(status_code=409, detail="part already exists for this tenant")
    return {"part_id": str(part_id)}


@app.get("/parts")
def list_parts(conn: psycopg.Connection = Depends(get_db)):
    with conn.cursor() as cur:
        cur.execute("SELECT id, name FROM parts ORDER BY name, id")
        rows = cur.fetchall()
    return [{"id": str(r[0]), "name": r[1]} for r in rows]


@app.get("/trucks/{truck_id}/stock")
def list_truck_stock(truck_id: UUID, conn: psycopg.Connection = Depends(get_db)):
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT part_id, qty
            FROM van_stock
            WHERE truck_id = %s
            ORDER BY part_id
            """,
            (truck_id,),
        )
        rows = cur.fetchall()
    return [{"part_id": str(r[0]), "qty": r[1]} for r in rows]