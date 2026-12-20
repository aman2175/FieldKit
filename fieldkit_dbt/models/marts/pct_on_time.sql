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

select tenant_id,
         count(*) filter (where completed) as jobs_completed,
         count(*) filter (where on_time) as on_time,
         100.0 * count(*) filter (where on_time) / nullif(count(*) filter(where completed), 0) as pct_on_time
         from {{ref('fct_job_outcomes')}}
         group by tenant_id /* just made groups acc to number of tenants not the sorting do not confuse here*/
         