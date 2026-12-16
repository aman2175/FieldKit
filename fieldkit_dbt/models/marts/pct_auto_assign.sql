{{ config(materialized='table') }}

select
    tenant_id,
    count(*) as jobs,
    count(*) filter (where auto_assigned) as auto_assigned_jobs,
    100.0 * count(*) filter (where auto_assigned)
          / nullif(count(*), 0) as pct_auto_assigned
from {{ ref('fct_job_outcomes') }}
group by tenant_id
