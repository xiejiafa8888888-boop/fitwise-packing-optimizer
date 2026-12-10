# Microsoft Store / MSIX 发布说明

## 1. 创建免费个人开发者账号

1. 打开 Microsoft Partner Center。
2. 使用个人 Microsoft 账户登录。
3. 选择 Individual developer account。
4. 完成身份验证。
5. 如果要销售付费应用，再完成 Tax profile 和 Payout profile。

当前新注册流程不收取开发者账号注册费，但付费应用必须完成税务和收款资料，否则不能设置价格。

## 2. 预留应用名称并复制身份字段

在 Partner Center 创建应用并预留名称 `Fitwise 装箱优化器`，然后进入：

`Product management -> Product identity`

复制以下三个字段：

- Package/Identity/Name
- Package/Identity/Publisher
- Package/Identity/Publisher display name

将 `store/identity.example.json` 复制为 `store/identity.json`，填入上述字段。该文件包含商店身份，不提交到公开仓库。

## 3. 生成 MSIX

```powershell
python store/generate-msix-assets.py
node scripts/build-msix.js
```

生成文件预期位于：

`release-msix/Fitwise Store …… .appx`

Partner Center 接受 `.msix`、`.msixbundle`、`.msixupload` 和 `.appx`。本脚本生成 AppX/MSIX 兼容包。

## 4. 上传并提交审核

1. Partner Center 新建提交。
2. Packages 页上传生成的 `.appx`，或复制并改扩展名为 `.msix` 后上传。
3. 填写商店名称、分类、截图、隐私政策和支持信息。
4. 设置价格、市场和发布时间。
5. 提交认证。

Microsoft Store 会为上架包签名，开发者无需购买代码签名证书。

## 5. 收费方式

### 付费应用

在 Pricing and availability 中选择 Paid base price。用户购买一次后，同一 Microsoft 账户重装、更新或换电脑登录后重新下载不会再次收费。

### 免费应用 + 应用内购买

发布免费应用，提交 Add-on 或 Subscription，并在应用内调用 Store commerce API。适合“免费试用”“专业版解锁”或订阅。

### 自有支付平台

Microsoft 当前允许非游戏应用使用自有商务平台并保留全部收入，但需要自行实现支付、许可、退款、税务和跨设备权益。Store 付费应用或 Microsoft 商务平台通常更省开发成本。

## 注意

- Smart App Control 不允许对单个未签名应用放行。
- 通过 Microsoft Store 安装的已认证 MSIX 不要求用户自行关闭 Smart App Control。
- 首次提审建议先发布免费版本，确认安装、更新、后台和收费配置正常后，再切换到 paid pricing 或加入内购。
