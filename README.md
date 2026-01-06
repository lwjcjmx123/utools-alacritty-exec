# Alacritty 命令执行器 - uTools 插件

在 uTools 中快速在 Alacritty 终端中执行命令或打开路径。

## 功能特性

- ✅ 在 Alacritty 中执行复制的命令
- ✅ 自动识别路径并在 Alacritty 中打开
- ✅ 支持自动执行模式（复制后自动执行）
- ✅ 支持跨平台（Windows/Mac/Linux）
- ✅ 在 uTools 中通过快捷命令快速调用

## 安装方法

1. 打开 uTools 应用
2. 进入"设置" -> "开发者模式" -> "安装本地插件"
3. 选择 `utools-alacritty-exec` 文件夹
4. 安装完成

## 使用方法

### 快速调用

在 uTools 中输入以下关键词：
- `alacritty`
- `ala`

### 手动执行

1. 复制命令或路径
2. 在 uTools 中调用本插件
3. 自动在 Alacritty 中执行

### 自动执行模式

1. 打开插件设置页面
2. 开启"复制命令后自动执行"
3. 之后的复制操作会自动触发执行

### 支持的命令类型

- Shell 命令：`ls`, `cd`, `pwd`, `grep` 等
- 包管理器：`npm start`, `yarn build`, `pip install` 等
- Git 命令：`git status`, `git commit` 等
- 编程语言：`python script.py`, `node index.js` 等
- 文件路径：`~/projects`, `/usr/local`, `C:\Users\username` 等

## 文件结构

```
utools-alacritty-exec/
├── plugin.json      # 插件配置文件
├── service.js       # 后台服务（剪贴板监听、命令执行）
├── preload.js       # 预加载脚本
├── index.html       # 插件界面
├── package.json     # npm 配置
└── README.md        # 说明文档
```

## 技术实现

### 核心逻辑

1. **剪贴板监听**：定期检查剪贴板内容变化
2. **路径识别**：检测内容是否为有效文件路径
3. **命令识别**：通过正则匹配识别常见命令模式
4. **终端调用**：使用 `child_process.exec` 调用 Alacritty

### 平台兼容性

- **macOS**: `alacritty -e <command>`
- **Linux**: `alacritty -e <command>`
- **Windows**: `alacritty.exe -e <command>`

## 注意事项

1. 需要先安装 Alacritty 终端
2. 确保 Alacritty 已添加到系统 PATH
3. 自动执行模式可能带来安全风险，谨慎使用
4. 路径中的空格会被自动处理

## 开发

如需修改插件：

1. 修改相应文件
2. 在 uTools 开发者模式下重新加载插件
3. 无需重启 uTools

## 许可证

MIT