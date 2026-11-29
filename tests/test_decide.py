from uuid import uuid4

from dispatch_engine.decide import decide, DecideFacts
from dispatch_engine.scoring import ScoredCandidate


def scored(score: int, shift: int =20, part: int =20)-> ScoredCandidate:
    return ScoredCandidate(
        technician_id=uuid4(),
        score=score,
        reasons={"skill": 40, "shift": shift,"part":part, "distance":0 , "load":0, "sla":0})
        
    result=decide([winner], facts(is_vip=True))
    assert result.auto_assign is False
    assert result.reason == "vip_requires_human_review"
    assert result.top_3 == (winner,)


def test_no_candidates():
    result = decide([], facts())
    assert result.auto_assign is False
    assert result.reason == "No candidates scored"
def test_low_score_gap():
    result = decide([scored(80), scored(70)], facts())
    assert result.auto_assign is False
    assert result.reason == "score_gap_too_small"
def test_part_missing():
    result = decide([scored(90, part=0)], facts())
    assert result.reason == "part_missing"