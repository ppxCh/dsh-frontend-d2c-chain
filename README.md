# dsh-frontend-d2c-chain

English | [中文](README.zh.md)

A DeepSeek Harness plugin that turns a MasterGo design into a delivered Vue 3 page through five stages: design-to-code, interactions, APIs, self-test, and bug fixes.

It is not a code generator. It is a set of **constraints**: the steps that usually get skipped in those five stages — reading the structured DSL instead of eyeballing a screenshot, preferring a component library, aligning every endpoint against Swagger, producing screenshot evidence for self-tests, listing changes before touching bug fixes — are written down as rules the agent has to follow, and handed to it verbatim when you trigger the matching stage.

## What it provides

| Type | Name | Purpose |
|---|---|---|
| Skill | `frontend-d2c-chain` | The full five-stage rules. Loaded automatically when relevant, or invoke `/frontend-d2c-chain` |
| Command | `/d2c` | 1. Design to code: MasterGo design → Vue 3 page skeleton |
| Command | `/d2c-interact` | 2. Interactions: prototype + PRD → interaction logic and validation |
| Command | `/d2c-api` | 3. APIs: Swagger → api layer + page calls |
| Command | `/d2c-test` | 4. Self-test: prototype + PRD → itemized test report |
| Command | `/d2c-bug` | 5. Bug fixes: ZenTao → change list → fix → status transition |
| Command | `/d2c-flow` | Runs stages 1-4 in order (5 is triggered separately) |
| MCP | `mcp__mastergo__*` | 24 tools that read the design. `get_frontend_code` is the structured source for stage 1 |
| MCP | `mcp__chrome-devtools__*` | 29 tools for stages 2, 4 and 5: reading prototype/PRD, testing the page, driving ZenTao |

## What each stage requires

**1. Design to code** — must call `get_frontend_code` for the structured DSL (layer tree plus node properties); screenshotting and hand-writing from the image is not allowed. `frontendFramework` is explicitly `vue`, no TypeScript. Component library first; no hand-rolled native button/table/dialog. Colors, font sizes, spacing and radii come from exact DSL values, and design variables are referenced with `var()`. Slices are exported into `assets/images|icons` and reported as an image inventory that flags oversized files (>200KB), corrupt or zero-byte files, wrong dimensions and bad names. It finishes by comparing against the design screenshot and fixing deviations in the source directly.

**2. Interactions** — reads the prototype and PRD URLs, produces an interaction checklist, fills in component-library rules from the PRD, and writes mocks marked `// TODO: 调用 xxx 接口`.

**3. APIs** — inspects the existing `api/` layout and reuses it, then follows Swagger/OpenAPI exactly: one function per endpoint, unwrapping `{ code, msg, data }`, replacing mocks, adding loading/error/empty states, and outputting an endpoint table.

**4. Self-test** — reads prototype and PRD in the browser, drives the local dev server through chrome-devtools, and judges each item pass or fail with screenshot evidence, checking Network requests against Swagger, Console errors, and visual differences from the design.

**5. Bug fixes** — given a ZenTao link and an assignee name, filters that person's bugs, reads the details, and **lists the changes before touching any code**. After you confirm, it makes a minimal diff, self-tests plus regression-tests, then moves the bug to 已确认.

## Install

**Plugin manager (recommended)**

**Plugins → Add plugin**, then enter `dsh-frontend-d2c-chain` (once published to npm) or pick the local directory.

**Command line**

```sh
dsh plugin --profile web add dsh-frontend-d2c-chain
```

Enable it on the **Plugins** page afterwards, then **start a new session** — existing sessions keep the plugin revision they started with.

## What must be configured first

This section matters: without it the plugin installs but does nothing useful.

### 1. MasterGo desktop client (required, stage 1)

The plugin reads designs through the MasterGo client's **local bridge** (`mgmcp`), not the MasterGo servers.

- Install the MasterGo desktop client and **keep it running**
- Make sure the local bridge is up; it listens on `127.0.0.1:30678` by default
- Verify: after enabling, ask the agent for the MasterGo MCP version — `1.0.33` means it is connected

If your port differs, override it with an environment variable rather than editing the plugin:

```sh
export DSH_MASTERGO_MCP_URL=http://127.0.0.1:your-port
```

> Reading real designs requires MasterGo **Team Edition with Team Projects**. A personal account may not expose node data. That limit is MasterGo's, not the plugin's.

### 2. Chrome on the same machine (required, stages 2, 4, 5)

The browser tools launch headless Chrome through `chrome-devtools-mcp`.

- Install Google Chrome
- The first run downloads `chrome-devtools-mcp@1.9.0`, so npm must be reachable (`registry.npmmirror.com` is fine in China)
- It starts with `--headless=true --isolated`: headless, using a separate throwaway profile, so **it does not reuse your everyday Chrome session or cookies**
- In a **restricted container** (Docker, CI) Chrome's own sandbox may fail to initialize. In that case add `- '--chromeArg=--no-sandbox'` to the end of the `args` list on the `chrome-devtools-mcp` row of the installed `cordis.patch.yml`. It is not on by default, because disabling the sandbox widens what the browser process may do.

**What if the intranet systems need a login**

If the prototypes, PRDs or ZenTao you point stages 2, 4 and 5 at require authentication, the isolated browser starts logged out and will show you a login page. Two ways to handle it:

1. Remove the `--isolated` and `--headless=true` lines and restart DSH — a visible window opens with your default profile, and you log in once yourself (recommended: your credentials never pass through the plugin).
2. Publish the target system behind a share link or a read-only token that needs no login.

Do not put credentials into the plugin's `args` or environment variables.

### 3. A frontend project that matches the baseline

The rules assume:

- **Vue 3 + JavaScript** (`<script setup>`, no TypeScript)
- **Element Plus** for admin UIs, **Vant** for mobile H5
- **Pinia** only where it is actually needed
- **axios**, with responses wrapped as `{ code, msg, data }`

Other stacks still work, but the stage 1 and 3 rules will be partly inapplicable — the agent may follow them anyway and you will have to correct it.

### 4. Material for each stage

| Stage | What you supply |
|---|---|
| 1 | A MasterGo design link (or node id) |
| 2 | Prototype URL and PRD URL, reachable from this machine |
| 3 | A Swagger/OpenAPI URL or a local file path |
| 4 | Prototype, PRD, and the address of a running local dev server |
| 5 | A ZenTao link and the assignee's name |

If ZenTao or the prototype tool lives on an intranet, the agent's browser must be able to reach it — same network is enough.

## Usage

Talk to it in plain language, or use a slash command:

```
/d2c https://mastergo.com/file/xxx?nodeId=45:678
```

```
/d2c-api https://your-api.com/swagger.json
```

```
/d2c-flow   design-link  prototype-url  prd-url  swagger-url
```

Commands are optional — "turn this design into a Vue page", "self-test against the PRD" and "show me my bugs in ZenTao" each trigger the matching stage.

## What turning it off does

The plugin, its skill, all six commands and both MCP servers (`mcp__mastergo__*`, `mcp__chrome-devtools__*`) are removed together. Your project files and generated code are untouched.

## Caveats

- The plugin launches two child processes (the MasterGo bridge and headless Chrome) and lets the agent read the designs, prototypes, PRDs, Swagger documents and ZenTao pages you point it at. **Enable it only in agent sessions you trust.**
- Stages 2, 4 and 5 drive a real browser against the URLs you provide.
- Stage 5's "list the changes first" is a rule given to the model, not a hard gate. Still glance at the diff before confirming.

## License

MIT
