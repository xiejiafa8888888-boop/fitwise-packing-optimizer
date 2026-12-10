# Fitwise 装箱优化器

面向外贸纸箱方案的 Windows 桌面应用。客户端内置本地 API 服务和管理后台，输入外箱、小箱尺寸后，实时计算推荐装箱数量、混合朝向摆法、体积利用率、重量约束、订单装柜和柜型组合。

## 安装交付

正式安装文件发布在 GitHub Releases：

- <https://github.com/xiejiafa8888888-boop/fitwise-packing-optimizer/releases/tag/v1.0.1>

`v1.0.1` 包含：

- `Fitwise-Setup-1.0.1-x64.exe`：当前用户安装版，创建桌面和开始菜单快捷方式。
- `Fitwise-Portable-1.0.1-x64.zip`：免安装 ZIP，解压后运行 `Fitwise 装箱优化器.exe`。
- `Fitwise-Portable-1.0.1-x64.exe`：免安装便携 EXE。
- `SHA256SUMS.txt`：三个文件的完整性校验值。

安装包未使用商业代码签名证书，Windows SmartScreen 可能提示“未知发布者”。下载后应先核对 `SHA256SUMS.txt` 和 `BACKUP.md` 中的校验值。如果电脑的应用程序控制策略阻止安装器，可改用 ZIP 版本。

## 客户端、后端与后台

- 客户端使用 Electron，内置 Node HTTP 服务，不依赖外部服务器。
- 后端使用 Node 内置模块和本地 JSON 持久化，不依赖数据库或云服务。
- 管理后台地址为客户端本地服务的 `/admin`，也可以从客户端右上角设置按钮或 `Ctrl+Shift+A` 打开。
- 首次进入后台需设置管理员密码；后台可查看/删除/导出客户端同步方案，并修改客户端默认参数与 20GP/40GP/40HQ 参考尺寸。
- 客户端保存方案时会同时写入本机历史与后台；后台不可用时自动保留本机离线保存。
- 用户数据存放在 Electron 用户数据目录，卸载程序不会删除方案数据。

## 开发运行

```powershell
pnpm install
pnpm server
pnpm start
```

`pnpm server` 启动浏览器版客户端和管理后台；`pnpm start` 启动 Electron 桌面客户端。安装包生成还需要 Electron 构建依赖和 NSIS。

```powershell
pnpm build:win
```

该命令会生成 `win-unpacked`、NSIS 安装器和免安装 ZIP，并刷新 `output/installers/SHA256SUMS.txt`。

## Microsoft Store / MSIX

商店发布资料和 MSIX 构建步骤见 `store/README.md`，收费模型见 `store/PRICING.md`。构建商店包前需要先在 Partner Center 免费创建个人开发者账号、预留应用名称，并将 Product identity 中的 Name、Publisher 和 Publisher display name 填入 `store/identity.json`。

```powershell
pnpm build:msix
```

生成的 `.appx` 由 Microsoft Store 负责最终签名；必须使用 Partner Center 真实身份字段，测试身份生成的包不能上传。

## 主要功能

- 支持 mm、cm、in 单位切换
- 支持自由旋转、只能平放、方向固定三种规则
- 支持每件装箱间隙、小箱重量、外箱限重
- 同时比较混合朝向与全部单一朝向方案
- 拖动查看三维装法，支持立体、俯视、正视、侧视
- 计算单箱材积重：`长(cm) × 宽(cm) × 高(cm) ÷ 6000`
- 以美国亚马逊 2026 商品尺寸分段为参考，提示标准件、大件或超大件
- 根据小箱尺寸、重量、间隙、限重与物流分段生成定制外箱建议
- 提供“标准件优先”“均衡推荐”“极限装载”三种策略，并可一键应用建议尺寸
- 按订单数量计算外箱数、总 CBM 和订单装柜率
- 使用 20GP、40GP、40HQ 的净内尺寸、柜门和参考载重联合校验
- 自动优化柜型组合，并展示当前订单的实际尾柜 3D 装法、装载分块与层序
- 打印使用独立的 A4 横向两页方案单：第一页为装箱摘要与 3D 图，第二页为整柜执行方案
- 方案可打印、下载 JSON，并保存在本机浏览器历史中

## 计算口径

尺寸统一换算为毫米计算。留缝只计算相邻箱体之间的必要间隙，不再额外重复占用两端边界空间；模拟得到的箱体仍需经过越界和重叠校验。

物流提醒中的“计费重”取单件外箱实际重量与 `/6000` 材积重的较大值。尺寸分段参考美国亚马逊 2026 规则：Standard-size、Small/Large bulky 和 Extra-large，规则有效至 2027-01-14。平台可能使用自有测量数据或不同区域、不同项目的材积除数，因此这里只作为包装设计提醒，不替代平台最终计费分类。官方说明：[Amazon Product size tiers](https://sellercentral.amazon.com/help/hub/reference/external/GG5KW835AHDJCH8W?mons_sel_locale=en_US)。

定制外箱建议会枚举允许的小箱朝向和各行、列、层数量，生成包含制箱余量的外箱尺寸。标准件策略限制在 Standard-size 内；均衡推荐限制在非超大件且不超过大件 50 lb 参考上限；极限装载在 150 lb、96 in 最长边和 130 in 长加周长的范围内最大化件数。排序时先满足所选物流属性与用户限重，再最大化件数，同件数下优先更低材积重和更小体积。

求解器先遍历所有允许的单一朝向，再用更深的三维分块搜索寻找混合朝向方案；箱件数量很大时会自动缩短搜索时间以保证界面响应。它能覆盖常见纸箱混排，但不构成任意正交三维装箱问题的全局最优性证明。

整柜容量取“几何可装、参考载重、柜门通过”三者中的最小值。柜型组合按柜数更少、理论余位更少排序，不使用任何市场运价或报价数据。

应用当前不计算运费、包装价格、税率或销售报价；这些费用会随市场变化，应由用户在应用外按实际合同和当期报价确认。实际出货前仍应结合纸箱内尺寸公差、抗压、取放余量、船公司限重、箱况和现场加固方案复核。

## 开源许可

本项目采用 [MIT License](LICENSE) 开源。第三方 Electron、Chromium 和构建依赖仍分别适用其自带许可证。
