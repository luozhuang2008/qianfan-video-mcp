#!/usr/bin/env node
/**
 * 百度千帆 Qianfan-Video-Fire2.1 (model=S2.6) 视频生成 MCP server。
 *
 * 创建任务: POST https://qianfan.baidubce.com/v2/mm/fire/generations/tasks
 * 查询任务: GET  https://qianfan.baidubce.com/v2/mm/fire/generations/tasks/{task_id}
 *   （查询端点按同类异步任务 API 惯例推断；若 404，响应原文会原样返回，便于按真实文档修正）
 *
 * Tools:
 *   - qianfan_create_video_task(prompt, image_url?, duration?, model?)  -> 返回 task_id
 *   - qianfan_get_video_task(task_id)                                  -> 查状态，succeeded 时下载 mp4
 *
 * Env:
 *   QIANFAN_API_KEY  必填，bce-v3/ALTAK-... 形式
 *   QIANFAN_BASE_URL 可选，默认 https://qianfan.baidubce.com/v2
 *   OUTPUT_DIR       可选，默认 <项目>/output
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE_URL = process.env.QIANFAN_BASE_URL || "https://qianfan.baidubce.com/v2";
const OUTPUT_DIR = process.env.OUTPUT_DIR || path.join(__dirname, "output");
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const API_KEY = process.env.QIANFAN_API_KEY;
if (!API_KEY) {
  console.error("[qianfan-video-mcp] 缺少环境变量 QIANFAN_API_KEY");
  process.exit(1);
}

async function qianfanFetch(pathname, options = {}) {
  const res = await fetch(`${BASE_URL}${pathname}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let body;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { raw: text };
  }
  if (!res.ok) {
    // 原样返回错误体，便于看到真实端点/字段（尤其查询接口 404 时）
    throw new Error(`千帆接口错误 HTTP ${res.status}: ${text.slice(0, 500)}`);
  }
  return body;
}

async function downloadTo(url, filename) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`下载失败 HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const full = path.join(OUTPUT_DIR, filename);
  fs.writeFileSync(full, buf);
  return full;
}

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

const server = new McpServer({ name: "qianfan-video-mcp", version: "1.0.0" });

// ---------- 1. 创建视频任务 ----------
server.tool(
  "qianfan_create_video_task",
  "调用百度千帆 Qianfan-Video-Fire2.1(S2.6) 创建视频生成任务，立即返回 task_id。图生视频时传 image_url（公网 URL，勿传 base64）。",
  {
    prompt: z.string().describe("视频内容描述"),
    image_url: z.string().optional().describe("参考图公网 URL（图生视频时必填）"),
    duration: z.number().default(5).describe("时长（秒）"),
    model: z.string().default("S2.6").describe("模型 ID，默认 S2.6 (Qianfan-Video-Fire2.1)"),
  },
  async ({ prompt, image_url, duration, model }) => {
    const content = [{ type: "text", text: prompt }];
    if (image_url) content.push({ type: "image_url", image_url: { url: image_url } });
    const body = await qianfanFetch("/mm/fire/generations/tasks", {
      method: "POST",
      body: JSON.stringify({ model, content, duration }),
    });
    return {
      content: [{ type: "text", text: JSON.stringify({ ok: true, task_id: body?.id ?? body?.task_id, raw: body, hint: "用 qianfan_get_video_task 轮询状态" }, null, 2) }],
    };
  }
);

// ---------- 2. 查询任务状态 ----------
server.tool(
  "qianfan_get_video_task",
  "查询千帆视频任务状态。succeeded 时自动下载 mp4 到 output/ 并返回本地路径。若返回 404 说明查询路径需按真实文档调整，错误原文会原样给出。",
  {
    task_id: z.string().describe("qianfan_create_video_task 返回的任务 ID"),
  },
  async ({ task_id }) => {
    const body = await qianfanFetch(`/mm/fire/generations/tasks/${task_id}`);
    const status = body?.status;
    // 兼容多种可能的结果字段命名
    const videoUrl = body?.content?.video_url || body?.video_url || body?.result?.video_url;
    if (status === "succeeded" || status === "success") {
      if (!videoUrl) {
        return { content: [{ type: "text", text: JSON.stringify({ ok: true, status, raw: body, note: "成功但未找到视频 URL 字段，见 raw" }, null, 2) }] };
      }
      const file = await downloadTo(videoUrl, `qianfan_${task_id}_${stamp()}.mp4`);
      return { content: [{ type: "text", text: JSON.stringify({ ok: true, status, path: file }, null, 2) }] };
    }
    if (status === "failed" || status === "failure") {
      return { content: [{ type: "text", text: JSON.stringify({ ok: false, status, raw: body }, null, 2) }], isError: true };
    }
    return { content: [{ type: "text", text: JSON.stringify({ ok: true, status, raw: body, note: "任务进行中，稍后再查" }, null, 2) }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("[qianfan-video-mcp] 已启动，输出目录:", OUTPUT_DIR);
