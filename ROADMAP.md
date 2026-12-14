# Roadmap

Tasks are done top to bottom, one per day. Edit freely to steer the project.

## Phase 1: Foundation

- [x] Set up TypeScript project: package.json, tsconfig (strict), ESM, `src/` + `bin` entry, build script
- [x] Add Vitest with one passing test and an `npm test` script
- [x] Add ESLint + Prettier with `npm run lint`
- [x] Add GitHub Actions CI running lint, build and test on push/PR
- [x] CLI skeleton with `commander`: `--help`, `--version`, subcommand stubs (stats, health, changelog, summary)
- [x] Git access layer: thin wrapper around `git` via child_process with typed helpers + tests using a temp fixture repo

## Phase 2: stats

- [x] `stats`: total commits, first/last commit date, number of contributors
- [x] `stats`: top contributors by commits (with `--limit`)
- [x] `stats`: commits per weekday / per hour as ASCII bar charts
- [x] `stats`: most-changed files (churn hotspots)
- [x] `--json` output flag for all stats
- [x] `--since` / `--until` date filtering

## Phase 3: health

- [x] `health`: check for README, LICENSE, .gitignore, CI config; print pass/fail table
- [x] `health`: detect large files tracked in git (configurable threshold)
- [x] `health`: list stale branches (no commits in N days)
- [x] `health`: TODO/FIXME count per file
- [x] `health`: overall score 0–100 with explanation

## Phase 4: changelog

- [x] Parse Conventional Commit messages (type, scope, breaking) with tests
- [x] `changelog`: group commits by type between two refs
- [x] `changelog`: split by version tags, output Markdown
- [x] `changelog --write`: prepend to CHANGELOG.md

## Phase 5: summary + polish

- [x] `summary`: call Claude API (ANTHROPIC_API_KEY) to summarize last N days of commits; graceful message if no key
- [x] Colored, well-formatted terminal output (respect NO_COLOR)
- [x] Config file support (`.gitglancerc.json`)
- [x] Full README usage docs with example output
- [x] Prepare npm publish (files, bin, keywords, prepublish build)

## Phase 6: follow-ups

- [x] Exclude source maps and tests from the published tarball; add a `npm pack --dry-run` check to CI
- [x] `stats --format csv` output for contributors and hotspots
- [x] Color the weekday/hour charts and churn hotspots
- [x] `health`: detect missing CONTRIBUTING/SECURITY files as optional checks
- [x] Search parent directories for `.gitglancerc.json`

## Phase 7: next ideas

- [x] `stats --author <name|email>`: restrict all stats to one contributor
- [x] `stats`: commit streaks (longest and current daily streak)
- [x] `stats`: average commits per week and busiest day ever
- [x] `health`: detect committed secrets-like files (.env, *.pem, id_rsa) as a failing check
- [x] `health --fail-under <score>`: exit non-zero when the score is below a threshold (CI use)
- [x] `changelog --from-tag/--to-tag` shortcuts with a friendly error for unknown tags
- [x] `changelog`: link commit hashes and compare URLs when an `origin` GitHub remote exists
- [x] `summary --dry-run`: print the prompt that would be sent without calling the API
- [x] Add `gitglance --repo <path>` global option to analyze a repository elsewhere on disk
- [x] Shell completion output via `gitglance completion <bash|zsh|fish>`

## Phase 8: next ideas

- [x] `stats --by-month`: commits per month as an ASCII bar chart
- [x] `stats --exclude <glob>`: ignore paths (e.g. lockfiles) when computing churn hotspots
- [x] `stats --branch <name>`: analyze a specific branch or ref instead of HEAD
- [x] `health`: flag very old unmerged branches separately from merely stale ones
- [x] `health --json`: machine-readable health report with per-check results
- [x] `health`: check for a test directory or test script as an optional check
- [x] `changelog --format json`: structured output grouped by version and type
- [x] `changelog`: honor `!` and `BREAKING CHANGE:` with a dedicated "Breaking changes" section
- [x] `summary --since <date>`: alternative to `--days` for choosing the summary range
- [x] Config file: allow default values for `--fail-under`, `--limit` and `--since`

## Phase 9: next ideas

- [x] `stats --no-merges`: ignore merge commits when computing all stats
- [x] `stats --compare <ref>`: show commit and contributor deltas versus another ref
- [x] `stats`: bus factor estimate (contributors owning most of the commits)
- [x] `stats --format markdown`: Markdown table output for contributors and hotspots
- [x] `health`: detect missing lockfile alongside package.json as an optional check
- [x] `health`: flag files with merge-conflict markers committed
- [x] `health --ignore <check>`: skip named checks from the score
- [x] `changelog --unreleased`: show only commits since the latest tag
- [x] `changelog --scope <name>`: filter entries by Conventional Commit scope
- [x] `summary --model <id>`: choose the Claude model, with a config default

## Phase 10: next ideas

- [ ] `stats --top-files <n>`: configurable number of churn hotspots shown
- [ ] `stats --format json` alias consistency: accept `--format json` alongside `--json`
- [ ] `stats`: lines added/removed per contributor
- [ ] `stats --path <dir>`: restrict stats to commits touching a subdirectory
- [ ] `health`: detect a missing `.editorconfig` or formatter config as an optional check
- [ ] `health --only <check>`: run only the named checks (inverse of `--ignore`)
- [ ] `health`: config-file default for `ignore` checks
- [ ] `changelog --include-type <type>`: restrict the changelog to chosen commit types
- [ ] `changelog --format markdown --no-links`: disable commit/compare links explicitly
- [ ] `summary --max-commits <n>`: cap commits included in the prompt to bound token usage
