"""Compile only independently authored declarations. No document fetches or AI calls."""

import argparse
import hashlib
import json
from pathlib import Path
from typing import Literal
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field

from . import graphs, memory

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "apps/web/public/packs"
ENGINES = {
    "cse351": "memory",
    "math125": "graph",
    "phys121": "graph",
    "hstaa432": "essay",
}


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Source(Strict):
    id: str
    url: str
    access: Literal["link-only"]
    purpose: Literal["development"]
    observed: str


class Family(Strict):
    id: str
    version: int = Field(ge=1)
    code: str
    title: str
    topic: str
    assessment: str
    engine: Literal["memory", "graph", "essay"]
    operations: list[str]
    offering: str
    scope: str
    reference: str
    lesson: str
    tip: str
    relevance: Literal["Course-level", "Subject-level"]
    license: Literal["CC-BY-4.0"]
    origin: Literal["original"]
    sources: list[Source] = Field(min_length=1)
    seed_start: int = Field(default=0, ge=0)
    bank_size: int = Field(default=96, ge=6, le=512)
    exclude_seeds: list[int] = Field(default_factory=list)
    allowed_structures: list[str] = Field(default_factory=list)


def check_family(data):
    spec = Family.model_validate(data)
    if ENGINES.get(spec.id) != spec.engine:
        raise ValueError("Unknown course or engine")
    if spec.engine == "essay" and (spec.seed_start or spec.bank_size > 18):
        raise ValueError("Essay bank exceeds its authored prompt combinations")
    for source in spec.sources:
        url = urlparse(source.url)
        if url.scheme != "https" or not (url.hostname or "").endswith(
            ".washington.edu"
        ):
            raise ValueError("Unapproved source")
    for values in [
        [s.id for s in spec.sources],
        [s.url.split("#")[0] for s in spec.sources],
        spec.operations,
    ]:
        if len(values) != len(set(values)):
            raise ValueError("Duplicate source or operation")
    return spec


def essay(seed):
    themes = [
        "railroad expansion",
        "resource extraction",
        "port development",
        "federal land policy",
        "labor organizing",
        "migration",
    ]
    lens = [
        "regional identity",
        "relations between communities",
        "the natural environment",
    ]
    a, b = themes[seed % 6], lens[seed // 6]
    return {
        "world": {
            "kind": "essay",
            "intro": "Draw on two specific readings or historical sources from your own coursework.",
        },
        "parts": [
            {
                "id": "A",
                "operation": "argument",
                "kind": "essay",
                "points": 0,
                "dependencies": [],
                "prompt": f"How did {a} shape {b} in the Pacific Northwest? Compare two perspectives and defend a conclusion.",
                "hint": "Choose a period and identify who benefited and who did not.",
                "explanation": "Check whether each example supports the causal link in your thesis. Consider how credible the evidence is and address one counterargument.",
            }
        ],
        "structuralFingerprint": f"{a}:{b}",
    }


def generate(spec, seed):
    if spec.engine == "memory":
        result = memory.generate(seed)
    elif spec.engine == "graph":
        result = graphs.generate(spec.id, seed)
    else:
        result = essay(seed)
    result.update(
        id=f"{spec.id}-v{spec.version}-{seed}",
        familyId=spec.id,
        familyVersion=str(spec.version),
        seed=str(seed),
        evidenceIds=[s.id for s in spec.sources],
    )
    return result


def verify(spec, item):
    parts = item["parts"]
    if (
        item["world"]["kind"] != spec.engine
        or [p["operation"] for p in parts] != spec.operations
    ):
        raise ValueError("Family does not match its blueprint")
    seen = set()
    for p in parts:
        if p["id"] in seen or not seen.issuperset(p["dependencies"]):
            raise ValueError("Invalid part references")
        seen.add(p["id"])
        if p["kind"] == "choice":
            opts = p["options"]
            if len(set(opts)) != len(opts) or p["answer"] not in opts:
                raise ValueError("Ambiguous choice")
    if spec.engine == "essay":
        return {"status": "self-assessed", "oracle": "rubric"}
    validator = memory.verify if spec.engine == "memory" else graphs.verify
    if not validator(item):
        raise ValueError(f"Oracle disagreement for {item['id']}")
    return {
        "status": "verified",
        "oracle": "independent layout" if spec.engine == "memory" else "exact graph",
    }


def canonical(data):
    return json.dumps(
        data, sort_keys=True, separators=(",", ":"), ensure_ascii=False
    ).encode()


def bank(spec, compiler_check=False):
    items, unique = [], set()
    count = spec.bank_size
    stop = 18 if spec.engine == "essay" else spec.seed_start + count * 10
    for seed in range(spec.seed_start, stop):
        if seed in spec.exclude_seeds:
            continue
        q = generate(spec, seed)
        if (
            spec.allowed_structures
            and q["structuralFingerprint"] not in spec.allowed_structures
        ):
            continue
        check = verify(spec, q)
        key = canonical([q["world"], q["parts"]])
        if key in unique:
            continue
        unique.add(key)
        q["verification"] = check
        items.append(q)
        if len(items) == count:
            break
    if len(items) < count or len({q["id"] for q in items}) != count:
        raise ValueError("Insufficient distinct instances")
    if len({q["structuralFingerprint"] for q in items}) < 6:
        raise ValueError("Insufficient reasoning variation")
    if compiler_check and spec.engine == "memory":
        memory.verify_compiler(items)
    return items


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--cc", action="store_true", help="Additional native compiler check in CI"
    )
    parser.add_argument(
        "--release",
        action="store_true",
        help="Require independent course review attestations",
    )
    args = parser.parse_args()
    files, index = {}, []
    for course in ENGINES:
        folder = ROOT / "courses" / course
        spec = check_family(
            json.loads((folder / "family.json").read_text(encoding="utf8"))
        )
        if course != spec.id:
            raise ValueError("Course identifier mismatch")
        items = bank(spec, args.cc or args.release)
        payload = canonical({"schema": 1, "course": course, "items": items})
        digest = hashlib.sha256(payload).hexdigest()
        review = folder / "review.json"
        reviewed = False
        if review.is_file():
            record = json.loads(review.read_text())
            reviewed = (
                bool(record.get("reviewer"))
                and record.get("sha256") == digest
                and record.get("spec")
                == hashlib.sha256(canonical(spec.model_dump())).hexdigest()
            )
        if args.release and not reviewed:
            raise ValueError(
                f"{course} requires independent human review of this revision"
            )
        path = f"{course}-{digest[:16]}.json"
        files[path] = payload
        index.append(
            dict(
                **spec.model_dump(),
                file=path,
                sha256=digest,
                reviewed=reviewed,
                spec=hashlib.sha256(canonical(spec.model_dump())).hexdigest(),
                count=len(items),
            )
        )
        print(
            course,
            len(items),
            "items,",
            len({q["structuralFingerprint"] for q in items}),
            "structures",
        )
    OUT.mkdir(parents=True, exist_ok=True)
    for path, payload in files.items():
        (OUT / path).write_bytes(payload)
    (OUT / "index.json").write_bytes(canonical(index))
    for old in OUT.glob("*-????????????????.json"):
        if old.name not in files:
            old.unlink()


if __name__ == "__main__":
    main()
