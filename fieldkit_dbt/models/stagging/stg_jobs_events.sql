select 
    id, 
    tenant_id,
    aggregate_id as job_id,
    event_type,
    payload ->> 'reason' as reason,
    payload ->> 'technician_id' as technician_id,
    occurred_at
    from {{source('fieldkit_app', 'raw_job_events')}}