import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  History,
  Cpu,
  ChartSpline,
  Orbit,
  Landmark,
  Check,
  SlidersHorizontal,
  BookOpen,
  Timer,
  X,
  Moon,
  Sun,
  Download,
  Trash2,
  ChevronRight,
  Info,
  Search,
  RotateCcw,
} from "lucide-react";
import {
  blank,
  readAll,
  readIndex,
  loadPack,
  save,
  selectNext,
  type Course,
  type Question,
  type Records,
  type Session,
} from "../../packages/core";
import { Campus } from "./Campus";
import { Dialog, Coverage } from "./Dialog";
import { Practice } from "./Practice";
import "katex/dist/katex.min.css";
import "./style.css";

const icons: Record<string, typeof Cpu> = {
  cse351: Cpu,
  math125: ChartSpline,
  phys121: Orbit,
  hstaa432: Landmark,
};
const browse = (to: string) => {
  history.pushState(null, "", import.meta.env.BASE_URL + to.replace(/^\//, ""));
  window.dispatchEvent(new Event("popstate"));
  window.scrollTo(0, 0);
};
const here = () => location.pathname.slice(import.meta.env.BASE_URL.length).split("/").slice(0, 2);
function App() {
  const [courses, setCourses] = useState<Course[]>([]),
    [records, setRecords] = useState<Records>({}),
    [id, setId] = useState("cse351");
  const [[route, mode], setRoute] = useState(here);
  const [bank, setBank] = useState<Question[]>([]),
    [error, setError] = useState(""),
    [warning, setWarning] = useState("");
  const [minutes, setMinutes] = useState(30),
    [custom, setCustom] = useState(false),
    [mock, setMock] = useState(false);
  const [modal, setModal] = useState(""),
    [dark, setDark] = useState(() => {
      try {
        return localStorage.getItem("theme") === "dark";
      } catch {
        return false;
      }
    }),
    [search, setSearch] = useState(false),
    [query, setQuery] = useState("");
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {
      /* Theme stays in memory. */
    }
  }, [dark]);
  useEffect(() => {
    const nav = () => {
      setRoute(here());
      setModal("");
    };
    window.addEventListener("popstate", nav);
    Promise.all([
      readIndex(),
      readAll().catch(() => {
        setWarning(
          "Storage unavailable. Progress will last for this visit only.",
        );
        return {} as Records;
      }),
    ])
      .then(([cs, rec]) => {
        setCourses(cs);
        setRecords(rec);
        const latest = Object.keys(rec).sort(
          (a, b) =>
            (rec[b].session?.started ?? 0) - (rec[a].session?.started ?? 0),
        )[0];
        const current = here()[0] || latest;
        setId(cs.some((c) => c.id === current) ? current : cs[0].id);
        if (current && rec[current]?.session)
          setMock(rec[current].session?.mode === "mock");
      })
      .catch(() =>
        setError(
          "Course packs could not be opened. Compile the packs and reload.",
        ),
      );
    return () => window.removeEventListener("popstate", nav);
  }, []);
  const course = courses.find((c) => c.id === (route || id)) ?? courses[0];
  const record = records[course?.id] ?? { history: [] };
  const session =
    record.session?.revision === course?.sha256 ? record.session : undefined;
  const path = mock ? "mock" : "practice";
  function update(next: Records) {
    setRecords(next);
    save(next).catch(() =>
      setWarning("Unable to save progress on this device."),
    );
  }
  function begin(
    c: Course,
    pages: Question[],
    m: Session["mode"],
    force = false,
  ) {
    const r = records[c.id] ?? { history: [] };
    if (
      !force &&
      r.session &&
      r.session.mode === m &&
      r.session.revision === c.sha256
    )
      return;
    const total = Math.max(
      1,
      Math.min(
        pages.length,
        Math.floor(
          minutes / (c.engine === "essay" ? 20 : c.engine === "memory" ? 7 : 5),
        ),
      ),
    );
    const first = selectNext(pages, r.history, []);
    const qs = [first];
    if (m === "mock")
      while (qs.length < total)
        qs.push(
          selectNext(
            pages,
            r.history,
            qs.map((q) => q.id),
          ),
        );
    update({
      ...records,
      [c.id]: {
        ...r,
        session: {
          mode: m,
          revision: c.sha256,
          minutes,
          remaining: minutes * 60,
          started: Date.now(),
          pages: qs.map(blank),
          index: 0,
          total,
          finished: false,
          constructed: false,
        },
      },
    });
  }
  useEffect(() => {
    if (!course || !route) return;
    if (session && !session.finished && mode !== session.mode) {
      setMock(session.mode === "mock");
      browse("/");
      return;
    }
    if (course.id !== route || !["practice", "mock"].includes(mode)) {
      setQuery(route);
      setSearch(true);
      browse("/");
      return;
    }
    let active = true;
    setId(course.id);
    setMock(mode === "mock");
    setBank([]);
    loadPack(course)
      .then((items) => {
        if (active) {
          begin(course, items, mode as Session["mode"]);
          setBank(items);
        }
      })
      .catch((e) => setError(String(e)));
    return () => {
      active = false;
    };
  }, [course, mode, route]);
  function start() {
    if (session && !session.finished && session.mode !== path) {
      setModal("replace");
      return;
    }
    if (session?.finished)
      update({ ...records, [course.id]: { history: record.history } });
    browse("/" + course.id + "/" + path);
  }
  if (error)
    return (
      <main className="wrap">
        <p role="alert">{error}</p>
        <button onClick={() => location.reload()}>Reload</button>
      </main>
    );
  if (!course) return <p className="loading">Opening your study space…</p>;
  const resume = session && !session.finished && session.mode === path;
  const filtered = courses.filter((c) =>
    (c.code + c.title + c.topic)
      .toLowerCase()
      .replaceAll(" ", "")
      .includes(query.toLowerCase().replaceAll(" ", "")),
  );
  const theme = (
    <button
      aria-label={dark ? "Light mode" : "Dark mode"}
      className="theme"
      onClick={() => setDark(!dark)}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
  return (
    <>
      {warning && (
        <div className="warning" role="status">
          {warning}
        </div>
      )}
      {route ? (
        bank[0]?.familyId === course.id && session?.mode === mode ? (
          <Practice
            key={session.started}
            {...{ course, bank, session, theme }}
            history={record.history}
            onHome={() => browse("/")}
            restart={() => begin(course, bank, session.mode, true)}
            persist={(s, h) =>
              update({ ...records, [course.id]: { session: s, history: h } })
            }
          />
        ) : (
          <p className="loading">Loading practice…</p>
        )
      ) : (
        <>
          <header>
            <div className="wrap row between">
            <a className="brand row" href={import.meta.env.BASE_URL}>
                <img src={import.meta.env.BASE_URL + "mark.svg"} alt="" />
                uwexamcram
              </a>
              <div className="row headtools">
                <button onClick={() => setModal("history")}>
                  <History /> Study history
                </button>
                {theme}
              </div>
            </div>
          </header>
          <main className="wrap home">
            <section className="hero">
              <div>
                <h1>
                  What are you
                  <br />
                  <em>studying for?</em>
                </h1>
              </div>
              <Campus />
            </section>
            <section className="courses">
              <div className="row between choose">
                <h2>Choose a course</h2>
                {search ? (
                  <div className="row">
                    <input
                      type="search"
                      aria-label="Search courses"
                      autoFocus
                      placeholder="Find a course"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                    <button
                      aria-label="Close search"
                      onClick={() => {
                        setQuery("");
                        setSearch(false);
                      }}
                    >
                      <X />
                    </button>
                  </div>
                ) : (
                  <button className="quiet" onClick={() => setSearch(true)}>
                    <Search /> Search courses
                  </button>
                )}
              </div>
              <div className="cards">
                {filtered.map((c) => {
                  const Icon = icons[c.id];
                  return (
                    <button
                      key={c.id}
                      className={"course " + c.id}
                      aria-pressed={course.id === c.id}
                      onClick={() => {
                        setId(c.id);
                        setMock(records[c.id]?.session?.mode === "mock");
                      }}
                    >
                      <span className="row between">
                        <span className="symbol">
                          <Icon />
                        </span>
                        <span className="radio">
                          {course.id === c.id && <Check />}
                        </span>
                      </span>
                      <strong>{c.code}</strong>
                      <span>{c.title}</span>
                    </button>
                  );
                })}
              </div>
              {!filtered.length ? (
                <div className="empty">
                  <h3>No course pack yet</h3>
                  <p>
                    Browse the four available practice sets or use your course’s
                    official review materials.
                  </p>
                  <button onClick={() => setQuery("")}>Show all courses</button>
                </div>
              ) : null}
            </section>
            {filtered.some((c) => c.id === course.id) ? (
              <section className="setup">
                <div className="setupTop row between">
                  <div className="row">
                    <div className="modes">
                      <button
                        aria-pressed={!mock}
                        onClick={() => setMock(false)}
                      >
                        <BookOpen />
                        Practice
                      </button>
                      <button aria-pressed={mock} onClick={() => setMock(true)}>
                        <Timer />
                        Timed mock
                      </button>
                    </div>
                  </div>
                  <button
                    className="scope quiet"
                    onClick={() => setModal("coverage")}
                  >
                    {course.topic}
                    <Info />
                  </button>
                </div>
                <div className="row between timeRow">
                  <div>
                    <h3>
                      {resume
                        ? "Session in progress"
                        : "How much time do you have?"}
                    </h3>
                    {resume ? (
                      <p>
                        {session.minutes} min · Question {session.index + 1} of{" "}
                        {session.total}{" "}
                        <button
                          className="text"
                          onClick={() => setModal("replace")}
                        >
                          <RotateCcw />
                          Start over
                        </button>
                      </p>
                    ) : (
                      <div className="row durations">
                        {[30, 120, 360].map((v, i) => (
                          <button
                            key={v}
                            aria-pressed={!custom && minutes === v}
                            onClick={() => {
                              setCustom(false);
                              setMinutes(v);
                            }}
                          >
                            {["30 min", "2 hours", "6 hours"][i]}
                          </button>
                        ))}
                        {custom ? (
                          <label className="row">
                            <input
                              autoFocus
                              aria-label="Minutes"
                              type="number"
                              min={1}
                              max={1440}
                              value={minutes || ""}
                              onChange={(e) =>
                                setMinutes(Number(e.target.value))
                              }
                            />{" "}
                            min
                          </label>
                        ) : (
                          <button
                            onClick={() => {
                              setMinutes(60);
                              setCustom(true);
                            }}
                          >
                            <SlidersHorizontal />
                            Custom
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <button
                    className="primary go"
                    disabled={
                      !resume &&
                      (!Number.isInteger(minutes) ||
                        minutes < 1 ||
                        minutes > 1440)
                    }
                    onClick={start}
                  >
                    {resume
                      ? "Resume session"
                      : mock
                        ? "Start timed mock"
                        : "Start practicing"}
                    <ArrowRight />
                  </button>
                </div>
              </section>
            ) : (
              filtered.length > 0 && <p>Select a course above to begin.</p>
            )}
            <footer className="row between">
              <small>Independent student project · Unaffiliated with UW</small>
              <button className="quiet" onClick={() => setModal("about")}>
                About this project <ChevronRight />
              </button>
            </footer>
          </main>
          {modal && (
            <Dialog
              title={
                (
                  {
                    history: "Study history",
                    reset: "Clear local progress?",
                    coverage: "Practice coverage",
                    about: "About uwexamcram",
                    replace: "Start a new session?",
                  } as Record<string, string>
                )[modal]
              }
              onClose={() => setModal("")}
            >
              {modal === "coverage" && <Coverage course={course} />}
              {modal === "about" && (
                <>
                  <p>
                    Practice exam mechanics with original variations. Each
                    course currently covers one topic. These preview sets are
                    awaiting independent human review.
                  </p>
                  <p>
                    Numeric keys are cross-checked during compilation. Essays
                    use self-assessment. Results describe practice performance
                    only.
                  </p>
                  <p>
                    Progress stays in this browser. Open the site once online to
                    cache the study packs for offline use.
                  </p>
                </>
              )}
              {modal === "history" && (
                <>
                  {courses.map((c) => {
                    const r = records[c.id],
                      h = r?.history ?? [],
                      independent = new Set(
                        h
                          .filter((a) => a.result === "correct" && !a.assisted)
                          .map((a) => a.operation),
                      );
                    return (
                      <button
                        className="history row between"
                        key={c.id}
                        onClick={() => {
                          setId(c.id);
                          setMock(r?.session?.mode === "mock");
                          setSearch(false);
                          setQuery("");
                          setModal("");
                        }}
                      >
                        <span>
                          <b>{c.code}</b>
                          <br />
                          <small>
                            {h.length} parts attempted ·{" "}
                            {c.engine === "essay"
                              ? "Self-assessed"
                              : independent.size +
                                " of " +
                                c.operations.length +
                                " skills solved independently"}
                          </small>
                        </span>
                        <ChevronRight />
                      </button>
                    );
                  })}
                  <div className="row between">
                    <button
                      onClick={() => {
                        const url = URL.createObjectURL(
                          new Blob([JSON.stringify(records, null, 2)], {
                            type: "application/json",
                          }),
                        );
                        const link = document.createElement("a");
                        link.href = url;
                        link.download = "my-exam-practice.json";
                        link.click();
                        setTimeout(() => URL.revokeObjectURL(url), 5000);
                      }}
                    >
                      <Download />
                      Export
                    </button>
                    <button onClick={() => setModal("reset")}>
                      <Trash2 />
                      Clear progress
                    </button>
                  </div>
                </>
              )}
              {modal === "replace" && (
                <>
                  <p>
                    Replace the current session? Completed attempts stay in
                    study history. Unsubmitted answers will be lost.
                  </p>
                  <button
                    className="primary"
                    onClick={() => {
                      update({
                        ...records,
                        [course.id]: { history: record.history },
                      });
                      setModal("");
                    }}
                  >
                    Reset session
                  </button>
                </>
              )}
              {modal === "reset" && (
                <>
                  <p>This removes all attempts and drafts from this browser.</p>
                  <button
                    className="primary"
                    onClick={() => {
                      update({});
                      setModal("");
                    }}
                  >
                    Clear all progress
                  </button>
                </>
              )}
            </Dialog>
          )}
        </>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register(import.meta.env.BASE_URL + "sw.js");
