# Microsoft Store 上传步骤

应用名称：Fitwise 装箱优化器

Store ID：`9PD0WSK71XWN`

## 上传包

`output/store/Fitwise-1.0.1-x64.appx`

Package Identity：

```text
Name: <从 Partner Center Product identity 获取>
Publisher: <从 Partner Center Product identity 获取>
Publisher Display Name: <从 Partner Center Product identity 获取>
Version: 1.0.1.0
```

真实身份只应填写在未提交的本地 `store/identity.json` 中，不要写入公开仓库。

## Partner Center 操作

1. 在产品概览页点击“开始提交”。
2. 进入 Packages 页面。
3. 上传 `Fitwise-1.0.1-x64.appx`。
4. 等待包验证通过，确认身份字段与 Product identity 一致。
5. 在 Properties 中选择 Business。
6. 填写隐私政策 URL、支持邮箱和系统要求。
7. 完成 Age ratings 问卷。
8. 在 Store listing 上传 `output/store-assets/` 中的截图并填写文案。
9. 在 Pricing and availability 中设置 Base price 为 Free。
10. 选择市场并提交认证。

## 包说明

- 本地 AppX 包不签名，由 Microsoft Store 在上架流程中签名。
- 包内含 electron-builder 修改后的客户端 EXE；仅用于 Store 提交，不应作为普通 EXE 单独分发。
- x64，Minimum Windows 10 1809（10.0.17763.0）。
- 包压缩后约 156 MB，解压后约 359 MB。

## SHA-256

```text
DB85A81CD8E7E1D55CC79685BA6E3ECDBD66C5D5DD79EDA962207F151FB6110A  Fitwise-1.0.1-x64.appx
```
