# Manual Testing — 34c Release of 0.1.0

The checks that need a person, then the publish. Follow it top to bottom. Each step says what to do and what you should see. If anything differs, stop and report the step number with what you saw. A failure is fixed and its step run again before the publish.

**You need:** this Mac with Safari, an Android phone with a cable if you have one, a GitHub account and an npm account with two-factor login.

**Never share** an npm password, a two-factor code or a token with anyone, Claude included. Type them only in your own terminal or browser.

## Results

| Step | Who | Date | Result |
| --- | --- | --- | --- |
| 1.1 File chooser | User | 2026-12-17 | ✅ In Safari on the Mac: the new note appeared on coming back, the form stayed open after Cancel, and the chosen file and its title stayed |
| 1.2 Safari on the Mac | User | 2026-12-17 | ✅ Safari 27.0.1: create, edit, search, upload by dropping a picture, keyboard and Copy all as described |
| 1.3 Simulated iPhone, by hand | Nobody | 2026-12-17 | ⏭ Skipped: the user chose to leave it out |
| 2 Android phone | Nobody | 2026-12-17 | ⏭ Not run: the user chose to leave it out |
| 3 Real login | User | 2026-12-17 | ✅ A private GitHub repository over HTTPS, with the login saved on this Mac: cloned empty, pushed, cloned again, changed, pushed and pulled. Both clones and GitHub ended on the same commit. SSH wasn't tried |
| 4 Before the publish | Claude | 2026-12-17 | ✅ For commit `4dba6c6`: every check and the dry run on this Mac, and CI on Ubuntu, Windows and macOS (run 50097899216) |
| 5 Publish | User | 2026-12-17 | ✅ `+ devvault@0.1.0`. npm accepted the name. 0.1.0 could be installed about 10 minutes later |
| 6 Install from npm | Claude, the npm page: user | 2026-12-17 | ✅ Version, `init --remote`, `sync`, `start` and Ctrl+C worked, with no path of this Mac in the package. The npm page shows the README with its picture |
| 7 Tag and release | Claude the tag, user the release | 2026-12-17 | ✅ `v0.1.0` on `4dba6c6`, with a GitHub release |

## Part 0 — Setup

In the project folder. It installs the package in a temp folder, so the checks run on what npm will get. Your own vault isn't used.

```bash
export CHECK=$(mktemp -d)
mkdir "$CHECK/home" "$CHECK/vault"
npm pack --pack-destination "$CHECK"
npm install --global --prefix "$CHECK/prefix" "$CHECK"/devvault-0.1.0.tgz --no-audit --no-fund
DEVVAULT_PATH="$CHECK/vault" npm run seed
git -C "$CHECK/vault" init -b main
git -C "$CHECK/vault" add -A
git -C "$CHECK/vault" commit -m "Seed the vault"
cat > "$CHECK/env.sh" <<END
export CHECK="$CHECK"
export DEVVAULT_HOME="$CHECK/home" DEVVAULT_PATH= OPENAI_API_KEY=
export PATH="$CHECK/prefix/bin:\$PATH"
cd "$CHECK"
END
echo "source $CHECK/env.sh"
source "$CHECK/env.sh"
DEVVAULT_PATH="$CHECK/vault" devvault start --port 3100 --no-open
```

**Expect:** `✓ DevVault is running at http://127.0.0.1:3100. Press Ctrl+C to stop.` Keep that terminal open. In a **second terminal**, run the `source …/env.sh` line that it printed.

## Part 1 — Safari

These are steps of [real-checks-manual-testing.md](real-checks-manual-testing.md). Skip its Part 0. Where it says `http://localhost:3100`, use **`http://127.0.0.1:3100`**, the address that `devvault start` opens.

**1.1 File chooser.** In Safari, its steps **1.1** and **1.2**. 1.2 needs the note that 1.1 makes.

**1.2 Safari on the Mac.** Its steps **2.1 to 2.6**.

**1.3 Simulated iPhone, by hand.** The commands at the start of its Part 3, then its steps **3.4 to 3.6**, with the mouse or trackpad as your finger.

## Part 2 — An Android phone

Its **Part 4**. If `adb` isn't found, use `~/Library/Android/sdk/platform-tools/adb`.

## Part 3 — A real login

DevVault uses the Git login of this Mac. This checks it with a private repository on GitHub, and with nothing of yours in it.

**3.1** On https://github.com/new, make a repository named `devvault-login-check`: **Private**, with no README, `.gitignore` or license.

**3.2** In the second terminal, with your own address, HTTPS or SSH:

```bash
echo "$DEVVAULT_HOME"
devvault init "$CHECK/login-a" --clone <address>
devvault sync
```

**Expect:**

- The first line is a temp folder that ends in `/home`. If it is empty, run the `source` line first
- `✓ Cloned it, and created a vault in …/login-a`
- `✓ Pushed 1 commit.`
- On GitHub, the repository now holds `.devvault` and `.gitignore`

**3.3** The same repository as another computer would get it, with a change:

```bash
devvault init "$CHECK/login-b" --clone <address>
mkdir -p "$CHECK/login-b/notes"
echo "Hello from the login check." > "$CHECK/login-b/notes/login-check.md"
devvault sync
```

**Expect:** `✓ Cloned the vault into …/login-b`, then `✓ Committed 1 file.` and `✓ Pushed 1 commit.` GitHub shows `notes/login-check.md`.

**3.4** Back on the first one:

```bash
devvault init "$CHECK/login-a"
devvault sync
ls "$CHECK/login-a/notes"
```

**Expect:** `✓ Pulled 1 commit.` and `login-check.md`.

**3.5** Delete `devvault-login-check` on GitHub: **Settings**, at the bottom, **Delete this repository**.

## Part 4 — Before the publish

Everything here is true at the same time, for the same commit:

- [ ] Parts 1 to 3 are done, or left out on purpose, with their results above
- [ ] "Not tested yet" in `README.md` says what is still unchecked, and no more
- [ ] `CHANGELOG.md` has today's date for `0.1.0`, in place of `Unreleased`
- [ ] `npm run verify` and `npm run test:package` pass on this Mac
- [ ] It is merged into `main` and pushed, and `git status` shows nothing to commit
- [ ] CI is green for that commit on Ubuntu, Windows and macOS
- [ ] `npm publish --dry-run` shows `devvault` 0.1.0, about 2,480 files, 17 MB packed, and no warning but the one about the login

## Part 5 — Publish

**A published version can't be changed or used again.**

**npm shows the email address of your npm account to everyone,** next to each package you publish. If you don't want that, change it on https://www.npmjs.com under your account's settings before you go on.

In the project folder, on `main`:

```bash
npm login
npm whoami
npm publish
```

**Expect:**

- `npm whoami` prints your npm name
- `npm publish` builds DevVault (a minute or two), asks for your two-factor login, and ends with `+ devvault@0.1.0`

If npm refuses the **name**, stop: nothing is published. The other choice is `@yunuskrt/devvault`, and it needs changes first.

## Part 6 — Install from npm

npm needs some minutes after a publish. For a new package, it shows a placeholder, `0.0.0-stage`, until then. Wait until `npm view` prints the new version.

```bash
npm view devvault version
N=$(mktemp -d)
npm install --global --prefix "$N" devvault
export PATH="$N/bin:$PATH" DEVVAULT_HOME="$N/home" DEVVAULT_PATH=
git init --bare "$N/remote.git"
devvault --version
devvault init "$N/vault" --remote "$N/remote.git"
devvault sync
devvault start --port 3101 --no-open
```

**Expect:** `0.1.0` twice, a created vault, `✓ Pushed 1 commit.`, and the app at `http://127.0.0.1:3101`. Then look at https://www.npmjs.com/package/devvault: the README shows with its picture.

## Part 7 — Tag and release

In the project folder, on the commit that was published:

```bash
git tag -a v0.1.0 -m "DevVault 0.1.0"
git push origin v0.1.0
```

Then open https://github.com/yunuskrt/dev-vault/releases/new?tag=v0.1.0. Title: `DevVault 0.1.0`. Text: the `0.1.0` entry of `CHANGELOG.md`. Click **Publish release**.

**Expect:** the version link at the end of `CHANGELOG.md` opens the release.

## Clean-up

1. Stop the app with Ctrl+C, and close the second terminal
2. `rm -rf "$CHECK" "$N"`
3. With the simulator: `xcrun simctl shutdown "iPhone 17"`
4. With a phone: `adb reverse --remove-all`, and turn USB debugging off

## Troubleshooting

| What you see | Likely cause |
| --- | --- |
| Your own items | The app wasn't started with the sample vault. Stop, and don't save anything |
| `Could not authenticate with the remote` | This Mac has no login for that address. Run the `git ls-remote` command it names |
| `command not found: devvault` | This terminal hasn't run the `source …/env.sh` line |
| `E403` or `E409` from `npm publish` | The name or the version isn't allowed. Stop and report the whole message |
| `ENEEDAUTH` | `npm login` wasn't finished |
