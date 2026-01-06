const fs = require('fs');
const path = require('path');

const distDir = path.join(__dirname, 'dist');

// 需要复制的文件列表
const filesToCopy = [
  'plugin.json',
  'index.html',
  'preload.js',
  'logo.png'
];

// 清空并创建 dist 目录
if (fs.existsSync(distDir)) {
  fs.rmSync(distDir, { recursive: true, force: true });
}
fs.mkdirSync(distDir, { recursive: true });

// 复制文件
filesToCopy.forEach(file => {
  const srcPath = path.join(__dirname, file);
  const destPath = path.join(distDir, file);

  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, destPath);
    console.log(`✓ Copied: ${file}`);
  } else {
    console.log(`✗ Skipped (not found): ${file}`);
  }
});

// 读取 plugin.json 获取版本信息
const pluginJsonPath = path.join(distDir, 'plugin.json');
const pluginJson = JSON.parse(fs.readFileSync(pluginJsonPath, 'utf-8'));

console.log('\n✓ Build completed!');
console.log(`  Version: ${pluginJson.version}`);
console.log(`  Output: ${distDir}`);
console.log(`  Files: ${filesToCopy.length}`);
