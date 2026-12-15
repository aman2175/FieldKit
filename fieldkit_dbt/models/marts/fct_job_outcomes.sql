{{ config(materialized='table') }}
select
    job_id,
    tenant_id,
    bool_or(event_type='auto_assigned') as auto_assigned
    from {{ref('stg_jobs_events')}}
    group by job_id, tenant_id
