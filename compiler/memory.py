"""Deterministic CSE 351 practice for naturally aligned x86-64 System V structs."""

import itertools
import random
import re
import shutil
import subprocess
import sys
from pathlib import Path

# All ABI values are (total byte count, required alignment in bytes).
_TYPES = {
    "int *": (8, 8),
    "double": (8, 8),
    "int": (4, 4),
    "short": (2, 2),
    "char": (1, 1),
    "char[3]": (3, 1),
    "char[5]": (5, 1),
    "short[3]": (6, 2),
}
_NAMES = "cnsab"
_INTRO = (
    "Use x86-64 System V with natural alignment and no packing. "
    "Size and alignment in bytes are 1 for char, 2 for short, 4 for int "
    "and 8 for double and pointers. Arrays align like their elements. "
    "Use the original declaration in C and D."
)


def _field(name, t):
    size, align = _TYPES[t]
    return {"name": name, "type": t, "size": size, "align": align}


def _declaration(f):
    base, bracket, suffix = f["type"].partition("[")
    space = "" if base.endswith("*") else " "
    return f"{base}{space}{f['name']}{bracket}{suffix};"


def _struct(fields, tag):
    return (
        "struct "
        + tag
        + " {\n"
        + "".join("    " + _declaration(f) + "\n" for f in fields)
        + "};"
    )


def _layout(fields):
    cells = []
    for f in fields:
        cells += ["internal"] * (-len(cells) % f["align"])
        cells += [f["name"]] * f["size"]
    tail = -len(cells) % max(f["align"] for f in fields)
    cells += ["tail"] * tail
    return {
        "cells": cells,
        "internal": cells.count("internal"),
        "tail": tail,
        "size": len(cells),
    }


def _item(fields, layout, order, minimum, dest, src, base, index, member):
    """Present one checked solution. All wording and givens stay bound to its data."""
    size = layout["size"]
    raw = sum(f["size"] for f in fields)
    offset = layout["cells"].index(member)
    offsets = ", ".join(
        f"{f['name']} at {layout['cells'].index(f['name'])}" for f in fields
    )
    assignment = f"items[{dest}]->p = items[{src}]->p;"
    address = base + index * size + offset
    benefit = (
        "The original is already optimal."
        if minimum == size
        else f"This saves {size - minimum} bytes per entry."
    )
    parts = [
        {
            "id": "A",
            "operation": "layout",
            "kind": "layout",
            "points": 4,
            "dependencies": [],
            "prompt": "Map each byte to its field, internal padding or tail padding. Find the struct size.",
            "hint": "Each field starts at the next available offset divisible by its alignment.",
            "answer": str(size),
            "layout": layout,
            "explanation": f"Start offsets are {offsets}. There are {layout['internal']} internal "
            f"and {layout['tail']} tail padding bytes. The total is {size} bytes.",
        },
        {
            "id": "B",
            "operation": "reorder",
            "kind": "reorder",
            "points": 2,
            "dependencies": ["A"],
            "prompt": "Give an optimal field order and the minimum size in bytes. "
            "Keep the original order if it is already optimal.",
            "hint": "Which fields determine the alignment of the whole struct?",
            "answer": str(minimum),
            "order": order,
            "explanation": f"Fields occupy {raw} bytes and the size must be a multiple of 8. "
            f"The order {', '.join(order)} reaches that lower bound of {minimum} bytes. {benefit}",
        },
        {
            "id": "C",
            "operation": "expression",
            "kind": "expression",
            "points": 2,
            "dependencies": [],
            "prompt": "Each element of items points to a distinct initialized entry. In one C assignment, "
            f"copy the p pointer from entry {src} into entry {dest} (zero-based indices). "
            "Leave the pointed-to integers unchanged.",
            "hint": "Check the type after indexing items. Do you need the member itself or its pointee?",
            "answer": assignment,
            "destination": dest,
            "source": src,
            "explanation": f"Indexing items gives a struct pointer. Use -> to access its member. "
            f"The destination is on the left. {assignment}",
        },
        {
            "id": "D",
            "operation": "address",
            "kind": "address",
            "points": 2,
            "dependencies": ["A"],
            "prompt": f"block starts at {base:#x}. What is the hexadecimal address of the first "
            f"byte of block[{index}].{member}?",
            "hint": "The stride includes any padding at the end of each entry.",
            "answer": hex(address),
            "base": base,
            "index": index,
            "member": member,
            "explanation": f"Base + index × stride + field offset = {base:#x} + "
            f"{index} × {size} + {offset} = {address:#x}.",
        },
    ]
    code = (
        _struct(fields, "Entry") + "\nstruct Entry *items[6];\nstruct Entry block[8];"
    )
    shape = ":".join(
        [
            "gap" if layout["internal"] else "contiguous",
            "tail" if layout["tail"] else "flush",
            "optimal" if minimum == size else "shrink",
            "array" if any("[" in f["type"] for f in fields) else "scalar",
        ]
    )
    return {
        "world": {"kind": "memory", "fields": fields, "intro": _INTRO, "code": code},
        "parts": parts,
        "structuralFingerprint": f"memory-{shape}",
    }


def generate(seed: int) -> dict:
    rng = random.Random(str(seed))
    if seed == 0:
        fields = [
            _field("p", "int *"),
            _field("c", "char"),
            _field("n", "int"),
            _field("s", "short"),
        ]
    else:
        while True:
            fields = [_field("p", "int *")]
            fields += [
                _field(name, rng.choice(tuple(_TYPES)[1:]))
                for name in _NAMES[: rng.randint(3, 5)]
            ]
            rng.shuffle(fields)
            if _layout(fields)["size"] <= 40:
                break
    layout = _layout(fields)
    best = sorted(fields, key=lambda f: -f["align"])
    order = [f["name"] for f in best]
    dest, src = rng.sample(range(6), 2)
    if seed == 0:
        dest, src = 2, 1
    return _item(
        fields,
        layout,
        order,
        _layout(best)["size"],
        dest,
        src,
        rng.randrange(0x1000, 0xF000, 8),
        rng.randrange(1, 8),
        rng.choice(fields[1:])["name"],
    )


def _reference(fields):
    """Independent byte walk and exhaustive search. Do not use the generator's layout."""
    widths = {"char": 1, "short": 2, "int": 4, "double": 8, "int *": 8}
    spans = {}
    for f in fields:
        name, t = f["name"], f["type"]
        if name not in set(_NAMES + "p") or name in spans or t not in _TYPES:
            raise ValueError("Invalid field")
        if (name == "p") != (t == "int *"):
            raise ValueError("Expected one pointer member named p")
        base, _, length = t.partition("[")
        align = widths[base]
        size = align * (int(length[:-1]) if length else 1)
        if (
            type(f["size"]) is not int
            or type(f["align"]) is not int
            or f != {"name": name, "type": t, "size": size, "align": align}
        ):
            raise ValueError("Incorrect ABI metadata")
        spans[name] = size, align

    # Place each field by scanning bytes until its start is aligned.
    cells = []
    for name, (size, align) in spans.items():
        while len(cells) % align:
            cells.append("internal")
        cells.extend([name] * size)
    while len(cells) % 8:
        cells.append("tail")
    layout = {
        "cells": cells,
        "size": len(cells),
        "tail": cells.count("tail"),
        "internal": cells.count("internal"),
    }

    # Compute every possible stride using bit alignment (all widths are powers of two).
    def stride(order):
        offset = 0
        for name in order:
            size, align = spans[name]
            offset = ((offset + align - 1) & -align) + size
        return (offset + 7) & -8

    minimum = min(stride(order) for order in itertools.permutations(spans))
    return layout, minimum, stride


def verify(instance: dict) -> bool:
    """Fail closed on malformed, contradicted or stale content before publishing."""
    try:
        fields = instance["world"]["fields"]
        if not 4 <= len(fields) <= 6 or not any(f["name"] == "p" for f in fields):
            return False
        layout, minimum, stride = _reference(fields)
        if layout["size"] > 40:
            return False
        _, b, c, d = instance["parts"]
        order = b["order"]
        if (
            sorted(order) != sorted(f["name"] for f in fields)
            or stride(order) != minimum
        ):
            return False
        dest, src = c["destination"], c["source"]
        base, index, member = d["base"], d["index"], d["member"]
        if any(type(x) is not int for x in (dest, src, base, index)):
            return False
        if dest == src or not (0 <= dest < 6 and 0 <= src < 6):
            return False
        if base % 8 or not 0x1000 <= base < 0xF000 or not 1 <= index < 8:
            return False
        if member not in {f["name"] for f in fields}:
            return False
        # Check pointer assignment direction and contiguous byte address independently.
        match = re.fullmatch(r"items\[(\d)\]->p = items\[(\d)\]->p;", c["answer"])
        if not match or tuple(map(int, match.groups())) != (dest, src):
            return False
        location = (layout["cells"] * (index + 1)).index(
            member, index * len(layout["cells"])
        )
        if int(d["answer"], 16) - base != location:
            return False
        expected = _item(fields, layout, order, minimum, dest, src, base, index, member)
        return all(instance[key] == value for key, value in expected.items())
    except (KeyError, TypeError, ValueError, AttributeError, IndexError):
        return False


def compiler_command():
    if sys.platform == "win32":
        import ziglang

        root = Path(ziglang.__file__).parent
        return [
            str(root / "zig.exe"),
            "clang",
            "-target",
            "x86_64-linux-gnu",
            "-isystem",
            str(root / "lib/include"),
        ]
    compiler = shutil.which("cc") or shutil.which("clang") or shutil.which("gcc")
    if not compiler:
        raise RuntimeError("C compiler required for release verification")
    return [compiler]


def verify_compiler(instances: list[dict]) -> None:
    """Check generated declarations through C11 static assertions. Never run student code."""
    command = compiler_command()
    lines = ["#include <stddef.h>"]
    for i, item in enumerate(instances):
        if not verify(item):
            raise ValueError(f"Invalid memory item {i}")
        fields = item["world"]["fields"]
        a, b, c, d = item["parts"]
        by_name = {f["name"]: f for f in fields}
        lines.append(f"void check_{i}(void) {{")
        lines.append(item["world"]["code"])
        lines.append(_struct([by_name[name] for name in b["order"]], "Best"))
        lines.append(c["answer"])
        lines.append(
            f'_Static_assert(sizeof(struct Entry) == {a["answer"]}, "stride");'
        )
        lines.append('_Static_assert(_Alignof(struct Entry) == 8, "alignment");')
        lines.append(
            f'_Static_assert(sizeof(struct Best) == {b["answer"]}, "minimum");'
        )
        for name, f in by_name.items():
            start = a["layout"]["cells"].index(name)
            lines.append(
                f'_Static_assert(offsetof(struct Entry, {name}) == {start}, "offset");'
            )
            lines.append(
                f'_Static_assert(sizeof(block[0].{name}) == {f["size"]}, "width");'
            )
        lines.append(
            f"_Static_assert({d['base']} + {d['index']} * sizeof(block[0]) + "
            f'offsetof(struct Entry, {d["member"]}) == {d["answer"]}, "address");'
        )
        lines.append("}")
    result = subprocess.run(
        [*command, "-std=c11", "-pedantic-errors", "-fsyntax-only", "-x", "c", "-"],
        input="\n".join(lines) + "\n",
        check=False,
        text=True,
        capture_output=True,
        timeout=60,
    )
    if result.returncode:
        raise ValueError(f"C verification failed: {result.stderr[:2000]}")
