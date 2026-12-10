# Microsoft Store 收费设置

## 最推荐：付费应用

适合 Fitwise：用户购买一次后获得 Microsoft 账户级许可。

1. Partner Center 完成个人开发者身份验证。
2. 完成 Tax profile 和 Payout profile。
3. 创建应用提交。
4. 在 `Pricing and availability` 中把 Base price 从 Free 改为付费价格档位。
5. 选择销售市场。
6. 提交认证和发布。

用户购买后：

- 更新版本不重复收费。
- 卸载后重新下载不重复收费。
- 在同一 Microsoft 账户登录的其他电脑上安装通常不重复收费。

因此它属于“每个 Microsoft 账户购买一次”，不是“每次文件下载都重新收费”。

## 免费下载 + 专业版解锁

如果希望用户先免费试用：

1. Base price 设为 Free。
2. Partner Center 创建 durable add-on（一次性解锁）或订阅 add-on。
3. 在客户端调用 Microsoft Store commerce API 查询和购买权益。
4. 未购买时限制高级功能，购买后解锁。

## 按使用次数收费

若确实要按“每次计算/每次导出”扣费：

1. 使用 consumable add-on 作为点数包。
2. 客户端调用 Store API 购买点数。
3. 每次消费时扣减点数并通过服务端记录。
4. 需要防重复扣减、离线补偿、退款与异常恢复。

这种方式开发量明显高于付费应用，不建议第一版使用。

## 收费与收款

- 使用 Microsoft 商务平台时，非游戏应用当前参考费率为 15%。
- 非游戏应用也可以选择自有商务平台并保留 100% 收入，但支付、许可、退款、税务和跨设备权益需要自行实现。
- 中国大陆个人账户的税表和收款资料应以 Partner Center 实际可用选项为准；未完成 Tax/Payout profile 时只能发布免费应用，不能设置收费价格。

## 首次发布建议

1. 先以免费应用提交，验证 Store 安装、更新、后台和证书流程。
2. 再完成税务与收款资料。
3. 通过 `Pricing and availability` 设置付费价格档位，或上线一次性解锁 add-on。

价格档位当前从约 0.99 USD 起，其他市场会按 Microsoft 汇率换算；可在 Partner Center 为不同市场覆盖价格。
