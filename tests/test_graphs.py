"""Regression, rejection and reproducibility checks for the graph families."""

import json
from fractions import Fraction

import pytest

from compiler import graphs

FIXTURE = [[0, 2], [2, 2], [4, -2], [6, -2]]


def test_fundamental_theorem_fixture():
    assert graphs._area(FIXTURE, 0, 3) == 5
    assert graphs._area(FIXTURE, 0, 6) == 0
    assert graphs._area(FIXTURE, 3, 0) == -5
    assert graphs._argmax(FIXTURE) == 3
    assert graphs._slope_value(FIXTURE, 3) == (-2, 0)
    world = {
        "graphs": [{"points": FIXTURE}],
        "params": {"t": 3, "start": 0, "end": 3, "lower": 0, "upper": 6, "scale": 1},
    }
    for audit in (False, True):
        assert [p["answer"] for p in graphs._math_parts(world, audit)] == [
            "5",
            "0",
            "3",
            "-2",
        ]


def test_velocity_fixture():
    world = {
        "graphs": [{"points": FIXTURE} for _ in range(3)],
        "params": {"order": "xva", "t": 3, "v0": 3, "x0": -2, "offset": 2, "slot": 3},
    }
    for audit in (False, True):
        first, second = graphs._phys_parts(world, audit)
        assert [c["answer"] for c in first["constructed"]] == ["-2", "0", "8"]
        assert first["answer"] == first["options"][3] == "$(-2, 0, 8)$"
        assert second["answer"] == "-1"


@pytest.mark.parametrize("course", ["math125", "phys121"])
def test_ten_thousand_variants(course):
    fingerprints, slots = set(), set()
    for seed in range(10_000):
        item = graphs.generate(course, seed)
        assert graphs.verify(item), (course, seed)
        fingerprints.add(item["structuralFingerprint"])
        for part in item["parts"]:
            assert part["hint"] and part["explanation"]
            if part["kind"] == "choice":
                assert len(set(part["options"])) == len(part["options"]) == 5
                slots.add(part["options"].index(part["answer"]))
                assert len(part["constructed"]) == 3
            elif part["answer"] == "DNE":
                assert part["id"] == "D" and "corner" in item["world"]["params"]
            else:
                assert str(Fraction(part["answer"])) == part["answer"]
    assert len(fingerprints) >= 6
    if course == "phys121":
        assert slots == set(range(5))


@pytest.mark.parametrize("course", ["math125", "phys121"])
def test_replay_and_corruption(course):
    item = graphs.generate(course, 89)
    assert json.loads(json.dumps(item)) == graphs.generate(course, 89)
    for part in item["parts"]:
        key = part["answer"]
        part["answer"] = "12345"
        assert not graphs.verify(item)
        part["answer"] = key
    item["world"]["params"]["t"] = item["world"]["graphs"][0]["points"][1][0]
    assert not graphs.verify(item)


def test_ambiguous_peak():
    with pytest.raises(ValueError):
        graphs._argmax([[x, -y] for x, y in FIXTURE])


def test_wrong_physics_axes_and_duplicate_options():
    item = graphs.generate("phys121", 12)
    item["world"]["graphs"][0]["yLabel"] = "unknown"
    assert not graphs.verify(item)
    item = graphs.generate("phys121", 13)
    options = item["parts"][0]["options"]
    options[0] = options[1]
    assert not graphs.verify(item)


@pytest.mark.parametrize("course", ["math125", "phys121"])
def test_altered_initial_condition_rejected(course):
    item = graphs.generate(course, 0)
    item["world"]["intro"] = "Use different initial conditions."
    assert not graphs.verify(item)


def test_wrong_constructed_answer_rejected():
    item = graphs.generate("phys121", 42)
    item["parts"][0]["constructed"][0]["answer"] = "999"
    assert not graphs.verify(item)


def test_reject_nonintegral_crossing():
    with pytest.raises(ValueError):
        graphs._audit_values([[0, 1], [2, -2]], 1)


def test_bad_course():
    with pytest.raises(ValueError):
        graphs.generate("unknown", 1)
