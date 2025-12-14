# Cloudflare D1 Migration Guide

## 已完成的迁移步骤

1. ✅ 安装了 wrangler 和 Cloudflare Workers 相关依赖
2. ✅ 创建了 D1 数据库 `z-writer-db`
3. ✅ 将数据库 schema 从 PostgreSQL 迁移到 SQLite
4. ✅ 更新了 drizzle.config.ts 使用 SQLite dialect
5. ✅ 生成并应用了数据库迁移到本地 D1
6. ✅ 配置了 wrangler.toml
7. ✅ 更新了 vite.config.ts 添加 Cloudflare plugin
8. ✅ 更新了数据库连接代码使用 D1

## 下一步操作

### 1. 填写环境变量

请将您的 `.env` 文件中的值复制到 `.dev.vars` 文件中：

```bash
# .dev.vars
GOOGLE_CLIENT_ID=你的_GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET=你的_GOOGLE_CLIENT_SECRET
BETTER_AUTH_SECRET=你的_BETTER_AUTH_SECRET
```

### 2. 构建项目

```bash
pnpm build
```

### 3. 测试本地开发

使用 wrangler dev 测试：

```bash
pnpm wrangler dev
```

或者使用 vite preview：

```bash
pnpm preview
```

### 4. 测试 Google OAuth 登录

1. 确保在 Google Cloud Console 中已配置回调 URL：
   - `http://localhost:8787/api/auth/callback/google`

2. 访问 `http://localhost:8787` 并尝试使用 Google 登录

## 数据库信息

- **数据库名称**: z-writer-db
- **数据库 ID**: ce837da6-e0f1-4969-9638-8f0fa88d5894
- **本地数据库位置**: `.wrangler/state/v3/d1`

## 部署到生产环境

### 1. 应用迁移到远程数据库

```bash
pnpm wrangler d1 execute z-writer-db --remote --file=./drizzle/0000_chunky_spiral.sql
```

### 2. 设置生产环境变量

```bash
pnpm wrangler secret put GOOGLE_CLIENT_ID
pnpm wrangler secret put GOOGLE_CLIENT_SECRET
pnpm wrangler secret put BETTER_AUTH_SECRET
```

### 3. 部署

```bash
pnpm deploy
```

## 故障排除

如果遇到 D1 binding 错误，请确保：
1. `.dev.vars` 文件已正确填写
2. `wrangler.toml` 中的 database_id 正确
3. 本地数据库已创建并应用了迁移
