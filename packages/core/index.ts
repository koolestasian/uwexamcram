import { z } from "zod";
import { openDB } from "idb";

export const CourseSchema = z.object({
  id: z.string(),
  version: z.number(),
  code: z.string(),
  title: z.string(),
  topic: z.string(),
  assessment: z.string(),
  scope: z.string(),
  offering: z.string(),
  engine: z.enum(["essay", "memory", "graph"]),
  operations: z.array(z.string()),
  reference: z.string(),
  lesson: z.string(),
  tip: z.string(),
  relevance: z.string(),
  reviewed: z.boolean(),
  file: z.string().regex(/^[a-z0-9-]+\.json$/),
  sha256: z.string(),
  count: z.number(),
  sources: z.array(
    z.object({ url: z.url(), id: z.string(), observed: z.string() }),
  ),
});
export type Course = z.infer<typeof CourseSchema>;
const FieldSchema = z.object({
  name: z.string(),
  type: z.string(),
  size: z.number(),
  align: z.number(),
});
const GraphSchema = z.object({
  label: z.string(),
  xLabel: z.string(),
  yLabel: z.string(),
  points: z.array(z.tuple([z.number(), z.number()])).min(2),
});
export type Graph = z.infer<typeof GraphSchema>;
export type Field = z.infer<typeof FieldSchema>;
const World = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("memory"),
    intro: z.string(),
    fields: z.array(FieldSchema),
    code: z.string(),
  }),
  z.object({
    kind: z.literal("graph"),
    intro: z.string(),
    graphs: z.array(GraphSchema),
  }),
  z.object({ kind: z.literal("essay"), intro: z.string() }),
]);
const PartSchema = z.object({
  id: z.string(),
  operation: z.string(),
  prompt: z.string(),
  hint: z.string(),
  explanation: z.string(),
  points: z.number(),
  dependencies: z.array(z.string()),
  kind: z.enum([
    "layout",
    "reorder",
    "address",
    "expression",
    "number",
    "choice",
    "essay",
  ]),
  answer: z.string().default(""),
  options: z.array(z.string()).optional(),
  constructed: z
    .array(z.object({ label: z.string(), answer: z.string() }))
    .optional(),
  layout: z
    .object({
      cells: z.array(z.string()),
      internal: z.number(),
      tail: z.number(),
      size: z.number(),
    })
    .optional(),
  order: z.array(z.string()).optional(),
});
export type Part = z.infer<typeof PartSchema>;
export const QuestionSchema = z.object({
  id: z.string(),
  familyId: z.string(),
  familyVersion: z.string(),
  seed: z.string(),
  world: World,
  parts: z.array(PartSchema).min(1),
  structuralFingerprint: z.string(),
  evidenceIds: z.array(z.string()),
  verification: z.object({
    status: z.enum(["verified", "reviewed", "self-assessed"]),
    oracle: z.string(),
  }),
});
export const Bank = z.object({
  schema: z.literal(1),
  course: z.string(),
  items: z.array(QuestionSchema).min(1),
});
export type Question = z.infer<typeof QuestionSchema>;
export type ResponseData = Record<string, string>;
export type Result = "correct" | "incorrect" | "invalid-input" | "ungraded";
export type Attempt = {
  instanceId: string;
  partId: string;
  response: ResponseData;
  result: Result;
  assisted: boolean;
  activeTimeMs: number;
  timestamp: string;
  operation: string;
  structuralFingerprint: string;
  error?: string;
};
export type Page = {
  id: string;
  answers: ResponseData;
  hints: string[];
  checked: boolean;
  flag: boolean;
  assisted: boolean;
  ms: number;
};
export type Session = {
  mode: "practice" | "mock";
  revision: string;
  minutes: number;
  remaining: number;
  started: number;
  pages: Page[];
  index: number;
  total: number;
  finished: boolean;
  constructed: boolean;
};
export type Store = { history: Attempt[]; session?: Session };
export type Records = Record<string, Store>;
export const blank = (q: Question): Page => ({
  id: q.id,
  answers: {},
  hints: [],
  checked: false,
  assisted: false,
  flag: false,
  ms: 0,
});
export function selectNext(
  items: Question[],
  history: Attempt[],
  used: string[],
  final = false,
) {
  const recent = new Set(
    history
      .slice(-items[0].parts.length * 2)
      .map((a) => a.structuralFingerprint),
  );
  for (const q of items)
    if (used.slice(-2).includes(q.id)) recent.add(q.structuralFingerprint);
  const seen = new Set(history.map((a) => a.instanceId));
  const candidates = items.filter((q) => !used.includes(q.id));
  const fresh = candidates.filter((q) => !seen.has(q.id));
  const pool = fresh.length ? fresh : candidates;
  const stats = new Map<string, Attempt[]>();
  for (const a of history) {
    const group = stats.get(a.operation) ?? [];
    group.push(a);
    stats.set(a.operation, group);
  }
  function value(q: Question) {
    const prior = history.findLastIndex(
      (a) => a.structuralFingerprint === q.structuralFingerprint,
    );
    const due =
      prior >= 0 &&
      !recent.has(q.structuralFingerprint) &&
      history
        .slice(0, prior + 1)
        .filter((a) => a.instanceId === history[prior].instanceId)
        .slice(-q.parts.length)
        .some((a) => a.result === "incorrect" || a.assisted);
    const score = q.parts.reduce((sum, p) => {
      const trials = stats.get(p.operation) ?? [];
      const misses = trials.filter(
        (a) => a.result !== "correct" || a.assisted,
      ).length;
      const error = (misses + 1) / (trials.length + 2);
      const prerequisite =
        1 + q.parts.filter((b) => b.dependencies.includes(p.id)).length * 0.2;
      const time =
        trials.reduce((n, a) => n + a.activeTimeMs, 60000) /
        (trials.length + 1);
      return (
        sum +
        ((p.points || 1) * error * prerequisite) / Math.max(0.5, time / 60000)
      );
    }, 0);
    return (
      score *
      (recent.has(q.structuralFingerprint)
        ? 0.05
        : due && !final
          ? 1.5
          : prior < 0
            ? 1.3
            : 1)
    );
  }
  return pool.map((q) => ({ q, v: value(q) })).sort((a, b) => b.v - a.v)[0].q;
}
export async function loadPack(course: Course) {
  const raw = await (await fetch(import.meta.env.BASE_URL + "packs/" + course.file)).arrayBuffer();
  if (crypto.subtle) {
    const digest = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", raw)),
      (x) => x.toString(16).padStart(2, "0"),
    ).join("");
    if (digest !== course.sha256)
      throw Error("Course file changed. Reload to update.");
  }
  const data = Bank.parse(JSON.parse(new TextDecoder().decode(raw)));
  if (data.course !== course.id || data.items.length !== course.count)
    throw Error("Incompatible course file");
  return data.items;
}
export const readIndex = async () =>
  CourseSchema.array().parse(await (await fetch(import.meta.env.BASE_URL + "packs/index.json")).json());
const db = () =>
  openDB("uwexamcram", 1, {
    upgrade(db) {
      db.createObjectStore("progress");
    },
  });
let queue = Promise.resolve();
const pending = "uwexamcram:pending";
export async function readAll(): Promise<Records> {
  const draft = localStorage.getItem(pending);
  if (draft) {
    const all = JSON.parse(draft) as Records;
    await save(all);
    return all;
  }
  return (await (await db()).get("progress", "local")) ?? {};
}
export function save(all: Records) {
  // Synchronous recovery journal covers a reload before the IndexedDB transaction commits.
  let snapshot = "";
  try {
    snapshot = JSON.stringify(all);
    localStorage.setItem(pending, snapshot);
  } catch {
    snapshot = "";
  }
  queue = queue
    .catch(() => {})
    .then(async () => {
      await (await db()).put("progress", all, "local");
      if (snapshot && localStorage.getItem(pending) === snapshot)
        localStorage.removeItem(pending);
    });
  return queue;
}
