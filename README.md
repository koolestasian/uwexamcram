# uwexamcram

A local-first preview for practicing specific UW exam mechanics. Choose a course, choose a time budget and start. No login, model or internet connection is needed after the production site finishes caching.

| Course | Practice scope | Current pack |
|---|---|---|
| CSE 351 | Byte grid, reorder, pointer assignment, address | 96 linked problems |
| MATH 125 | Integral, Riemann sum, accumulation maximum, derivative | 96 linked problems |
| PHYS 121 | Velocity tuple and displacement from motion graphs | 96 linked problems |
| HSTAA 432 | Thesis, evidence and counterargument | 18 self-assessed prompts |

These are original exercises informed by historical formats. Each pack covers one topic. Timed mocks use that topic and the chosen time budget. Neither a whole exam nor an instructor's current syllabus is implied. The technical keys have automated checks. Independent human review and the student pilot are outstanding. This project is unaffiliated with UW.

## Run locally

Install Node.js 24 and uv. Windows PowerShell users with only the workspace-local Node distribution can run the first command. Other installations can skip it.

```powershell
$env:Path = "$PWD\.tools\node-v24.14.0-win-x64;$env:Path"
uv sync --frozen
npm.cmd ci
npm.cmd run dev
```

On Linux and macOS use npm instead of npm.cmd. The compiler uses Python 3.13. For compiler checks, Windows uses the locked Zig Clang package targeting x86-64 Linux. Linux CI uses the system C compiler on x86-64.

## Verify and preview

```powershell
npx.cmd playwright install chromium firefox webkit
npm.cmd run check
npm.cmd run preview -- --port 43510
```

The check command runs Python tests, compiles all packs with C static assertions, grades the compiled payloads in TypeScript, builds the site and runs browser tests on port 43511. Use a free port for preview. A development server does not register the offline worker. Open the production preview once online, then reload offline. Browser data belongs to that origin. Study history supports exporting and clearing local progress. Exports can contain your written answers.

The home page is at `/`. Direct links use `/cse351/practice` or `/math125/mock`, substituting any supported course ID. Use Tab to move between inputs, arrows within a byte grid, Space to paint, and Ctrl or Cmd plus Enter to submit or advance. Select Range and tap two endpoints to fill multiple bytes. Leave cells past the struct empty. I indicates internal padding and T indicates tail padding.

## Implementation and evidence

- [Architecture, limitations and release process](docs/architecture.md)
- [Contributing and reporting a problem](CONTRIBUTING.md)
- [Optional model-assisted authoring](docs/authoring.md)
- [Held-out pilot protocol and local evaluation CLI](docs/evaluation.md)

Code is licensed under [Apache 2.0](LICENSE). Original course explanations, authored prompts and generated practice content are offered under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Attribute uwexamcram contributors and indicate changes. Third-party course resources are external links and retain their own rights. Never submit private assessments, restricted materials or student information.
