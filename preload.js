const { exec, spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const { clipboard } = require("electron");

window.utools = window.utools || {};

function isPath(content) {
  try {
    if (!content || content.trim() === "") return false;

    // Check if it's a command (starts with common commands)
    const commandPattern =
      /^(npm|yarn|pnpm|git|pip|python|python3|node|cargo|brew|apt|sudo|cd|ls|pwd|cat|grep|find|mv|cp|rm|mkdir|vi|vim|nano|code|open|curl|wget|tar|zip|unzip|ssh|docker|kubectl|composer|gem|go|rustup)/;
    if (commandPattern.test(content.trim())) return false;

    // Check for command pipes or redirections
    if (
      content.includes("&&") ||
      content.includes("||") ||
      content.includes("|") ||
      content.includes(">")
    )
      return false;

    // Check for options starting with -
    const trimmed = content.trim();
    if (trimmed.startsWith("-") || trimmed.startsWith("--")) return false;

    // Supported path formats
    const pathPatterns = [
      /^\/[\w.\/~-]+$/, // Unix absolute path
      /^~\/[\w.\/~-]+$/, // Unix home path
      /^\.?\.?\/[\w.\/~-]+$/, // Unix relative path
      /^[a-zA-Z]:\\[\w.\\~-]+$/, // Windows absolute path
      /^\.?\.?\\[\w.\\~-]+$/, // Windows relative path
    ];

    const looksLikePath = pathPatterns.some((p) => p.test(trimmed));
    if (!looksLikePath) return false;

    // Verify path existence
    let resolvedPath = trimmed;
    if (trimmed.startsWith("~")) {
      resolvedPath = path.join(
        process.env.HOME || process.env.USERPROFILE,
        trimmed.slice(1)
      );
    } else {
      resolvedPath = path.resolve(trimmed);
    }
    return fs.existsSync(resolvedPath);
  } catch (e) {
    return false;
  }
}

function isCommand(content) {
  if (!content || content.trim() === "") return false;

  const commandPatterns = [
    /^[a-z]+/,
    /^(npm|yarn|pnpm|git|pip|python|node|cargo|brew|apt|sudo)/,
    /^\.?\//,
  ];

  return commandPatterns.some((pattern) => pattern.test(content.trim()));
}

function executeInAlacritty(command, args = []) {
  let alacrittyPath = "alacritty";

  if (process.platform === "darwin") {
    if (fs.existsSync("/Applications/Alacritty.app/Contents/MacOS/alacritty")) {
      alacrittyPath = "/Applications/Alacritty.app/Contents/MacOS/alacritty";
    }
  } else if (process.platform === "win32") {
    alacrittyPath = "alacritty.exe";
  }

  // Debug log
  const debugLogPath = path.join(utools.getPath("temp"), "alacritty-debug.log");
  const logEntry = `[${new Date().toISOString()}] Spawning: ${alacrittyPath} -e ${command} ${args.join(
    " "
  )}\n`;
  fs.appendFileSync(debugLogPath, logEntry);

  if (process.platform === "win32") {
    const allArgs = ["-e", "cmd", "/c", command, ...args];
    const child = spawn(alacrittyPath, allArgs, {
      detached: true,
      stdio: "ignore",
    });
    child.unref();
    return;
  }

  const child = spawn(alacrittyPath, ["-e", command, ...args], {
    detached: true,
    stdio: "ignore",
  });

  child.unref();

  // Notify user we tried
  // utools.showNotification('Launched Alacritty');
}

function openPathInAlacritty(filePath) {
  const resolvedPath = path.resolve(filePath);
  const shellPath = process.platform === "win32" ? "cmd.exe" : "/bin/bash";
  const actualShell =
    process.platform === "darwin" && fs.existsSync("/bin/zsh")
      ? "/bin/zsh"
      : shellPath;

  if (process.platform === "win32") {
    // Windows logic
    executeInAlacritty("cmd", ["/k", `cd /d "${resolvedPath}"`]);
  } else {
    // Unix: sh -c 'cd "..." && exec zsh'
    const script = `cd "${resolvedPath}" && exec ${actualShell}`;
    executeInAlacritty("sh", ["-c", script]);
  }
}

function executeCommandLogic(cmd) {
  // 检查空命令，防止执行空字符串导致 alacritty 报错
  if (!cmd || cmd.trim() === "") {
    utools.showNotification("命令为空，无法执行");
    return;
  }

  if (isPath(cmd)) {
    openPathInAlacritty(cmd);
    return;
  }

  const shellPath = process.platform === "win32" ? "cmd.exe" : "/bin/bash";
  const actualShell =
    process.platform === "darwin" && fs.existsSync("/bin/zsh")
      ? "/bin/zsh"
      : shellPath;

  if (process.platform === "win32") {
    executeInAlacritty("cmd", ["/c", `${cmd} & pause`]);
  } else {
    // Unix: 先显示命令（模拟用户输入），然后执行
    const script = `echo "\\033[36m→\\033[0m \\033[33m~\\033[0m ${cmd}"; ${cmd}; exec ${actualShell}`;
    executeInAlacritty("sh", ["-c", script]);
  }
}

window.pluginApi = {
  execCommand: executeCommandLogic,
  readClipboard: function () {
    return clipboard.readText();
  },
  saveToHistory: function (text) {
    return window.utools.db.promises.put({
      _id: "clipboard",
      content: text,
      updatedAt: Date.now(),
    });
  },
  setAutoExec: function (enabled) {
    return window.utools.db.promises.put({
      _id: "autoExec",
      value: enabled,
      updatedAt: Date.now(),
    });
  },
  getAutoExec: function () {
    return window.utools.db.promises
      .get("autoExec")
      .then((data) => data?.value || false);
  },
};

function getInputContent() {
  const searchText = utools.getSelectedText ? utools.getSelectedText() : "";
  return searchText || "";
}

utools.onPluginEnter(({ code, type, payload }) => {
  if (code === "open_path") {
    if (payload && typeof payload === "string" && payload.trim()) {
      const pathStr = payload.trim();
      if (isPath(pathStr)) {
        openPathInAlacritty(pathStr);
        utools.showNotification("正在打开路径");
      } else {
        utools.showNotification("路径不存在");
      }
    }
    return;
  }

  // 处理剪贴板触发的执行
  if (code === "clipboard_exec") {
    if (payload && typeof payload === "string" && payload.trim()) {
      const cmd = payload.trim();
      executeCommandLogic(cmd);
      utools.showNotification("正在执行命令");
      utools.hideMainWindow();
      utools.outPlugin();
    }
    return;
  }

  // 处理用 Cursor 打开路径
  if (code === "cursor_path") {
    if (payload && typeof payload === "string" && payload.trim()) {
      let pathStr = payload.trim();

      // 解析 ~ 路径
      if (pathStr.startsWith("~")) {
        pathStr = path.join(
          process.env.HOME || process.env.USERPROFILE,
          pathStr.slice(1)
        );
      } else {
        pathStr = path.resolve(pathStr);
      }

      // 检查路径是否存在
      if (fs.existsSync(pathStr)) {
        // 确定 cursor 命令路径
        let cursorPath = "cursor";

        if (process.platform === "darwin") {
          // macOS: 尝试使用 Cursor.app 的完整路径
          const cursorAppPath =
            "/Applications/Cursor.app/Contents/Resources/app/bin/cursor";
          if (fs.existsSync(cursorAppPath)) {
            cursorPath = cursorAppPath;
          }
        }

        // 使用 shell: true 以加载用户环境变量（如果没有找到完整路径）
        const child = spawn(cursorPath, [pathStr], {
          detached: true,
          stdio: "ignore",
          shell: cursorPath === "cursor", // 如果使用的是命令名而非完整路径，则通过 shell 执行
        });
        child.unref();
        utools.showNotification("正在用 Cursor 打开");
      } else {
        utools.showNotification("路径不存在: " + pathStr);
      }
      utools.hideMainWindow();
      utools.outPlugin();
    }
    return;
  }

  // 处理 Finder 中用 Alacritty 打开当前目录
  if (code === "finder_open") {
    // 使用 AppleScript 获取 Finder 当前目录
    exec(
      `osascript -e 'tell application "Finder" to get POSIX path of (target of front window as alias)'`,
      (error, stdout, stderr) => {
        if (error) {
          utools.showNotification("获取 Finder 路径失败");
          return;
        }
        const finderPath = stdout.trim();
        if (finderPath && fs.existsSync(finderPath)) {
          openPathInAlacritty(finderPath);
          utools.showNotification("正在用 Alacritty 打开");
        } else {
          utools.showNotification("无法获取当前目录");
        }
      }
    );
    utools.hideMainWindow();
    utools.outPlugin();
    return;
  }

  // 处理 Finder 中用 Cursor 打开当前目录
  if (code === "finder_cursor") {
    // 使用 AppleScript 获取 Finder 当前目录
    exec(
      `osascript -e 'tell application "Finder" to get POSIX path of (target of front window as alias)'`,
      (error, stdout, stderr) => {
        if (error) {
          utools.showNotification("获取 Finder 路径失败");
          return;
        }
        const finderPath = stdout.trim();
        if (finderPath && fs.existsSync(finderPath)) {
          // 确定 cursor 命令路径
          let cursorPath = "cursor";
          const cursorAppPath =
            "/Applications/Cursor.app/Contents/Resources/app/bin/cursor";
          if (fs.existsSync(cursorAppPath)) {
            cursorPath = cursorAppPath;
          }

          const child = spawn(cursorPath, [finderPath], {
            detached: true,
            stdio: "ignore",
            shell: cursorPath === "cursor",
          });
          child.unref();
          utools.showNotification("正在用 Cursor 打开");
        } else {
          utools.showNotification("无法获取当前目录");
        }
      }
    );
    utools.hideMainWindow();
    utools.outPlugin();
    return;
  }

  if (code === "exec") {
    // 打开插件时只显示 UI，不自动执行
    // 用户可以通过 UI 手动执行命令
  }
});
