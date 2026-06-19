# MCP Vision Router Skill

当用户提到"视觉识别"、"图片分析"、"音频转录"、"视频分析"、"vision"、"mcp-vision-router"等相关需求时，使用此技能帮助用户安装和使用 mcp-vision-router MCP 服务。

## 简介

mcp-vision-router 是一个可配置的 MCP 服务器，支持图片、音频、视频的多模态识别，支持多个视觉模型 provider 切换。

## 安装

### 方式一：npx 直接使用（推荐）

无需安装，直接注册到 Claude Code：

```bash
claude mcp add vision --scope user \
  --env VISION_API_KEY="用户的 API Key" \
  --env VISION_API_BASE="用户的 API 地址" \
  --env VISION_MODEL="模型名称" \
  -- npx github:linzxlinzx/mcp-vision-router
```

### 方式二：克隆并构建

```bash
git clone https://github.com/linzxlinzx/mcp-vision-router.git
cd mcp-vision-router
npm install
npm run build
```

然后注册：

```bash
claude mcp add vision --scope user \
  --env VISION_API_KEY="用户的 API Key" \
  --env VISION_API_BASE="用户的 API 地址" \
  --env VISION_MODEL="模型名称" \
  -- node /path/to/mcp-vision-router/dist/index.js
```

## 配置

### 单 Provider（环境变量）

通过以下环境变量配置：

| 变量 | 必需 | 默认值 | 说明 |
|------|------|--------|------|
| `VISION_API_KEY` | 是 | - | API 密钥 |
| `VISION_API_BASE` | 是 | - | API 请求地址 |
| `VISION_MODEL` | 是 | - | 模型名称 |
| `VISION_AUTH_TYPE` | 否 | `bearer` | 鉴权方式：`bearer` 或 `api-key` |
| `VISION_PROVIDER_NAME` | 否 | `default` | Provider 显示名称 |
| `VISION_TIMEOUT` | 否 | `180` | HTTP 超时秒数 |

### 多 Provider（配置文件）

1. 复制示例配置：`cp providers.example.json providers.json`
2. 编辑 `providers.json`：

```json
{
  "providers": {
    "mimo": {
      "api_base": "https://api.xiaomimimo.com/v1",
      "api_key_env": "MIMO_API_KEY",
      "model": "mimo-v2-omni",
      "auth_type": "api-key"
    },
    "qwen": {
      "api_base": "https://dashscope.aliyuncs.com/compatible-mode/v1",
      "api_key_env": "QWEN_API_KEY",
      "model": "qwen-vl-max",
      "auth_type": "bearer"
    }
  },
  "default_provider": "mimo"
}
```

3. 注册到 Claude Code：

```bash
claude mcp add vision --scope user \
  --env MIMO_API_KEY="MIMO Key" \
  --env QWEN_API_KEY="Qwen Key" \
  --env VISION_PROVIDERS_FILE="/path/to/providers.json" \
  -- npx github:linzxlinzx/mcp-vision-router
```

## 可用工具

注册成功后，Claude Code 会获得以下工具：

| 工具 | 说明 | 支持格式 |
|------|------|----------|
| `understand_image` | 分析图片 | JPEG、PNG、WebP、GIF、BMP |
| `understand_audio` | 分析音频 | MP3、WAV、M4A、OGG、FLAC、AAC |
| `understand_video` | 分析视频 | MP4、MOV、AVI、MKV、WebM、FLV |
| `list_providers` | 列出所有已配置的 provider | - |

### 工具参数

所有工具支持以下通用参数：

- `prompt`（必需）：分析任务描述
- `system_prompt`（可选）：系统提示词
- `temperature`（可选）：随机性 0-2，默认 0.2
- `max_tokens`（可选）：最大响应长度，默认 12000
- `provider`（可选）：指定使用哪个 provider

### 媒体输入方式

每个工具支持多种输入方式：

- 单个本地文件：`image_path` / `audio_path` / `video_path`
- 单个远程 URL：`image_url` / `audio_url` / `video_url`
- 多个本地文件：`image_paths` / `audio_paths`
- 多个远程 URL：`image_urls` / `audio_urls`

### 使用示例

```
分析这张图片：/path/to/photo.jpg
转录这段音频：/path/to/recording.mp3
描述这个视频：/path/to/video.mp4
用 qwen 分析这张图片：/path/to/photo.jpg
```

## 常见 Provider 配置参考

| Provider | API Base | 模型 | Auth Type |
|----------|----------|------|-----------|
| 小米 MiMo | `https://api.xiaomimimo.com/v1` | `mimo-v2-omni` | `api-key` |
| 通义千问 | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-vl-max` | `bearer` |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o` | `bearer` |

## 故障排查

- **No vision providers configured**：未配置 provider，检查环境变量或 providers.json
- **api_key not found**：检查 `api_key_env` 对应的环境变量是否设置
- **File not found**：检查文件路径是否正确，支持 `~` 展开
- **Unsupported format**：检查文件扩展名是否在支持列表中
