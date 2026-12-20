{{ config(materialized='table') }}
select
    job_id,
    tenant_id,
    bool_or(event_type='auto_assigned') as auto_assigned,
    bool_or(event_type='completed') as completed,
    bool_or(event_type='sla_breached') as sla_breached,
    bool_or(event_type='completed') and not bool_or(event_type='sla_breached') as on_time
    from {{ref('stg_jobs_events')}}
    group by job_id, tenant_id
/*
job_id	tenant_id	auto
job 1
acme
yes
job 1
acme
no
job 1
acme
no
With group by job_id, tenant_id:

job_id	tenant_id	auto_assigned
job 1
acme
true this will form group of only that 
*/
