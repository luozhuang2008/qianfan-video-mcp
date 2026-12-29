# qianfan-video-mcp

百度千帆 **Qianfan-Video-Fire2.1（model = `S2.6`）** 视频生成的 MCP Server。支持文生视频、图生视频，自动轮询任务状态并把 mp4 下载到本地。

适合在 Trae / Claude Desktop / Cursor / 任意支持 MCP stdio 的客户端里接入。

---

## 能力（Tools）

| Tool | 说明 |
|---|---|
| `qianfan_create_video_task` | 创建视频生成任务，立即返回 `task_id`。支持文生视频 / 图生视频（传 `image_url`）。 |
| `qianfan_get_video_task` | 按 `task_id` 轮询任务状态，`succeeded` 时自动下载 mp4 到 `output/` 并返回本地绝对路径。 |

---

## 前置要求

- Node.js **>= 18**（用了原生 `fetch`、ESM）
- 百度千帆 API Key（`bce-v3/ALTAK-...` 形式），在 [千帆控制台](https://console.bce.baidu.com/qianfan/overview) 获取

---

## 安装与使用

### 方式一：npx 一键运行（推荐）

在你的 MCP 客户端配置文件里加入：

```json
{
  "mcpServers": {
    "qianfan-video": {
      "command": "npx",
      "args": ["-y", "@你的npm用户名/qianfan-video-mcp"],
      "env": {
        "QIANFAN_API_KEY": "你的千帆APIKey"
      }
    }
  }
}
```

> 把 `@你的npm用户名/qianfan-video-mcp` 替换为发布后的实际包名。

### 方式二：从源码运行

```bash
git clone <你的仓库地址>
cd qianfan-video-mcp
npm install
```

然后在 MCP 客户端配置：

```json
{
  "mcpServers": {
    "qianfan-video": {
      "command": "node",
      "args": ["/绝对路径/qianfan-video-mcp/server.mjs"],
      "env": {
        "QIANFAN_API_KEY": "你的千帆APIKey"
      }
    }
  }
}
```

---

## 环境变量

| 变量 | 必填 | 默认 | 说明 |
|---|---|---|---|
| `QIANFAN_API_KEY` | ✅ | — | 千帆 API Key（`bce-v3/ALTAK-...`） |
| `QIANFAN_BASE_URL` |  | `https://qianfan.baidubce.com/v2` | 一般不用改 |
| `OUTPUT_DIR` |  | `<项目>/output` | 生成的 mp4 落盘目录 |

---

## 接口对照（便于排错）

- 创建任务：`POST https://qianfan.baidubce.com/v2/mm/fire/generations/tasks`
- 查询任务：`GET  https://qianfan.baidubce.com/v2/mm/fire/generations/tasks/{task_id}`
- 鉴权：`Authorization: Bearer <QIANFAN_API_KEY>`

查询响应里的视频地址是带签名的临时 URL（24 小时过期），本 server 会在任务 `succeeded` 时**立即下载**到 `OUTPUT_DIR`，避免链接过期丢失。

---

## 安全提醒

- 不要把真实 Key 提交到 git（`.gitignore` 已排除 `.env*`、本机 `mcp.json`）。
- 如果你在公开仓库里贴过 Key，建议立刻去千帆控制台吊销重发。
