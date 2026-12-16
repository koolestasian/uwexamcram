// Original pen-and-ink campus vignette. Repeated stonework follows the perspective of the arcade.
const repeat = (n: number, draw: (i: number) => React.ReactNode) =>
  Array.from({ length: n }, (_, i) => draw(i));
function Pine({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${s})`}
      strokeWidth="1.1"
      fill="#aaa3dc"
    >
      <path d="M0 0V-76M0 -75l-4 13 2 -1 -6 12 5 -2 -8 14 6 -2 -9 14 7 -2 -11 16 11 -3 -13 12 20 -4 19 4 -13 -12 9 3 -11 -16 8 2 -8 -14 6 2 -8 -14 5 2 -5 -12 2 1Z" />
      {repeat(9, (i) => (
        <path
          key={i}
          d={`M0 ${-64 + i * 7} l${3 + i * 1.25} ${i * 0.7 + 1} M0 ${-60 + i * 7} l-${3 + i} ${i * 0.7 + 1}`}
        />
      ))}
    </g>
  );
}
function Tower({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 108V12h5V8h4v4h6V8h4v4h6V8h4v4h5V108Z" fill="#f9f8f2" />
      <path d="M34 108V12l9 4v92Z" fill="url(#shade)" />
      {[0, 30].map((t) => (
        <path
          key={t}
          transform={`translate(${t} 0)`}
          d="M0 108V7h1L2 -7 3 7h2v101M0 18h5M0 23h5M0 86h5"
          fill="#dfdcfa"
        />
      ))}
      <path d="M5 16h25M5 21h25M5 46h25M5 49h25M5 85h25M5 89h25" />
      {repeat(3, (i) => (
        <g key={i} transform={`translate(${8 + i * 7} 0)`}>
          <path
            fill="#aaa5db"
            d="M0 42V28l2-4 2 4v14ZM0 81V58l2-5 2 5v23ZM0 108V96l2-4 2 4v12Z"
          />
          <path d="M2 61v20" />
        </g>
      ))}
    </g>
  );
}
export function Campus() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 580 218"
      fill="none"
      stroke="#544b97"
      strokeWidth="1.3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <defs>
        <pattern id="shade" width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="4" fill="#cbc6ed" stroke="none" />
          <path d="M-1 1l2 -2M0 4l4 -4M3 5l2 -2" strokeWidth=".72" />
        </pattern>
      </defs>
      <circle cx="419" cy="77" r="48" fill="#ffdb85" stroke="none" />
      <g stroke="#ada5d8" strokeWidth="1.2">
        <path d="M78 86h67m-47 -6h29m-8 -25h78m-58 -5h31m277 27h103m-87 5h36M50 131h73M302 46h68M14 161h68m390-50h92" />
        <path
          d="M86 163l32-15 18 -14 13 -2 20 -17 10 -2 12 -11 16 -5 23 -24 10 -3 7 -6 28 4 23 20 17 8 17 14 18 4 36 25 26 6 23 20"
          fill="#efedf9"
        />
        <path
          d="M152 150l35 -28 9 -1 16 -16 22 -13 5 -13 -23 13m23 -13 12 -9 8 4 6 -2 14 11 -6 3 27 24 -32 -17 4 9 -23 -19 -16 17 -17 9 -15 15 -10 3 -20 18M227 116l19-21 -4 12 14 -9 11 19 -20 -10 -15 14m43-32 17 16 -8-12 36 20 -15-3 24 16M80 176l57-23 21-2 23 -15 9 4 14 -8 42 -12 16 4 21 -8 46 16"
          fill="url(#shade)"
          opacity=".64"
        />
      </g>
      <path
        d="M153 37q7 -2 12 4 2 -6 11 -7m10 -10q5 0 8 4 2 -5 8 -5m4 21q5 0 7 4 3 -5 9 -6"
        strokeWidth="1.9"
      />
      {repeat(31, (i) => (
        <Pine
          key={i}
          x={103 + i * 14}
          y={192}
          s={0.35 + Math.abs(Math.sin(i * 21)) * 0.39}
        />
      ))}
      <path
        fill="url(#shade)"
        d="M197 148l16-28 124 -21 12 -17 100 29 33 37Z"
      />
      <path d="M203 196v-49l145 -30 124 22v57Z" fill="#fcfaf2" />
      <path d="M203 150l145 -29 124 22M203 171l145-16 124 12M203 175l145-16 124 12M217 134l112-21M367 108l75 18" />
      {repeat(15, (i) => {
        const d = Math.abs(8 - i);
        return (
          <g
            key={i}
            transform={`translate(${208 + i * 17} ${129 + d * 3}) scale(1 ${1 - d * 0.045})`}
          >
            <path d="M0 30V6l5-6 5 6v24ZM0 67V44l5 -6 5 6v23Z" fill="#a6a1d9" />
            <path d="M5 5v25m-5-13h10M5 42v25m-5-12h10M13 -4v71" />
          </g>
        );
      })}
      <Tower x={196} y={111} s={0.78} />
      <Tower x={447} y={103} s={0.85} />
      <path d="M299 195V85l35 -49 38 49v110" fill="#f1eefc" />
      <path d="M297 85l37 -53 41 53m-74 2 33 -46 35 46M305 145h60M305 149h60" />
      <Tower x={281} y={66} s={1.2} />
      <Tower x={361} y={57} s={1.28} />
      <path
        fill="url(#shade)"
        d="M318 138V91q0-14 18-28 19 14 19 28v47ZM319 195v-20q0-11 17-22 17 11 17 22v20Z"
      />
      {repeat(5, (i) => (
        <path
          key={i}
          d={`M${322 + i * 7} ${87 - Math.min(i, 4 - i) * 6}V138m0 32v25`}
          strokeWidth="1.8"
        />
      ))}
      <path d="M319 95h36M319 119h36M319 179h34M47 196H555m-466 5h181m33 0h194m-287 6h96m55 0h40" />
      {[75, 112, 148, 181, 467, 505, 533].map((x, i) => (
        <Pine
          key={x}
          x={x}
          y={195}
          s={[0.7, 1.11, 0.85, 1.43, 1.06, 1.65, 0.83][i]}
        />
      ))}
      <path
        d="M50 195q8 -19 18 -11 14 -22 30 -4 12 -16 31 -3 14 -7 23 4 22 -13 34 2 10 -8 17 2 12-7 20 10Zm324 0q9-13 24-9 10-20 29 -4 10 -7 21 2 17 -19 37 -6 12 -9 21 4 14 -13 26-2 16 -2 23 15Z"
        fill="url(#shade)"
      />
    </svg>
  );
}
