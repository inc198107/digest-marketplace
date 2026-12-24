# Security

## Report a problem

Open an issue that says which plugin is affected, without the details, and ask for a private contact. Do not post
a secret or a working exploit in an issue.

## What a plugin can do

A plugin runs with your permissions. Read its README before you install it.

| Plugin | Code that runs on your computer |
|---|---|
| `backend-kit` | A hook after edits and two commands. All three act only in repositories with `.claude/onion-architecture.json` |
| `sdd-engineering` | Two hooks that block commands of its read-only agents |
| `pr-self-review` | A hook that can block `git push` and `gh pr` commands. The review runs the checks of the repository |
| `devdigest-mcp` | A local server that calls the DevDigest API. One tool starts a paid model run |
| `frontend-kit`, `ts-quality`, `research-tools`, `architecture-review` | None |

The guards of `sdd-engineering` limit mistakes of an agent. They are not a sandbox: a test command that an agent
may run executes the code of your repository.

## Rules for contributors

- **No secrets.** No keys, tokens, `.env` files or real customer data, also not in examples, evals and tests.
- **No personal paths.** Write `C:/Users/<you>/...` or `${CLAUDE_PLUGIN_ROOT}`, never your own home folder.
- **No hidden network calls.** The README names every server a plugin talks to.
- **Hooks get the smallest job.** Start a program with `args`, not a shell string, and never pass text from the
  hook input to a shell.
- **Pin what is bundled.** `devdigest-mcp` records the DevDigest commit it was built from.

`node scripts/validate.mjs` finds common key formats and home folders. It does not find every secret, so read your
diff.

## After an unsafe release

Installed copies stay on users' computers until they update, so do all of these steps.

1. **Revoke a leaked secret first.** Removing it from the repository is not enough: the old commit and installed
   copies still contain it.
2. **Withdraw the release.** Delete its tag, so no version range can pick it:

   ```sh
   git push origin --delete <plugin>--v<version>
   ```

   This is the only case where a release tag is deleted. Never reuse the number.
3. **Publish a fix** with a higher version. A plain revert is enough. Add a `Security` section to the changelog
   that says what was wrong and what users must do.
4. **Move the stable channel** to a safe release, as described in [RELEASES.md](RELEASES.md#roll-back).
5. **Tell the users.** Open an issue with the affected versions and these commands:

   ```sh
   claude plugin marketplace update digest-marketplace
   claude plugin update <plugin>@digest-marketplace
   ```
