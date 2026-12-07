# 飞书 MCP 服务器


[![npm version](https://img.shields.io/npm/v/feishu-mcp?color=blue&label=npm)](https://www.npmjs.com/package/feishu-mcp)
[![MIT License](https://img.shields.io/badge/license-MIT-green)](./LICENSE)

为 [Cursor](https://cursor.sh/)、[Windsurf](https://codeium.com/windsurf)、[Cline](https://cline.bot/) 和其他 AI 驱动的编码工具提供访问、编辑和结构化处理飞书文档的能力，**并支持飞书任务管理和用户信息查询**，基于 [Model Context Protocol](https://modelcontextprotocol.io/introduction) 服务器实现。

**现已支持 `feishu-tool` 独立 CLI 工具**，可在终端或脚本中直接调用所有飞书工具，无需启动 MCP 服务器。配合 [Feishu-Skill](https://github.com/cso1z/Feishu-Skill) 可让 Claude Code 等 AI Agent 自动选择最合适的方式操作飞书。

本项目让 AI 编码工具能够：
- **文档处理**：直接获取、理解、创建和编辑飞书文档，显著提升文档处理的智能化和效率
- **任务管理**：列取、创建、更新、删除飞书任务，支持子任务和成员管理（需 user 认证）
- **用户信息**：按名称搜索或按 ID 批量获取飞书用户，便于任务分配和文档协作（需 user 认证）

**完整覆盖飞书文档的真实使用流程，助你高效利用文档资源：**
1. **文件夹目录获取**：快速获取和浏览飞书文档文件夹下的所有文档，便于整体管理和查找。
2. **内容获取与理解**：支持结构化、分块、富文本等多维度内容读取，AI 能精准理解文档上下文。
3. **智能创建与编辑**：可自动创建新文档、批量生成和编辑内容，满足多样化写作需求。
4. **高效检索与搜索**：内置关键字搜索，帮助你在大量文档中迅速找到目标信息。
5. **任务管理与用户查询**：支持飞书任务 CRUD 及用户信息搜索，便于在文档中关联任务和人员。

本项目让你在飞书文档的日常使用流程中实现智能获取、编辑和搜索，并扩展任务与用户管理能力，提升内容处理效率和体验。


### 💡项目推荐：
使用 Claude Code 推荐配合 [claude-ip-guard](https://github.com/cso1z/claude-ip-guard) —— 自动检测 IP 地理位置并拦截受限地区访问，防止因网络切换导致 Claude 封号。

**让浏览器记住你的工作现场。** [TabSyncer](https://github.com/cso1z/TabSyncer) 是一款 Chrome 扩展，可按项目整理标签页、保存浏览会话，并跨设备同步，让你在工作中断后快速恢复上下文。

### 🎬 使用演示视频

你可以通过以下视频了解 MCP 的实际使用效果和操作流程：

<a href="https://www.bilibili.com/video/BV1z7MdzoEfu/?vd_source=94c14da5a71aeb01f665f159dd3d89c8">
  <img src="image/demo.png" alt="飞书 MCP 使用演示" width="300"/>
</a>

<a href="https://www.bilibili.com/video/BV18z3gzdE1w/?vd_source=94c14da5a71aeb01f665f159dd3d89c8">
  <img src="image/demo_1.png" alt="飞书 MCP 使用演示" width="300"/>
</a>

> ⭐ **Star 本项目，第一时间获取最新功能和重要更新！** 关注项目可以让你不错过任何新特性、修复和优化，助你持续高效使用。你的支持也将帮助我们更好地完善和发展项目。⭐


---

## 🛠️ 工具功能详情

| 功能类别 | 工具名称                                 | 描述          | 使用场景                     | 状态    |
|---------|--------------------------------------|-------------|--------------------------|-------|
| **文档管理** | `create_feishu_document`             | 创建新的飞书文档    | 从零开始创建文档                 | ✅ 已完成 |
| | `import_markdown_to_feishu_document` | 将 Markdown 导入为飞书文档 | MCP/stdio 传入 Markdown 文本；CLI 支持文本或本地 md 文件 | ✅ 已完成 |
| | `get_feishu_document_info`           | 获取文档基本信息    | 验证文档存在性和权限               | ✅ 已完成 |
| | `get_feishu_document_blocks`         | 获取文档块结构     | 了解文档层级结构                 | ✅ 已完成 |
| **内容编辑** | `batch_create_feishu_blocks`         | 批量创建多个块     | 高效创建连续内容                 | ✅ 已完成 |
| | `update_feishu_block_text`           | 更新块文本内容     | 修改现有内容                   | ✅ 已完成 |
| | `delete_feishu_document_blocks`      | 删除文档块       | 清理和重构文档内容                | ✅ 已完成 |
| **文件夹管理** | `get_feishu_folder_files`            | 获取文件夹文件列表   | 浏览文件夹内容                  | ✅ 已完成 |
| | `create_feishu_folder`               | 创建新文件夹      | 组织文档结构                   | ✅ 已完成 |
| **搜索功能** | `search_feishu_documents`            | 搜索文档        | 查找特定内容                   | ✅ 已完成 |
| **工具功能** | `get_feishu_document_info` | 获取wiki文档信息  | 将Wiki链接转为文档ID、创建wiki子节点  | ✅ 已完成 |
| | `get_feishu_image_resource`          | 获取图片资源      | 下载文档中的图片                 | ✅ 已完成 |
| | `get_feishu_whiteboard_content`      | 获取画板内容      | 获取画板中的图形元素和结构(流程图、思维导图等) | ✅ 已完成 |
| **高级功能** | `create_feishu_table`                | 创建和编辑表格     | 结构化数据展示                  | ✅ 已完成 |
| | 流程图插入                                | 支持流程图和思维导图  | 流程梳理和可视化                 | ✅ 已完成 |
| | 流程图插入(画板形式)                          | 支持流程图和思维导图  | 流程梳理和可视化                 | ✅ 已完成   |
| 图片插入  | `upload_and_bind_image_to_block`     | 支持插入本地和远程图片 | 修改文档内容                   | ✅ 已完成 |
| | 公式支持                                 | 支持数学公式      | 学术和技术文档                  | ✅ 已完成 |
| | | | | |
| **任务管理** | `list_feishu_tasks`                  | 列取我负责的任务     | 查看待办/已完成任务               | ✅ 已完成 |
| | `create_feishu_task`                  | 批量创建任务（含子任务） | 新建任务、拆分子任务              | ✅ 已完成 |
| | `update_feishu_task`                  | 更新任务         | 修改内容、成员、提醒               | ✅ 已完成 |
| | `delete_feishu_task`                  | 批量删除任务       | 清理任务                       | ✅ 已完成 |
| **用户信息** | `get_feishu_users`                   | 按名称搜索或按 ID 批量获取用户 | 查找成员、任务分配               | ✅ 已完成 |

### 🎨 支持的样式功能（基本支持md所有格式）

- **文本样式**：粗体、斜体、下划线、删除线、行内代码
- **文本颜色**：灰色、棕色、橙色、黄色、绿色、蓝色、紫色
- **对齐方式**：左对齐、居中、右对齐
- **标题级别**：支持1-9级标题
- **代码块**：支持多种编程语言语法高亮
- **列表**：有序列表（编号）、无序列表（项目符号）
- **图片**：支持本地图片和网络图片
- **公式**：在文本块中插入数学公式，支持LaTeX语法
- **mermaid图表**：支持流程图、时序图、思维导图、类图、饼图等等
- **表格**：支持创建多行列表格，单元格可包含文本、标题、列表、代码块等多种内容类型
- **飞书文档画板**：支持飞书文档的画板创建，提供更加更为丰富和多样化的内容。

---


## 📈 一周计划：提升工具效率

- ~~**精简工具集**：21个工具 → 13个工具，移除冗余，聚焦核心功能~~ 0.0.15 ✅
- ~~**优化描述**：7000+ tokens → 3000+ tokens，简化提示，节省请求token~~ 0.0.15 ✅
- ~~**批量增强**：新增批量更新、批量图片上传，单次操作效率提升50%~~ 0.0.15 ✅
- **流程优化**：减少多步调用，实现一键完成复杂任务
- ~~**支持多种凭证类型**：包括 tenant_access_token和 user_access_token，满足不同场景下的认证需求~~  (飞书应用配置发生变更) 0.0.16 ✅。
- ~~**支持cursor用户登录**：方便在cursor平台用户认证   不做了,没必要 ❌~~
- ~~**支持mermaid图表**：流程图、时序图等等，丰富文档内容~~ 0.1.11 ✅
- ~~**支持表格创建**：创建包含各种块类型的复杂表格，支持样式控制~~ 0.1.2 ✅
- ~~**支持飞书多用户user认证**：一人部署，可以多人使用~~ 0.1.3 ✅
- ~~**支持user_access_token自动刷新**：无需频繁授权，提高使用体验~~ 0.1.6 ✅
- ~~**支持授权范围校验**：对应用授权进行验证，以确保其符合当前工具的要求。如未满足条件，将提供友好的指引，以便用户更顺畅地使用~~ 0.1.7 ✅
- ~~**支持创建画板内容**：与Mermaid图表相比，画板能够展示更为丰富和多样化的内容，提供更为友好和愉悦的视觉体验~~ (飞书应用配置发生变更) 0.1.7 ✅
- **提取环境变量中的 feishuAppId 和 feishuAppSecret**：将飞书配置从环境变量中分离出来，以便在诸如 cursor 等客户端中进行设置，从而支持一个服务共享给多个团队使用。
- ~~**支持知识库和我的文档库**：实现知识库、我的文档库 节点遍历、节点创建、文件创建、搜索等功能~~ (飞书应用配置发生变更) 0.1.8 ✅
- **版本更新通知**：在发布新版本时，及时向用户提供相关提示与说明。 
- ~~**stdio模式user认证问题**：修复stdio模式下飞书user认证失败问题~~ 0.1.9 ✅
- ~~**权限检查功能可配置化**：将权限检查功能作为可配置选项，支持通过环境变量 `FEISHU_SCOPE_VALIDATION` 或命令行参数 `--feishu-scope-validation` 控制，默认启用，满足不同用户的使用场景~~ 0.2.0 ✅
- ~~**优化缓存目录:把token等缓存保存到系统级的配置目录~~ 0.2.2 ✅ 感谢 [Molunerfinn](https://github.com/Molunerfinn)、[leeeezx](https://github.com/leeeezx)、[Master-cai](https://github.com/Master-cai) 三位朋友的建议及代码贡献
- ~~**优化mcpTool相关代码**：重新构建代码结构，以便为未来添加更多功能奠定基础~~ 0.2.3 ✅
- ~~**支持任务管理**：列取、创建、更新、删除飞书任务，支持子任务和成员管理~~ 0.2.4 ✅
- ~~**支持用户信息查询**：按名称搜索或按 ID 批量获取用户，便于任务分配和文档协作~~ 0.2.4 ✅
- ~~**Tool API 层抽取**：新建 Tool API 层，与 tool 层一一对应，统一参数校验、数据转换、错误映射等~~ ✅
- ~~**兼容 CLI 模式**：支持 `feishu-tool <tool-name> '<json>'` 命令行调用，便于脚本与自动化场景~~ 0.2.6 ✅
- ~~**完成 Skill**：提供 [Feishu-Skill](https://github.com/cso1z/Feishu-Skill)，指导 Claude Code 等 AI Agent 在合适场景下使用 feishu-mcp CLI~~ 0.2.6 ✅
- ~~**支持 Markdown 导入**：新增 `import_markdown_to_feishu_document` 工具，支持导入markdown文本导入文档、知识库~~ 0.3.4 ✅
---

## 🔧 飞书配置教程

**⚠️ 重要提示：在开始使用之前，必须先完成飞书应用配置，否则无法正常使用本工具。**

关于如何创建飞书应用和获取应用凭证的说明可以在[官方教程](https://open.feishu.cn/document/home/develop-a-bot-in-5-minutes/create-an-app)找到。

**详细的飞书应用配置步骤**：有关注册飞书应用、配置权限、添加文档访问权限的详细指南，请参阅 [手把手教程 FEISHU_CONFIG.md](FEISHU_CONFIG.md)。

---

## 🏃‍♂️ 快速开始

### 方式一：使用 NPM 快速运行

```bash
npx feishu-mcp@latest --feishu-app-id=<你的飞书应用ID> --feishu-app-secret=<你的飞书应用密钥> --feishu-auth-type=<tenant/user> --enabled-modules=<document,task>
```

### 方式二：本地运行
1. **克隆仓库**
   ```bash
   git clone https://github.com/cso1z/Feishu-MCP.git
   cd Feishu-MCP
   ```

2. **配置环境变量(复制一份.env.example保存为.env文件)**

3. **编辑 .env 文件**
  在项目根目录下找到并用任意文本编辑器打开 `.env` 文件，填写你的飞书应用凭证：
   ```env
   FEISHU_APP_ID=cli_xxxxx
   FEISHU_APP_SECRET=xxxxx
   PORT=3333
   FEISHU_AUTH_TYPE=tenant/user
   FEISHU_ENABLED_MODULES=document,task
   ```

4. **运行服务器**

   方式一：本地运行
   - **安装依赖**
     ```bash
     pnpm install
     ```
   - **启动服务**
     ```bash
     pnpm run dev
     ```

   方式二：使用 Docker Compose
   - **启动服务**
     ```bash
     docker-compose up -d
     ```
   - **查看日志**
     ```bash
     docker-compose logs -f
     ```

---

## 🖥️ feishu-tool CLI 工具

从 `0.2.5` 版本起，`feishu-mcp` npm 包随附 `feishu-tool` 独立 CLI，可在终端、Shell 脚本或 AI Agent 中直接调用所有飞书工具，**无需启动 MCP 服务器**。

### 安装

```bash
# 全局安装（推荐）
npm install -g feishu-mcp@latest
```

### 配置

```bash
# 1. 查看 CLI 概览（子命令 + 可用工具集）
feishu-tool --help

# 2. 查看初始化指南（获取 App ID / Secret 的步骤说明）
feishu-tool guide

# 3. 写入凭证
feishu-tool config set FEISHU_APP_ID cli_xxxxx
feishu-tool config set FEISHU_USER_KEY "$(node -e 'console.log(crypto.randomUUID())')"
# FEISHU_USER_KEY 建议每个本地用户或客户端保持唯一

# 4. 查看当前配置（确认写入正确）
feishu-tool config

# 5. 查看某个工具的详细参数
feishu-tool help create_feishu_document

# 6. 调用工具
feishu-tool create_feishu_document '{"title": "测试文档"}'
```

> 完整参数说明请参阅 [Feishu-Skill 文档](https://github.com/cso1z/Feishu-Skill)。

---

## ⚙️ 项目配置

### 环境变量配置

| 变量名 | 必需 | 描述                                                                 | 默认值 |
|--------|------|--------------------------------------------------------------------|-------|
| `FEISHU_APP_ID` | ✅ | 飞书应用 ID                                                            | - |
| `FEISHU_APP_SECRET` | ✅ | 飞书应用密钥                                                             | - |
| `PORT` | ❌ | 服务器端口                                                              | `3333` |
| `FEISHU_BASE_URL` | ❌ | 飞书 API 基础 URL，Lark 国际版可配置为 `https://open.larksuite.com/open-apis` | `https://open.feishu.cn/open-apis` |
| `FEISHU_AUTH_BASE_URL` | ❌ | 飞书授权页面域名，Lark 国际版设置为 `https://accounts.larksuite.com` | `https://accounts.feishu.cn` |
| `FEISHU_PUBLIC_BASE_URL` | ❌ | 服务对外可访问的基础 URL。`user` 认证时若 MCP 通过内网地址访问、但 OAuth 回调需走公网域名，可设置为如 `https://mcp.example.com` | - |
| `FEISHU_AUTH_TYPE` | ❌ | 认证凭证类型，使用 `user`（用户级,使用时是用户的身份操作飞书文档，需OAuth授权），使用 `tenant`（应用级，默认） | `tenant` |
| `FEISHU_SCOPE_VALIDATION` | ❌ | 是否启用权限检查，设置为 `false` 可关闭权限检查（适用于仅使用部分功能的场景） | `true` |
| `FEISHU_ENABLED_MODULES` | ❌ | 启用模块：`document`、`sheets`、`bitable`、`transfer`、`task`、`calendar`、`member`、`all`。task/calendar/member 需 user 认证 | `document` |
| `FEISHU_USER_KEY` | ❌ | `stdio/CLI` 模式的用户标识，可通过 `feishu-tool config set FEISHU_USER_KEY <value>` 或命令行参数 `--user-key` 设置 | `stdio` |
| `FEISHU_REQUIRE_USER_KEY` | ❌ | `user` 认证模式下是否强制要求显式 user-key。默认保持兼容；多用户 HTTP/中转场景建议设为 `true` | `false` |
| `FEISHU_ENCRYPTION_KEY` | ❌ | Token缓存敏感字段加密密钥。任意字符串，系统自动通过SHA-256派生加密密钥。设置后 `access_token`、`refresh_token`、`client_secret` 等敏感字段将被加密存储。Docker部署时建议设置固定密钥 | - |
| `MCP_BEARER_TOKEN` | ❌ | MCP Bearer Token 认证令牌。设置后，所有 HTTP/SSE/StreamableHTTP 端点将要求请求头 `Authorization: Bearer <token>`，未设置时不启用认证。建议使用 UUID 等随机字符串 | - |

### 功能模块说明

| 模块 | 说明 | 认证要求 |
|------|------|----------|
| `document` | 文档、文件夹、搜索等 | tenant / user |
| `task` | 任务 CRUD | 仅 user |
| `calendar` | 日历（开发中） | 仅 user |
| `member` | 用户信息查询 | 仅 user |
| `sheets` | 电子表格读写、工作表结构、样式与唯一键更新 | tenant / user |
| `bitable` | 数据表、字段、视图与记录管理 | tenant / user |
| `transfer` | 文档和多维表格附件下载、CSV/Excel 原生导入与导出 | tenant / user |
| `all` | 启用全部模块 | user 时全部加载 |

设置 `FEISHU_ENABLED_MODULES=document,sheets,bitable` 可启用文档及两类表格工具。
`sheets` 使用 `sheets:spreadsheet`，`bitable` 使用 `bitable:app`，Wiki 链接解析使用 `wiki:wiki:readonly`。
用户认证还需要 `offline_access` 以刷新令牌。应用权限需要发布，授权身份需要拥有目标表的访问权限。

电子表格接受 token、`/sheets/` 或指向电子表格的 `/wiki/` 链接。
先用 `list_feishu_sheets` 获取 `sheet_id`，再以 `sheet_id!A1:C20` 形式读取或写入区域。
`read_feishu_sheet_cells` 的 `valueRenderOption=Formula` 返回公式，`UnformattedValue` 返回未格式化的值。
`write_feishu_sheet_cells` 接受 `valueRanges` 数组，一次写入多个区域，空字符串用于清空单元格。
公式单元格使用 `{"type":"formula","text":"=SUM(A1:A3)"}` 对象。
写入会覆盖目标单元格，编辑前先读取目标区域。`append_feishu_sheet_rows` 会新增数据，成功后重复调用会再次追加。

多维表格接受 `app_token`、`/base/` 或指向多维表格的 `/wiki/` 链接。
先用 `list_feishu_bitable_tables` 和 `list_feishu_bitable_fields` 获取数据表及字段结构。
`search_feishu_bitable_records` 支持 `filter`、`sort`、`viewId`、`fieldNames`，在 `has_more=true` 时用返回的 `page_token` 继续读取。
新增和更新工具接受最多 500 条 `records`，更新时提供 `record_id`，字段值沿用飞书 OpenAPI 格式。
删除工具只接受明确的 `recordIds`，删除前核对对应记录。只读工具带有 MCP `readOnlyHint` 标记，失败通过 `isError` 返回。

新增工具同样支持 `feishu-tool`，例如 `feishu-tool help read_feishu_sheet_cells` 可查看完整参数。

### 表格管理与文件互转

- `sheets`：读写单元格与公式、增建/更名工作表、冻结、插入/删除/调整行列、合并/取消合并、样式和筛选，以及按唯一键更新行。
- `bitable`：数据表与记录读写，字段新增/修改/删除，选项配置，视图新增/查询/修改/删除、视图筛选与隐藏列，以及按唯一键更新记录。记录查询的排序参数仍使用 `sort`。
- `transfer`：下载文档和多维表格附件，原生 CSV / XLSX / XLS 导入新表格或 Base，CSV / XLSX 导出与下载。先提交任务，再用 `get_feishu_table_transfer_status` 查询，成功后下载。CSV 导出需要 worksheet ID，Base 导出需要 table ID。导入每次创建新对象，不能用重复导入来轮询。

唯一键更新默认只预览：设置 `keyField`、`records`，首次省略 `apply`。审阅返回的 `creates` / `updates` 后，使用相同输入，增加 `apply: true` 和返回的 `previewToken`。目标或输入变化时必须重新预览；不会猜测重复键。电子表格范围首行为表头，新行只写入指定范围尾部的空行；仅更新输入提供的列。多维表格每批最多 500 条，电子表格每批最多 100 个单元格范围；批次间失败会报告已完成数量。这些操作不是跨请求事务，请避免并发编辑。键仅支持非空文本/数字；`001` 与 `1` 不合并。

#### 用原始链接查询表格

将用户提供的完整链接传给 `base` 或 `spreadsheet`。链接中的 `table`、`view` 和 `sheet` 可直接定位资源，显式参数和链接冲突时会拒绝请求。Wiki 节点先解析真实资源类型。直接的表格链接只做本地解析，读取成功后才能确认访问权限。电子表格链接带 `sheet` 时可以直接传 `A1:C20`。每次调用都需要自己的资源信息。

以下参数可用于 `search_feishu_bitable_records`。

```json
{
  "base": "https://example.feishu.cn/wiki/example?table=tblDemo&view=vewDemo",
  "fieldNames": ["姓名", "附件"],
  "mode": "summary",
  "pageSize": 50,
  "maxPages": 4
}
```

- 默认 `raw` 返回一页原始字段。`compact` 合并纯文本片段，精简附件元数据。`summary` 返回字段填充数和附件数。需要权限附加信息时请用原始结果或直接按字段下载。
- `maxPages` 为 1–20，每页最多 100 条。`scope=returned` 的统计仅覆盖已读记录。只有 `complete=true` 才表示从头读完且未发现重复或总数不一致。续读时将 `page_token` 传入 `pageToken`。接口返回的记录、填写了某字段的记录、附件数量应分别报告。
- 视图查询不能同时传筛选或排序。按唯一键更新需要检查全表，确认范围后去掉 `view` 再预览。批量创建或更新前会重新检查字段名、只读属性和常见字段类型。写入后请核对返回的 `change` 和飞书响应，`requested` 表示请求数量。
- 无分页的完整字段信息按身份和目标隔离缓存 20 秒，`fresh=true` 强制刷新。用户身份缺失时不复用。错误结果提供诊断编号、可用的飞书错误码、重试建议。写入失败不要自动重放。
- 设置 `FEISHU_TOOL_LOG=1` 会在 stderr 输出工具名、耗时、返回字节数及适用的行数、页数、失败数。诊断日志不记录参数、下载链接、凭证及文件正文。默认沿用现有日志配置。

#### 按需阅读

- 在线文档用 `get_feishu_document_blocks`，传 `mode=text` 阅读纯文本，`mode=attachments` 列出文件和图片。省略模式可取得原始块。
- 附件用 `read_feishu_attachment`，传 `fileToken`。支持 UTF-8、DOCX、PPTX、XLSX 和有文字层的 PDF。正文用 `offset` 和 `limit` 分段取得，默认 8000 字符，上限 32000。把响应的 `nextOffset` 原样传回，值为 null 时结束。分段会重新获取源文件。提取不包含 OCR、公式求值或完整排版。
- 图片用 `get_feishu_image_resource`，可传 `thumbnail` 指定 64–1600 像素的最大边长。省略时保留原图。
- 附件提取和缩略图需要系统可执行的 Python 3.10+，PDF 需要 pypdf，图片需要 Pillow。用 `python3 -I -c "import pypdf, PIL"` 检查安装。Windows 对应命令为 `python -I`。预览子进程只读标准输入，限制 20 MiB 输入和 12 秒运行时间。Linux 另限制 512 MiB 地址空间和 8 秒 CPU 时间。普通下载无须 Python。

#### 下载附件

启用 `transfer` 后，调用 `download_feishu_attachments` 可将 1 至 30 个附件保存到 MCP 服务所在机器的 `FEISHU_FILE_ROOT`。文档用 `get_feishu_document_blocks` 取 `file.token`，多维表格用 `search_feishu_bitable_records` 取附件字段里的 `file_token` 和 `name`。遇到高级权限，将飞书返回的完整素材下载 `url` 作为 `fileToken` 传入，工具会提取 `extra` 并通过已配置的飞书接口下载。当前账号仍须拥有下载权限。

```json
{
  "files": [
    { "fileToken": "exampleDocumentToken", "fileName": "说明.docx" },
    { "fileToken": "exampleBaseToken", "fileName": "演示.pptx" }
  ]
}
```

结果包含 `downloaded`、`failed` 和按输入顺序排列的 `results`。成功项返回 `localPath` 和字节数 `bytes`，失败项返回 `error`。同名文件不会被覆盖，重试时只提交失败项。文件名不能包含目录。下载成功后可将路径交给能访问同一目录的工具读取。此工具不导出在线文档，也不处理聊天消息的 `file_key`。

也可以将下面的 `source` 作为下载参数。启用 `transfer` 和 `bitable`，并确保当前身份能读取表格和下载文件。

```json
{
  "source": {
    "base": "https://example.feishu.cn/base/example?table=tblDemo&view=vewDemo",
    "field": "附件",
    "pageSize": 10
  }
}
```

`files` 和 `source` 二选一。后者支持按 `recordIds` 从已扫描的页中过滤，默认重名时追加编号。`files` 默认拒绝重名。两种方式均可用 `onConflict` 指定 `fail` 或 `rename`。成功项保留来源记录和原文件名，`missing` 表示已读到但无附件，`notInPage` 表示指定记录不在本批中。单批超过 30 个文件时不会下载，请缩小范围。

Docker / NAS 推荐配置：

```json
{
  "FEISHU_ENABLED_MODULES": "document,sheets,bitable,transfer",
  "FEISHU_FILE_ROOT": "/AstrBot/data/feishu-files"
}
```

`FEISHU_FILE_ROOT` 默认 `./feishu-files`，导入文件必须在此目录内（解析符号链接后仍须位于根目录）；单文件最多 20 MB。导出使用不含目录的文件名，默认不覆盖现有文件。飞书原生转换的格式、权限及容量限制仍适用，转换失败原因由任务状态返回。

文件互转使用 `drive:export:readonly`、`drive:drive`、相应表格权限及 `wiki:wiki:readonly`；user 模式请求 `offline_access`。应用开通权限后，还需要当前用户 OAuth 授权覆盖对应 scope。

### 配置文件方式（适用于 Cursor、Cline 等）

#### stdio 模式（推荐）

```
{
  "mcpServers": {
    "feishu-mcp": {
      "command": "npx",
      "args": ["-y", "feishu-mcp@latest", "--stdio"],
      "env": {
        "FEISHU_APP_ID": "<你的飞书应用ID>",
        "FEISHU_APP_SECRET": "<你的飞书应用密钥>",
        "FEISHU_AUTH_TYPE": "<tenant/user>",
        "FEISHU_ENABLED_MODULES": "document,task",
        "FEISHU_USER_KEY": "<你的用户标识>"
      }
    }
  }
}
```

#### SSE 模式

```
{
  "mcpServers": {
    "feishu_local": {
      "url": "http://localhost:3333/sse?userKey=123456"
    }
  }
}
```

#### HTTP Streamable 模式

```
{
  "mcpServers": {
    "feishu_streamable": {
      "url": "http://localhost:3333/mcp?userKey=123456"
    }
  }
}
```

#### Bearer Token 认证（可选）

当配置了 `MCP_BEARER_TOKEN` 环境变量后，所有 HTTP/SSE/StreamableHTTP 端点将要求请求携带 `Authorization: Bearer <token>` 头。适用于公网部署场景，防止未授权访问。

**配置示例**：

```env
# .env 文件
MCP_BEARER_TOKEN=your-secret-token-here
```

**客户端配置示例（SSE 模式 + Bearer 认证）**：

> ⚠️ 目前大多数 MCP 客户端（如 Cursor、Cline）不支持在 SSE/StreamableHTTP 连接中自定义请求头。如需使用 Bearer 认证，请确认你的客户端支持传递 `Authorization` 头，或通过反向代理（如 Nginx）在服务端前置认证。

对于支持自定义头的客户端或 API 调用：

```bash
# SSE 连接示例
curl -H "Authorization: Bearer your-secret-token-here" http://localhost:3333/sse?userKey=123456

# StreamableHTTP 请求示例
curl -X POST -H "Authorization: Bearer your-secret-token-here" -H "Content-Type: application/json" http://localhost:3333/mcp?userKey=123456
```

**⚠️ 重要提示** : URL 中的 `userKey` 表示连接用户的标识，是非常重要的配置，请填写并尽可能随机

**userKey 传递方式**：支持两种方式传递用户标识
- **URL 查询参数**：`?userKey=123456`（推荐，配置简单）
- **请求头**：`user-key: 123456`（适合需要隐藏参数的场景）

---

## 📝 使用贴士（重要）

1. ### **推荐指定文件夹**：
   新建文档时，建议主动提供飞书文件夹 token（可为具体文件夹或根文件夹），这样可以更高效地定位和管理文档。如果不确定具体的子文件夹，可以让LLM自动在你指定的文件夹下查找最合适的子目录来新建文档。
   
   > **如何获取文件夹 token？**
   > 打开飞书文件夹页面，复制链接（如 `https://.../drive/folder/xxxxxxxxxxxxxxxxxxxxxx`），token 就是链接最后的那一串字符（如 `xxxxxxxxxxxxxxxxxxxxxx`，请勿泄露真实 token）。

2. ### **图片上传路径说明**：
   本地运行 MCP 时，图片路径既支持本地绝对路径，也支持 http/https 网络图片；如在服务器环境，仅支持网络图片链接（由于cursor调用mcp时参数长度限制，暂不支持直接上传图片文件本体，请使用图片路径或链接方式上传）。

3. ### **公式使用说明**：
   在文本块中可以混合使用普通文本和公式元素。公式使用LaTeX语法，如：`1+2=3`、`\frac{a}{b}`、`\sqrt{x}`等。支持在同一文本块中包含多个公式和普通文本。

4. ### **使用飞书user认证**：
   user认证与tenant认证在增加权限时是有区分的，所以**在初次由tenant切换到user时需要注意配置的权限**；为了区分不同的用户需要传递用户标识 userKey，支持两种方式：
   - **URL 查询参数**：在 MCP server URL 增加 `?userKey=123456`
   - **请求头**：传递 `user-key: 123456` 请求头
   
   **该值是用户的唯一标识，所以最好在设置时越随机越好**

5. ### **强烈建议使用user认证**：
   tenant认证有诸多限制，比如文件访问权限、飞书openapi兼容(不支持搜索wiki文档)、文档创建编辑记录等方面都不如user认证。

6. ### **任务与用户信息功能**：
   想用 AI 帮你管理飞书任务（列出待办、创建任务、分配负责人）或查找同事信息？需要两步：① 使用 **user 认证**（tenant 模式下不提供这些能力）；② 在配置中设置 `FEISHU_ENABLED_MODULES=document,task`。启用 task 后，用户查询功能会自动可用，无需额外配置。

7. ### **使用 Lark 国际版**：
   飞书国内版无需额外配置。如果你的团队使用 **Lark 国际版或自建飞书服务**，需额外设置：
   ```env
   FEISHU_BASE_URL=https://open.larksuite.com/open-apis
   FEISHU_AUTH_BASE_URL=https://accounts.larksuite.com
   ```

8. ### **内网访问、外网回调分离**：
   如果 MCP 客户端通过内网地址访问服务（例如 `http://feishu-mcp:3333/mcp`），但飞书 OAuth 回调必须使用公网域名，可额外设置：
   ```env
   FEISHU_PUBLIC_BASE_URL=https://somo-feishu-mcp.yfgao.net
   ```
   这样客户端仍可继续连接内网地址，而返回给用户的授权链接会使用 `https://somo-feishu-mcp.yfgao.net/callback` 作为回调地址。

9. ### **多租户中转架构下的 userKey 动态切换**：
   在多租户中转架构下，系统通过集成管理工具统一代理飞书 MCP 服务。由于底层 MCP 服务实例在会话层存在复用，不同用户的请求实际上运行在共享的 Session 上下文中。因此，系统需支持基于请求头透传的 `user-key` 进行动态切换，以实现租户身份的隔离与上下文注入，从而满足多用户并发访问的需求。
   
   **如何切换 userKey**：
   - 在 HTTP Streamable 模式下，后续请求可通过传递 `user-key` 请求头动态更新当前会话的用户标识
   - 传递方式：在请求头中添加 `user-key: <新的用户标识>`
   - 示例场景：当用户 A 完成操作后，用户 B 的请求携带 `user-key: userB`，系统会自动将会话切换到用户 B 的上下文
   
   > **注意**：此功能仅在 HTTP Streamable 模式下有效，SSE 和 stdio 模式不支持动态切换。

---
## 🚨 故障排查

### 权限问题排查
先对照配置问题查看： [手把手教程 FEISHU_CONFIG.md](FEISHU_CONFIG.md)。

#### 问题确认
1. **检查应用权限**：确保应用已获得必要的文档访问权限
2. **验证文档授权**：确认目标文档已授权给应用或应用所在的群组
3. **检查可用范围**：确保应用发布版本的可用范围包含文档所有者

#### 权限验证与排查
1. 获取token：[自建应用获取 app_access_token](https://open.feishu.cn/api-explorer?apiName=app_access_token_internal&project=auth&resource=auth&version=v3)
2. 使用第1步获取的token，验证是否有权限访问该文档：[获取文档基本信息](https://open.feishu.cn/api-explorer?apiName=get&project=docx&resource=document&version=v1)


### 常见问题

- **找不到应用**：检查应用是否已发布且可用范围配置正确
- **权限不足**：参考[云文档常见问题](https://open.feishu.cn/document/ukTMukTMukTM/uczNzUjL3czM14yN3MTN)
- **知识库访问问题**：参考[知识库常见问题](https://open.feishu.cn/document/server-docs/docs/wiki-v2/wiki-qa)

---

## 📚 开发者 Wiki

详细的开发文档和技术指南，为学习者和贡献者提供全面的指导：

- **[Wiki 首页](https://github.com/cso1z/Feishu-MCP/wiki)** - 完整的文档索引和快速导航
- **[架构设计](https://github.com/cso1z/Feishu-MCP/wiki/架构设计)** - 整体架构和技术栈说明
- **[核心模块详解](https://github.com/cso1z/Feishu-MCP/wiki/核心模块详解)** - 各模块的实现细节和代码示例
- **[认证与授权](https://github.com/cso1z/Feishu-MCP/wiki/认证与授权机制)** - Token 管理和多用户支持机制
- **[开发者指南](https://github.com/cso1z/Feishu-MCP/wiki/开发者指南)** - 环境搭建、开发流程、调试技巧
- **[API 参考](https://github.com/cso1z/Feishu-MCP/wiki/API-参考文档)** - 所有工具函数的详细文档
- **[最佳实践](https://github.com/cso1z/Feishu-MCP/wiki/最佳实践)** - 代码规范、性能优化、安全实践
- **[MCP 协议实现](https://github.com/cso1z/Feishu-MCP/wiki/MCP-协议实现)** - MCP 协议详解和传输层实现

---

## 💖 支持项目

如果这个项目帮助到了你，请考虑：

- ⭐ 给项目一个 Star
- 🐛 报告 Bug 和问题
- 💡 提出新功能建议
- 📖 改进文档
- 🔀 提交 Pull Request

你的支持是我们前进的动力！


## Star History

[![Star History Chart](https://star-history.dera.page/svg?repos=cso1z/feishu-mcp&type=Timeline)](https://star-history.dera.page/#cso1z/feishu-mcp&Timeline)
