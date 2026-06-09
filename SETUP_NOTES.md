# Done With It — Setup & Changes Notes

This document records the changes and setup steps needed to get **Done With It**
(a React Native / Expo marketplace app with a Node/Express backend) running
locally, along with the problems encountered and how each was solved.

The project is an older codebase (**Expo SDK 37**, circa 2020) split into two
parts:

- `app/` — the React Native client (Expo CLI)
- `backend/` — the Node.js / Express API server

---

## Repository Layout

```
done-with-it-detox/
├── app/                  # React Native / Expo client (Expo SDK 37)
│   ├── .nvmrc            # pins Node 16 for the client
│   └── app/config/
│       └── settings.js   # apiUrl — points the app at the backend LAN IP
├── backend/              # Node.js / Express API (port 9000)
│   ├── .nvmrc            # pins Node 16 for the backend
│   └── config/
│       └── development.json  # assetsBaseUrl — backend LAN IP for images
├── README.md
└── SETUP_NOTES.md        # this file
```

---

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | **16** (e.g. 16.20.2) | Pinned via `.nvmrc`; install with `nvm install 16`. Newer Node breaks the SDK 37 toolchain (see below). |
| npm | bundled with Node 16 | — |
| nvm | latest | Used to switch to Node 16 in each folder. |
| Expo CLI | legacy `expo-cli` | SDK 37 predates the modern local `expo` CLI; `npx expo start` works from `app/`. |
| Android SDK + emulator | platform-tools + an AVD | Only needed for Android testing (a **Pixel_7** AVD is used here). |
| Expo Go app | Android/iOS | Alternative to the emulator — scan the dev-server QR code on a physical device. |

> All commands below assume macOS / bash. Windows paths and the `ipconfig`
> command differ slightly; the concepts are the same.

---

## Quick Start

```bash
# 1. Use the pinned Node version (Node 16) in both folders
nvm use            # reads .nvmrc (Node 16)

# 2. Backend
cd backend
npm install
npm run dev        # starts API on port 9000 (nodemon)

# 3. App (in a second terminal)
cd app
nvm use            # Node 16 here too
npm install
npm start          # Expo dev server
```

Then run the app on an Android emulator (Pixel_7 AVD) or a physical device via
the Expo Go app.

### Verify it's working

- Backend: open `http://localhost:9000/api/listings` — you should get JSON.
- App: the Expo dev server prints a QR code; press `a` for Android once an
  emulator/device is connected.
- Images load only when `assetsBaseUrl` (backend) and `apiUrl` (app) use the
  **same LAN IP** — not `localhost`.

---

## Changes Made

### 1. Pinned Node to version 16 (`.nvmrc`)

Added `.nvmrc` files containing `16` to both `app/` and `backend/`.

The dependencies (Expo SDK 37, `sharp`, `node-gyp`-based native modules, etc.)
are from ~2020 and do **not** build or install cleanly on modern Node
(18/20/22). Pinning Node 16 keeps `npm install` and the native builds working.

### 2. Reinstalled dependencies

Ran `npm install` in both `app/` and `backend/` under Node 16 to produce a
working `node_modules` tree on the local machine.

### 3. Pointed the app at the local backend IP

The repo ships with placeholder IP addresses (`http://***.***.*.**`). These were
replaced with the dev machine's actual LAN IP so the app on the emulator/phone
can reach the backend.

- `app/app/config/settings.js` — set `apiUrl` for `dev`, `staging`, and `prod`
  to `http://192.168.11.8:9000/api`
- `backend/config/development.json` — set `assetsBaseUrl` to
  `http://192.168.11.8:9000/assets/`

> **Note:** `192.168.11.8` is this machine's local IP. On a different network or
> machine, update both files to your own IPv4 address (`ipconfig` on Windows,
> `ifconfig` / `ipconfig getifaddr en0` on macOS). `localhost` will **not** work
> from a device/emulator — it must be the host's LAN IP.

### 4. Android emulator setup

Configured an Android emulator for testing via the Android SDK tooling:

- Verified `adb` (`adb version`) and located platform-tools
- Listed available AVDs (`emulator -list-avds`)
- Launched the **Pixel_7** AVD

---

## Problems Encountered & Solutions

| Problem | Cause | Solution |
|---|---|---|
| `npm install` failing / native modules not building | Old dependencies (Expo SDK 37, `sharp`) incompatible with modern Node | Pinned **Node 16** via `.nvmrc` in both folders, then reinstalled |
| App couldn't reach the backend API | Repo shipped with masked placeholder IPs (`***.***.*.**`) | Set the real LAN IP (`192.168.11.8`) in `settings.js` and `development.json` |
| Backend assets (images) not loading | `assetsBaseUrl` also pointed at the placeholder IP | Updated `assetsBaseUrl` to the same LAN IP + port 9000 |
| `claude: command not found` after CLI install | `~/.local/bin` not on `PATH` | Added it to shell profile: `echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.bashrc && source ~/.bashrc` |
| Needed a device to run the app | No emulator running | Launched the **Pixel_7** AVD via `adb` / `emulator` |
| `Address already in use` / `ADB server didn't ACK` / `cannot connect to daemon` | Multiple adb versions (Android Studio, SDK, expo-cli) fighting over port 5037 | `adb kill-server && adb start-server` (or `pkill -9 adb && adb start-server`) — see detailed section below |
| `adb: command not found` | `ANDROID_HOME` unset / `adb` not on `PATH` | Added `ANDROID_HOME` + platform-tools/emulator to `~/.bash_profile`; open a new terminal |
| `Unable to find expo in this project` | Ran `npx expo start` from `backend/` instead of `app/` | `cd app` first — expo only exists there |
| `ERR_OSSL_EVP_UNSUPPORTED` when starting Expo | Node 20 active; Expo SDK 37 / old Metro needs Node 16 | `nvm use` (reads `.nvmrc` → Node 16) in `app/` before `npx expo start` |

---

## Android / Expo Startup Issues (adb & Node) — Detailed

These came up while getting the app onto the **Pixel_7** emulator. The errors
looked unrelated but traced back to a few root causes: an inconsistent adb,
running from the wrong folder, and the wrong Node version.

### A. adb port conflict — `Address already in use` / `ADB server didn't ACK`

Despite the message mentioning the device, this is **not** about the device
name. Several adb binaries of different versions (Android Studio's bundled adb,
the SDK adb at `~/Library/Android/sdk/platform-tools`, and expo-cli's fallback
adb) competed for port `5037`. When the adb *client* version differs from the
running *server*, the client kills and restarts the server, colliding on the
socket.

**Reset adb:**
```bash
adb kill-server && adb start-server && adb devices
# if a zombie process still holds the port:
pkill -9 adb && adb start-server && adb devices
```

### B. `ANDROID_HOME` not set → inconsistent adb / `adb: command not found`

expo-cli (xdl) resolves adb from `$ANDROID_HOME/platform-tools/adb` **only when
`ANDROID_HOME` is set**; otherwise it falls back to a bare `adb` that may be a
different version → triggers issue A. The error kept recurring because the
expo terminal was opened *before* the profile was updated.

**Fix — added to `~/.bash_profile`:**
```bash
# Android SDK (adb, emulator)
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator"
```
Then open a **new terminal** (or `source ~/.bash_profile`). Verify:
```bash
echo $ANDROID_HOME    # /Users/jamesbayonon/Library/Android/sdk
which adb             # .../platform-tools/adb
```

### C. Booting the Pixel 7 from the terminal

The AVD existed in Android Studio but wasn't running, so `adb devices` was
empty. Boot it directly:
```bash
emulator -list-avds          # → Pixel_7
emulator -avd Pixel_7 &      # background it (or nohup to fully detach)
adb devices                  # wait for: emulator-5554   device
```
Handy variants: `-wipe-data` (fresh boot), `-no-snapshot-save` (faster
shutdown). Shut down with `adb -s emulator-5554 emu kill`.

### D. Run Expo from `app/`, not `backend/`

`npx expo start` in `backend/` gives *"Unable to find expo in this project"* —
expo is only installed in `app/`. Always `cd app` first.

### E. `ERR_OSSL_EVP_UNSUPPORTED` → use Node 16

```
Failed to construct transformer: error:0308010C:digital envelope routines::unsupported
code: 'ERR_OSSL_EVP_UNSUPPORTED'
```
Expo SDK 37's old Metro bundler uses a legacy hash (MD4) that Node 17+ removed
from OpenSSL's default provider. The terminal was on Node 20. Fix with the
pinned version:
```bash
cd app
nvm use            # → Now using node v16.20.2 (reads .nvmrc)
npx expo start
```
> Avoid the `NODE_OPTIONS=--openssl-legacy-provider` workaround — it hides this
> one error on Node 20 but the rest of the SDK 37 toolchain still expects Node 16.

### Full working Android startup sequence

```bash
# new terminal (so ANDROID_HOME is loaded)
emulator -avd Pixel_7 &
adb devices                                  # wait for emulator-5554   device

cd app
nvm use                                       # Node 16
npx expo start                                # press "a" for Android
```

---

## Things to Remember for Next Time

- Always `nvm use` (Node 16) **before** installing or running either part.
- Start the **backend first** (`npm run dev`), then the app.
- The backend listens on **port 9000** (`backend/config/development.json`).
- If you switch networks or machines, re-update the LAN IP in
  `app/app/config/settings.js` and `backend/config/development.json`.
- For Android testing, make sure the **Pixel_7** AVD exists and is running
  before `npm start`.
</content>
