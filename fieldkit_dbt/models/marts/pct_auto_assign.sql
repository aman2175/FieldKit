{{ config(
    materialized='table',
    post_hook=[
      "grant usage on schema warehouse to app_user",
      "grant select on {{ this }} to app_user",
      "alter table {{ this }} enable row level security",
      "alter table {{ this }} force row level security",
      "drop policy if exists pct_tenant_isolation on {{ this }}",
      "create policy pct_tenant_isolation on {{ this }} using (tenant_id = current_setting('app.tenant_id', true)::uuid)"
    ]
) }}

select
    tenant_id,
    count(*) as jobs,
    count(*) filter (where auto_assigned) as auto_assigned_jobs,
    100.0 * count(*) filter (where auto_assigned)
          / nullif(count(*), 0) as pct_auto_assigned
from {{ ref('fct_job_outcomes') }}
group by tenant_id
