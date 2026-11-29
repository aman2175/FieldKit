import pytest
from uuid import UUID,uuid4
from dispatch_engine.decide import DecideFacts
from dispatch_engine.scoring import ScoredCandidate
from services.assign_job import assign_job

class FakeRedis():
    def __init__(self):
        self.store = {}
    def set(self, key , value, nx=False, ex=None):
        if nx and key in self.store:
            return None
        self.store[key] = value
        return True
    
    def eval(self,script, numkey, key, token):
        if self.store.get(key)==token:
            del self.store[key]
            return 1
        return 0

class FakeStore:
    def __init__(self):
        self.calls=[]

    def apply(self, job_id, decision):
        self.calls.append((job_id, decision))

class ExplodingStore:
    def apply(self,job_id, decision):
        raise RuntimeError("DB DOWN")



def facts():
    return DecideFacts(
        customer_known=True, site_ready=True, is_vip=False,
        is_emergency=False, is_suspected_duplicate=False, job_requires_part=True,
    )
def winner():
    return ScoredCandidate(
        technician_id=uuid4(),
        score=90,
        reasons={"skill": 40, "shift": 20, "part": 20, "distance": 0, "load": 0, "sla": 0},
    )
def runner_up():
    return ScoredCandidate(
        technician_id=uuid4(),
        score=50,
        reasons={"skill": 40, "shift": 20, "part": 0, "distance": 0, "load": 0, "sla": 0},
    )

def test_lock_busy_does_not_write():
    job_id = uuid4()
    redis = FakeRedis()
    store = FakeStore()
    redis.store[f"job:{job_id}:assign"] = "someone-else"
    result = assign_job(job_id, [winner(), runner_up()], facts(), redis, store, "my-token")
    assert result.locked is False
    assert result.decision is None
    assert store.calls == []
    assert redis.store[f"job:{job_id}:assign"] == "someone-else"

def test_happy_path_writes_and_releases():
    job_id = uuid4()
    redis = FakeRedis()
    store = FakeStore()
    result = assign_job(job_id, [winner(), runner_up()], facts(), redis, store, "my-token")
    assert result.locked is True
    assert result.decision.auto_assign is True
    assert len(store.calls) == 1
    assert store.calls[0][0] == job_id
    assert f"job:{job_id}:assign" not in redis.store

def test_apply_raises_still_releases():
    job_id = uuid4()
    redis = FakeRedis()
    store = ExplodingStore()
    with pytest.raises(RuntimeError):
        assign_job(job_id, [winner(), runner_up()], facts(), redis, store, "my-token")
    assert f"job:{job_id}:assign" not in redis.store