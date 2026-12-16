import json
from copy import deepcopy

import pytest

from compiler import build
from compiler.authoring import OPERATIONS


def family(course="cse351"):
    return json.loads(
        (build.ROOT / "courses" / course / "family.json").read_text(encoding="utf8")
    )


@pytest.mark.parametrize(
    "key,value",
    [
        ("origin", "copied"),
        ("engine", "graph"),
        ("license", "unknown"),
        ("source_text", "private"),
        ("operations", ["layout", "layout"]),
    ],
)
def test_source_boundary(key, value):
    with pytest.raises(ValueError):
        build.check_family(family() | {key: value})


@pytest.mark.parametrize(
    "key,value",
    [
        ("access", "download"),
        ("purpose", "holdout"),
        ("url", "file:///tmp/exam"),
        ("url", "https://washington.edu.example.com/a"),
    ],
)
def test_source_metadata(key, value):
    data = family()
    data["sources"][0][key] = value
    with pytest.raises(ValueError):
        build.check_family(data)


def test_deduplication():
    data = family()
    copy = deepcopy(data["sources"][0])
    copy.update(id="new", url=copy["url"] + "#page=2")
    data["sources"].append(copy)
    with pytest.raises(ValueError, match="Duplicate"):
        build.check_family(data)


@pytest.mark.parametrize("course", build.ENGINES)
def test_replay_and_isolation(course):
    spec = build.check_family(family(course))
    if course in OPERATIONS:
        assert spec.operations == list(OPERATIONS[course])
    first = build.bank(spec)
    assert build.canonical(first) == build.canonical(build.bank(spec))
    item = first[0]
    assert all(p["id"] for p in item["parts"])
    assert item["verification"]["status"] == (
        "self-assessed" if course == "hstaa432" else "verified"
    )
    item["parts"][0]["dependencies"] = ["no-part"]
    with pytest.raises(ValueError):
        build.verify(spec, item)


def test_release_requires_human_review(monkeypatch, tmp_path):
    monkeypatch.setattr(build, "OUT", tmp_path)
    monkeypatch.setattr("sys.argv", ["build", "--release"])
    monkeypatch.setattr(build.memory, "verify_compiler", lambda _: None)
    with pytest.raises(ValueError, match="human review"):
        build.main()
    assert not list(tmp_path.iterdir())
