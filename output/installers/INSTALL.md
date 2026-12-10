# Fitwise 装箱优化器 1.0.1

## 系统要求

- Windows 10/11 x64
- 安装后约占用 376 MB
- 客户端、本地 API、管理后台和方案数据均包含在安装包内

## 三种安装方式

### 1. 安装版

运行 `Fitwise-Setup-1.0.1-x64.exe`。

- 默认安装到当前用户的 `%LOCALAPPDATA%\Programs\Fitwise`
- 创建桌面和开始菜单快捷方式
- 安装和卸载均不需要管理员权限

### 2. 便携 EXE

运行 `Fitwise-Portable-1.0.1-x64.exe`，无需安装。

### 3. 免安装 ZIP

解压 `Fitwise-Portable-1.0.1-x64.zip`，运行其中的 `Fitwise 装箱优化器.exe`。

当前电脑的应用程序控制策略会阻止 NSIS 安装器启动，但已验证 ZIP 解压后的客户端可以完整运行。遇到相同限制时请优先使用 ZIP 版本。

## 首次使用

1. 打开客户端。
2. 点击右上角设置按钮，或使用 `Ctrl+Shift+A` 打开管理后台。
3. 首次进入时设置管理员密码。
4. 客户端保存方案后，可在后台查看、删除和导出记录。

本版本未使用商业代码签名证书。Windows SmartScreen 可能提示“未知发布者”，这是正常现象；请核对下方 SHA-256 后运行。

## SHA-256

```text
09C2FBB72E53B26536A1E347E9989A3F3C281C150B99A5929C58FB70BA6EE4BC  Fitwise-Portable-1.0.1-x64.exe
B278E5016B542453868D269BF498310A2C48989F36EAD10E41B42F6A108ECE8A  Fitwise-Portable-1.0.1-x64.zip
1AE37E288A31CC9B755F85467C073FD2DB9878C1D72CBCB149A7560CDF610B41  Fitwise-Setup-1.0.1-x64.exe
```

## 数据目录

客户端方案和服务端数据保存在当前 Windows 用户的应用数据目录中。卸载程序不会自动删除方案数据，便于重新安装后继续使用。