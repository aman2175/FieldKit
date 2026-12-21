from workers.sla_checker import check_sla
import psycopg
import time

ADMIN_DSN = "postgresql://fieldkit:fieldkit@localhost:5434/fieldkit"

def run_sla_check():
    conn=psycopg.connect(ADMIN_DSN)
    try:
        while True:
            try:
                n=check_sla(conn)
            except Exception as e:
                print(f"Error: {e}")
            time.sleep(20)
    except KeyboardInterrupt:
        print("Shutting down...")
    print(f"Checked {n} jobs")

run_sla_check()