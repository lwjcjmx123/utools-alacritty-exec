const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');

let lastClipboardContent = '';

function isPath(content) {
  try {
    if (!content || content.trim() === '') return false;

    // 检查是否是命令（以常见命令开头）
    const commandPattern = /^(npm|yarn|pnpm|git|pip|python|python3|node|cargo|brew|apt|sudo|cd|ls|pwd|cat|grep|find|mv|cp|rm|mkdir|vi|vim|nano|code|open|curl|wget|tar|zip|unzip|ssh|docker|kubectl|composer|gem|go|rustup)/;
    if (commandPattern.test(content.trim())) return false;

    // 检查是否包含命令管道或重定向
    if (content.includes('&&') || content.includes('||') || content.includes('|') ||
        content.includes('>')) return false;

    // 检查是否以 - 开头的选项
    const trimmed = content.trim();
    if (trimmed.startsWith('-') || trimmed.startsWith('--')) return false;

    // 支持的路径格式：
    // 1. Unix 绝对路径: /Users/xxx
    // 2. Unix 相对路径: ./xxx, ../xxx, xxx
    // 3. Windows 绝对路径: C:\xxx
    // 4. Windows 相对路径: .\xxx, ..\xxx
    const pathPatterns = [
      /^\/[\w.\/~-]+$/,             // Unix 绝对路径
      /^~\/[\w.\/~-]+$/,            // Unix home 路径
      /^\.?\.?\/[\w.\/~-]+$/,       // Unix 相对路径
      /^[a-zA-Z]:\\[\w.\\~-]+$/,    // Windows 绝对路径
      /^\.?\.?\\[\w.\\~-]+$/        // Windows 相对路径
    ];

    // 检查是否匹配路径格式
    const looksLikePath = pathPatterns.some(p => p.test(trimmed));
    if (!looksLikePath) return false;

    // 验证路径是否存在
    let resolvedPath = trimmed;
    if (trimmed.startsWith('~')) {
      resolvedPath = path.join(process.env.HOME || process.env.USERPROFILE, trimmed.slice(1));
    } else {
      resolvedPath = path.resolve(trimmed);
    }
    return fs.existsSync(resolvedPath);
  } catch (e) {
    return false;
  }
}

function executeInAlacritty(command) {
  let alacrittyCmd;
  
  if (process.platform === 'darwin') {
    alacrittyCmd = `alacritty -e ${command}`;
  } else if (process.platform === 'win32') {
    alacrittyCmd = `alacritty.exe -e ${command}`;
  } else {
    alacrittyCmd = `alacritty -e ${command}`;
  }
  
  exec(alacrittyCmd, (error) => {
    if (error) {
      utools.showNotification('执行失败', error.message);
    }
  });
}

function openPathInAlacritty(filePath) {
  const resolvedPath = path.resolve(filePath);
  const shellPath = process.platform === 'win32' ? 'cmd.exe' : '/bin/bash';
  
  if (process.platform === 'win32') {
    executeInAlacritty(`cmd /c "cd /d "${resolvedPath}""`);
  } else {
    executeInAlacritty(`cd "${resolvedPath}" && exec ${shellPath}`);
  }
}

function executeCommand(cmd) {
  if (isPath(cmd)) {
    openPathInAlacritty(cmd);
    return;
  }
  
  const shellPath = process.platform === 'win32' ? 'cmd.exe' : '/bin/bash';
  
  if (process.platform === 'win32') {
    executeInAlacritty(`cmd /c "${cmd}" && pause`);
  } else {
    executeInAlacritty(`${shellPath} -c "${cmd}; exec ${shellPath}"`);
  }
}

function startClipboardMonitor() {
  setInterval(() => {
    utools.db.promises.get('clipboard').then(data => {
      if (data && data.content && data.content !== lastClipboardContent) {
        lastClipboardContent = data.content;
        
        const shouldAutoExec = utools.db.promises.get('autoExec').then(r => r?.value);
        
        shouldAutoExec.then(autoExec => {
          if (autoExec && (isPath(lastClipboardContent) || isCommand(lastClipboardContent))) {
            executeCommand(lastClipboardContent);
          }
        });
      }
    }).catch(() => {});
  }, 1000);
}

function isCommand(content) {
  if (!content || content.trim() === '') return false;
  
  const commandPatterns = [
    /^[a-z]+/,
    /^(npm|yarn|pnpm|git|pip|python|node|cargo|brew|apt|sudo)/,
    /^\.?\//,
  ];
  
  return commandPatterns.some(pattern => pattern.test(content.trim()));
}

// 获取用户输入的内容
function getInputContent() {
  // 尝试从 uTools 的输入框获取文本
  const searchText = utools.getSelectedText ? utools.getSelectedText() : '';
  return searchText || '';
}

utools.onPluginEnter(({ code, type, payload }) => {
  // 处理路径匹配 (open_path)
  if (code === 'open_path') {
    if (payload && typeof payload === 'string' && payload.trim()) {
      const path = payload.trim();
      if (isPath(path)) {
        openPathInAlacritty(path);
        utools.showNotification('正在打开路径', path);
      } else {
        utools.showNotification('路径不存在', path);
      }
    }
    return;
  }

  // 处理通用命令执行 (exec)
  if (code === 'exec') {
    let contentToExecute = null;

    // 优先级 1: 直接传递的 payload（当用户选中某些内容并调用插件时）
    if (payload && typeof payload === 'string' && payload.trim()) {
      contentToExecute = payload.trim();
    }
    // 优先级 2: 用户当前选中的文本
    else {
      const selectedText = getInputContent();
      if (selectedText) {
        contentToExecute = selectedText;
      }
    }

    // 如果找到了内容，尝试判断是路径还是命令并执行
    if (contentToExecute) {
      if (isPath(contentToExecute)) {
        openPathInAlacritty(contentToExecute);
        utools.showNotification('正在打开路径', contentToExecute);
      } else {
        executeCommand(contentToExecute);
        utools.showNotification('正在执行命令', contentToExecute);
      }
    } else {
      // 尝试从数据库读取之前保存的剪贴板内容
      utools.db.promises.get('clipboard').then(data => {
        if (data && data.content) {
          executeCommand(data.content);
        } else {
          utools.showNotification('提示', '请先复制路径或命令，或选中文本后调用插件');
        }
      }).catch(() => {
        utools.showNotification('提示', '请先复制路径或命令，或选中文本后调用插件');
      });
    }
  }
});

utools.onDbPull(event => {
  if (event.data && event.data.type === 'clipboard') {
    lastClipboardContent = event.data.content;
  }
});

startClipboardMonitor();