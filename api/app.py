from fastapi import FastAPI, Depends, HTTPException
from uuid import UUID, uuid4
from datetime import datetime, timezone
import psycopg

from api.deps import get_db
from dispatch_engine.scoring import score_job
from services.fetch_data import load_inputs
from services.assign_job import assign_job
from services.postgres_assign_store import PostgresAssignStore



app=FastAPI(title="Fieldkit")

@app.post("/jobs/{job_id}/assign")
def assign_route(
    job_id:UUID,
    conn=psycopg.Connection=Depends(get_db)):

    now=datetime.now(timezone.utc)
    



