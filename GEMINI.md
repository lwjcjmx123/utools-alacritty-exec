# Alacritty Executor - uTools Plugin

## Project Overview
**Alacritty Executor** is a plugin for [uTools](https://u.tools/) that allows users to quickly execute commands or open directories in the [Alacritty](https://alacritty.org/) terminal. It bridges the gap between the uTools productivity launcher and the terminal workflow.

**Key Features:**
*   **Command Execution:** Runs shell commands entered in uTools or copied from the clipboard directly in Alacritty.
*   **Path Opening:** Detects file system paths and opens them in a new Alacritty window.
*   **Clipboard Integration:** Can read from the clipboard to automatically suggest or execute commands.
*   **Cross-Platform:** Designed to support macOS, Windows, and Linux.

## Architecture & Key Files

The project follows the standard uTools plugin architecture:

*   **`plugin.json`**: The core configuration file for uTools. It defines:
    *   **Features/Commands**: `exec` (manual entry) and `open_path` (regex-based automatic triggering).
    *   **Entry Points**: `index.html` (UI) and `preload.js` (Node.js bridge).
*   **`preload.js`**: A critical file that runs with Node.js privileges. It acts as a bridge, exposing secure methods to the UI via `window.pluginApi`.
    *   *Responsibilities*: `child_process` execution, file system checks (`fs`), clipboard access (`electron`), and database persistence (`utools.db`).
*   **`index.html`**: The frontend UI.
    *   *Responsibilities*: User input, status display, and invoking logic via `window.pluginApi`.
*   **`service.js`**: Contains similar logic to `preload.js`. Note: `plugin.json` currently points to `index.html` as the main entry, so `preload.js` + `index.html` is the active flow. `service.js` might be a reference or alternative headless entry.

## Development & Usage

### Setup
This is a raw source plugin and does not require a build step (transpilation/bundling).

1.  Open uTools.
2.  Navigate to **Settings** -> **Developer** -> **Install Local Plugin**.
3.  Select this directory (`utools-alacritty-exec`).

### Coding Conventions
*   **Safety**: Do not use Node.js APIs directly in `index.html`. Use `preload.js` to expose specific functions via `window.pluginApi`.
*   **Cross-Platform paths**: Use `path` module and `process.platform` checks to handle differences between Windows (cmd.exe) and Unix-like (bash/zsh) environments.
*   **uTools API**: Leverage `utools.db` for simple persistence (e.g., auto-execute settings).

### Packaging
To release the plugin:
1.  Ensure no `.git` directories are included in the package.
2.  Use the uTools Developer interface to "Pack" the plugin into a `.upx` file.
