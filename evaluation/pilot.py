"""Local custodian-only tooling for one course at a time. Never deploy with a pack."""

import argparse
import json
import math
import random
import secrets
from hashlib import sha256
from pathlib import Path
from statistics import mean
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter

Percent = Annotated[float, Field(ge=0, le=100)]
Identifier = Annotated[str, Field(pattern=r"^[a-z0-9_-]{1,64}$")]
Digest = Annotated[str, Field(pattern=r"^[a-f0-9]{64}$")]

# Minimum exclusions from the design audit and prototype. The custodian must add
# subsequent development material and check aliases, exact hashes and reskins.
EXPOSED_TERMS = {
    "cse351": {"2025su", "2025au", "2026wi", "2026sp", "2026su", "2026au"},
    "math124": {"2019au"},
    "math125": {"2018wi", "2019au", "2024au"},
    "phys121": {"2026wi", "2026sp"},
    "hstaa432": {"2009sp"},
}


class Record(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")


class Exam(Record):
    term: Annotated[str, Field(pattern=r"^\d{4}(wi|au|sp|su)$")]
    sha256: Digest
    # Custodian-assigned IDs for exact reskins, not generic shared operations.
    clusters: list[Identifier] = Field(min_length=1)


class Manifest(Record):
    course: Identifier
    development: list[Exam] = Field(min_length=1)
    holdout: Exam
    screened_against_archive: bool

    def check(self):
        if not self.screened_against_archive:
            raise ValueError("Custodian screening required")
        if self.holdout.term in EXPOSED_TERMS.get(self.course, set()):
            raise ValueError("Holdout overlaps previously exposed terms")
        for seen in self.development:
            if (
                self.holdout.term == seen.term
                or self.holdout.sha256 == seen.sha256
                or set(self.holdout.clusters).intersection(seen.clusters)
            ):
                raise ValueError("Holdout overlaps development material")


class Participant(Record):
    id: Identifier
    baseline: Percent
    exposed: bool


class Study(Record):
    manifest: Manifest
    roster: list[Participant] = Field(min_length=24, max_length=24)


class Pair(Record):
    app: Participant
    comparison: Participant


class Allocation(Record):
    course: Identifier
    study_sha256: Digest
    seed: int
    pairs: list[Pair] = Field(min_length=12, max_length=12)


class Score(Record):
    id: Identifier
    covered: Percent
    secondary: Percent
    total: Percent


def allocate(study: Study, seed: int) -> Allocation:
    study.manifest.check()
    if len({p.id for p in study.roster}) != 24 or any(p.exposed for p in study.roster):
        raise ValueError("Screen out duplicates and prior exposure before randomizing")
    rng = random.Random(seed)
    participants = sorted(study.roster, key=lambda p: p.id)
    rng.shuffle(participants)
    participants.sort(key=lambda p: p.baseline)
    pairs = []
    for index in range(0, 24, 2):
        block = participants[index : index + 2]
        rng.shuffle(block)
        pairs.append(Pair(app=block[0], comparison=block[1]))
    return Allocation(
        course=study.manifest.course,
        seed=seed,
        pairs=pairs,
        study_sha256=sha256(study.model_dump_json().encode()).hexdigest(),
    )


# t_(.975, df) for the possible 1..11 df in this matched pilot. NIST EDA 1.3.6.7.2.
T975 = (
    None,
    12.706,
    4.303,
    3.182,
    2.776,
    2.571,
    2.447,
    2.365,
    2.306,
    2.262,
    2.228,
    2.201,
)


def adjusted(x: list[float], y: list[float]) -> dict:
    """Intercept of the paired outcome difference regressed on baseline difference."""
    n = len(x)
    if n < 3:
        return {"reason": "Fewer than three complete pairs"}
    mx, my = mean(x), mean(y)
    ss = sum((v - mx) ** 2 for v in x)
    if ss < 1e-12 and abs(mx) > 1e-9:
        return {"reason": "Baseline effect is inseparable from treatment"}
    fit = ss >= 1e-12
    df = n - (2 if fit else 1)
    slope = (
        sum((a - mx) * (b - my) for a, b in zip(x, y, strict=True)) / ss if fit else 0
    )
    intercept = my - slope * mx
    mse = sum((a * slope + intercept - b) ** 2 for a, b in zip(x, y, strict=True)) / df
    se = math.sqrt(mse * (1 / n + (mx * mx / ss if fit else 0)))
    half = T975[df] * se
    return {
        "estimate_pp": round(intercept, 3),
        "ci95_pp": [round(intercept - half, 3), round(intercept + half, 3)],
        "residual_sd_pp": round(math.sqrt(mse), 3),
        "df": df,
    }


def report(study: Study, allocation: Allocation, scores: list[Score]) -> dict:
    if allocation != allocate(study, allocation.seed):
        raise ValueError("Study or assignments changed since allocation")
    observed = {s.id: s for s in scores}
    if len(observed) != len(scores) or not observed.keys() <= {
        p.id for p in study.roster
    }:
        raise ValueError("Unknown or duplicate score ID")
    complete = [
        p
        for p in allocation.pairs
        if p.app.id in observed and p.comparison.id in observed
    ]
    result = {
        "course": allocation.course,
        "complete_pairs": len(complete),
        "completion_pct": round(100 * len(observed) / len(study.roster), 2),
        "assigned_per_arm": 12,
        "missing_by_arm": {
            arm: sum(getattr(p, arm).id not in observed for p in allocation.pairs)
            for arm in ("app", "comparison")
        },
        "outcomes": {},
    }
    baseline = [p.app.baseline - p.comparison.baseline for p in complete]
    for name in ("covered", "secondary", "total"):
        delta = [
            getattr(observed[p.app.id], name) - getattr(observed[p.comparison.id], name)
            for p in complete
        ]
        result["outcomes"][name] = adjusted(baseline, delta)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    for name in ("allocate", "report"):
        command = commands.add_parser(name)
        command.add_argument("study", type=Path)
        command.add_argument("allocation", type=Path)
        if name == "report":
            command.add_argument("scores", type=Path)
    args = parser.parse_args()
    try:
        study = Study.model_validate_json(args.study.read_text("utf-8-sig"))
        if args.command == "allocate":
            allocation = allocate(study, secrets.randbits(128))
            with args.allocation.open("x", encoding="utf-8") as handle:
                handle.write(allocation.model_dump_json(indent=2))
        else:
            allocation = Allocation.model_validate_json(
                args.allocation.read_text("utf-8-sig")
            )
            scores = TypeAdapter(list[Score]).validate_json(
                args.scores.read_text("utf-8-sig")
            )
            print(json.dumps(report(study, allocation, scores), indent=2))
    except FileExistsError:
        parser.error("Allocation file already exists. Keep the original assignments.")
    except (OSError, ValueError) as error:
        # Avoid printing private participant values from validation errors.
        reason = (
            str(error)
            if type(error) is ValueError
            else "Invalid or inaccessible study files"
        )
        parser.error(reason)


if __name__ == "__main__":
    main()
