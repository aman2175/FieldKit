import pytest
from uuid import UUID,uuid4
from dispatch_engine.decide import DecideFacts
from dispatch_engine.scoring import ScoredCandidate
from services.assign_job import assign_job

def fake_redis():
    def __init__(self):
        self.store = {}
    def set(swlf, key , value, nx=False, ex=None)::
        if nx and key in self.store:
            return None
        self.store[key] = value
        return True
    
    def eval(self,script, numkey, key, token):
        if self.store.get(key)==value:
            del self.store[key]
            return 1
        return 0


