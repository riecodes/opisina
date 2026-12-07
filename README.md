<div align="center">

# opisina

**A live 3D office for your Claude Code sessions.**

Every session running on your machine is a low-poly worker at a desk: typing when it is busy,<br>
on a coffee break when it is idle, hand in the air when it needs you.

[![Claude Code](https://img.shields.io/badge/Made_for-Claude_Code-D97757?logo=anthropic&logoColor=white)](https://claude.com/claude-code)
[![Node](https://img.shields.io/badge/Node-20+-5FA04E?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Stack](https://img.shields.io/badge/Stack-React_Three_Fiber_·_three.js-000000?logo=threedotjs&logoColor=white)](https://r3f.docs.pmnd.rs)

[![Local only](https://img.shields.io/badge/Data-stays_on_your_machine-2F9E6E)](#private-by-design)
[![Platforms](https://img.shields.io/badge/Windows_·_macOS_·_Linux-555555?logo=windowsterminal&logoColor=white)](.github/workflows/ci.yml)
[![CI](https://github.com/riecodes/opisina/actions/workflows/ci.yml/badge.svg)](https://github.com/riecodes/opisina/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/License-MIT-blue?logo=opensourceinitiative&logoColor=white)](LICENSE)

![The opisina office: workers at desks, one with a raised hand and a speech bubble, and the details panel of one session](docs/demo.gif)

</div>

Running five Claude Code sessions means cycling through five terminals to find the one stuck on a
permission prompt. opisina (Filipino for "office") puts them all in one room you can read at a glance.

## Run it

```sh
npx github:riecodes/opisina
```

That starts a small local server and opens the office in your browser. No install, no config, no account.

No sessions open right now? Look around with made-up ones:

```sh
npx github:riecodes/opisina --demo
```

## What you see

| The session is | The worker |
| --- | --- |
| **Working** on a turn | types, and the monitor glows |
| **Idle**, waiting for your next prompt | sips coffee or leans back |
| **Needs you**: a permission prompt, a question, a plan to approve | raises a hand, with a speech bubble that says what for |

- **Click a desk** (or a name in the bottom bar) for its panel: name and title, folder, state and how long it
  has been in it, your last prompt and its last reply.
- **The browser tab counts** the sessions that need you, like `(2) opisina`, so you can keep it in a
  background tab.
- **Desks stay put.** A session keeps its desk while others open and close.
- **The office is never empty.** Staff keep the free desks warm: people with no name tag, leaning back or
  sipping coffee. They are not sessions, so they are not counted and have no panel, and a new session
  takes its desk from one of them. `--staff 0` sends them home.
- **The manager's office** is for your orchestrator, if you run one (see below).

![Two sessions and the orchestrator, with unnamed staff at the other six desks](docs/office.png)

## Options

```
opisina [options]

  --demo           made-up sessions instead of your own
  --port <n>       port to serve on (default 4310, or a free one if it is taken)
  --orch <name>    the session with this name sits in the manager's office
  --staff <n>      idle staff at the free desks, at most n (default 8, 0 for none)
  --no-open        do not open the browser
  -v, --version
  -h, --help
```

### The manager's office

If one of your sessions directs the others, give it the corner office: start opisina with
`--orch <session name>` (the name you gave it with `/rename`). opisina also reads
`~/.claude/orch-session`, a plain text file holding that session's id, if you would rather have a script
set it.

## Private by design

opisina reads two things under `~/.claude`, and only reads them:

- `sessions/*.json`: which sessions are running and what state each is in.
- the tail of each running session's transcript in `projects/`: its title, your last prompt and its last
  reply.

Nothing leaves your machine. The server listens on `127.0.0.1` only, makes no network requests, has no
telemetry and no runtime dependencies, and refuses any request that is not addressed to `localhost`.
The page loads no fonts, models or scripts from the internet.

## Light on the battery

It is meant to sit in a tab all day: flat-shaded low-poly shapes, no shadow maps, 30 frames a second at
most, and nothing drawn at all while the tab is hidden. With `prefers-reduced-motion` the workers hold
their poses still.

## Development

```sh
git clone https://github.com/riecodes/opisina
cd opisina
npm install
npm run dev        # the page with hot reload, on made-up sessions
npm test           # server tests, made-up data only
npm run typecheck
npm run build      # rebuilds dist/
npm start          # the real thing, from dist/
```

`server/` is the Node side (plain ESM, zero dependencies), `src/scene/` is the 3D office and `src/ui/` is
the page around it. `dist/` is committed so that `npx github:riecodes/opisina` works without a build;
run `npm run build` before you commit a change to `src/`.

Screenshots, tests and the dev server use `--demo` data only. Please keep it that way in issues and pull
requests: never paste a real transcript.

## License

[MIT](LICENSE). opisina is a community project and is not affiliated with Anthropic.
