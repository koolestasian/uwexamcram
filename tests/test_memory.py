"""Trust boundaries for the CSE 351 family, including alternate optimal answers."""

import json
import shutil
import sys
from subprocess import CompletedProcess

import pytest

from compiler.memory import generate, verify, verify_compiler


def test_reference_entry():
    item = generate(0)
    a, b, c, d = item["parts"]
    assert item["world"]["code"].split("};")[0].split() == [
        "struct",
        "Entry",
        "{",
        "int",
        "*p;",
        "char",
        "c;",
        "int",
        "n;",
        "short",
        "s;",
    ]
    assert a["layout"] == {
        "cells": ["p"] * 8
        + ["c"]
        + ["internal"] * 3
        + ["n"] * 4
        + ["s"] * 2
        + ["tail"] * 6,
        "internal": 3,
        "tail": 6,
        "size": 24,
    }
    assert b["answer"] == "16"
    assert c["answer"] == "items[2]->p = items[1]->p;"
    assert d["answer"] == "0x51f8"
    assert d["answer"] == hex(d["base"] + 24 * d["index"] + 8)
    assert verify(json.loads(json.dumps(item)))


def test_fixed_array_and_no_improvement():
    item = generate(3)
    a, b, *_ = item["parts"]
    assert "char " in item["world"]["code"] and "[5];" in item["world"]["code"]
    assert a["answer"] == b["answer"]
    assert "already optimal" in b["explanation"]
    assert verify(item)


def test_ten_thousand_seeds():
    shapes = set()
    for seed in range(10_000):
        item = generate(seed)
        assert verify(item), seed
        layout = item["parts"][0]["layout"]
        assert 0 < layout["size"] <= 40 and layout["size"] % 8 == 0
        assert layout["size"] == layout["tail"] + layout["internal"] + sum(
            f["size"] for f in item["world"]["fields"]
        )
        if seed < 20:
            assert generate(seed) == item
            shapes.add(item["structuralFingerprint"])
    assert len(shapes) >= 6


@pytest.mark.parametrize(
    ("path", "value"),
    [
        (("world", "fields", 0, "align"), 4),
        (("world", "fields", 1, "name"), "p"),
        (("world", "code"), "#error invalid declaration"),
        (("parts", 0, "layout", "cells", 9), "tail"),
        (("parts", 0, "layout", "size"), 16),
        (("parts", 1, "order"), ["p", "c", "n", "s"]),
        (("parts", 1, "answer"), "24"),
        (("parts", 2, "answer"), "items[1]->p = items[2]->p;"),
        (("parts", 2, "source"), 6),
        (("parts", 3, "answer"), "0x1"),
        (("parts", 3, "index"), 8),
        (("parts", 3, "explanation"), "Ignore tail padding."),
        (("structuralFingerprint",), "different"),
    ],
)
def test_reject_mutations(path, value):
    item = generate(0)
    obj = item
    for key in path[:-1]:
        obj = obj[key]
    obj[path[-1]] = value
    assert not verify(item)


def test_compiler_fails_closed(monkeypatch):
    monkeypatch.setattr(sys, "platform", "linux")
    monkeypatch.setattr(shutil, "which", lambda _: None)
    with pytest.raises(RuntimeError, match="compiler required"):
        verify_compiler([generate(0)])
    monkeypatch.setattr(shutil, "which", lambda _: "cc")
    monkeypatch.setattr(
        "subprocess.run", lambda *a, **kw: CompletedProcess([], 1, stderr="bad offset")
    )
    with pytest.raises(ValueError, match="bad offset"):
        verify_compiler([generate(0)])
    item = generate(0)
    item["world"]["code"] += "\n#error forbidden"
    with pytest.raises(ValueError, match="Invalid memory item"):
        verify_compiler([item])


@pytest.mark.skipif(
    sys.platform != "win32"
    and not any(shutil.which(x) for x in ("cc", "gcc", "clang")),
    reason="C compiler unavailable",
)
def test_c_abi():
    verify_compiler([generate(i) for i in range(100)])
