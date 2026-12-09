from datetime import datetime
from uuid import UUID

import psycopg

from dispatch_engine.decide import DecideFacts
from dispatch_engine.scoring import Job, TechnicianCandidate


def load_inputs(
    conn: psycopg.Connection,
    job_id: UUID,
    now: datetime,
) -> tuple[Job, list[TechnicianCandidate], DecideFacts]:
    """Read one job and the techs this tenant can see. RLS already filtered the rows."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT j.id, j.tenant_id, j.skill_id, j.sla_due_at,
                   j.required_part_id, j.customer_id,
                   j.is_vip, j.is_emergency, j.is_suspected_duplicate,
                   s.lat, s.lon, s.ready
            FROM jobs j
            LEFT JOIN sites s ON s.id = j.site_id
            WHERE j.id = %s
            """,
            (job_id,),
        )
        row = cur.fetchone()
        if row is None:
            raise LookupError(f"job {job_id} not visible for this tenant")

        (
            jid, tenant_id, skill_id, sla_due_at, required_part_id, customer_id,
            is_vip, is_emergency, is_duplicate, lat, lon, ready,
        ) = row
        if skill_id is None or sla_due_at is None or lat is None or lon is None:
            raise LookupError(f"job {job_id} is missing skill, sla, or site coordinates")

        job = Job(
            id=jid,
            tenant_id=tenant_id,
            required_skill_id=skill_id,
            site_lat=lat,
            site_lon=lon,
            sla_due_at=sla_due_at,
            required_part_id=required_part_id,
        )
        facts = DecideFacts(
            customer_known=customer_id is not None,
            site_ready=bool(ready),
            is_vip=is_vip,
            is_emergency=is_emergency,
            is_suspected_duplicate=is_duplicate,
            job_requires_part=required_part_id is not None,
        )

        cur.execute(
            """
            SELECT t.id, t.tenant_id, t.current_lat, t.current_lon,
                   sh.starts_at, sh.ends_at,
                   COALESCE(sk.skill_ids, '{}'),
                   COALESCE(oc.open_job_count, 0),
                   COALESCE(vs.parts, '{}')
            FROM technicians t
            LEFT JOIN LATERAL (
                SELECT starts_at, ends_at
                FROM shifts
                WHERE technician_id = t.id
                ORDER BY (starts_at <= %(now)s AND %(now)s <= ends_at) DESC,
                         starts_at DESC
                LIMIT 1
            ) sh ON true
            LEFT JOIN LATERAL (
                SELECT array_agg(skill_id) AS skill_ids
                FROM technician_skills
                WHERE technician_id = t.id
            ) sk ON true
            LEFT JOIN LATERAL (
                SELECT count(*)::int AS open_job_count
                FROM jobs
                WHERE assigned_tech_id = t.id
                  AND status IN ('assigned', 'started')
            ) oc ON true
            LEFT JOIN LATERAL (
                SELECT array_agg(part_id) AS parts
                FROM van_stock
                WHERE truck_id = t.truck_id AND qty > 0
            ) vs ON true
            WHERE t.active
            """,
            {"now": now},
        )
        candidates: list[TechnicianCandidate] = []
        for tid, ttenant, clat, clon, shift_start, shift_end, skills, open_count, parts in cur:
            if clat is None or clon is None or shift_start is None or shift_end is None:
                continue
            candidates.append(
                TechnicianCandidate(
                    id=tid,
                    tenant_id=ttenant,
                    skill_ids=frozenset(skills),
                    shift_start=shift_start,
                    shift_end=shift_end,
                    current_lat=clat,
                    current_lon=clon,
                    open_job_count=open_count,
                    parts_on_van=frozenset(parts),
                )
            )

    return job, candidates, facts