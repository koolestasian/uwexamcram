import json
import sys

import pytest
from pydantic import ValidationError

from evaluation.pilot import Score, Study, adjusted, allocate, main, report


@pytest.fixture
def study():
    return Study.model_validate(
        {
            "manifest": {
                "course": "math125",
                "development": [
                    {"term": "2024au", "sha256": "a" * 64, "clusters": ["a1", "b2"]}
                ],
                "holdout": {
                    "term": "2025au",
                    "sha256": "b" * 64,
                    "clusters": ["other"],
                },
                "screened_against_archive": True,
            },
            "roster": [
                {"id": f"p{i}", "baseline": 20 + i, "exposed": False} for i in range(24)
            ],
        }
    )


def test_paired_allocation(study):
    result = allocate(study, 42)
    assert result == allocate(study, 42)
    assert result != allocate(study, 122)
    assert (
        len({p.id for pair in result.pairs for p in (pair.app, pair.comparison)}) == 24
    )
    assert all(
        abs(pair.app.baseline - pair.comparison.baseline) == 1 for pair in result.pairs
    )


@pytest.mark.parametrize(
    "key,value",
    [
        ("term", "2024au"),
        ("term", "2018wi"),
        ("sha256", "a" * 64),
        ("clusters", ["b2"]),
    ],
)
def test_contamination(study, key, value):
    setattr(study.manifest.holdout, key, value)
    with pytest.raises(ValueError, match="overlaps"):
        allocate(study, 41)


def test_eligibility(study):
    study.manifest.screened_against_archive = False
    with pytest.raises(ValueError, match="screening"):
        allocate(study, 11)
    study.manifest.screened_against_archive = True
    study.roster[3].exposed = True
    with pytest.raises(ValueError, match="exposure"):
        allocate(study, 11)


def test_blind_report(study):
    result = allocate(study, 42)
    app = {p.app.id for p in result.pairs}
    scores = [
        Score(id=p.id, covered=p.baseline + 8 * (p.id in app), secondary=50, total=63)
        for p in study.roster
    ]
    summary = report(study, result, scores)
    assert summary["outcomes"]["covered"]["estimate_pp"] == 8
    assert summary["outcomes"]["total"]["estimate_pp"] == 0
    assert summary["outcomes"]["secondary"]["estimate_pp"] == 0
    reduced = report(study, result, scores[1:])
    assert reduced["complete_pairs"] == 11
    assert reduced["completion_pct"] == 95.83
    assert sum(reduced["missing_by_arm"].values()) == 1
    with pytest.raises(ValueError, match="duplicate"):
        report(study, result, scores + scores[:1])
    with pytest.raises(ValueError, match="Unknown"):
        report(study, result, [Score(id="unknown", covered=99, secondary=12, total=53)])
    study.roster[1].baseline = 25.0
    with pytest.raises(ValueError, match="changed"):
        report(study, result, scores)


def test_statistics():
    assert "reason" in adjusted([], [])
    assert "reason" in adjusted([1, 1, 1], [2, 4, 6])
    assert adjusted([0, 0, 0, 0], [2, 4, 4, 6])["ci95_pp"] == [1.402, 6.598]
    assert adjusted([-1, 1, -1, 1], [2, 6, 4, 8])["ci95_pp"] == [1.957, 8.043]
    with pytest.raises(ValidationError):
        Score(id="x", covered=101, secondary=50, total=50)


def test_custodian_cli(study, tmp_path, monkeypatch, capsys):
    study_file = tmp_path / "study.json"
    allocation_file = tmp_path / "sealed.json"
    scores_file = tmp_path / "scores.json"
    study_file.write_text(study.model_dump_json(), encoding="utf-8")
    files = [str(study_file), str(allocation_file)]
    monkeypatch.setattr(sys, "argv", ["pilot", "allocate", *files])
    main()
    original = allocation_file.read_bytes()
    with pytest.raises(SystemExit):
        main()
    assert original == allocation_file.read_bytes()
    scores = [
        {"id": p.id, "covered": 52, "secondary": 46, "total": 50} for p in study.roster
    ]
    scores_file.write_text(json.dumps(scores), encoding="utf-8")
    monkeypatch.setattr(sys, "argv", ["pilot", "report", *files, str(scores_file)])
    main()
    output = capsys.readouterr().out
    assert json.loads(output)["complete_pairs"] == 12
    assert all(p.id not in output for p in study.roster)
