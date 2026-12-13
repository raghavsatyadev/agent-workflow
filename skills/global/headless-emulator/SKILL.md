---
name: headless-emulator
description: "Run Android emulators windowless to save RAM/CPU: emu up to start or resume, emu web to show the screen in a browser, emu down to stop (snapshot, ~2 s restart)."
---

# Headless emulators

`emu` lives in `~/.headless-emu/` (Windows `%USERPROFILE%\.headless-emu\`); run with bash. Needs SDK `emulator` + `adb` on PATH, Node for `emu web`. Pick the lightest AVD from the "Which emulator image" table in the projects-root `AGENTS.md` (Devices); use a Play Store image only where the app needs one.

```bash
emu up Pixel_10_Pro           # headless start or resume; prints the serial
emu ls                        # serial, AVD, running/paused, idle minutes
emu shot emulator-5554 a.png  # screenshot (Read the PNG)
emu adb emulator-5554 shell input keyevent 20   # any adb command; resumes a paused one first
emu web emulator-5554 8790    # browser view: click = tap (TV: focus, then Enter), drag = swipe, arrows/Enter = D-pad, Esc = back
emu down emulator-5554        # stop; quick boot saves state
emu idle 5 30                 # (background) pause after 5 idle min, stop after 30
```

## Rules

- **Start with `emu up`, never the emulator window** (no window, audio or boot animation).
- **Drive with AndroidWorld MCP when available** (not running: `AndroidWorld.exe --mcp` / `androidworld --mcp`; not installed: https://github.com/raghavsatyadev/AndroidWorld/releases, then **Settings › MCP server**). While it runs, `tool-guard` blocks raw `emu shot` / `emu adb`; keep `emu` for lifecycle (`up`, `down`, `ls`, `pause`, `web`) and non-MCP commands.
- **Without AndroidWorld, go through `emu`** (`emu adb`, `emu shot`, `emu web`): each call marks the emulator used so `emu idle` won't pause it, and resumes a paused one. Plain `adb` on a paused emulator hangs.
- **Show the user the screen:** run `emu web <serial>` in the background, open `http://127.0.0.1:8790` in the built-in browser (an open page counts as use). One viewer serves one emulator; after it stops the page shows "No picture" with the reason, so restart the viewer on a running serial (`emu ls`). On Windows a stopped background shell can leave `node` on the port: `netstat -ano | grep :8790`, end it, restart.
- **`emu down` when done** unless the user still uses it. Paused still holds RAM; only stopped frees it.
- **One GPU mode per AVD:** a snapshot saved in another mode won't load and the start is a cold boot (~17 s vs ~2 s). Default `EMU_GPU=host` (GLES/Vulkan on the workstation GPU), `EMU_CORES=2`, cameras/audio/metrics off; `EMU_GPU=swiftshader_indirect` only on machines without a GPU. Run `emu slim <serial>` once on Play Store AVDs to silence consumer bloat (keeps Play Store and Play Services).

## Measured (Windows PC, Google TV API 34 AVD)

| State | CPU | RAM |
| --- | --- | --- |
| Running headless, idle | ~9% of one core | ~2.8 GB |
| Paused (`emu pause`) | ~0.6% of one core | ~2.8 GB (kept) |
| Stopped (`emu down`) | 0 | 0; `emu up` restores from snapshot in ~2 s |

`emu pause` = console `avd stop`; `emu resume` = `avd start`.
