# Releases

Every plugin has its own version and its own releases.

## Versions

Versions follow [SemVer](https://semver.org) and live only in `plugin.json`.

| Part | Raise it when |
|---|---|
| Major | A command, agent, skill or setting is renamed or removed, or starts to mean something else |
| Minor | Something new is added |
| Patch | Something is fixed or explained better |

Raise the version with every change to a plugin. Users keep their copy until the version is different.

When a dependency gets a new major version, plugins with a `^1.0.0` range stay on version 1. Raise the range in
each of them when they are ready.

## Release

1. Raise the version, add the changelog entry and merge the pull request. Users of the main channel get the new
   version with their next update.
2. On an up-to-date `main`, list what has no tag yet, then tag it:

   ```sh
   node scripts/release.mjs
   node scripts/release.mjs --push
   ```

The script runs `claude plugin tag <folder> --push` for each plugin, dependencies first. It creates tags such as
`sdd-engineering--v1.0.0`. Tag at once after the merge: when a plugin is installed as a dependency, Claude Code
picks the highest tag in the range, not the newest commit.

## Update

```sh
claude plugin marketplace update digest-marketplace
claude plugin update sdd-engineering@digest-marketplace
```

Restart Claude Code after an update. `/plugin` → Marketplaces turns automatic updates on.

## Channels

| Channel | Add it with | Content |
|---|---|---|
| Main | `https://github.com/inc198107/digest-marketplace.git` | The current `main` branch |
| Stable | `https://github.com/inc198107/digest-marketplace.git#stable` | Every plugin pinned to a release tag and its commit |

Use the full address. With the short form `inc198107/digest-marketplace` Claude Code looks up the release tags of
dependencies over SSH. Without an SSH key it reports `Looking up the released versions … failed` and installs the
copy from `main`, whose version can be newer than the last release.

The stable channel is a branch that holds only a catalog, named `digest-marketplace-stable`. Install from it with
`claude plugin install sdd-engineering@digest-marketplace-stable`. Do not enable the same plugin from both
channels.

### Create or move the stable channel

```sh
git worktree add --orphan -b stable ../marketplace-stable    # the first time
git worktree add ../marketplace-stable stable                # later
mkdir -p ../marketplace-stable/.claude-plugin
node scripts/stable-catalog.mjs > ../marketplace-stable/.claude-plugin/marketplace.json
claude plugin validate ../marketplace-stable --strict
```

Then commit and push the `stable` branch.

## Roll back

Claude Code has no rollback command. There are three ways back; the first one is the normal one.

**1. Publish the old content with a higher version.** Revert the change, raise the patch version, release it. This
works for every user, in both channels and for dependencies.

**2. Move the stable channel back.** Pin the plugin to an older release and publish the catalog:

```sh
node scripts/stable-catalog.mjs --set sdd-engineering=1.0.0 > ../marketplace-stable/.claude-plugin/marketplace.json
```

Users of the stable channel return to 1.0.0 with the normal update commands.

> **Note:** a pin does not hold a plugin that another plugin depends on. Claude Code then takes the highest tag
> in the range, whatever the catalog says. The script warns about this. Use the first way, or withdraw the tag.

**3. Withdraw an unsafe release.** Delete its tag, as described in
[SECURITY.md](SECURITY.md#after-an-unsafe-release). Dependencies return to the highest tag that is left.

A single user can also leave the main channel:

```sh
claude plugin uninstall sdd-engineering@digest-marketplace --prune
claude plugin marketplace add https://github.com/inc198107/digest-marketplace.git#stable
claude plugin install sdd-engineering@digest-marketplace-stable
```

`--prune` also removes the dependencies that no other plugin needs. Without it they stay installed next to the same
plugins from the stable channel.
