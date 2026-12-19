# gitglance

> Understand any git repository at a glance, from your terminal.

`gitglance` is a TypeScript CLI that analyzes a git repository and tells you what's going on:

- **Activity stats**: commits over time, top contributors, busiest files, churn hotspots
- **Health checks**: missing README/LICENSE/CI, stale branches, large files, TODO density, committed secrets-like files (.env, *.pem, id_rsa)
- **Changelog generation**: from Conventional Commits, grouped by type and version tag
- **AI summary** (optional): a plain-English summary of recent work via the Claude API

## Status

🚧 Built in public, one small improvement a day. See [ROADMAP.md](ROADMAP.md) for what's next and [JOURNAL.md](JOURNAL.md) for the daily build log.

## Usage

`gitglance stats` prints a short overview of the current repository:

```
Commits:      12
First commit: 2026-10-11
Last commit:  2026-10-16
Contributors: 2

Top contributors:
  8  Ada Lovelace
  4  Alan Turing
```

Use `--limit <n>` (default 5) to change how many top contributors are listed.

Use `--since <date>` and/or `--until <date>` to restrict every section to a time window. Any date `git log` understands works, e.g. `--since 2026-01-01` or `--since "2 weeks ago"`:

```bash
npx gitglance stats --since 2026-01-01 --until 2026-02-01
```

Use `--author <text>` to restrict every section to commits whose author name or email contains the text (case-insensitive), e.g. `npx gitglance stats --author ada`. It combines with `--since`/`--until`.

Use `--path <dir>` to only count commits that touch a file or subdirectory, e.g. `npx gitglance stats --path src/api`. Contributors, charts, hotspots and `--lines` all reflect just those commits.

Use `--no-merges` to ignore merge commits in every section (counts, contributors, charts, hotspots).

Use `--compare <ref>` to show commit and contributor deltas of the analyzed ref (HEAD, or `--branch`) versus another ref, e.g. `npx gitglance stats --compare v1.0.0`:

```
Compared with v1.0.0:
  Commits:      42 vs 30  (+12)
  Contributors: 3 vs 2  (+1)
```

Add `--charts` to print ASCII bar charts of commits per weekday and per hour (author-local time):

```
Commits by weekday:
  Mon ██████████████████████████████ 8
  Tue ███████████████                4
  ...
```

Add `--branch <name>` to analyze a specific branch or ref instead of `HEAD`.

Add `--exclude <glob...>` to ignore paths (e.g. `--exclude package-lock.json "*.md" "docs/**"`) in the most-changed files; globs support `*`, `**` and `?`, and a pattern without `/` matches that name in any directory.

Add `--by-month` to print commits per calendar month (author-local, gaps filled with zero) as a bar chart:

```
Commits by month:
  2026-09 ██████████████████████████████ 12
  2026-10 ███████████████                 6
```

Add `--streaks` to show the longest and current daily commit streaks (author-local dates; the current streak counts only if the last commit day is today or yesterday). The JSON output always includes a `streaks` object.

```
Longest streak: 12 days
Current streak: 3 days
```

Add `--bus-factor` to estimate the bus factor: the smallest number of contributors (matched by email) who together made more than half of the commits. The JSON output always includes a `busFactor` object.

```
Bus factor: 2 of 7 contributors
Own >50% of commits: Ann Lee, Bob Ray
```

Add `--pace` to show the average commits per week (over the span from the first to the last commit, at least one week) and the busiest day ever. The JSON output always includes a `pace` object.

```
Commits per week: 14.2
Busiest day: 2026-03-04 (23 commits)
```

Use `--lines` to add lines added/removed per contributor (top `--limit` by total lines changed; also under `lines` in JSON output; binary files are ignored).

Use `--top-files <n>` to show a different number of files than `--limit` (it applies to text, JSON, CSV and Markdown output).

Add `--hotspots` to list the most-changed files (commits touching each file, honoring `--limit`):

```
Most-changed files:
  14  src/stats.ts
   9  README.md
```

Add `--json` to print everything (stats, contributors, hotspots, weekday/hour activity) as a single JSON document for scripting:

```bash
npx gitglance stats --json | jq .stats.totalCommits
```

Use `--format csv` to export contributors and hotspots as a single table (`section,name,email,commits`) for spreadsheets. `--limit` and `--since`/`--until` apply; `--json` is shorthand for `--format json`.

Use `--format markdown` to get the same data as two Markdown tables (top contributors and hotspots), ready to paste into a README or issue.

```bash
npx gitglance stats --format csv > stats.csv
```

### Color

`stats` and `health` output is colored when stdout is a terminal. Set `NO_COLOR` to disable it, or `FORCE_COLOR=1` to force it (for example when piping into `less -R`). `--json` and `changelog` output are never colored.

### Config file

Put a `.gitglancerc.json` in the repository root to set defaults (it is also found when running from a subdirectory; the nearest file up the tree wins). Command-line flags always win.

```json
{
  "limit": 10,
  "since": "2024-01-01",
  "staleDays": 60,
  "maxFileSize": 512,
  "days": 14,
  "failUnder": 70
}
```

Supported keys: `limit`, `since`, `until` (stats; `since` also applies to summary), `maxFileSize`, `staleDays`, `failUnder` (health, 0-100) and `days` and `model` (summary). Unknown keys or wrong types produce an error.

### Analyzing another repository

Every command accepts the global `--repo <path>` option (alias `-C`) to analyze a repository elsewhere on disk instead of the current directory:

```bash
npx gitglance --repo ~/code/other-project stats
npx gitglance -C ../api health
```

### Shell completion

Print a completion script for your shell (subcommands and their options are included):

```bash
source <(gitglance completion bash)                  # bash, add to ~/.bashrc
gitglance completion zsh > ~/.zfunc/_gitglance       # zsh, with ~/.zfunc in fpath
gitglance completion fish > ~/.config/fish/completions/gitglance.fish
```

## Install

```bash
npx gitglance --help     # run without installing
npm install -g gitglance # or install globally (Node 22+)
```

Run every command from inside the git repository you want to analyze.

### `health`

```
Health checks
PASS  README          README.md
PASS  LICENSE         LICENSE
PASS  .gitignore      .gitignore
PASS  CI config       .github/workflows
PASS  Large files     none over 1024 KB
PASS  Stale branches  none older than 90 days
PASS  Old unmerged branches  none older than 180 days
FAIL  TODO/FIXME      12 in 5 files: src/health.ts (4), JOURNAL.md (3), README.md (2), +2 more
PASS  Secrets         no secrets-like files tracked
PASS  Conflict markers  none found
WARN  CONTRIBUTING    not found (optional)
WARN  SECURITY        not found (optional)
PASS  Tests           tests/
PASS  Formatter       .prettierrc.json
PASS  Lockfile        package-lock.json
9/11 checks passed
Score: 85/100
Points lost:
-17  TODO/FIXME: 12 in 5 files: src/health.ts (4), JOURNAL.md (3), README.md (2), +2 more
```

```bash
npx gitglance health --max-file-size 500   # flag tracked files >= 500 KB (default 1024)
npx gitglance health --stale-days 30       # flag local branches idle for >= 30 days (default 90);
                                           # unmerged ones idle for twice that are reported separately
npx gitglance health --fail-under 80       # exit 1 if the score is below 80 (for CI)
npx gitglance health --ignore "TODO/FIXME" # skip named checks (repeatable or comma-separated)
npx gitglance health --json                # machine-readable report: score, per-check results, deductions (alias: --format json)
```

### `changelog`

```
## Unreleased

### Features

- support .gitglancerc.json defaults for stats, health and summary ([764181d](https://github.com/ysohaarsh/gitglance/commit/764181d))
```

When `origin` is a GitHub remote, commit hashes link to the commit and ranges/sections get a "Full diff" compare link. Other remotes produce plain hashes.

```bash
npx gitglance changelog --from v1.0.0 --to HEAD   # Markdown changelog grouped by commit type
npx gitglance changelog --from-tag v1.0.0 --to-tag v1.1.0   # same, but unknown tags give a friendly error
npx gitglance changelog --unreleased   # only commits since the latest version tag
npx gitglance changelog --scope api   # only entries with the Conventional Commit scope "api" (case-insensitive)
npx gitglance changelog --by-tag   # one section per version tag (plus Unreleased)
npx gitglance changelog --format json   # (alias: --json) structured output: versions > breakingChanges + groups by type > entries (with commit URLs)
# breaking commits (`!` or a `BREAKING CHANGE:` footer) also get a leading "Breaking changes" section
npx gitglance changelog --write    # prepend new sections to CHANGELOG.md (Unreleased is refreshed)
```

### `summary`

```bash
export ANTHROPIC_API_KEY=...
npx gitglance summary --days 7   # AI summary of the last 7 days of commits
npx gitglance summary --since 2026-11-01   # summarize everything since a date (overrides --days)
npx gitglance summary --model claude-sonnet-5-5   # choose the Claude model (default: claude-haiku-5-5)
```

`--dry-run` prints the exact prompt that would be sent, without needing a key or making any network call:

```bash
npx gitglance summary --days 7 --dry-run
```

Without `ANTHROPIC_API_KEY` the command prints a setup hint and exits 0; nothing is sent anywhere.

## License

MIT
