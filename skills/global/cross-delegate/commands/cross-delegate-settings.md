---
description: Open the Material 3 Expressive Cross-Delegate settings UI in your browser
---

Start the local Cross-Delegate settings server in the background and open it in the user's browser:

- **Windows (PowerShell):**
  ```powershell
  Start-Process -FilePath "node" -ArgumentList "`"$env:USERPROFILE\.cross-delegate\server.mjs`"","--open" -WindowStyle Hidden
  ```
- **Git Bash / macOS / Linux:**
  ```bash
  nohup node ~/.cross-delegate/server.mjs --open >/dev/null 2>&1 &
  ```

Tell the user the URL (`http://127.0.0.1:47831`) and that changes save directly to `~/.agents/cross-delegate.json`.
