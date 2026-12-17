from datetime import datetime
from airflow.sdk import dag, task

import sys
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]# get the folder fieldkit path as airflow will start from it own folder
sys.path.insert(0, str(ROOT))# addind fieldkit path to the system path: it searches first uponn import


@dag(schedule=None, start_date=datetime(2026, 1 ,1 ), catchup=False)
def fieldkit_warehouse():

    @task
    def load_from_redpanda():
        from workers.load_raw_events import load_batch
        return load_batch()
    @task
    def build_warehouse():
        subprocess.run(  # run the dbt build command in terminal different from python
            ["dbt", "build"],
            cwd=ROOT/"fieldkit_dbt",
            check=True,# raise an error if the command fails
        )
    load_from_redpanda() >> build_warehouse()

fieldkit_warehouse()# call the dag function to run the dag just a call



