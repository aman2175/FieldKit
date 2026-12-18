{{ config(materialized='table') }}
select
    job_id,
    tenant_id,
    bool_or(event_type='auto_assigned') as auto_assigned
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
