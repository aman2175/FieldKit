import psycopg
from uuid import UUID

from fastapi import Header
from collections.abc import Iterator

APP_DSN = "postgresql://app_user:app_user@localhost:5434/fieldkit"

def get_db(x_tenant_id: UUID = Header()) ->Iterator[psycopg.Connection]:
    with psycopg.connect(APP_DSN) as conn:
        with conn.cursor() as csr:
            csr.execute("SELECT set_config(('app.tenant_id), %s, true )"
            (str(x_tenant_id),))

            yield conn
            