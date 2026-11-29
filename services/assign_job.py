from dataclasses import dataclass
from uuid import UUID
from typing import Protocol

from assign_lock import try_acquire, release
from dispatch_engine.decide import Decision, DecideFacts, decide
from dispatch_engine.scoring import ScoredCandidate


class AssignStore(Protocol):
    def apply(self, job_id: UUID, decision: Decision) -> None:
        pass


@dataclass(frozen=True)
class AssignResult:
    job_id: UUID
    locked: bool
    decision: Decision | None = None


def assign_job(
    job_id: UUID,
    scored: list[ScoredCandidate],
    facts: DecideFacts,
    redis,
    store: AssignStore,
    token: str,
) -> AssignResult:
    if not try_acquire(redis, str(job_id), token):
        return AssignResult(job_id=job_id, locked=False)
    try:
        decision = decide(scored, facts)
        store.apply(job_id, decision)
        return AssignResult(job_id=job_id, locked=True, decision=decision)
    finally:
        release(redis, str(job_id), token)