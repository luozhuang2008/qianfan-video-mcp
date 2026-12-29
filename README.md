# qianfan-video-mcp

百度千帆 **Qianfan-Video-Fire2.1（model = `S2.6`）** 视频生成的 MCP Server。文生视频、图生视频都行，自动轮询任务状态并把 mp4 下载到本地。

已发布到 npm：`@luozhuang/qianfan-video-mcp`

适用于 Trae / Claude Desktop / Cursor / VS Code / 任意支持 MCP stdio 的客户端。

---

## 源码仓库

| 平台 | 地址 |
|---|---|
| GitHub | https://github.com/luozhuang2008/qianfan-video-mcp |
| Gitee | https://gitee.com/luozhuang/qianfan-video-mcp |

两个仓库内容同步。国内访问 Gitee 更快，国外用 GitHub。

---

## 它能做什么

| Tool | 说明 |
|---|---|
| `qianfan_create_video_task` | 创建视频生成任务，立即返回 `task_id`。文生视频直接给 `prompt`；图生视频再传 `image_url`（公网 URL，勿传 base64）。 |
| `qianfan_get_video_task` | 按 `task_id` 轮询任务状态，`succeeded` 时自动下载 mp4 到本地目录并返回绝对路径。 |

调用流程：`create` 拿到 `task_id` → 客户端每隔几秒调一次 `get` → 状态变 `succeeded` → mp4 已落盘。

---

## 你需要准备

1. **Node.js ≥ 18**（用了原生 fetch 和 ESM）
2. **百度千帆 API Key**，形如 `bce-v3/ALTAK-...`，在 [千帆控制台](https://console.bce.baidu.com/qianfan/overview) 获取

> 不需要 clone 代码、不需要手动 npm install，npx 自动处理。

---

## 三步上手

### 第 1 步：在 MCP 配置里加这一段

按你用的客户端，打开对应的配置文件，加入：

```json
{
  "mcpServers": {
    "qianfan-video": {
      "command": "npx",
      "args": ["-y", "@luozhuang/qianfan-video-mcp"],
      "env": {
        "QIANFAN_API_KEY": "你的千帆APIKey"
      }
    }
  }
}
```

各客户端配置文件位置：

| 客户端 | 配置文件 |
|---|---|
| **Trae** | 项目根目录 `.trae/mcp.json`，或 设置 → MCP 可视化添加 |
| **Claude Desktop** | `%APPDATA%\Claude\claude_desktop_config.json` |
| **Cursor** | 项目根目录 `.cursor/mcp.json` |
| **VS Code** | 项目根目录 `.vscode/mcp.json` |

### 第 2 步：重启客户端

让它重新加载 MCP 配置，首次会自动 `npx` 拉取这个包（几秒）。

### 第 3 步：用自然语言直接说

> "用千帆生成一段 5 秒视频：一只橘猫在窗台上晒太阳，阳光斜射"

客户端会自动调 `qianfan_create_video_task` → 轮询 `qianfan_get_video_task`，出片后 mp4 落在你本机的 `qianfan-video-mcp/output/` 目录（npx 缓存目录下），并把绝对路径返回给你。

---

## 参数说明

### `qianfan_create_video_task`

| 参数 | 必填 | 默认 | 说明 |
|---|---|---|---|
| `prompt` | ✅ | — | 视频内容描述 |
| `image_url` |  | — | 参考图公网 URL（图生视频时填） |
| `duration` |  | `5` | 时长（秒） |
| `model` |  | `S2.6` | 模型 ID |

### `qianfan_get_video_task`

| 参数 | 必填 | 说明 |
|---|---|---|
| `task_id` | ✅ | create 返回的任务 ID |

---

## 环境变量（可选）

| 变量 | 默认 | 说明 |
|---|---|---|
| `QIANFAN_API_KEY` | — | 【必填】千帆 Key |
| `QIANFAN_BASE_URL` | `https://qianfan.baidubce.com/v2` | 一般不用改 |
| `OUTPUT_DIR` | `<包所在目录>/output` | mp4 落盘目录 |

---

## 常见问题

**Q：首次调用要等多久？**
A：视频生成本身 1~4 分钟。tool 设计上 create 立即返回、get 只查状态，真正耗时在千帆服务端。期间别重复发指令。

**Q：视频 URL 会过期吗？**
A：会。千帆返回的是带签名的临时链接（约 24 小时）。本 server 在任务成功时**立即下载**到本地，所以你拿到的路径是永久文件，不会失效。

**Q：报错了怎么看？**
A：server 会把千帆返回的 HTTP 状态码 + 响应体原文抛出来（前 500 字符）。常见：`401` = Key 错；`400` = 参数格式错；把原文发给维护者即可定位。

**Q：想用源码跑而不是 npx？**
A：
```bash
# 国内用 Gitee，国外用 GitHub，二选一
git clone https://gitee.com/luozhuang/qianfan-video-mcp.git
# 或 git clone https://github.com/luozhuang2008/qianfan-video-mcp.git

cd qianfan-video-mcp
npm install
# 然后配置里 command 改成 node，args 指向 ./server.mjs 的绝对路径
```

---

## 开发者：本地开发与发版

如果你想改代码、提 PR、或者自己发新版本：

```bash
# 1. 拉源码（任选一个远程）
git clone https://gitee.com/luozhuang/qianfan-video-mcp.git
cd qianfan-video-mcp
npm install

# 2. 改完代码，本地验证（模拟 MCP 握手）
node server.mjs          # 会打印 "[qianfan-video-mcp] 已启动" 即正常

# 3. 提交（用 Conventional Commits）
git add .
git commit -m "feat: 你的改动说明"

# 4. 同步到两个远程（GitHub + Gitee）
git push origin master     # GitHub
git push gitee master      # Gitee

# 5. 发 npm 新版本（改了代码才需要）
npm version patch           # 0.1.0 → 0.1.1（patch/minor/major 按需）
npm publish --access public --otp=手机上的6位验证码
```

**发版前检查清单**：
- [ ] `README.md` 里的 tool 列表、参数说明是否同步更新
- [ ] `package.json` 的 `version` 已 bump
- [ ] 没有把真实 `QIANFAN_API_KEY` 写进代码（`.gitignore` 已排除 `.env*`）

---

## 安全提醒

- 用你自己的千帆 Key，不要和别人共用（计费、风控分开）。
- 不要把 Key 写进会提交的代码里；只放在本机 MCP 配置的 `env` 字段。
