import { useState, useRef } from "react";
import { numeric } from "../grading";
import katex from "katex";
import {
  Undo2,
  ArrowRight,
  ArrowLeft,
  Eraser,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { Graph, Field, Question, Part, ResponseData } from "../core";

export function Rich({ text }: { text: string }) {
  return (
    <>
      {text
        .split("$")
        .map((v, i) =>
          i % 2 ? (
            <span
              key={i}
              dangerouslySetInnerHTML={{
                __html: katex.renderToString(v, {
                  throwOnError: false,
                  trust: false,
                  maxExpand: 100,
                  maxSize: 10,
                }),
              }}
            />
          ) : (
            v
          ),
        )}
    </>
  );
}
export function GraphView({ graph: g }: { graph: Graph }) {
  const [zoom, setZoom] = useState(false);
  const n = Math.max(...g.points.map((p) => p[0])),
    h = Math.max(2, ...g.points.map((p) => Math.abs(p[1])));
  const x = (i: number) => 39 + (286 * i) / n,
    y = (i: number) => 132 - (100 * i) / h;
  return (
    <figure>
      <figcaption>
        <strong>{g.label}</strong>
        <button
          aria-label={zoom ? "Zoom out" : "Zoom in"}
          onClick={() => setZoom(!zoom)}
        >
          {zoom ? <ZoomOut /> : <ZoomIn />}
        </button>
      </figcaption>
      <div className="plot">
        <svg
          viewBox="0 0 356 270"
          role="img"
          aria-label={g.label + " line graph. Coordinates available below."}
          style={{ width: zoom ? "175%" : "100%" }}
        >
          <g stroke="var(--line)" strokeWidth="1">
            {Array.from({ length: n + 1 }, (_, i) => (
              <g key={i}>
                <path d={`M${x(i)} 32V232`} />
                <text x={x(i)} y={250} textAnchor="middle">
                  {i}
                </text>
              </g>
            ))}
            {Array.from({ length: h * 2 + 1 }, (_, i) => (
              <g key={i}>
                <path d={`M39 ${y(i - h)}H325`} />
                <text x={29} y={y(i - h) + 5} textAnchor="end">
                  {i - h}
                </text>
              </g>
            ))}
          </g>
          <text x={39} y={18}>
            {g.yLabel}
          </text>
          <text x={326} y={267} textAnchor="end">
            {g.xLabel}
          </text>
          <path
            d="M39 29V232 M39 132H330"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <polyline
            fill="none"
            stroke="var(--accent)"
            strokeWidth="3"
            points={g.points.map(([a, b]) => x(a) + "," + y(b)).join(" ")}
          />
          {g.points.map(([a, b]) => (
            <circle cx={x(a)} cy={y(b)} r={4} key={a} fill="var(--accent)" />
          ))}
        </svg>
      </div>
      <details>
        <summary>Point coordinates</summary>
        <table>
          <tbody>
            {[g.xLabel, g.yLabel].map((axis, i) => (
              <tr key={i}>
                <th>{axis}</th>
                {g.points.map((p) => (
                  <td key={p[0]}>{p[i]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
type Bind = { a: ResponseData; change: (k: string, v: string) => void };
const brushes = ["internal", "tail", ""];
function ByteGrid({ fields, a, change }: { fields: Field[] } & Bind) {
  const paints = [...fields.map((f) => f.name), ...brushes];
  const [brush, setBrush] = useState(paints[0]),
    [focus, setFocus] = useState(0);
  const [start, setStart] = useState<number | null>(null);
  const [range, setRange] = useState(false);
  const undo = useRef<string[]>([]),
    drag = useRef(false),
    mouseDown = useRef(false);
  const cells = Array.from(
    { length: 40 },
    (_, i) => (a.cells ?? "").split(",")[i] ?? "",
  );
  function paint(i: number, extend = false, clear = false) {
    if (range && start === null && !clear) {
      setStart(i);
      return;
    }
    const from = range || extend ? (start ?? i) : i;
    if (!drag.current || !extend) undo.current.push(a.cells ?? "");
    cells.fill(clear ? "" : brush, Math.min(from, i), Math.max(from, i) + 1);
    change("cells", cells.join(","));
    setStart(range ? null : extend ? from : i);
  }
  return (
    <div className="painting">
      <div className="brushes">
        {paints.map((b, i) => (
          <button
            key={b}
            className={"swatch s" + i}
            aria-pressed={b === brush}
            onClick={() => {
              setBrush(b);
              setStart(null);
            }}
          >
            {b || <Eraser aria-label="Erase" />}
          </button>
        ))}
      </div>
      <div className="row tools">
        <button
          aria-pressed={range}
          onClick={() => {
            setStart(null);
            setRange(!range);
          }}
        >
          Range {range ? "on" : "off"}
        </button>
        <small>
          {range
            ? start === null
              ? "Tap first byte"
              : "Tap last byte"
            : "Select a field, then fill bytes"}
        </small>
        <button
          aria-label="Undo"
          onClick={() => {
            const v = undo.current.pop();
            if (v !== undefined) change("cells", v);
            setStart(null);
          }}
        >
          <Undo2 />
        </button>
      </div>
      <div
        className="bytegrid"
        role="grid"
        aria-label="Byte layout"
        onPointerLeave={() => (drag.current = false)}
        onPointerUp={() => (drag.current = false)}
      >
        {Array.from({ length: 5 }, (_, r) => (
          <div key={r} role="row">
            {cells.slice(r * 8, r * 8 + 8).map((b, j) => {
              const i = r * 8 + j;
              return (
                <button
                  key={j}
                  type="button"
                  role="gridcell"
                  aria-label={"Byte " + i + ", " + (b || "empty")}
                  tabIndex={focus === i ? 0 : -1}
                  className={
                    (b ? "s" + paints.indexOf(b) : "") +
                    (range && start === i ? " anchor" : "")
                  }
                  onFocus={() => setFocus(i)}
                  onPointerDown={(e) => {
                    mouseDown.current = e.pointerType === "mouse";
                    if (mouseDown.current && e.button === 0) {
                      drag.current = true;
                      paint(i);
                    }
                  }}
                  onPointerEnter={(e) => {
                    if (!range && drag.current && e.buttons === 1)
                      paint(i, true);
                  }}
                  onClick={(e) => {
                    if (e.detail === 0 || !mouseDown.current) paint(i);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Backspace" || e.key === "Delete") {
                      e.preventDefault();
                      paint(i, false, true);
                      return;
                    }
                    const delta: Record<string, number> = {
                      ArrowUp: -8,
                      ArrowDown: 8,
                      ArrowLeft: -1,
                      ArrowRight: 1,
                      Home: -j,
                      End: 7 - j,
                    };
                    if (e.key in delta) {
                      e.preventDefault();
                      const k = Math.min(39, Math.max(0, i + delta[e.key]));
                      if (e.shiftKey) paint(k, true);
                      e.currentTarget
                        .closest(".bytegrid")!
                        .querySelectorAll("button")
                        [k].focus();
                    }
                  }}
                >
                  <small>{i}</small>
                  {b === "internal" ? "I" : b === "tail" ? "T" : b || "·"}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
function Reorder({ fields, a, change }: { fields: Field[] } & Bind) {
  const order = a.order?.split(",") ?? fields.map((f) => f.name);
  function move(i: number, d: number) {
    const result = [...order];
    result.splice(i + d, 0, ...result.splice(i, 1));
    change("order", result.join(","));
  }
  return (
    <div className="reorder">
      {order.map((name, i) => (
        <div key={name}>
          <strong>{name}</strong>
          <div>
            <button
              aria-label={"Move " + name + " left"}
              disabled={!i}
              onClick={() => move(i, -1)}
            >
              <ArrowLeft />
            </button>
            <button
              aria-label={"Move " + name + " right"}
              disabled={i === order.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowRight />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
export function Input({
  q,
  p,
  a,
  change,
  constructed,
}: { q: Question; p: Part; constructed: boolean } & Bind) {
  const bind = (id: string) => ({
    value: a[id] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      change(id, e.target.value),
  });
  const input = (id: string, label: string) => {
    const v = (a[id] ?? "").trim();
    const pair = numeric(v);
    const preview =
      p.kind === "address" && /^(0x)?[0-9a-f]{1,16}$/i.test(v)
        ? "Hex · " +
          BigInt("0x" + v.replace(/^0x/i, "")).toString() +
          " decimal"
        : pair && pair[1] !== 1n
          ? "Read as " + pair[0].toString() + " / " + pair[1].toString()
          : "";
    return (
      <label className="answer" key={id}>
        {label}
        <input
          aria-label={label}
          {...bind(id)}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="none"
          inputMode={
            ["layout", "reorder"].includes(p.kind) ? "numeric" : "text"
          }
        />
        {preview && <small>{preview}</small>}
      </label>
    );
  };
  if (p.kind === "layout" && q.world.kind === "memory")
    return (
      <>
        <ByteGrid fields={q.world.fields} a={a} change={change} />
        <div className="fields">
          {input("internal", "Internal bytes")}
          {input("tail", "Tail bytes")}
          {input(p.id, "Size in bytes")}
        </div>
      </>
    );
  if (p.kind === "reorder" && q.world.kind === "memory")
    return (
      <>
        <Reorder fields={q.world.fields} a={a} change={change} />
        {input(p.id, "Minimum bytes")}
        <label className="answer">
          If no improvement is possible, why?
          <select
            value={a.justify || ""}
            onChange={(e) => change("justify", e.target.value)}
          >
            <option value="">Choose if applicable</option>
            <option value="same">Every ordering has the same padding</option>
            <option value="bound">
              The original size equals the aligned lower bound
            </option>
            <option value="pointer">A pointer prevents reordering</option>
          </select>
        </label>
      </>
    );
  if (p.kind === "choice")
    return constructed && p.constructed ? (
      <div className="fields">
        {p.constructed.map((c, i) => input(p.id + i, c.label + " (m/s)"))}
      </div>
    ) : (
      <div className="choice">
        {p.options!.map((v) => (
          <label key={v}>
            <input
              type="radio"
              aria-label={v.replaceAll("$", "")}
              name={p.id}
              checked={a[p.id] === v}
              value={v}
              onChange={() => change(p.id, v)}
            />
            <Rich text={v} />
          </label>
        ))}
      </div>
    );
  if (p.kind === "essay")
    return (
      <label className="answer">
        Your argument
        <textarea rows={12} {...bind(p.id)} />
      </label>
    );
  return input(
    p.id,
    p.kind === "expression"
      ? "C assignment"
      : p.kind === "address"
        ? "Hex address"
        : p.operation === "accumulation-curvature"
          ? "Your answer · number or DNE"
          : "Your answer · decimal or fraction",
  );
}
