# Build Journal

Daily log of what was built, decisions made, and what's next.

## 2026-10-11

- Project created: README, ROADMAP, JOURNAL.
- Next: Phase 1, set up the TypeScript project.

## 2026-10-11 (daily run)

- Done: TypeScript project setup. package.json (ESM, `bin` -> dist/cli.js), strict tsconfig (NodeNext, noUncheckedIndexedAccess), minimal `src/cli.ts` with `--version`, `npm run build` works.
- Decision: only typescript + @types/node as devDependencies; commander comes with the CLI skeleton task. No tests/lint yet (next roadmap items).
- Next: add Vitest.

## 2026-10-12

- Done: added Vitest (`npm test` runs `vitest run`) with `tests/version.test.ts` checking VERSION is semver and matches package.json.
- Decisions: tests live in `tests/` (outside tsc's `src` rootDir so they aren't emitted to dist). Bumped `@types/node` to ^22 because vitest 5 has a peer requirement on it (matches the Node 22 in use; engines stays >=18 for runtime).
- Build and tests pass; lint doesn't exist yet (next task).
- Next: ESLint + Prettier with `npm run lint`.

## 2026-10-13

- Done: added ESLint (flat config, typescript-eslint recommended, eslint-config-prettier) and Prettier (`trailingComma: all`). `npm run lint` runs eslint then `prettier --check`; `npm run format` writes fixes.
- Decisions: new devDependencies are all standard tooling (eslint, @eslint/js, typescript-eslint, prettier, eslint-config-prettier). Ran Prettier over the repo, which only touched markdown whitespace.
- Build, lint and tests pass.
- Next: GitHub Actions CI running lint, build and test.

## 2026-10-14

- Done: CI workflow (`.github/workflows/ci.yml`) already existed from earlier infra commits and ran build and test on Node 22/24; added the missing `npm run lint` step so it covers lint, build and test on push/PR.
- Decisions: no new workflow file, to avoid duplicating the existing one.
- Build, lint and tests pass locally.
- Next: CLI skeleton with commander.

## 2026-10-15

- Done: CLI skeleton with `commander`. `src/program.ts` builds the program (`--help`, `-v/--version`, stub subcommands stats, health, changelog, summary); `src/cli.ts` is now a thin entry point. Added `tests/program.test.ts`.
- Decisions: added `commander` as the only runtime dependency (named in the project brief, tiny, no transitive deps). Program construction is separated from the entry point so tests can run it without spawning a process. Stubs print "not implemented yet" and exit 0.
- Build, lint and tests pass.
- Next: git access layer with typed helpers and a temp fixture repo.

## 2026-10-16

- Done: git access layer in `src/git.ts`: `runGit` (execFile, no shell), `isGitRepo`, `hasCommits`, `currentBranch`, `getCommits` (typed `Commit`, since/until/range/maxCount), `listTags`, `listTrackedFiles`, plus `GitError`. Tests in `tests/git.test.ts` build a temp fixture repo.
- Decisions: log output is delimited with ASCII unit/record separators so subjects and bodies containing newlines parse safely. Empty repositories return `[]` instead of throwing. No new dependencies.
- Next: `stats`: total commits, first/last commit date, contributor count.

## 2026-10-17

- Done: first real `stats` output: total commits, first/last commit date, unique contributors (by lowercased author email). Logic in `src/stats.ts` (pure `computeStats`, `formatStats`, `gatherStats`); wired into the `stats` command with a clear error and exit code 1 outside a git repo. Tests in `tests/stats.test.ts`; the program stub test now uses `health`.
- Decisions: contributors are deduped by email, not name. Empty repos print zeros and `n/a`. No new dependencies.
- Build, lint and tests pass.
- Next: `stats` top contributors with `--limit`.

## 2026-10-18

- Done: `stats` now lists top contributors (`topContributors`, `formatContributors`, `gatherReport` in `src/stats.ts`) with `-l/--limit <n>` (default 5, validated as a non-negative integer). README updated.
- Decisions: kept `RepoStats`/`gatherStats` unchanged and added a separate report function so the JSON output task can compose them later. Authors are grouped by lowercased email; ties break by name. No new dependencies.
- Next: `stats` commits per weekday / per hour as ASCII bar charts.

## 2026-10-19

- Done: `stats --charts` prints ASCII bar charts of commits per weekday (Mon-Sun) and per hour (00-23). Logic in new `src/activity.ts` (`computeActivity`, `formatActivity`); `gatherReport` now also returns the commits. Tests in `tests/activity.test.ts`; README updated.
- Decisions: buckets use the author's local time taken from the commit's ISO date rather than the machine's timezone, so output is deterministic. Charts are opt-in via `--charts` to keep default output short. No new dependencies.
- Build, lint and tests pass.
- Next: `stats`: most-changed files (churn hotspots).

## 2026-10-20

- Done: `stats --hotspots` lists the most-changed files by number of commits touching each (`src/churn.ts`: `parseChurn`, `topChurn`, `formatChurn`, `gatherChurn`), honoring `--limit`. Tests in `tests/churn.test.ts`; README updated.
- Decisions: counts commits per path from `git log --name-only --no-renames` rather than line counts, which is cheap and robust; renames are counted under both old and new paths. Opt-in flag keeps default output short. No new dependencies.
- Next: `--json` output flag for all stats.

## 2026-10-21

- Done: `stats --json` prints one JSON document with `stats`, `contributors`, `hotspots` and `activity` (weekday/hour counts). Pure assembly in new `src/report.ts` (`buildJsonReport`), test in `tests/report.test.ts`; README updated.
- Decisions: JSON always includes every section regardless of `--charts`/`--hotspots`, since scripts want the full picture; `--limit` applies to contributors and hotspots. No new dependencies.
- Build, lint and tests pass.
- Next: `--since` / `--until` date filtering.

## 2026-10-22

- Done: `stats --since <date>` / `--until <date>` filter every section (counts, contributors, hotspots, charts, JSON). `gatherReport` and `gatherChurn` take an optional date range passed to `git log --since/--until`. Test builds a repo with dated commits; README updated.
- Decisions: dates are passed straight to git so relative forms like "2 weeks ago" work, rather than adding a date parser. No new dependencies.
- Build, lint and tests pass.
- Next: `health`: check for README, LICENSE, .gitignore, CI config.

## 2026-10-23

- Done: `health` now checks for a README, LICENSE, .gitignore and CI config (GitHub Actions, GitLab, CircleCI, Azure, Travis, Jenkins) and prints a PASS/FAIL table with a summary. Logic in new `src/health.ts` (`checkBasics`, `formatHealth`), tests in `tests/health.test.ts`.
- Decisions: checks look at the working directory (top level only), matching file names case-insensitively; an empty `.github/workflows` does not count. No new dependencies.
- Next: `health`: detect large files tracked in git (configurable threshold).

## 2026-10-24

- Done: `health` now flags files tracked at HEAD above a size threshold (`--max-file-size <kb>`, default 1024). `parseLargeFiles` and `checkLargeFiles` in `src/health.ts` use `git ls-tree -r -l HEAD`; the detail line lists the three largest. Tests cover parsing and a real temp repo; README updated.
- Decisions: checks sizes at HEAD only (not history); a repo with no commits or a non-repo directory skips the check as passing rather than failing the whole command. No new dependencies.
- Build, lint and tests pass.
- Next: `health`: list stale branches (no commits in N days).

## 2026-10-25

- Done: `health` now flags local branches with no commits in N days (`--stale-days <n>`, default 90). `parseStaleBranches` and `checkStaleBranches` in `src/health.ts` use `git for-each-ref refs/heads`; the detail line lists the three oldest. Tests cover parsing and real temp repos; README updated.
- Decisions: only local branches are checked and the checked-out branch is never reported as stale; a repo with no commits skips the check as passing. `now` is injectable for deterministic tests. No new dependencies.
- Next: `health`: TODO/FIXME count per file.

## 2026-10-26

- Done: `health` now counts TODO/FIXME markers per tracked file (`parseTodoCounts` and `checkTodos` in `src/health.ts`, via `git grep -c -I`); the detail line gives the total and the three busiest files. Tests cover parsing and real temp repos; README updated.
- Decisions: whole-word, case-sensitive match so words like "todoist" don't count; binary files are skipped; the check fails when any marker exists, consistent with the other checks (the upcoming score can weigh it). No new dependencies.
- Next: `health`: overall score 0-100 with explanation.

## 2026-10-27

- Done: `health` now prints a weighted 0-100 score plus a "Points lost" list explaining each failed check. `computeScore` in `src/health.ts`; `formatHealth` appends the score. Tests cover all-pass, all-fail, weighting, default weight and the empty list; README updated.
- Decisions: fixed weights per check (CI 20, TODO/FIXME 20, README 15, large files 15, LICENSE/.gitignore/stale branches 10), unknown checks default to 10; scores are normalised by total weight so new checks slot in. No new dependencies.
- Next: parse Conventional Commit messages (type, scope, breaking) with tests.

## 2026-10-28

- Done: added `parseConventionalCommit` in new `src/conventional.ts` returning type, scope, breaking flag, description and body (or null for non-conventional subjects). Tests in `tests/conventional.test.ts`. Not wired into a command yet; the next changelog tasks consume it.
- Decisions: type is lowercased; breaking is detected from `!` or a `BREAKING CHANGE:`/`BREAKING-CHANGE:` footer; empty scope becomes null. No new dependencies.
- Next: `changelog`: group commits by type between two refs.

## 2026-10-29

- Done: `changelog --from <ref> --to <ref>` now prints a Markdown changelog grouping commits by Conventional Commit type (Features, Bug Fixes, ... , Other Changes). New `src/changelog.ts` (`groupCommits`, `formatChangelog`, `gatherChangelog`), tests in `tests/changelog.test.ts` including a real temp repo; README updated.
- Decisions: `--from` is exclusive, `--to` inclusive and defaults to HEAD (heading "Unreleased" for HEAD, otherwise the ref name); non-conventional or unknown-type commits land under "Other Changes"; breaking changes are marked inline. No new dependencies.
- Next: `changelog`: split by version tags, output Markdown.

## 2026-10-30

- Done: `changelog --by-tag` splits history into one Markdown section per version tag, newest first, with an "Unreleased" section for commits after the latest tag. New `listVersionTags`, `gatherChangelogByTag` and `formatChangelogSections` in `src/changelog.ts`; tests use real temp repos; README updated.
- Decisions: only tags starting with an optional `v` and a digit count as versions, sorted with `git tag --sort=-v:refname` and limited to tags merged into HEAD; each section covers previous tag (exclusive) to its tag (inclusive); `--by-tag` is rejected together with `--from/--to`. No new dependencies.
- Next: `changelog --write`: prepend to CHANGELOG.md.

## 2026-10-31

- Done: `changelog --write` generates the per-tag changelog and prepends it to `CHANGELOG.md` (created with a `# Changelog` title if missing). New `prependChangelog` in `src/changelog.ts`; tests cover creation, prepending, duplicate skipping and Unreleased replacement; README updated.
- Decisions: `--write` implies `--by-tag` and is rejected with `--from/--to`; an existing "Unreleased" section is replaced on each run, and sections whose heading already exists are not repeated, so the command is idempotent. No new dependencies.
- Next: `summary`: call Claude API to summarize last N days of commits, with a graceful message without ANTHROPIC_API_KEY.

## 2026-11-01

- Done: `summary --days <n>` (default 7) sends recent commit subjects to the Claude Messages API and prints the reply. New `src/summary.ts` (`buildPrompt`, `requestSummary`, `summarize`) using the built-in `fetch`; without `ANTHROPIC_API_KEY` it prints a setup hint and exits 0. Tests mock fetch and use a temp repo; README updated.
- Decisions: no SDK dependency (single POST request); `fetch` is injectable for tests; at most 200 commits are sent; default model `claude-haiku-5-5` for low cost. API errors exit 1 with a message.
- Next: colored terminal output (respect NO_COLOR).

## 2026-11-02

- Done: colored terminal output for `stats` and `health`. New `src/color.ts` (`shouldColor`, `createPainter`, no-op `plain` painter); `formatHealth`, `formatStats` and `formatContributors` take an optional painter (PASS green, FAIL red, score green/yellow/red by value, headings bold). Tests in `tests/color.test.ts`; README documents NO_COLOR/FORCE_COLOR.
- Decisions: hand-rolled ANSI codes instead of a dependency; formatters stay pure and default to uncolored so existing tests and piped output are unchanged; NO_COLOR wins over FORCE_COLOR; `--json` and changelog are never colored. Chart and hotspot output not colored yet.
- Next: config file support (`.gitglancerc.json`).

## 2026-11-03

- Done: `.gitglancerc.json` support. New `src/config.ts` (`parseConfig`, `loadConfig`) validates keys `limit`, `since`, `until`, `maxFileSize`, `staleDays`, `days`; `stats`, `health` and `summary` use them as defaults. Tests in `tests/config.test.ts`; README documents the file.
- Decisions: precedence is CLI flag > config > built-in default, detected via commander's option value source; unknown keys and wrong types are hard errors so typos are not silently ignored; config is read from the current directory only (no upward search). No new dependencies.
- Next: full README usage docs with example output.

## 2026-11-04

- Done: replaced the README "Planned usage" block with real docs: install, and per-command sections for `health`, `changelog` and `summary` with example output captured from the actual CLI.
- Decisions: docs-only change, no code or tests touched; examples use real output from this repo. No new dependencies.
- Next: prepare npm publish (files, bin, keywords, prepublish build).

## 2026-11-05

- Done: prepared npm publish. Added `keywords`, `author` and `publishConfig.access` to package.json; `prepublishOnly` now cleans, builds and runs tests. New `tests/package.test.ts` guards the publish metadata and the CLI shebang. Verified with `npm pack --dry-run` (45 files, 25.5 kB, shebang preserved in `dist/cli.js`).
- Decisions: `files` stays `["dist"]` (README, LICENSE and package.json are always included by npm); no new dependencies; version left at 0.1.0 since release-please manages it. Actual `npm publish` is not run.
- Next: roadmap phases 1-5 are complete; added Phase 6 follow-ups, starting with trimming the tarball (source maps) and a pack check in CI.

## 2026-11-06

- Done: trimmed the published tarball. `files` now excludes `dist/**/*.map` (31 files, ~17 kB). New `scripts/check-pack.mjs` (`npm run check:pack`) runs `npm pack --dry-run --json` and fails on source maps, test files or anything outside `dist/` plus package.json/README/LICENSE; wired into CI after tests. Package test updated.
- Decisions: tests were already outside the tarball because `files` is an allowlist and tsc only compiles `src`, so the check guards against regressions; source maps stay generated locally for debugging; no new dependencies.
- Next: `stats --format csv` for contributors and hotspots.

## 2026-11-07

- Done: `stats --format <text|json|csv>`. New `src/csv.ts` (`csvField`, `formatCsv`) emits one RFC 4180 table `section,name,email,commits` covering contributors and hotspots; `--json` stays as shorthand for `--format json`. Invalid formats are a hard error. Tests in `tests/csv.test.ts`; README documents it.
- Decisions: single combined table with a `section` column rather than two CSVs so output stays one pipeable stream; no new dependencies.
- Next: color the weekday/hour charts and churn hotspots.

## 2026-11-08

- Done: colored the `stats --charts` weekday/hour bars and the churn hotspots list. `formatActivity` and `formatChurn` take an optional `Painter` (default `plain`); the busiest bar and hottest file are yellow, other bars/counts green, labels dim, headings bold. `stats` passes its existing painter. Tests cover colored output and that stripping ANSI yields the plain output.
- Decisions: padding is applied before painting so alignment is unaffected; no new Painter methods or dependencies; JSON/CSV output is untouched.
- Next: `health` optional CONTRIBUTING/SECURITY checks.

## 2026-11-09

- Done: `health` now reports optional CONTRIBUTING and SECURITY files (searched in the root, `.github/` and `docs/`). Missing ones show as `WARN` and are excluded from the score and the pass count via a new `optional` flag on `HealthCheck`. Tests cover discovery and score exclusion; README example updated.
- Decisions: kept `checkBasics` unchanged and added a separate `checkOptional` so existing callers/tests are stable; no new dependencies.
- Next: search parent directories for `.gitglancerc.json`.

## 2026-11-10

- Done: `.gitglancerc.json` is now discovered by walking up from the working directory (new `findConfigFile`; `loadConfig` uses it). The nearest file wins; no merging between levels. Tests cover parent lookup and nearest-wins; README note added.
- Decisions: search stops at the filesystem root rather than the git root, keeping behavior simple and predictable; no new dependencies.
- Next: Phase 6 backlog is empty; the next run should add 10 new roadmap tasks.

## 2026-11-11

- Done: Phase 6 backlog was empty, so added Phase 7 to ROADMAP.md with 10 new tasks (stats filters/streaks, health secrets check and `--fail-under`, changelog tag shortcuts/links, `summary --dry-run`, `--repo`, shell completion). No code changes.
- Decisions: tasks ordered by small, self-contained value first.
- Next: `stats --author`.

## 2026-11-12

- Done: `stats --author <text>`. `LogOptions` gained `author`; a shared `authorArgs` helper in `src/git.ts` emits `--fixed-strings --regexp-ignore-case --author=...`, used by both `getCommits` and the churn log so contributors, charts, hotspots, JSON and CSV all respect it. Tests cover name/email matching, case-insensitivity and hotspots; README documents it.
- Decisions: substring match on name or email (not regex) for predictability; no new dependencies; not added to the config file.
- Next: `stats` commit streaks.

## 2026-11-13

- Done: `stats --streaks` shows the longest and current daily commit streaks. New `src/streaks.ts` (`computeStreaks` with injectable `today`, `formatStreaks`); JSON report now always includes `streaks`. Tests cover runs, same-day dedupe, current-streak rules and empty input; README documents it.
- Decisions: days use the author-local date from the ISO timestamp (consistent with `--charts`); the current streak is kept alive if the last commit was yesterday; "today" is the UTC day; no new dependencies.
- Next: `stats` average commits per week and busiest day.

## 2026-11-14

- Done: `stats --pace` shows average commits per week and the busiest day ever. New `src/pace.ts` (`computePace`, `formatPace`); JSON report now always includes `pace`. Tests cover span averaging, the one-week minimum, ties/empty input and formatting; README documents it.
- Decisions: weeks = first-to-last commit day span / 7, minimum one week, rounded to one decimal; days use author-local dates (consistent with streaks/charts); ties go to the earliest day; no new dependencies.
- Next: `health` detection of committed secrets-like files.

## 2026-11-15

- Done: `health` now has a scored "Secrets" check that fails when tracked files look like secrets (`.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa`/`id_ed25519` etc.). New `findSecretFiles` and `checkSecrets` in `src/health.ts`, wired into the health command. Tests cover matching and a fixture repo; README example updated.
- Decisions: matches on file name only (never reads contents); `.example`/`.sample`/`.template`/`.dist` variants and `.pub` keys are ignored; weight 20 in the score; no new dependencies.
- Next: `health --fail-under <score>`.

## 2026-11-16

- Done: `health --fail-under <score>` sets exit code 1 (and prints a message to stderr) when the score is below the threshold, for CI use. New `parseFailUnder` validates a number in 0-100; the normal report is still printed. Tests cover valid/invalid values; README documents it.
- Decisions: exit code set via `process.exitCode` so output flushes; invalid values fail before any checks run; not added to the config file; no new dependencies.
- Next: `changelog --from-tag/--to-tag` shortcuts.

## 2026-11-17

- Done: `changelog --from-tag <tag>` / `--to-tag <tag>`. New `resolveTag` in `src/changelog.ts` verifies the tag exists and otherwise throws `Unknown tag "x". Available tags: ...` (newest 10 listed, or a "no tags" message). Combining with `--from`/`--to` is rejected. Tests cover existing, unknown and no-tag cases; README documents it.
- Decisions: exact tag-name match via `git tag --list`; reuses the existing range logic; no new dependencies.
- Next: `changelog` commit hash and compare links for GitHub remotes.

## 2026-11-18

- Done: `changelog` links commit hashes and adds a "Full diff" compare link when `origin` is a GitHub remote (https, ssh and scp-style URLs). New `githubRepoUrl` / `originRepoUrl` in `src/changelog.ts`; `formatChangelog` takes optional links, `--by-tag`/`--write` sections carry per-section compare ranges. Tests cover URL parsing, link rendering and a fixture repo with and without a GitHub origin; README documents it.
- Decisions: links are automatic (no flag); non-GitHub remotes keep plain hashes; compare link omitted when a section has no previous ref; no new dependencies.
- Next: `summary --dry-run`.

## 2026-11-19

- Done: `summary --dry-run` prints the exact prompt that would be sent to the model and exits without needing `ANTHROPIC_API_KEY` or making any network call. `summarize` takes a `dryRun` flag; test covers no key + no fetch; README documents it.
- Decisions: dry run takes precedence over the missing-key message; empty range still reports "No commits"; no new dependencies.
- Next: global `--repo <path>` option.

## 2026-11-20

- Done: global `--repo <path>` option (alias `-C`) so any command can analyze a repository elsewhere on disk. A `preAction` hook resolves and validates the path (`resolveRepoPath`), and all subcommands use it instead of `process.cwd()`; config lookup also starts from that directory. Tests cover default, missing path and a stats run against a fixture repo; README documents it.
- Decisions: invalid path prints an error and exits 1 before the command runs; `-C` alias mirrors git; no new dependencies.
- Next: `gitglance completion <bash|zsh|fish>`.

## 2026-11-21

- Done: `gitglance completion <bash|zsh|fish>` prints a completion script. New `src/completion.ts` derives subcommands and long options by introspecting the commander program, so scripts stay in sync as flags are added. Unknown shells exit 1 with a friendly message. Tests cover all three shells; README documents installation.
- Decisions: completes subcommand names and long flags only (no value completion); no new dependencies.
- Next: ROADMAP has no unchecked tasks left; the next run should add 10 new tasks.

## 2026-11-22

- Done: ROADMAP had no unchecked tasks, so added Phase 8 with 10 new tasks (stats by month/branch/exclude, health JSON and test check, changelog JSON and breaking-changes section, summary `--since`, config defaults).
- Decisions: planning-only commit as the procedure requires; no code changed.
- Next: `stats --by-month`.

## 2026-11-23

- Done: `stats --by-month` prints commits per calendar month as an ASCII bar chart. New `computeMonthly` / `formatMonthly` in `src/activity.ts` reuse the existing bar renderer; months without commits between the first and last are shown as zero. Tests cover gaps across years, empty input and rendering; README documents it.
- Decisions: text output only (not added to the JSON report to keep its shape stable); author-local months, matching the weekday/hour charts; no new dependencies.
- Next: `stats --exclude <glob>`.

## 2026-11-24

- Done: `stats --exclude <glob...>` ignores matching paths in churn hotspots (text, JSON and CSV). New `globToRegExp` / `excludePaths` in `src/churn.ts`; filtering happens after parsing `git log` output. Tests cover glob semantics and filtering; README documents it.
- Decisions: tiny built-in glob matcher (`*`, `**`, `?`; slash-less patterns match any basename) instead of a dependency; applies only to hotspots since other stats are commit-based.
- Next: `stats --branch <name>`.

## 2026-11-25

- Done: `stats --branch <name>` analyzes a branch or ref instead of `HEAD`. Added `refExists` in `src/git.ts`; `gatherReport` validates the ref (friendly error, exit code 1) and passes it as the log range; `gatherChurn` uses it too, so hotspots, JSON and CSV agree. Tests build a fixture repo with a feature branch; README documents it.
- Decisions: accepts any revision (branch, tag, SHA), not only branches; no new dependencies.
- Next: `health`: flag very old unmerged branches separately from stale ones.

## 2026-11-26

- Done: `health` now reports very old unmerged branches separately from merely stale ones. New `checkOldUnmergedBranches` flags local branches not merged into HEAD and idle for 2x the stale threshold (`OLD_UNMERGED_FACTOR`); `checkStaleBranches` skips those so a branch is never double counted. New check has weight 5 in the score. Tests cover merged vs unmerged and the 2x boundary; README documents it.
- Decisions: "very old" is derived from `--stale-days` rather than a new flag; unmerged is relative to HEAD; no new dependencies.
- Next: `health --json`.

## 2026-11-27

- Done: `health --json` prints a machine-readable report (`score`, `passed`, `total`, per-check `name`/`passed`/`detail`/`optional`, and `deductions`). New `buildHealthReport` in `src/health.ts`; the text output is unchanged. Test covers optional checks being unscored and JSON round-tripping; README documents it.
- Decisions: optional is always a boolean in JSON for a stable shape; works together with `--fail-under` (exit code still applies); no new dependencies.
- Next: `health`: check for a test directory or test script as an optional check.

## 2026-11-28

- Done: `health` now has an optional "Tests" check. New `findTests` in `src/health.ts` passes when a `test`/`tests`/`__tests__`/`spec`/`specs` directory exists or `package.json` has a `test` script other than the npm placeholder. It is optional, so it shows as WARN when missing and never affects the score. Tests cover directory, real script, placeholder script and empty repo; README example updated.
- Decisions: reused `checkOptional` so no wiring changes; no new dependencies.
- Next: `changelog --format json`.

## 2026-11-29

- Done: `changelog --format json` prints structured output: an array of sections (`version`, `compareUrl`, `groups` by type with `entries` including `url`). New `formatChangelogJson` in `src/changelog.ts`; works with the single-range and `--by-tag` modes. Invalid formats and `--write` combos give friendly errors. Tests cover grouping, links and the no-remote case; README documents it.
- Decisions: always an array (even for one range) for a stable shape; reuses `ChangelogSection`; no new dependencies.
- Next: `changelog`: dedicated "Breaking changes" section.

## 2026-11-30

- Done: `changelog` now renders a leading "Breaking changes" section listing every breaking commit (`!` or `BREAKING CHANGE:` footer) across types; entries keep their **BREAKING** marker in their type group. JSON output gains a per-version `breakingChanges` array. New `breakingEntries` helper in `src/changelog.ts`; tests cover footers, `!`, the no-breaking case and JSON; README documents it.
- Decisions: breaking entries are listed in both places so type groups stay complete; the section is omitted when empty; no new dependencies.
- Next: `summary --since <date>`.

## 2026-12-01

- Done: `summary --since <date>` summarizes commits since a date and overrides `--days`. `summarize` and `buildPrompt` take an optional `since`; the prompt and the "no commits" message mention the date. Refactored `summarize` so dry-run and real paths share one commit lookup. Tests cover the prompt wording and the empty range; README documents it.
- Decisions: the date is passed straight to `git log --since` (same as `stats --since`); no new dependencies.
- Next: config file defaults for `--fail-under`, `--limit` and `--since`.

## 2026-12-02

- Done: `.gitglancerc.json` accepts `failUnder` (0-100) for `health`, and `since` now also applies to `summary`; `limit` and `since` for stats were already supported. CLI flags still win. Config is loaded before `--fail-under` is parsed. Tests cover the validation; README documents the keys.
- Decisions: `failUnder` over 100 is a config error; a configured `since` overrides `days` for summary, same as the flag; no new dependencies.
- Next: Phase 8 is complete; add a new batch of roadmap ideas.

## 2026-12-03

- Done: Phase 8 was fully checked, so added Phase 9 to ROADMAP.md with 10 new tasks (stats filters/comparison/bus factor, health extras, changelog filters, summary model option).
- Decisions: roadmap-only commit per the standing rule; no code changes.
- Next: `stats --no-merges`.

## 2026-12-04

- Done: `stats --no-merges` ignores merge commits in every section. Added a `noMerges` option to `LogOptions` (`git log --no-merges`), passed through `gatherReport` and `gatherChurn`; wired in the CLI via commander's negatable flag. Test builds a real merge and checks counts and churn; README documents it.
- Decisions: applies to all sections including hotspots, for consistency; no new dependencies.
- Next: `stats --compare <ref>`.

## 2026-12-05

- Done: `stats --compare <ref>` prints commit and contributor deltas of the analyzed ref (HEAD or `--branch`) versus another ref. New `src/compare.ts` (`compareStats`, `formatComparison`) reuses `gatherReport`, so `--since`/`--author`/`--no-merges` apply to both sides. Unknown refs give a friendly error. Tests cover deltas and formatting; README documents it.
- Decisions: text output only (not added to JSON/CSV yet); compares counts, not per-author diffs; no new dependencies.
- Next: `stats`: bus factor estimate.

## 2026-12-06

- Done: `stats --bus-factor` estimates the bus factor: the fewest contributors (by lowercased email) whose commits exceed 50% of the total. New `src/busfactor.ts` (`computeBusFactor`, `formatBusFactor`); the JSON report always includes `busFactor`. Tests cover majority, spread, exact-half and empty cases; README documents it.
- Decisions: threshold is strictly more than half; commit-count based (not line ownership); no new dependencies.
- Next: `stats --format markdown`.

## 2026-12-07

- Done: `stats --format markdown` prints top contributors and hotspots as two Markdown tables. New `src/markdown.ts` (`formatMarkdown`, `mdCell` escaping pipes/backslashes/newlines); wired into the `--format` validation in `program.ts`. Tests cover escaping, layout and empty data; README documents it.
- Decisions: mirrors the CSV scope (contributors + hotspots only); no new dependencies.
- Next: `health`: detect missing lockfile alongside package.json.

## 2026-12-08

- Done: `health` now has an optional "Lockfile" check, shown only when a package.json exists. New `findLockfile` in `src/health.ts` recognizes package-lock.json, npm-shrinkwrap.json, yarn.lock, pnpm-lock.yaml and bun.lock/bun.lockb. Test covers absent package.json, missing lockfile and present lockfile; README example updated.
- Decisions: optional (WARN, no score impact) like the other extras; skipped entirely for non-Node repos; no new dependencies.
- Next: `health`: flag files with merge-conflict markers committed.

## 2026-12-09

- Done: `health` has a new scored "Conflict markers" check (weight 10) that fails when tracked text files contain start-of-line `<<<<<<<` or `>>>>>>>` markers. New `checkConflictMarkers` in `src/health.ts` uses `git grep -c -I -E` and reuses `parseTodoCounts`; wired into the health command. Tests cover a clean repo (including a mid-line lookalike) and a conflicted file; README example updated.
- Decisions: scored rather than optional since committed conflict markers are always a defect; `=======` alone is not matched to avoid Markdown/RST false positives; no new dependencies.
- Next: `health --ignore <check>`.

## 2026-12-10

- Done: `health --ignore <check>` skips named checks entirely, so they affect neither the score, the pass total nor the output. Accepts repeated values or comma-separated lists, case-insensitive. New `ignoreChecks` in `src/health.ts`; unknown names fail with an error listing the available checks. Tests cover matching, no-op and unknown names; README documents it.
- Decisions: ignored checks are removed (not shown as skipped) so `--fail-under` and `--json` agree with the displayed report; no config-file default yet; no new dependencies.
- Next: `changelog --unreleased`.

## 2026-12-11

- Done: `changelog --unreleased` shows only commits since the latest version tag (whole history when no tag exists). New `latestVersionTag` in `src/changelog.ts` reusing `listVersionTags`; rejects combination with `--from/--to/--from-tag/--to-tag/--by-tag/--write`. Tests cover tag selection (ignoring non-version tags) and the no-tag case; README documents it.
- Decisions: only version-like tags reachable from HEAD count; heading stays "Unreleased"; no new dependencies.
- Next: `changelog --scope <name>`.

## 2026-12-12

- Done: `changelog --scope <name>` keeps only entries whose Conventional Commit scope matches (case-insensitive); groups left empty are dropped. New pure `filterByScope` in `src/changelog.ts`, applied to the single-range and `--by-tag` outputs (markdown and JSON). Rejected with `--write` so CHANGELOG.md is never written with a partial history. Tests cover matching, case-insensitivity and unknown scopes; README documents it.
- Decisions: exact scope match (no globbing); empty result prints just the heading; no new dependencies.
- Next: `summary --model <id>`.

## 2026-12-13

- Done: `summary --model <id>` selects the Claude model (default `claude-haiku-5-5`); `.gitglancerc.json` accepts a `model` default that the flag overrides. `summarize` takes an optional model passed through to `requestSummary`; empty values are rejected. Tests cover the request body model and config parsing; README documents it.
- Decisions: no model-name validation (new models appear often; the API reports unknown ones); no new dependencies.
- Next: all roadmap tasks are checked, so the next run should add 10 new tasks.

## 2026-12-14

- Done: all roadmap tasks were checked, so added Phase 10 with 10 new tasks (stats, health, changelog and summary refinements) consistent with the README vision. No code changes today.
- Decisions: ordered smallest/most self-contained first; no new dependencies.
- Next: `stats --top-files <n>`.

## 2026-12-15

- Done: `stats --top-files <n>` sets how many most-changed files are shown, independent of `--limit` (which keeps controlling contributors). Defaults to `--limit`; applies to text, JSON, CSV and Markdown output; invalid values fail with a clear error. Tests cover the independent limit and validation; README documents it.
- Decisions: no config-file key yet; no new dependencies.
- Next: `stats --format json` alias consistency.

## 2026-12-16

- Done: `--json` and `--format json` are now interchangeable on every command. `stats` already supported both, so the gap was `health` (new `--format <text|json>`) and `changelog` (new `--json` shorthand). Invalid health formats fail with a clear error. Tests cover both aliases producing identical output; README notes the aliases.
- Decisions: `--json` wins over any other `--format` value, as it already did for `stats`; no new dependencies.
- Next: `stats`: lines added/removed per contributor.

## 2026-12-17

- Done: `stats --lines` shows lines added/removed per contributor (top `--limit`, ranked by total lines changed) and adds a `lines` array to `--json` output. New `src/lines.ts` parses `git log --numstat`, grouping by lowercased email and ignoring binary files. Tests cover parsing, ranking, formatting and a real repo; README documents it.
- Decisions: opt-in flag since numstat is slower on big repos; not added to CSV/Markdown output yet; renames disabled so counts are per path; no new dependencies.
- Next: `stats --path <dir>`.

## 2026-12-18

- Done: `stats --path <dir>` restricts every stats section (commits, contributors, charts, hotspots, `--lines`, `--compare`) to commits touching a file or subdirectory. New `path` log option and `pathArgs` helper in `src/git.ts` appends `-- <path>` to each `git log` call. Tests cover the helper and a real repo across commits, lines and churn; README documents it.
- Decisions: path is passed to git verbatim (relative to the repo root as git interprets it from `--repo`); no config key; no new dependencies.
- Next: `health`: detect a missing `.editorconfig` or formatter config.

## 2026-12-19

- Done: `health` gains an optional "Formatter" check that passes when the repo root has `.editorconfig` or a known formatter config (Prettier, Biome, clang-format, rustfmt, yapf, scalafmt). Optional, so it never affects the score. New `findFormatterConfig` in `src/health.ts`; tests and README example updated.
- Decisions: root-only lookup; no new dependencies.
- Next: `health --only <check>`.
