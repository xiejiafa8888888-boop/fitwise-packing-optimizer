# Fitwise 装箱优化器 1.0.1 开源与发布说明

本仓库是 Fitwise 装箱优化器的公开源码、文档和发布资料。发布日期为 2026-12-10，源码采用 MIT License。

## 当前发布状态

- 应用名称：Fitwise 装箱优化器
- 应用版本：`1.0.1`
- Microsoft Store ID：`9PD0WSK71XWN`
- 目标平台：Windows 10/11 x64
- 商店价格：免费
- 商店认证状态（2026-12-10）：已提交，正在预处理/认证
- 商店通过认证后设置为自动发布
- 开源许可证：MIT

## 备份内容

- Electron 客户端、本地 Node.js 后端、管理后台和装箱求解器源码
- Windows 安装版、便携版和 Microsoft Store AppX/MSIX 构建脚本
- 中文、英文 Microsoft Store 商品页文案和截图
- GitHub Pages 首页、隐私政策和技术支持页面
- 安装说明、商店上传说明和 A4 打印预览示例
- 自动化测试脚本

约 700 MB 的最终安装包不直接提交到 Git 历史，而是保存在同一仓库的 `v1.0.1` Release 中，避免普通 Git 文件大小限制。

## Release 安装文件

下载地址使用以下格式：

```text
https://github.com/xiejiafa8888888-boop/fitwise-packing-optimizer/releases/download/v1.0.1/<文件名>
```

| 文件 | 大小 | SHA-256 |
| --- | ---: | --- |
| `Fitwise-Setup-1.0.1-x64.exe` | 116,355,889 bytes | `0BF52EF02089D1948093E807F3DB5D0D2ED834FC251C7C36864FA915CCCD3301` |
| `Fitwise-Portable-1.0.1-x64.exe` | 110,674,689 bytes | `F8692560E5DE57297A8A9DB136B12064B56B9EEBA760B481EF3ED3B488806266` |
| `Fitwise-Portable-1.0.1-x64.zip` | 158,840,153 bytes | `0D8D4738CE0B2A0058F023D9887917432A575A30D771923E74E55A19CC133CD3` |
| `Fitwise-1.0.1-x64.appx` | 163,509,249 bytes | `DB85A81CD8E7E1D55CC79685BA6E3ECDBD66C5D5DD79EDA962207F151FB6110A` |
| `Fitwise-1.0.1-x64.msix` | 163,509,249 bytes | `DB85A81CD8E7E1D55CC79685BA6E3ECDBD66C5D5DD79EDA962207F151FB6110A` |

普通 EXE 安装包未使用商业代码签名证书，Windows SmartScreen 可能显示“未知发布者”。AppX/MSIX 文件用于 Microsoft Store 归档，正式分发以 Microsoft Store 签名版本为准。

Release 中的 AppX/MSIX 是从公开安全源码重新构建的无测试脚本归档包；Partner Center 中正在认证的商店提交仍由 Microsoft Partner Center 单独保存。

## 恢复与重新构建

```powershell
git clone https://github.com/xiejiafa8888888-boop/fitwise-packing-optimizer.git
cd fitwise-packing-optimizer
pnpm install
pnpm test:server
pnpm build:win
```

重新生成 Microsoft Store 包前，需要从 Partner Center 的 Product identity 页面填写 `store/identity.json`：

```powershell
pnpm build:msix
```

具体步骤见 `store/README.md`、`store/UPLOAD.md` 和 `output/installers/INSTALL.md`。

## 未纳入普通 Git 提交的内容

- `node_modules/`：可通过 `pnpm install` 恢复
- `release/`、`release-msix/`：本地临时构建目录
- `store/identity.json`：本地商店身份配置
- 用户方案、管理员密码和运行时数据
- 安装包与商店包：保存在 Release 附件

公开前已移除 Partner Center 包身份、本机绝对路径、构建缓存、浏览器测试产物、运行时方案和管理员凭据。测试代码使用每次运行随机生成的临时密码。

## 相关公开页面

- 产品网站：<https://xiejiafa8888888-boop.github.io/fitwise-legal/>
- 隐私政策：<https://xiejiafa8888888-boop.github.io/fitwise-legal/privacy.html>
- 技术支持：<https://xiejiafa8888888-boop.github.io/fitwise-legal/support.html>
