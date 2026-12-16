import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  Bank,
  CourseSchema,
  selectNext,
  type ResponseData,
} from "../packages/core";
import { assignment, compare, grade } from "../packages/grading";
const read = (name: string) =>
  JSON.parse(readFileSync(join("apps/web/public/packs", name), "utf8"));
const catalogs = CourseSchema.array().parse(read("index.json"));
it("rejects malformed input and distinguishes bases, arbitrary precision and C identifiers", () => {
  expect(compare("0x16", "16")).toBe("invalid-input");
  expect(compare("0.5", "1/2")).toBe("correct");
  expect(compare("90/0", "0")).toBe("invalid-input");
  expect(compare("0.00000001", "0")).toBe("incorrect");
  expect(assignment("ITEMS[2]->p = items[1]->p")).toBeUndefined();
  expect(assignment("(*items[2]).p = items[1]->p")).toEqual("field:2=field:1");
  expect(assignment("(*(items+2))->p = items[1]->p")).toEqual(
    "field:2=field:1",
  );
  expect(assignment("items[1]->p = items[2]->p;")).not.toEqual(
    "field:2=field:1",
  );
  expect(assignment("items[3]->p = (*items[2]).p; more()")).toBeUndefined();
});
it("spaces a failed configuration and retries it with a new instance", () => {
  const { items } = Bank.parse(
    read(catalogs.find((c) => c.id === "cse351")!.file),
  );
  const first = items[0];
  const used = [first.id];
  const attempts = (q: typeof first) =>
    q.parts.map((p) => ({
      instanceId: q.id,
      partId: p.id,
      response: {},
      result:
        p.id === "A" && q === first
          ? ("incorrect" as const)
          : ("correct" as const),
      assisted: false,
      activeTimeMs: 1000,
      timestamp: "",
      operation: p.operation,
      structuralFingerprint: q.structuralFingerprint,
    }));
  const history = attempts(first);
  for (let i = 0; i < 2; i++) {
    const next = selectNext(items, history, used);
    expect(next.structuralFingerprint).not.toBe(first.structuralFingerprint);
    used.push(next.id);
    history.push(...attempts(next));
  }
  const retry = selectNext(items, history, used);
  expect(retry.structuralFingerprint).toBe(first.structuralFingerprint);
  expect(retry.id).not.toBe(first.id);
});
it("accepts alternative optimal orders and rejects a wrong byte", () => {
  const q = Bank.parse(read(catalogs.find((c) => c.id === "cse351")!.file))
    .items[0];
  expect(grade(q, q.parts[1], { order: "n,s,c,p", B: "16" }).result).toBe(
    "correct",
  );
  expect(grade(q, q.parts[1], { order: "p,c,n,s", B: "16" }).result).toBe(
    "incorrect",
  );
  expect(grade(q, q.parts[0], { cells: "c" }).detail).toContain("byte 0");
});
for (const c of catalogs)
  it("validates all runtime answers for " + c.id, () => {
    const { course, items } = Bank.parse(read(c.file));
    expect(course).toBe(c.id);
    expect(items.length).toBe(c.count);
    expect(selectNext(items, [], [items[0].id]).id).not.toBe(items[0].id);
    for (const q of items) {
      const response: ResponseData = {};
      for (const p of q.parts) {
        response[p.id] = p.answer;
        if (p.layout)
          Object.assign(response, {
            cells: p.layout.cells.join(","),
            internal: String(p.layout.internal),
            tail: String(p.layout.tail),
          });
        if (p.order)
          Object.assign(response, {
            order: p.order.join(","),
            justify: q.parts[0].answer === p.answer ? "bound" : "",
          });
        p.constructed?.forEach((f, i) => (response[p.id + i] = f.answer));
        expect(grade(q, p, response).result).toBe(
          p.kind === "essay" ? "ungraded" : "correct",
        );
        if (p.kind === "essay") continue;
        expect(grade(q, p, response, true).result).toBe("correct");
        expect(grade(q, p, { ...response, [p.id]: "wrong" }).result).not.toBe(
          "correct",
        );
        for (const v of p.options ?? [])
          expect(grade(q, p, { [p.id]: v }).result).toBe(
            p.answer === v ? "correct" : "incorrect",
          );
      }
    }
  });
it("rejects incompatible schema", () =>
  expect(
    Bank.safeParse({ schema: 2, course: "math125", items: [] }).success,
  ).toBe(false));
