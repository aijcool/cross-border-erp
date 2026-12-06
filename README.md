# Northstar 跨境贸易 ERP 系统

这是一个完整的跨境贸易 ERP 系统，支持多租户、多仓库、多币种的进销存管理。

## 项目简介

这个系统能帮助跨境贸易公司管理：
- 采购入库（人民币）
- 销售订单（尼日利亚奈拉）
- 多币种汇率转换
- 收款核销
- 发货出库
- 多仓库库存管理
- 利润核算

部署成功后，你将获得一个可以在浏览器中访问的完整 Web 应用。

## 技术栈

- **前端框架**: Next.js 15 (React 19)
- **数据库**: PostgreSQL
- **语言**: TypeScript
- **部署**: Docker + Railway（或其他支持 Docker 的平台）

## 准备工作

在开始之前，你需要先完成这些准备：

1. **GitHub 账号**：用于 fork 代码仓库
2. **Railway 账号**：用于部署应用（免费套餐即可开始）
3. **安装工具**：
   - `git`：用于克隆代码
   - `gh` CLI：GitHub 命令行工具，[安装文档](https://cli.github.com/)
   - `railway` CLI：Railway 命令行工具，[安装文档](https://docs.railway.com/guides/cli)

确认工具已经安装并登录：
```bash
# 检查 gh 是否已登录
gh auth status

# 检查 railway 是否已登录
railway whoami
```

如果提示未登录，请先运行 `gh auth login` 和 `railway login` 完成登录。

## 快速开始（五步部署）

### 1. Fork 代码仓库

**重要：不要直接克隆 aijcool/cross-border-erp，你需要 fork 到自己的账号下。**

```bash
# 使用 gh CLI fork 仓库
gh repo fork aijcool/cross-border-erp --clone=false

# 或者在浏览器中访问以下网址手动 fork：
# https://github.com/aijcool/cross-border-erp/fork
```

### 2. 克隆你自己的仓库

```bash
# 将 YOUR_USERNAME 替换为你的 GitHub 用户名
git clone https://github.com/YOUR_USERNAME/cross-border-erp.git
cd cross-border-erp
```

### 3. 配置本地环境变量

```bash
# 复制环境变量模板
cp .env.example .env

# 用你喜欢的编辑器打开 .env 文件
nano .env
# 或者用：code .env
# 或者用：vim .env
```

在 `.env` 文件中，你需要设置这些变量：

```env
# 数据库连接字符串（本地开发用）
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/northstar_erp?schema=public"

# 会话密钥（必须修改！至少 32 个字符的随机字符串）
SESSION_SECRET="your-random-secret-at-least-32-characters-long"

# 是否要求强密码（本地开发可以设为 false，生产环境建议设为 true）
REQUIRE_STRONG_SECRETS="false"

# 超级管理员账号（平台管理员，用于管理多个租户）
SUPER_ADMIN_EMAIL="admin@yourdomain.com"
SUPER_ADMIN_PASSWORD="YourStrongPassword123!"

# 演示租户管理员密码
DEMO_ADMIN_PASSWORD="Demo123!"

# 是否强制重置种子数据（首次部署设为 true）
FORCE_SEED_RESET="false"

# 是否在登录页显示演示账号（生产环境建议设为 false）
NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS="true"
```

**重要提示：**
- `SESSION_SECRET` 必须是至少 32 个字符的随机字符串
- 生产环境部署时，请修改所有默认密码
- 不要把 `.env` 文件提交到 git 仓库

### 4. 本地运行（可选，测试用）

如果你想先在本地测试，需要先安装 PostgreSQL 数据库。

```bash
# 安装依赖
npm install

# 生成 Prisma 客户端
npm run prisma:generate

# 运行数据库迁移
npm run prisma:migrate

# 启动开发服务器
npm run dev
```

然后在浏览器中访问 `http://localhost:3000`。

**默认登录账号：**
- 平台管理员：`admin@northstar.local` / `ChangeMe123!`
- 演示租户管理员：`admin@demo.com` / `Demo123!`
- 其他角色账号见登录页提示

### 5. 部署到 Railway

#### 方法一：使用 Railway CLI（推荐）

```bash
# 1. 创建新的 Railway 项目
railway init

# 2. 添加 PostgreSQL 数据库
railway add --service postgres

# 3. 设置环境变量（从你的 .env 文件复制值）
railway variables set SESSION_SECRET="your-random-secret-at-least-32-characters-long"
railway variables set REQUIRE_STRONG_SECRETS="true"
railway variables set SUPER_ADMIN_EMAIL="admin@yourdomain.com"
railway variables set SUPER_ADMIN_PASSWORD="YourStrongPassword123!"
railway variables set DEMO_ADMIN_PASSWORD="Demo123!"
railway variables set FORCE_SEED_RESET="true"
railway variables set NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS="false"

# 注意：DATABASE_URL 会自动从 PostgreSQL 服务获取，不需要手动设置

# 4. 部署应用
railway up

# 5. 查看部署状态
railway status
```

部署完成后，Railway 会给你一个网址，例如 `https://your-app.railway.app`。

#### 方法二：使用 Railway Web 界面

1. 访问 [railway.app](https://railway.app)
2. 点击 "New Project" → "Deploy from GitHub repo"
3. 选择你 fork 的仓库 `YOUR_USERNAME/cross-border-erp`
4. Railway 会自动检测到 Dockerfile 并开始构建
5. 在项目设置中：
   - 添加 PostgreSQL 数据库服务
   - 在 Variables 标签页中添加上面列出的所有环境变量
   - DATABASE_URL 会自动从 PostgreSQL 服务引用
6. 重新部署应用

**关于 `.railway/railway.ts` 文件：**
这个文件是 Railway 的基础设施即代码（IaC）配置。如果你想使用这个功能，需要修改其中的 GitHub 仓库引用：

```typescript
// 将这一行
source: github("aijcool/cross-border-erp", { branch: "main" }),
// 改为你自己的仓库
source: github("YOUR_USERNAME/cross-border-erp", { branch: "main" }),
```

不过对于基本部署，这个文件是可选的 - 使用 CLI 或 Web 界面部署时不需要修改它。

### 6. 验证部署

部署成功后：

1. 访问你的应用网址（例如 `https://your-app.railway.app`）
2. 你应该看到登录页面
3. 使用你设置的超级管理员账号登录
4. 检查健康检查接口：访问 `https://your-app.railway.app/api/health`，应该返回 `{"ok":true}`

## 其他部署平台

虽然这个项目针对 Railway 优化，但你也可以部署到其他支持 Docker 的平台：

- **Vercel**：需要配置 PostgreSQL 数据库，并设置环境变量
- **Heroku**：使用 Heroku Postgres 附加组件
- **自己的服务器**：使用 `docker compose` 或直接运行 Docker 容器
- **其他云平台**：AWS ECS、Google Cloud Run、Azure Container Apps 等

**关键要求：**
- 必须有 PostgreSQL 数据库（版本 12 或更高）
- 必须设置所有必需的环境变量
- 必须能运行 Docker 容器（或 Node.js 22+）

## 数据库迁移说明

首次部署时，数据库会自动初始化：

1. `preDeploy` 钩子会运行 `npx prisma migrate deploy`（应用迁移）
2. 然后运行 `npx prisma db seed`（创建初始数据）

初始数据包括：
- 一个演示租户 "Demo Trading Company"
- 4 个仓库（NG-01 到 NG-04）
- 超级管理员账号
- 5 个演示用户（租户管理员、销售、仓库、财务、经理）

## 常见问题

### Q: 部署后无法访问？
A: 检查以下几点：
1. Railway 中的服务状态是否为 "Active"
2. 健康检查是否通过（访问 `/api/health`）
3. 数据库是否正确连接（查看 Railway 日志）
4. 环境变量是否都设置正确

### Q: 登录失败？
A: 确认：
1. 使用的邮箱和密码是否与环境变量中设置的一致
2. 数据库种子数据是否成功创建（查看部署日志）
3. `SESSION_SECRET` 是否设置且长度足够

### Q: 如何修改代码？
A: 
1. 在你 fork 的仓库中修改代码
2. 提交并推送到你的 GitHub 仓库
3. Railway 会自动检测到更改并重新部署（如果启用了自动部署）

### Q: 如何备份数据？
A: 在 Railway 项目中找到 PostgreSQL 服务，使用 Railway 提供的备份功能，或者使用 `pg_dump` 工具导出数据。

### Q: 如何添加更多用户？
A: 使用超级管理员账号登录后，在管理后台可以创建新的租户和用户。

## 一键部署提示词（给 WorkBuddy 或其他 AI 编码助手）

如果你想让 AI 助手帮你自动部署，可以复制下面的提示词：

```
请帮我部署 aijcool/cross-border-erp 这个跨境贸易 ERP 项目到我自己的 Railway 账号：

1. 确认我已经安装并登录了 gh CLI 和 railway CLI（运行 gh auth status 和 railway whoami 确认）

2. Fork 仓库 aijcool/cross-border-erp 到我的 GitHub 账号（不要直接克隆原仓库）

3. 克隆我 fork 后的仓库到本地

4. 复制 .env.example 为 .env，并帮我填写以下占位符值：
   - SESSION_SECRET: 生成一个至少 32 个字符的随机密钥
   - SUPER_ADMIN_EMAIL: 使用 admin@mydomain.com
   - SUPER_ADMIN_PASSWORD: 生成一个强密码（包含大小写字母和数字）
   - DEMO_ADMIN_PASSWORD: 生成另一个强密码
   - REQUIRE_STRONG_SECRETS: 设为 "true"
   - FORCE_SEED_RESET: 设为 "true"
   - NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS: 设为 "false"
   
5. 创建新的 Railway 项目并部署：
   - 运行 railway init 创建新项目
   - 运行 railway add --service postgres 添加 PostgreSQL 数据库
   - 把 .env 中的变量（除了 DATABASE_URL）都用 railway variables set 设置到 Railway
   - 运行 railway up 部署应用
   
6. 部署完成后，给我：
   - Railway 应用的 URL
   - 超级管理员的登录邮箱和密码
   - 演示租户管理员的登录邮箱和密码

重要注意事项：
- 不要使用或尝试访问原作者 aijcool 的 Railway 项目
- 不要把 .env 文件或任何密钥提交到 git
- 不要推送代码到上游 aijcool/cross-border-erp 仓库
- 所有操作都在我自己 fork 的仓库和我自己的 Railway 项目中进行
```

## 技术支持

如果你在部署过程中遇到问题：

1. 检查 Railway 部署日志中的错误信息
2. 确认所有环境变量都正确设置
3. 参考 [Railway 文档](https://docs.railway.com)
4. 查看项目的测试报告 `Northstar-ERP测试报告.html` 了解系统功能

## 许可证

此项目作为现有系统移交，请根据你们的协议使用。

## 项目结构

```
.
├── prisma/              # 数据库模式和迁移文件
│   ├── schema.prisma    # 数据库表结构定义
│   ├── seed.ts          # 初始数据脚本
│   └── migrations/      # 数据库迁移历史
├── src/
│   ├── app/             # Next.js 应用路由
│   ├── components/      # React 组件
│   ├── lib/             # 工具函数和业务逻辑
│   └── i18n/            # 国际化文件（中英文）
├── public/              # 静态资源
├── .railway/            # Railway 基础设施即代码配置
├── Dockerfile           # Docker 构建文件
├── .env.example         # 环境变量模板
└── package.json         # 项目依赖
```

## 核心功能说明

- **多租户系统**：支持多个公司独立使用同一套系统
- **角色权限**：超级管理员、租户管理员、销售、仓库、财务、经理等角色
- **采购管理**：记录供应商采购，自动更新库存和成本
- **销售管理**：创建销售订单，支持多币种定价
- **收款核销**：收款单与销售订单的多对多匹配，自动计算汇兑损益
- **发货管理**：从销售订单发货，扣减库存，计算实际利润
- **多仓库管理**：支持多个销售点独立管理库存
- **汇率管理**：维护历史汇率，支持多版本汇率
- **国际化**：支持中文和英文界面切换
