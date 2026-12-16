import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Flag,
  Lightbulb,
  Clock3,
  MoreHorizontal,
  ChevronRight,
  ChevronLeft,
  GraduationCap,
  Copy,
  EyeOff,
  Keyboard,
} from "lucide-react";
import {
  blank,
  selectNext,
  type Session,
  type Page,
  type Course,
  type Question,
  type Attempt,
  type Part,
} from "../../packages/core";
import { grade, explain } from "../../packages/grading";
import { GraphView, Input, Rich } from "../../packages/interactions/index";
import { Dialog, Coverage } from "./Dialog";
const labels = {
  correct: "Correct",
  incorrect: "Needs work",
  "invalid-input": "Check input",
  ungraded: "Self-check",
};
const rubric = [
  "I made a specific, debatable claim.",
  "I used two distinct pieces of historical evidence.",
  "I explained how each supports the claim.",
  "I addressed a credible alternative interpretation.",
];
function time(s: number) {
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
function Given({ q }: { q: Question }) {
  const w = q.world;
  return (
    <>
      <p>
        <Rich text={w.intro} />
      </p>
      {w.kind === "memory" && (
        <pre>
          <code>{w.code}</code>
        </pre>
      )}
      {w.kind === "graph" &&
        w.graphs.map((g) => <GraphView key={g.label} graph={g} />)}
    </>
  );
}
function sample(q: Question): Record<string, string> {
  const p = q.parts[0];
  if (p.layout) return { cells: p.layout.cells.slice(0, 8).join(",") };
  if (p.kind === "choice" && p.constructed)
    return { A0: p.constructed[0].answer };
  return { [p.id]: p.answer };
}
function feedback(q: Question, p: Part, page: Page, constructed: boolean) {
  const g = explain(q, p, page.answers, constructed);
  return (
    <aside tabIndex={-1} className={"feedback " + g.result}>
      <strong>{labels[g.result]}</strong> {g.detail}
      {p.kind === "essay" ? (
        <>
          <p>{p.explanation}</p>
          {rubric.map((t) => (
            <label key={t}>
              <input type="checkbox" />
              {t}
            </label>
          ))}
        </>
      ) : (
        <details open={g.result !== "correct"}>
          <summary>Worked solution</summary>
          {p.layout && (
            <div className="solutionCells">
              {p.layout.cells.map((v, i) => (
                <span title={v + " at " + i} key={i}>
                  {v === "internal" ? "I" : v === "tail" ? "T" : v}
                </span>
              ))}
            </div>
          )}
          <Rich text={g.explanation} />
          <p>
            Answer · <Rich text={p.answer} />
          </p>
        </details>
      )}
    </aside>
  );
}
type Props = {
  course: Course;
  bank: Question[];
  session: Session;
  history: Attempt[];
  theme: React.ReactNode;
  onHome: () => void;
  restart: () => void;
  persist: (s: Session, h: Attempt[]) => void;
};
export function Practice({
  course,
  bank,
  session: s,
  history,
  theme,
  onHome,
  restart,
  persist,
}: Props) {
  const [modal, setModal] = useState(""),
    [hide, setHide] = useState(false),
    [copied, setCopied] = useState(false);
  const [remaining, tick] = useState(s.remaining);
  const mock = s.mode === "mock",
    essay = course.engine === "essay",
    review = s.finished && modal === "review";
  const page = s.pages[s.index] ?? blank(bank[0]),
    q = bank.find((item) => item.id === page.id)!;
  const final = s.index >= Math.floor(s.total * 0.8) && s.total > 1;
  const clock = useRef({
    elapsed: 0,
    last: Date.now(),
    remaining: s.remaining,
  });
  const checked = page.checked || s.finished;
  const current = useRef<HTMLDivElement>(null);
  function synced() {
    const now = Date.now();
    const delta = document.hidden && !mock ? 0 : now - clock.current.last;
    clock.current.last = now;
    clock.current.elapsed += Math.max(0, delta);
    if (mock)
      clock.current.remaining = Math.max(
        0,
        s.minutes * 60 - (now - s.started) / 1000,
      );
    else
      clock.current.remaining = Math.max(
        0,
        clock.current.remaining - Math.max(0, delta) / 1000,
      );
    return {
      ...s,
      remaining: Math.ceil(clock.current.remaining),
      pages: s.pages.map((p, i) =>
        i === s.index ? { ...p, ms: p.ms + clock.current.elapsed } : p,
      ),
    };
  }
  function put(next: Session, log = history) {
    clock.current.elapsed = 0;
    persist(next, log);
  }
  function patch(change: Partial<Page>, changes: Partial<Session> = {}) {
    const next = synced();
    if (mock && next.remaining <= 0 && !s.finished) {
      mark(true);
      return;
    }
    next.pages[s.index] = { ...next.pages[s.index], ...change };
    put({ ...next, ...changes });
  }
  function response(key: string, v: string) {
    patch({ answers: { ...page.answers, [key]: v } });
  }
  function mark(complete = false) {
    if (s.finished || (!mock && checked && !complete)) return;
    const next = synced(),
      log = [...history];
    next.pages = next.pages.map((p) => ({ ...p }));
    for (const p of next.pages) {
      if (p.checked) continue;
      const item = bank.find((b) => b.id === p.id)!;
      for (const part of item.parts) {
        const { result, detail } = grade(item, part, p.answers, s.constructed);
        log.push({
          instanceId: p.id,
          partId: part.id,
          response: p.answers,
          result,
          assisted: p.assisted || p.hints.length > 0,
          activeTimeMs: Math.round(p.ms / item.parts.length),
          timestamp: new Date().toISOString(),
          operation: part.operation,
          structuralFingerprint: item.structuralFingerprint,
          error: detail,
        });
      }
      p.checked = true;
    }
    next.finished = complete || mock;
    put(next, log);
    setModal("");
    requestAnimationFrame(() => {
      if (next.finished) window.scrollTo(0, 0);
      else {
        const target =
          current.current?.querySelector<HTMLElement>(
            ".feedback:not(.correct)",
          ) ?? current.current?.querySelector<HTMLElement>(".feedback");
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: "center" });
      }
    });
  }
  function move(i: number) {
    const next = synced();
    next.index = i;
    put(next);
    window.scrollTo(0, 0);
  }
  function advance() {
    if (mock) {
      if (s.index === s.total - 1) setModal("submit");
      else move(s.index + 1);
      return;
    }
    if (!checked) {
      mark();
      return;
    }
    if (s.index === s.total - 1) {
      mark(true);
      return;
    }
    const next = synced();
    const item = selectNext(
      bank,
      history,
      s.pages.map((p) => p.id),
      s.index + 1 >= Math.floor(s.total * 0.8),
    );
    next.pages.push(blank(item));
    next.index++;
    put(next);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    if (s.finished) return;
    if (mock && Date.now() - s.started >= s.minutes * 60000) {
      mark(true);
      return;
    }
    const handle = window.setInterval(() => {
      const r = synced();
      if (r.remaining !== remaining) tick(r.remaining);
      if (clock.current.elapsed >= 10000 && (!mock || r.remaining > 0)) put(r);
      if (mock && r.remaining <= 0) mark(true);
    }, 1000);
    const visibility = () => {
      if (document.hidden) put(synced());
      else clock.current.last = Date.now();
    };
    function key(e: KeyboardEvent) {
      if (
        !modal &&
        e.key === "Enter" &&
        (e.ctrlKey || e.metaKey) &&
        !e.repeat &&
        !e.isComposing
      ) {
        e.preventDefault();
        advance();
      }
    }
    document.addEventListener("visibilitychange", visibility);
    document.addEventListener("keydown", key);
    return () => {
      window.clearInterval(handle);
      document.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", visibility);
    };
  });
  const scores = (s.finished ? s.pages : []).flatMap((p) => {
    const item = bank.find((x) => x.id === p.id)!;
    return item.parts.map((part) => ({
      ok: grade(item, part, p.answers, s.constructed).result === "correct",
      assisted: p.assisted || p.hints.length > 0,
      kind: part.operation,
    }));
  });
  const report = JSON.stringify(
    {
      instance: q.id,
      version: q.familyVersion,
      seed: q.seed,
      pack: course.sha256,
    },
    null,
    2,
  );
  const back = () => {
    if (!s.finished) put(synced());
    onHome();
  };
  const missed = history
    .slice(-q.parts.length)
    .some((a) => a.result === "incorrect");
  return (
    <div className="study" ref={current}>
      <header>
        <div className="wrap row between">
          <button onClick={back}>
            <ArrowLeft />
            {course.code}
          </button>
          <div className="row headtools">
            {!s.finished && (
              <button
                onClick={() => setHide(!hide)}
                aria-label={hide ? "Show timer" : "Hide timer"}
              >
                {hide ? (
                  <EyeOff />
                ) : (
                  <>
                    <Clock3 />
                    {time(remaining)}
                  </>
                )}
              </button>
            )}
            {!essay && (
              <button className="mobileGiven" onClick={() => setModal("given")}>
                {q.world.kind === "memory" ? "Code" : "Graphs"}
              </button>
            )}
            {!mock && (
              <button aria-label="Reference" onClick={() => setModal("ref")}>
                <BookOpen />
                <span>Reference</span>
              </button>
            )}
            <button aria-label="Study options" onClick={() => setModal("more")}>
              <MoreHorizontal />
            </button>
            {theme}
          </div>
        </div>
      </header>
      {s.finished && !review ? (
        <main className="wrap summary">
          <div className="symbol">
            <GraduationCap />
          </div>
          <h1>Session complete</h1>
          <p>
            {course.code} · {course.topic} · {s.pages.length}{" "}
            {s.pages.length === 1 ? "problem" : "problems"}
          </p>
          {!essay && (
            <>
              <h2>
                {scores.filter((a) => a.ok && !a.assisted).length} of{" "}
                {scores.length} parts solved independently
              </h2>
              <p>
                {scores.filter((a) => a.ok && a.assisted).length} solved with
                help · {scores.filter((a) => !a.ok).length} to review
              </p>
            </>
          )}
          {s.pages.map((p, i) => (
            <button
              key={p.id}
              className="history row between"
              onClick={() => {
                move(i);
                setModal("review");
              }}
            >
              Problem {i + 1} {p.flag ? "· Flagged" : ""}
              <ChevronRight />
            </button>
          ))}
          <div className="row">
            <button onClick={back}>Change course</button>
            <button className="primary" onClick={restart}>
              Practice again <ArrowRight />
            </button>
          </div>
        </main>
      ) : (
        <main className="wrap workspace">
          <div className="row between">
            <span className="eyebrow">
              {review
                ? "Review"
                : mock
                  ? "Timed mock"
                  : final
                    ? "Independent practice"
                    : page.assisted || page.hints.length
                      ? "Guided practice"
                      : "Practice"}{" "}
              · {s.index + 1} of {s.total}
            </span>
            <button
              className="quiet"
              aria-pressed={page.flag}
              onClick={() => patch({ flag: !page.flag })}
            >
              <Flag />
              {page.flag ? "Flagged" : "Flag"}
            </button>
          </div>
          <progress
            max={s.total}
            value={s.index + 1}
            aria-label="Question progress"
          />
          <div className="workspaceGrid">
            <section className="facts">
              <h1>{course.topic}</h1>
              <Given q={q} />
              {!mock && !checked && !final && (
                <button
                  className="learn"
                  onClick={() => {
                    patch({ assisted: true });
                    setModal("learn");
                  }}
                >
                  <GraduationCap />
                  {missed ? "Review the method" : "Show a worked example"}
                </button>
              )}
              {q.world.kind === "graph" &&
                course.id === "phys121" &&
                !mock &&
                !checked &&
                s.index === 0 && (
                  <label className="toggle">
                    <input
                      type="checkbox"
                      checked={s.constructed}
                      onChange={() =>
                        patch({}, { constructed: !s.constructed })
                      }
                    />
                    Type values instead of choosing
                  </label>
                )}
              <small className="note">
                {essay
                  ? "Self-assessed · Historical format"
                  : "Checked answers · Preview"}{" "}
                · {course.assessment}
              </small>
            </section>
            <section className="parts">
              {q.parts.map((p) => (
                <article key={p.id}>
                  <div className="row between">
                    <b className="partHeading">Part {p.id}</b>
                    {!essay && <small>{p.points} pts</small>}
                  </div>
                  <p>
                    <Rich text={p.prompt} />
                  </p>
                  <fieldset aria-label={"Part " + p.id} disabled={checked}>
                    <Input
                      key={q.id + p.id}
                      q={q}
                      p={p}
                      a={page.answers}
                      change={response}
                      constructed={s.constructed}
                    />
                  </fieldset>
                  {checked
                    ? feedback(q, p, page, s.constructed)
                    : !mock &&
                      !final &&
                      (page.hints.includes(p.id) ? (
                        <div className="hint">
                          <Rich text={p.hint} />
                          <details>
                            <summary>Review the rule</summary>
                            {course.reference}
                          </details>
                        </div>
                      ) : (
                        <button
                          className="text"
                          onClick={() =>
                            patch({ hints: [...page.hints, p.id] })
                          }
                        >
                          <Lightbulb />
                          Hint
                        </button>
                      ))}
                </article>
              ))}
            </section>
          </div>
        </main>
      )}
      {(!s.finished || review) && (
        <div className="studybar">
          <div className="wrap row between">
            {review ? (
              <button onClick={() => setModal("")}>Back to results</button>
            ) : mock ? (
              <>
                <button disabled={!s.index} onClick={() => move(s.index - 1)}>
                  <ChevronLeft />
                  Back
                </button>
                <button onClick={() => setModal("jump")}>Questions</button>
              </>
            ) : (
              <button className="quiet" onClick={() => setModal("finish")}>
                End session
              </button>
            )}
            {!s.finished && (
              <button className="primary" onClick={advance}>
                {mock
                  ? s.index === s.total - 1
                    ? "Submit mock"
                    : "Next"
                  : checked
                    ? s.index === s.total - 1
                      ? "See results"
                      : "Next problem"
                    : essay
                      ? "Review rubric"
                      : "Check answers"}
                <ArrowRight />
              </button>
            )}
          </div>
        </div>
      )}
      {modal && !review && (
        <Dialog
          title={
            {
              given: "Problem details",
              learn: "Worked example",
              ref: "Quick reference",
              submit: "Submit this mock?",
              finish: "End practice?",
              more: "Study options",
              report: "Report an issue",
              coverage: "Practice coverage",
              jump: "All questions",
            }[modal] || ""
          }
          onClose={() => setModal(s.finished ? "review" : "")}
        >
          {modal === "learn" && (
            <>
              <p>{course.lesson}</p>
              <p>{course.tip}</p>
              {!essay && !Object.keys(page.answers).length && (
                <button
                  className="primary"
                  onClick={() => {
                    patch(
                      { answers: sample(q), assisted: true },
                      { constructed: s.constructed || course.id === "phys121" },
                    );
                    setModal("");
                  }}
                >
                  Fill the first step
                </button>
              )}
            </>
          )}
          {modal === "given" && <Given q={q} />}
          {modal === "ref" && (
            <>
              <p>{course.reference}</p>
              <p>{course.tip}</p>
            </>
          )}
          {modal === "submit" && (
            <>
              <p>
                Feedback will appear after submission. You have{" "}
                {
                  s.pages.filter((p) => !Object.values(p.answers).some(Boolean))
                    .length
                }{" "}
                untouched problems.
              </p>
              <button className="primary" onClick={() => mark(true)}>
                Submit all
              </button>
            </>
          )}
          {modal === "finish" && (
            <>
              <p>
                Keep completed attempts and discard this session’s unchecked
                work.
              </p>
              <button
                className="primary"
                onClick={() => {
                  persist(
                    {
                      ...s,
                      finished: true,
                      pages: s.pages.filter((p) => p.checked),
                      index: 0,
                    },
                    history,
                  );
                  onHome();
                }}
              >
                End session
              </button>
            </>
          )}
          {modal === "jump" &&
            s.pages.map((p, i) => (
              <button
                className="history"
                key={p.id}
                onClick={() => {
                  move(i);
                  setModal("");
                }}
              >
                Question {i + 1} {p.flag ? "· Flagged" : ""}{" "}
                {Object.keys(p.answers).length ? "· Started" : ""}
              </button>
            ))}
          {modal === "coverage" && <Coverage course={course} />}
          {modal === "more" && (
            <>
              <p>
                <Keyboard /> Ctrl or Cmd + Enter to{" "}
                {mock ? "advance" : "check or continue"}. Use arrows inside a
                grid and Space to apply a field.
              </p>
              <button className="history" onClick={() => setModal("coverage")}>
                Coverage and sources
              </button>
              <button className="history" onClick={() => setModal("report")}>
                Report an issue
              </button>
              {mock && !s.finished && (
                <button className="history" onClick={() => setModal("submit")}>
                  Submit mock
                </button>
              )}
            </>
          )}
          {modal === "report" && (
            <>
              <p>
                Include these details and a description in a project issue. Your
                answers are excluded.
              </p>
              <pre>{report}</pre>
              <button
                onClick={async () => {
                  await navigator.clipboard.writeText(report);
                  setCopied(true);
                }}
              >
                <Copy />
                {copied ? "Copied" : "Copy report"}
              </button>
            </>
          )}
        </Dialog>
      )}
    </div>
  );
}
