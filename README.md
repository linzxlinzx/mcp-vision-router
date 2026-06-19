# MCP Vision Router

[English](#english) | [中文](#中文)

---

<a name="english"></a>
## English

A configurable MCP server for image, audio, and video recognition using multimodal vision models. Supports multiple providers with easy switching.

### Features

- **Multi-Provider Support**: Configure multiple vision model providers, switch via parameter
- **Image Recognition**: Describe, analyze, and extract information from images
- **Audio Recognition**: Speech-to-text, music genre detection, audio content analysis
- **Video Recognition**: Video content description, scene analysis, action recognition
- **Batch Processing**: Support for multiple files in a single request
- **Flexible Auth**: Supports both `Bearer` and `api-key` authentication styles
- **Robust Error Handling**: Input validation and retry with exponential backoff

### Installation

#### Option A: npx (Recommended)

No installation needed, directly register with Claude Code:

```bash
claude mcp add vision --scope user \
  --env VISION_API_KEY="your-api-key" \
  --env VISION_API_BASE="https://api.xiaomimimo.com/v1" \
  --env VISION_MODEL="mimo-v2-omni" \
  --env VISION_AUTH_TYPE="api-key" \
  -- npx github:linzxlinzx/mcp-vision-router
```

#### Option B: Clone and Build

```bash
git clone https://github.com/linzxlinzx/mcp-vision-router.git
cd mcp-vision-router
npm install
npm run build
```

### Configuration

#### Option 1: Environment Variables (Single Provider)

```bash
claude mcp add vision --scope user \
  --env VISION_API_KEY="your-api-key" \
  --env VISION_API_BASE="https://api.xiaomimimo.com/v1" \
  --env VISION_MODEL="mimo-v2-omni" \
  --env VISION_AUTH_TYPE="api-key" \
  -- npx github:linzxlinzx/mcp-vision-router
```

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `VISION_API_KEY` | Yes | - | API key |
| `VISION_API_BASE` | Yes | - | API endpoint URL |
| `VISION_MODEL` | Yes | - | Model name |
| `VISION_AUTH_TYPE` | No | `bearer` | Auth type: `bearer` or `api-key` |
| `VISION_PROVIDER_NAME` | No | `default` | Provider display name |
| `VISION_TIMEOUT` | No | `180` | HTTP timeout in seconds |

#### Option 2: Config File (Multiple Providers)

1. Copy the example config:

```bash
cp providers.example.json providers.json
```

2. Edit `providers.json`:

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

3. Register with Claude Code:

```bash
claude mcp add vision --scope user \
  --env MIMO_API_KEY="your-mimo-key" \
  --env QWEN_API_KEY="your-qwen-key" \
  --env VISION_PROVIDERS_FILE="/path/to/providers.json" \
  -- npx github:linzxlinzx/mcp-vision-router
```

### Usage

```
Analyze this image: /path/to/photo.jpg
Transcribe this audio: /path/to/recording.mp3
Describe this video: /path/to/video.mp4
```

To use a specific provider:

```
Use qwen to analyze this image: /path/to/photo.jpg
```

### Available Tools

| Tool | Description |
|------|-------------|
| `understand_image` | Analyze images (JPEG, PNG, WebP, GIF, BMP) |
| `understand_audio` | Analyze audio (MP3, WAV, M4A, OGG, FLAC, AAC) |
| `understand_video` | Analyze video (MP4, MOV, AVI, MKV, WebM, FLV) |
| `list_providers` | List all configured vision providers |

All tools accept an optional `provider` parameter to select which vision provider to use.

### Claude Code Skill

This project includes a built-in Claude Code skill (`.claude/skills/mcp-vision-router.md`). When users mention keywords like "image analysis", "vision recognition", "audio transcription" etc. in any Claude Code session, the AI will automatically guide them through installation and usage.

To use the skill in another project, simply copy the skill file:

```bash
mkdir -p /your/project/.claude/skills
cp .claude/skills/mcp-vision-router.md /your/project/.claude/skills/
```

### License

MIT License - see [LICENSE](LICENSE) for details.

---

<a name="中文"></a>
## 中文

可配置的 MCP 服务器，使用多模态视觉模型进行图片、音频和视频识别。支持多 provider 切换。

### 功能特性

- **多 Provider 支持**：配置多个视觉模型，通过参数切换
- **图片识别**：描述、分析图片，提取信息
- **音频识别**：语音转文字、音乐风格检测、音频内容分析
- **视频识别**：视频内容描述、场景分析、动作识别
- **批量处理**：单次请求支持多个文件
- **灵活鉴权**：支持 `Bearer` 和 `api-key` 两种认证方式
- **健壮的错误处理**：输入验证和指数退避重试

### 安装

#### 方式一：npx 直接使用（推荐）

无需安装，直接注册到 Claude Code：

```bash
claude mcp add vision --scope user \
  --env VISION_API_KEY="你的 API Key" \
  --env VISION_API_BASE="https://api.xiaomimimo.com/v1" \
  --env VISION_MODEL="mimo-v2-omni" \
  --env VISION_AUTH_TYPE="api-key" \
  -- npx github:linzxlinzx/mcp-vision-router
```

#### 方式二：克隆并构建

```bash
git clone https://github.com/linzxlinzx/mcp-vision-router.git
cd mcp-vision-router
npm install
npm run build
```

### 配置

#### 方式一：环境变量（单 Provider）

```bash
claude mcp add vision --scope user \
  --env VISION_API_KEY="你的 API Key" \
  --env VISION_API_BASE="https://api.xiaomimimo.com/v1" \
  --env VISION_MODEL="mimo-v2-omni" \
  --env VISION_AUTH_TYPE="api-key" \
  -- npx github:linzxlinzx/mcp-vision-router
```

| 变量 | 必需 | 默认值 | 说明 |
|------|------|--------|------|
| `VISION_API_KEY` | 是 | - | API 密钥 |
| `VISION_API_BASE` | 是 | - | API 请求地址 |
| `VISION_MODEL` | 是 | - | 模型名称 |
| `VISION_AUTH_TYPE` | 否 | `bearer` | 鉴权方式：`bearer` 或 `api-key` |
| `VISION_PROVIDER_NAME` | 否 | `default` | Provider 显示名称 |
| `VISION_TIMEOUT` | 否 | `180` | HTTP 超时秒数 |

#### 方式二：配置文件（多 Provider）

1. 复制示例配置：

```bash
cp providers.example.json providers.json
```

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
  --env MIMO_API_KEY="你的 MIMO Key" \
  --env QWEN_API_KEY="你的 Qwen Key" \
  --env VISION_PROVIDERS_FILE="/path/to/providers.json" \
  -- npx github:linzxlinzx/mcp-vision-router
```

### 使用

```
分析这张图片：/path/to/photo.jpg
转录这段音频：/path/to/recording.mp3
描述这个视频：/path/to/video.mp4
```

指定 provider：

```
用 qwen 分析这张图片：/path/to/photo.jpg
```

### 可用工具

| 工具 | 说明 |
|------|------|
| `understand_image` | 分析图片（JPEG、PNG、WebP、GIF、BMP） |
| `understand_audio` | 分析音频（MP3、WAV、M4A、OGG、FLAC、AAC） |
| `understand_video` | 分析视频（MP4、MOV、AVI、MKV、WebM、FLV） |
| `list_providers` | 列出所有已配置的 provider |

所有工具都支持可选的 `provider` 参数来选择使用哪个视觉 provider。

### Claude Code 技能

本项目内置了 Claude Code 技能文件（`.claude/skills/mcp-vision-router.md`）。用户在任何 Claude Code 会话中提到"图片分析"、"视觉识别"、"音频转录"等关键词时，AI 会自动引导安装和使用。

如需在其他项目中使用该技能，只需复制技能文件：

```bash
mkdir -p /your/project/.claude/skills
cp .claude/skills/mcp-vision-router.md /your/project/.claude/skills/
```

### 许可证

MIT 许可证 - 详见 [LICENSE](LICENSE)。
