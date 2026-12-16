import type { Part, Question, Field, ResponseData, Result } from "../core";
export function numeric(raw: string): [bigint, bigint] | null {
  const s = raw.trim().replaceAll("−", "-");
  if (s.length > 64) return null;
  const m = s.match(
    /^([+-]?)(?:(\d+)\s*\/\s*(\d+)|(\d+)(?:\.(\d*))?|\.(\d+))$/,
  );
  if (!m) return null;
  const decimal = m[5] ?? m[6] ?? "";
  const denom = m[3] ? BigInt(m[3]) : 10n ** BigInt(decimal.length);
  return denom
    ? [
        BigInt((m[2] ?? m[4] ?? "0") + decimal) * (m[1] === "-" ? -1n : 1n),
        denom,
      ]
    : null;
}
export function compare(input: string, answer: string): Result {
  const x = numeric(input),
    y = numeric(answer);
  if (!y) return "ungraded";
  if (!x) return "invalid-input";
  return x[0] * y[1] === x[1] * y[0] ? "correct" : "incorrect";
}
// Restricted C grammar. Identifiers are case-sensitive. Never execute student code.
function member(s: string): string | undefined {
  const tokens = s.match(/->|\w+|[^\s]/g) ?? [];
  if (tokens.length > 48) return;
  let pos = 0;
  const eat = (t: string) => (tokens[pos] === t ? (++pos, true) : false);
  function parse(): string {
    let v = "";
    if (eat("*")) {
      const inner = parse();
      if (inner.startsWith("base:")) return "ptr:" + inner.slice(5);
      if (!inner.startsWith("ptr:")) throw Error();
      return "obj:" + inner.slice(4);
    }
    if (eat("(")) {
      v = parse();
      if (!eat(")")) throw Error();
    } else if (eat("items")) {
      if (eat("[")) {
        const i = tokens[pos++];
        if (!/^[0-5]$/.test(i) || !eat("]")) throw Error();
        v = "ptr:" + i;
      } else if (eat("+")) {
        const i = tokens[pos++];
        if (!/^[0-5]$/.test(i) || tokens[pos] !== ")") throw Error();
        v = "base:" + i;
      } else throw Error();
    } else throw Error();
    if (
      (v.startsWith("ptr:") && eat("->")) ||
      (v.startsWith("obj:") && eat("."))
    ) {
      if (!eat("p")) throw Error();
      return "field:" + v.slice(4);
    }
    return v;
  }
  try {
    const v = parse();
    if (pos === tokens.length && v.startsWith("field:")) return v;
  } catch {
    return;
  }
}
export function assignment(s: string) {
  const halves = s.trim().replace(/;$/, "").split("=");
  if (halves.length !== 2 || s.length > 256) return;
  const [a, b] = halves.map(member);
  return a && b ? a + "=" + b : undefined;
}
export function stride(fields: Field[], order: string[]) {
  if (order.length !== fields.length || new Set(order).size !== fields.length)
    return NaN;
  let n = 0;
  for (const name of order) {
    const f = fields.find((x) => x.name === name);
    if (!f) return NaN;
    n = Math.ceil(n / f.align) * f.align + f.size;
  }
  const align = Math.max(...fields.map((f) => f.align));
  return Math.ceil(n / align) * align;
}
export type Grade = { result: Result; detail: string };
const verdict = (ok: boolean, reason = ""): Grade => ({
  result: ok ? "correct" : "incorrect",
  detail: ok ? "" : reason,
});
const invalid = (detail: string): Grade => ({
  result: "invalid-input",
  detail,
});
export function grade(
  q: Question,
  p: Part,
  a: ResponseData,
  constructed = false,
): Grade {
  const value = (a[p.id] ?? "").trim();
  if (p.kind === "essay")
    return {
      result: "ungraded",
      detail: "Use the rubric to review your own argument.",
    };
  if (p.kind === "layout" && p.layout) {
    const cells = (a.cells || "").split(",");
    const bad = Array.from({ length: 40 }, (_, i) => i).find(
      (i) => (cells[i] || "") !== (p.layout!.cells[i] || ""),
    );
    if (bad !== undefined)
      return verdict(
        false,
        "Check byte " +
          bad +
          ". Expected " +
          (p.layout.cells[bad] || "an empty cell") +
          ".",
      );
    if (!numeric(a.internal || "") || !numeric(a.tail || ""))
      return invalid("Enter both padding counts, including zero.");
    if (compare(a.internal || "", String(p.layout.internal)) !== "correct")
      return verdict(false, "Recount the internal padding.");
    if (compare(a.tail || "", String(p.layout.tail)) !== "correct")
      return verdict(false, "Recount the tail padding.");
  }
  if (p.kind === "reorder" && q.world.kind === "memory") {
    const fields = q.world.fields,
      order = a.order?.split(",") ?? fields.map((f) => f.name);
    const size = stride(fields, order);
    if (size !== Number(p.answer))
      return verdict(false, "Your order occupies " + size + " bytes.");
    if (q.parts[0].answer !== p.answer && a.justify)
      return verdict(
        false,
        "An improvement is possible. Leave the justification blank.",
      );
    if (q.parts[0].answer === p.answer && a.justify !== "bound")
      return verdict(false, "Explain why no smaller order is possible.");
  }
  if (p.kind === "address") {
    if (!/^(?:0x)?[0-9a-f]{1,16}$/i.test(value))
      return invalid("Use a hexadecimal address.");
    return verdict(
      BigInt("0x" + value.replace(/^0x/i, "")) === BigInt(p.answer),
    );
  }
  if (p.kind === "expression") {
    if (!value) return invalid("Enter a C assignment.");
    const x = assignment(value);
    return x
      ? verdict(
          x === assignment(p.answer),
          "Check the direction of the assignment.",
        )
      : {
          result: "ungraded",
          detail:
            "Outside the supported grammar. Compare your expression with the example.",
        };
  }
  if (p.kind === "choice") {
    if (!constructed || !p.constructed)
      return value ? verdict(value === p.answer) : invalid("Select an option.");
    for (const [i, c] of p.constructed.entries()) {
      const r = compare(a[p.id + i] ?? "", c.answer);
      if (r !== "correct")
        return { result: r, detail: "Check " + c.label + "." };
    }
    return verdict(true);
  }
  if (p.operation === "accumulation-curvature") {
    const dne = value.toUpperCase() === "DNE";
    if (dne || p.answer === "DNE") {
      if (!dne && !numeric(value)) return invalid("Use a number or DNE.");
      return verdict(dne && p.answer === "DNE");
    }
  }
  const r = compare(value, p.answer);
  return r === "invalid-input"
    ? invalid("Enter a number, decimal or fraction.")
    : { result: r, detail: "" };
}
export function explain(
  q: Question,
  p: Part,
  a: ResponseData,
  constructed = false,
) {
  const g = grade(q, p, a, constructed);
  return { ...g, explanation: p.explanation };
}
