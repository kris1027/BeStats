# README release badge

## Goal

Show the latest GitHub release version (today `v0.0.101`) as a badge in the README header, next to the existing checks badge.

## Inspected code

- `README.md`: a centred badge row of shields.io badges, all `style=flat-square`, `labelColor=000000`, static badges coloured `333333`; the first is the live `checks` workflow badge.
- GitHub: `kris1027/BeStats` is public, and `release.yml` publishes a `v*` release per merged PR (latest `v0.0.101`), so shields.io can read it without a token.

## Skills used

None (docs-only change).

## Decisions and assumptions

- Use the dynamic `github/v/release` shields.io endpoint so the badge updates itself after every release; no hand-edited version.
- Match the row's style: `flat-square`, black label, `333333` value, label `release`.
- Place it second, right after `checks` (the two live badges together), and link it to `releases/latest`.

## Expected files

- `README.md` (one line added)
- `prompts/readme-release-badge.md` (this plan)
- version bump files from `pnpm version:bump` (last commit, per the code conventions)

## Requirements

```html
<a href="https://github.com/kris1027/BeStats/releases/latest"><img src="https://img.shields.io/github/v/release/kris1027/BeStats?style=flat-square&label=release&labelColor=000000&color=333333" alt="Latest release"></a>
```

## Security considerations

None: a public image URL; no secrets, no app code.

## Acceptance criteria

- The README header shows `release | v0.0.101` in the same look as the other badges, and clicking it opens the latest release.
- After the next release the badge shows the new version with no README edit.

## Automated checks

`pnpm lint` (README is not linted by Biome, run for the convention). No build or tests: no code changes.

## Manual test steps

1. Open the PR's README preview on GitHub.
2. Confirm the badge reads `release v0.0.101` (or newer) and matches the row's style in light and dark mode.
3. Click it and confirm it lands on the latest release page.
