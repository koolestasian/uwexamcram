"""MATH 125 and PHYS 121 questions on piecewise-linear graphs with exact keys."""

import itertools
from fractions import Fraction as Q
from random import Random


def _linear(p, q, t):
    x, y = p
    u, v = q
    return y + Q(v - y, u - x) * (t - x)


def _area(points, a, b):
    if a > b:
        return -_area(points, b, a)
    total = Q(0)
    for p, q in itertools.pairwise(points):
        lo, hi = max(a, p[0]), min(b, q[0])
        if lo < hi:
            total += (_linear(p, q, lo) + _linear(p, q, hi)) * (hi - lo) / 2
    return total


def _argmax(points):
    candidates = {x for x, _ in points}
    for (x, y), (u, v) in itertools.pairwise(points):
        if y * v < 0:
            candidates.add(x + Q(y * (u - x), y - v))
    areas = {t: _area(points, 0, t) for t in candidates}
    winners = [t for t, area in areas.items() if area == max(areas.values())]
    if len(winners) != 1:
        raise ValueError("ambiguous maximum")
    return winners[0]


def _slope_value(points, t):
    for p, q in itertools.pairwise(points):
        if p[0] < t < q[0]:
            return Q(q[1] - p[1], q[0] - p[0]), _linear(p, q, t)
    raise ValueError("requested derivative at a knot")


def _audit_values(points, t):
    """Independent oracle. All knots and zeros are integers, so unit-cell
    midpoints integrate exactly and the maximum occurs on the integer lattice.
    """
    if points[0][0] != 0 or points[-1][0] > 10:
        raise ValueError("bad domain")
    if t in [x for x, _ in points] or not 0 < t < points[-1][0]:
        raise ValueError("unsafe slope")
    samples = []
    for (x, y), (u, v) in itertools.pairwise(points):
        if not x < u or y == v == 0:
            raise ValueError("degenerate segment")
        samples.extend(Q((u - k) * y + (k - x) * v, u - x) for k in range(x, u))
    samples.append(Q(points[-1][1]))
    primitive = [Q(0)]
    for left, right in itertools.pairwise(samples):
        if left * right < 0:
            raise ValueError("zero inside cell")
        primitive.append(primitive[-1] + (left + right) / 2)
    return samples[t] - samples[t - 1], samples[t], primitive


def _number(key, op, question, answer, hint, explanation, points):
    return {
        "id": key,
        "operation": op,
        "prompt": question,
        "kind": "number",
        "answer": str(answer),
        "hint": hint,
        "explanation": explanation,
        "points": points,
        "dependencies": [],
    }


def _shape(rng):
    h, k, l = (rng.randint(1, 5) for _ in range(3))
    pattern, heights = rng.choice(
        [
            ("cross", [k, h, -h, -l]),
            ("early-zero", [h, 0, -k, -l]),
            ("late-zero", [h, k, 0, -l]),
            ("two-zeros", [h, -h, -k, k]),
        ]
    )
    direction = rng.choice([-1, 1])
    widths = rng.choice([(2, 2, 2), (2, 4, 2), (4, 2, 2), (2, 2, 4)])
    points = [[sum(widths[:i]), direction * y] for i, y in enumerate(heights)]
    return points, pattern + ("-up" if direction < 0 else "-down")


def _math_intro(n):
    return rf"Let $g(x)=\int_0^x f(t)\,dt$ on $[0,{n}]$. The graph of $f$ consists of straight line segments."


def _math_world(rng):
    points, shape = _shape(rng)
    n = points[-1][0]
    t = rng.choice([x + 1 for (x, y), (_, v) in itertools.pairwise(points) if y != v])
    start, end = rng.choice([(0, t), (n, t), (n, 0), (1, n - 1)])
    lower, upper = rng.choice([(0, n), (1, n), (0, n - 1), (2, n - 1)])
    if {lower, upper} == {start, end}:
        lower, upper = 1, n
    scale = rng.choice([1, 2, -1])
    graph = {"points": points, "label": "Integrand", "xLabel": "x", "yLabel": "f(x)"}
    params = {
        "start": start,
        "end": end,
        "lower": lower,
        "upper": upper,
        "scale": scale,
        "t": t,
    }
    world = {
        "kind": "graph",
        "graphs": [graph],
        "params": params,
        "intro": _math_intro(n),
    }
    orientation = "reverse" if start > end else "forward"
    if rng.randrange(4) == 0:
        params["corner"] = rng.choice(points[1:-1])[0]
        orientation += "-knot"
    return world, f"ftc:{shape}:{orientation}:{'scaled' if scale != 1 else 'unit'}"


def _math_parts(world, audit):
    points = world["graphs"][0]["points"]
    p = world["params"]
    n, t = points[-1][0], p["t"]
    a, b = p["start"], p["end"]
    lo, hi, scale = p["lower"], p["upper"], p["scale"]
    if not (0 <= a <= n and 0 <= b <= n and a != b and 0 <= lo < hi <= n):
        raise ValueError("invalid integral bounds")
    if audit:
        slope, _, areas = _audit_values(points, t)
        if areas.count(max(areas)) != 1:
            raise ValueError("ambiguous maximum")
        winner = areas.index(max(areas))
        area, partial = areas[b] - areas[a], areas[hi] - areas[lo]
        peak = areas[winner]
    else:
        slope, _ = _slope_value(points, t)
        winner = _argmax(points)
        area, partial = _area(points, a, b), _area(points, lo, hi)
        peak = _area(points, 0, winner)
    width = hi - lo
    dx = rf"\frac{{{width}i}}{{n}}"
    sample = f"{lo}+" + dx if lo else dx
    coeff = scale * width
    limit = rf"\lim_{{n\to\infty}}\sum_{{i=1}}^n \frac{{{coeff}}}{{n}}f\left({sample}\right)"
    left, right = next(
        (x, u) for (x, _), (u, _) in itertools.pairwise(points) if x < t < u
    )
    cuts = [min(a, b), *(x for x, _ in points if min(a, b) < x < max(a, b)), max(a, b)]
    if audit:
        contributions = [areas[r] - areas[l] for l, r in itertools.pairwise(cuts)]
    else:
        contributions = [_area(points, l, r) for l, r in itertools.pairwise(cuts)]
    terms = " + ".join(f"({value})" for value in contributions)
    if a > b:
        terms = rf"-\left[{terms}\right]"
    query = p.get("corner", t)
    reason = rf"The slope from $x={left}$ to $x={right}$ is ${slope}$."
    if "corner" in p:
        j = next(i for i, (x, _) in enumerate(points) if x == query)
        if not 0 < j < len(points) - 1:
            raise ValueError("not an interior vertex")
        if audit:
            before = _audit_values(points, query - 1)[0]
            after = _audit_values(points, query + 1)[0]
        else:
            before = _slope_value(points, query - 1)[0]
            after = _slope_value(points, query + 1)[0]
        slope = before if before == after else "DNE"
        reason = f"The left slope is {before} and the right slope is {after}. " + (
            "They agree." if before == after else "The derivative does not exist."
        )
    return [
        _number(
            "A",
            "signed-area",
            rf"Evaluate $\int_{{{a}}}^{{{b}}} f(x)\,dx$.",
            area,
            "Split at corners. Contributions below the axis are negative.",
            r"Multiply each width by the mean of its endpoint heights. "
            + ("Negate for reversed bounds. " if a > b else "")
            + rf"The signed sum is ${terms}={area}$.",
            3,
        ),
        _number(
            "B",
            "riemann-limit",
            rf"Evaluate ${limit}$.",
            scale * partial,
            "Use the spacing of the sample points to recover the interval and the width of one slice.",
            rf"The right endpoints cover $[{lo},{hi}]$ with spacing ${width}/n$. The coefficient is ${scale}$ times this spacing, so the limit is ${scale}\cdot({partial})={scale * partial}$.",
            3,
        ),
        _number(
            "C",
            "accumulation-argmax",
            rf"At what $x$ does $g$ attain its absolute maximum on $[0,{n}]$?",
            winner,
            "Compare endpoints with points where the integrand changes from positive to negative.",
            rf"Since $g'=f$, compare signed areas at the endpoints and zeros of $f$. The greatest is $g({winner})={peak}$, so enter ${winner}$.",
            3,
        ),
        _number(
            "D",
            "accumulation-curvature",
            rf"Compute $g''({query})$. Use DNE if undefined.",
            slope,
            "Differentiate the accumulation function twice. Which feature of the graph remains?",
            rf"By the fundamental theorem, $g''({query})=f'({query})$. " + reason,
            3,
        ),
    ]


_AXES = {"x": "x (m)", "v": "v (m/s)", "a": "a (m/s^2)"}


def _phys_intro(order, v0):
    acc = "ABC"[order.index("a")]
    return (
        f"Three particles move along the same axis. Each graph shows a different quantity. "
        f"Particle {acc} starts at $t=0$ with velocity ${v0}$ m/s."
    )


def _phys_world(rng):
    points, shape = _shape(rng)
    order = "".join(rng.sample("xva", 3))
    t = rng.choice([x + 1 for (x, y), (_, v) in itertools.pairwise(points) if y != v])
    v0, x0 = (rng.choice([-4, -3, -2, 1, 2, 3, 4]) for _ in range(2))
    offset = rng.choice([0, 2])
    params = {
        "order": order,
        "t": t,
        "v0": v0,
        "x0": x0,
        "offset": offset,
        "slot": rng.randrange(5),
    }
    graphs = []
    for label, axis in zip("ABC", order):
        sign = rng.choice([-1, 1])
        graphs.append(
            {
                "label": label,
                "xLabel": "t (s)",
                "yLabel": _AXES[axis],
                "points": [[x, sign * y] for x, y in points],
            }
        )
    world = {
        "kind": "graph",
        "graphs": graphs,
        "params": params,
        "intro": _phys_intro(order, v0),
    }
    mode = "offset" if offset else "origin"
    return world, f"motion:{shape}:{order}:{mode}"


def _phys_parts(world, audit):
    p = world["params"]
    t, v0, x0, offset = p["t"], p["v0"], p["x0"], p["offset"]
    order = p["order"]
    labels = dict(zip(order, "ABC"))
    points = {axis: graph["points"] for axis, graph in zip(order, world["graphs"])}
    if not 0 <= offset <= points["v"][-1][0]:
        raise ValueError("bad time")
    if audit:
        slope, height, _ = _audit_values(points["x"], t)
        other_slope, velocity, positions = _audit_values(points["v"], t)
        _, acceleration, velocities = _audit_values(points["a"], t)
        change = velocities[t]
        displacement = positions[t] - positions[offset]
    else:
        slope, height = _slope_value(points["x"], t)
        other_slope, velocity = _slope_value(points["v"], t)
        _, acceleration = _slope_value(points["a"], t)
        change = _area(points["a"], 0, t)
        displacement = _area(points["v"], offset, t)
    correct = {"x": slope, "v": velocity, "a": v0 + change}

    def display(values):
        return "$(" + ", ".join(str(values[axis]) for axis in order) + ")$"

    # Offer plausible combinations of misconceptions. No column is correct
    # in all but one row. Comparing option frequencies should not solve it.
    wrong_x = height if height != slope else -slope
    wrong_v = other_slope if other_slope != velocity else -velocity
    wrong_a = acceleration if acceleration != correct["a"] else change
    errors = [
        {"a": change},
        {"x": wrong_x, "v": wrong_v},
        {"v": wrong_v, "a": wrong_a},
        {"x": wrong_x, "a": change},
    ]
    answer = display(correct)
    options = [display(correct | error) for error in errors]
    if len(set(options + [answer])) != 5:
        raise ValueError("too few distinct distractors")
    options.insert(p["slot"], answer)
    first = {
        "id": "A",
        "operation": "velocity-tuple",
        "kind": "choice",
        "points": 5,
        "dependencies": [],
        "prompt": rf"At $t={t}$ s, which tuple gives $(v_A,v_B,v_C)$ in m/s?",
        "options": options,
        "answer": answer,
        "constructed": [
            {"label": label, "answer": str(correct[axis])}
            for label, axis in zip("ABC", order)
        ],
        "hint": "Check the vertical axes. Velocity may require a slope, a direct reading, or a signed area.",
        "explanation": (
            rf"Position graph {labels['x']} has slope ${slope}$. "
            rf"Velocity graph {labels['v']} reads ${velocity}$. "
            rf"For {labels['a']}, add the acceleration area to the initial velocity: "
            rf"${v0}+({change})={correct['a']}$ m/s."
        ),
    }
    second = _number(
        "B",
        "displacement-offset",
        rf"Particle {labels['v']} is at $x={x0}$ m when $t={offset}$ s. Find its position in meters at $t={t}$ s.",
        x0 + displacement,
        "Accumulate signed area from the time when the position is known. Check the order of the bounds.",
        rf"From ${offset}$ s to ${t}$ s the velocity integral is ${displacement}$ m. Add the known position to get ${x0}+({displacement})={x0 + displacement}$ m.",
        5,
    )
    return [first, second]


def generate(course: str, seed: int) -> dict:
    """Produce a repeatable proposal. The release gate must also call verify."""
    if course not in ("math125", "phys121"):
        raise ValueError(f"unknown graph course: {course}")
    rng = Random(seed)
    world_fn, parts_fn = (
        (_math_world, _math_parts)
        if course == "math125"
        else (_phys_world, _phys_parts)
    )
    for _ in range(32):
        try:
            world, fingerprint = world_fn(rng)
            parts = parts_fn(world, False)
        except ValueError:
            continue
        return {"world": world, "parts": parts, "structuralFingerprint": fingerprint}
    raise ValueError("no valid graph found")


def verify(instance: dict) -> bool:
    """Fail closed on malformed graphs, changed keys, or ambiguous extrema."""
    try:
        world = instance["world"]
        graphs = world["graphs"]
        if world["kind"] != "graph" or len(graphs) not in (1, 3):
            return False
        for graph in graphs:
            if any(
                type(c) is not int or abs(c) > 10
                for pair in graph["points"]
                for c in pair
            ):
                return False
        if len(graphs) == 1:
            if graphs[0]["xLabel"] != "x" or graphs[0]["yLabel"] != "f(x)":
                return False
            if world["intro"] != _math_intro(graphs[0]["points"][-1][0]):
                return False
            expected = _math_parts(world, True)
        else:
            order = world["params"]["order"]
            if sorted(order) != sorted("xva"):
                return False
            if world["intro"] != _phys_intro(order, world["params"]["v0"]):
                return False
            for label, axis, graph in zip("ABC", order, graphs):
                if (graph["label"], graph["xLabel"], graph["yLabel"]) != (
                    label,
                    "t (s)",
                    _AXES[axis],
                ):
                    return False
            expected = _phys_parts(world, True)
        return expected == instance["parts"]
    except (
        ArithmeticError,
        IndexError,
        KeyError,
        TypeError,
        ValueError,
        StopIteration,
    ):
        return False
