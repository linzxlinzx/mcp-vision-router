#!/usr/bin/env node

/**
 * MCP Vision Router
 *
 * A configurable MCP server for image, audio, and video recognition
 * using multiple multimodal vision model providers.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import * as fs from "node:fs";
import * as path from "node:path";

// ============================================================================
// Types
// ============================================================================

interface ProviderConfig {
  api_base: string;
  api_key?: string;
  api_key_env?: string;
  model: string;
  auth_type?: string;
}

interface ProvidersFile {
  providers: Record<string, ProviderConfig>;
  default_provider?: string;
}

interface MediaLimits {
  max_image_size_mb: number;
  max_audio_size_mb: number;
  max_video_size_mb: number;
  max_images: number;
  max_audios: number;
  max_videos: number;
}

// ============================================================================
// Configuration
// ============================================================================

let _providersCache: Record<string, ProviderConfig> | null = null;
let _defaultProvider: string | null = null;

function loadProvidersFromFile(): Record<string, ProviderConfig> {
  const configFile =
    process.env.VISION_PROVIDERS_FILE || findProvidersFile();
  if (!configFile || !fs.existsSync(configFile)) return {};

  const data: ProvidersFile = JSON.parse(
    fs.readFileSync(configFile, "utf-8")
  );
  return data.providers || {};
}

function findProvidersFile(): string | null {
  const candidates = [
    path.join(process.cwd(), "providers.json"),
    path.join(path.dirname(new URL(import.meta.url).pathname), "providers.json"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function getDefaultFromFile(): string {
  const configFile =
    process.env.VISION_PROVIDERS_FILE || findProvidersFile();
  if (!configFile || !fs.existsSync(configFile)) return "";
  const data: ProvidersFile = JSON.parse(
    fs.readFileSync(configFile, "utf-8")
  );
  return data.default_provider || "";
}

function loadProvidersFromEnv(): Record<string, ProviderConfig> {
  const apiKey = (process.env.VISION_API_KEY || "").trim();
  const apiBase = (process.env.VISION_API_BASE || "").trim();
  const model = (process.env.VISION_MODEL || "").trim();

  if (!apiKey && !apiBase && !model) return {};

  const missing: string[] = [];
  if (!apiKey) missing.push("VISION_API_KEY");
  if (!apiBase) missing.push("VISION_API_BASE");
  if (!model) missing.push("VISION_MODEL");

  if (missing.length > 0) {
    throw new Error(
      `Missing required env config: ${missing.join(", ")}. ` +
        "Set all of VISION_API_KEY, VISION_API_BASE, VISION_MODEL, " +
        "or use a providers.json config file."
    );
  }

  const authType = (process.env.VISION_AUTH_TYPE || "bearer").trim();
  const name = (process.env.VISION_PROVIDER_NAME || "default").trim() || "default";

  return {
    [name]: { api_base: apiBase, api_key: apiKey, model, auth_type: authType },
  };
}

function loadProviders(): {
  providers: Record<string, ProviderConfig>;
  default: string;
} {
  if (_providersCache !== null) {
    return { providers: _providersCache, default: _defaultProvider || "" };
  }

  const fileProviders = loadProvidersFromFile();
  const envProviders = loadProvidersFromEnv();
  const providers: Record<string, ProviderConfig> = {
    ...fileProviders,
    ...envProviders,
  };

  if (Object.keys(providers).length === 0) {
    throw new Error(
      "No vision providers configured. " +
        "Create a providers.json file or set VISION_API_KEY, " +
        "VISION_API_BASE, VISION_MODEL environment variables."
    );
  }

  // Resolve api_key from env vars for file-based providers
  for (const [name, cfg] of Object.entries(providers)) {
    if (cfg.api_key_env && !cfg.api_key) {
      cfg.api_key = (process.env[cfg.api_key_env] || "").trim();
    }
    if (!cfg.api_key) {
      throw new Error(
        `Provider '${name}': api_key not found. ` +
          `Set it directly or via api_key_env='${cfg.api_key_env}'.`
      );
    }
    cfg.auth_type = cfg.auth_type || "bearer";
    cfg.api_base = cfg.api_base || "";
  }

  // Determine default
  let defaultName: string;
  if (Object.keys(envProviders).length > 0) {
    defaultName = Object.keys(envProviders)[0];
  } else {
    const fileDefault = getDefaultFromFile();
    defaultName =
      fileDefault && providers[fileDefault]
        ? fileDefault
        : Object.keys(providers)[0];
  }

  _providersCache = providers;
  _defaultProvider = defaultName;

  return { providers, default: defaultName };
}

function getProvider(name?: string): ProviderConfig {
  const { providers, default: defaultName } = loadProviders();
  const target = name || defaultName;
  const available = Object.keys(providers);

  if (!providers[target]) {
    throw new Error(
      `Unknown provider: '${target}'. Available: ${available.join(", ")}`
    );
  }
  return providers[target];
}

function getMediaLimits(): MediaLimits {
  return {
    max_image_size_mb: parseInt(process.env.VISION_MAX_IMAGE_SIZE_MB || "20"),
    max_audio_size_mb: parseInt(process.env.VISION_MAX_AUDIO_SIZE_MB || "50"),
    max_video_size_mb: parseInt(process.env.VISION_MAX_VIDEO_SIZE_MB || "200"),
    max_images: parseInt(process.env.VISION_MAX_IMAGES || "6"),
    max_audios: parseInt(process.env.VISION_MAX_AUDIOS || "3"),
    max_videos: parseInt(process.env.VISION_MAX_VIDEOS || "1"),
  };
}

function buildChatCompletionsUrl(apiBase: string): string {
  apiBase = apiBase.replace(/\/+$/, "");
  if (apiBase.endsWith("/chat/completions")) return apiBase;
  return `${apiBase}/chat/completions`;
}

// ============================================================================
// MIME Type Detection
// ============================================================================

const MIME_MAP: Record<string, Record<string, string>> = {
  image: {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".bmp": "image/bmp",
  },
  audio: {
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".m4a": "audio/mp4",
    ".ogg": "audio/ogg",
    ".flac": "audio/flac",
    ".aac": "audio/aac",
  },
  video: {
    ".mp4": "video/mp4",
    ".mov": "video/quicktime",
    ".avi": "video/x-msvideo",
    ".mkv": "video/x-matroska",
    ".webm": "video/webm",
    ".flv": "video/x-flv",
  },
};

function guessMimeType(filePath: string, mediaType: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const mapping = MIME_MAP[mediaType];
  if (!mapping) throw new Error(`Unknown media type: ${mediaType}`);

  if (mapping[ext]) return mapping[ext];

  const supported = Object.keys(mapping).join(", ");
  throw new Error(
    `Unsupported ${mediaType} format: ${ext}. Supported: ${supported}`
  );
}

// ============================================================================
// File Processing
// ============================================================================

function localFileToDataUrl(
  filePath: string,
  mediaType: string,
  maxSizeMb: number
): string {
  if (!filePath || !filePath.trim()) {
    throw new Error(`${mediaType} path cannot be empty`);
  }

  const resolved = path.resolve(filePath.replace(/^~/, process.env.HOME || ""));

  if (!fs.existsSync(resolved)) {
    throw new Error(`File not found: ${resolved}`);
  }

  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    throw new Error(`Path is not a file: ${resolved}`);
  }

  const sizeMb = stat.size / 1024 / 1024;
  if (sizeMb > maxSizeMb) {
    throw new Error(`File too large: ${sizeMb.toFixed(1)}MB (max: ${maxSizeMb}MB)`);
  }

  const mimeType = guessMimeType(resolved, mediaType);
  const buffer = fs.readFileSync(resolved);
  const encoded = buffer.toString("base64");

  return `data:${mimeType};base64,${encoded}`;
}

function validateUrl(url: string, mediaType: string): string {
  if (!url || !url.trim()) {
    throw new Error(`${mediaType} URL cannot be empty`);
  }

  url = url.trim();
  const validPrefixes = ["http://", "https://", "data:"];
  if (!validPrefixes.some((p) => url.startsWith(p))) {
    throw new Error("URL must start with http://, https://, or data:");
  }

  return url;
}

function buildMediaUrls(params: {
  mediaType: string;
  filePath?: string;
  fileUrl?: string;
  filePaths?: string[];
  fileUrls?: string[];
  maxFiles: number;
  maxSizeMb: number;
}): string[] {
  const result: string[] = [];

  if (params.filePath) {
    result.push(
      localFileToDataUrl(params.filePath, params.mediaType, params.maxSizeMb)
    );
  }
  if (params.filePaths) {
    for (const p of params.filePaths) {
      result.push(
        localFileToDataUrl(p, params.mediaType, params.maxSizeMb)
      );
    }
  }
  if (params.fileUrl) {
    result.push(validateUrl(params.fileUrl, params.mediaType));
  }
  if (params.fileUrls) {
    for (const u of params.fileUrls) {
      result.push(validateUrl(u, params.mediaType));
    }
  }

  if (result.length === 0) {
    throw new Error(
      `At least one ${params.mediaType} required: ` +
        `provide ${params.mediaType}_path, ${params.mediaType}_url, ` +
        `${params.mediaType}_paths, or ${params.mediaType}_urls`
    );
  }

  if (result.length > params.maxFiles) {
    throw new Error(
      `Too many ${params.mediaType} files: ${result.length} (max: ${params.maxFiles})`
    );
  }

  return result;
}

// ============================================================================
// API Client
// ============================================================================

async function callVisionApi(params: {
  mediaUrls: string[];
  mediaType: string;
  prompt: string;
  systemPrompt?: string;
  temperature: number;
  maxTokens: number;
  provider?: string;
}): Promise<string> {
  if (!params.prompt || !params.prompt.trim()) {
    throw new Error("prompt cannot be empty");
  }
  if (params.temperature < 0 || params.temperature > 2) {
    throw new Error("temperature must be between 0 and 2");
  }
  if (params.maxTokens < 1 || params.maxTokens > 32000) {
    throw new Error("maxTokens must be between 1 and 32000");
  }

  const cfg = getProvider(params.provider);
  const endpoint = buildChatCompletionsUrl(cfg.api_base);

  const messages: Array<{ role: string; content: any }> = [];

  if (params.systemPrompt && params.systemPrompt.trim()) {
    messages.push({ role: "system", content: params.systemPrompt });
  }

  // Build content based on media type
  const content: any[] = [];
  for (const url of params.mediaUrls) {
    if (params.mediaType === "image") {
      content.push({ type: "image_url", image_url: { url } });
    } else if (params.mediaType === "audio") {
      content.push({ type: "audio_url", audio_url: { url } });
    } else if (params.mediaType === "video") {
      content.push({ type: "video_url", video_url: { url } });
    }
  }

  content.push({ type: "text", text: params.prompt });
  messages.push({ role: "user", content });

  const payload = {
    model: cfg.model,
    messages,
    temperature: params.temperature,
    max_tokens: params.maxTokens,
  };

  // Build auth header
  const authType = cfg.auth_type || "bearer";
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (authType === "api-key") {
    headers["api-key"] = cfg.api_key!;
  } else {
    headers["Authorization"] = `Bearer ${cfg.api_key}`;
  }

  const timeout = parseInt(process.env.VISION_TIMEOUT || "180") * 1000;

  // Retry logic
  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);

      const response = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`API error ${response.status}: ${text}`);
      }

      const data = (await response.json()) as any;
      return data.choices[0].message.content;
    } catch (err: any) {
      lastError = err;
      if (attempt < 3) {
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }

  throw lastError || new Error("API call failed after 3 attempts");
}

// ============================================================================
// MCP Server
// ============================================================================

const server = new McpServer({
  name: "mcp-vision-router",
  version: "1.0.0",
});

// --- understand_image ---

server.tool(
  "understand_image",
  "Analyze images using a configurable multimodal vision model",
  {
    prompt: z.string().describe("Analysis task (e.g., 'Describe this image')"),
    image_path: z.string().optional().describe("Path to a single local image"),
    image_url: z.string().optional().describe("URL of a single remote image"),
    image_paths: z
      .array(z.string())
      .optional()
      .describe("Paths to multiple local images"),
    image_urls: z
      .array(z.string())
      .optional()
      .describe("URLs to multiple remote images"),
    system_prompt: z.string().optional().describe("Optional system prompt"),
    temperature: z
      .number()
      .min(0)
      .max(2)
      .default(0.2)
      .describe("Randomness (0-2)"),
    max_tokens: z
      .number()
      .min(1)
      .max(32000)
      .default(12000)
      .describe("Maximum response length"),
    provider: z
      .string()
      .optional()
      .describe("Vision provider name (default: first configured provider)"),
  },
  async (params) => {
    const limits = getMediaLimits();
    const urls = buildMediaUrls({
      mediaType: "image",
      filePath: params.image_path,
      fileUrl: params.image_url,
      filePaths: params.image_paths,
      fileUrls: params.image_urls,
      maxFiles: limits.max_images,
      maxSizeMb: limits.max_image_size_mb,
    });

    const result = await callVisionApi({
      mediaUrls: urls,
      mediaType: "image",
      prompt: params.prompt,
      systemPrompt: params.system_prompt,
      temperature: params.temperature,
      maxTokens: params.max_tokens,
      provider: params.provider,
    });

    return { content: [{ type: "text", text: result }] };
  }
);

// --- understand_audio ---

server.tool(
  "understand_audio",
  "Analyze audio files using a configurable multimodal model",
  {
    prompt: z.string().describe("Analysis task (e.g., 'Transcribe this audio')"),
    audio_path: z.string().optional().describe("Path to a single local audio file"),
    audio_url: z.string().optional().describe("URL of a single remote audio file"),
    audio_paths: z
      .array(z.string())
      .optional()
      .describe("Paths to multiple local audio files"),
    audio_urls: z
      .array(z.string())
      .optional()
      .describe("URLs to multiple remote audio files"),
    system_prompt: z.string().optional().describe("Optional system prompt"),
    temperature: z.number().min(0).max(2).default(0.2).describe("Randomness (0-2)"),
    max_tokens: z
      .number()
      .min(1)
      .max(32000)
      .default(12000)
      .describe("Maximum response length"),
    provider: z
      .string()
      .optional()
      .describe("Vision provider name (default: first configured provider)"),
  },
  async (params) => {
    const limits = getMediaLimits();
    const urls = buildMediaUrls({
      mediaType: "audio",
      filePath: params.audio_path,
      fileUrl: params.audio_url,
      filePaths: params.audio_paths,
      fileUrls: params.audio_urls,
      maxFiles: limits.max_audios,
      maxSizeMb: limits.max_audio_size_mb,
    });

    const result = await callVisionApi({
      mediaUrls: urls,
      mediaType: "audio",
      prompt: params.prompt,
      systemPrompt: params.system_prompt,
      temperature: params.temperature,
      maxTokens: params.max_tokens,
      provider: params.provider,
    });

    return { content: [{ type: "text", text: result }] };
  }
);

// --- understand_video ---

server.tool(
  "understand_video",
  "Analyze video files using a configurable multimodal model",
  {
    prompt: z
      .string()
      .describe("Analysis task (e.g., 'Describe what is happening')"),
    video_path: z.string().optional().describe("Path to a local video file"),
    video_url: z.string().optional().describe("URL of a remote video file"),
    system_prompt: z.string().optional().describe("Optional system prompt"),
    temperature: z.number().min(0).max(2).default(0.2).describe("Randomness (0-2)"),
    max_tokens: z
      .number()
      .min(1)
      .max(32000)
      .default(12000)
      .describe("Maximum response length"),
    provider: z
      .string()
      .optional()
      .describe("Vision provider name (default: first configured provider)"),
  },
  async (params) => {
    const limits = getMediaLimits();
    const urls = buildMediaUrls({
      mediaType: "video",
      filePath: params.video_path,
      fileUrl: params.video_url,
      maxFiles: limits.max_videos,
      maxSizeMb: limits.max_video_size_mb,
    });

    const result = await callVisionApi({
      mediaUrls: urls,
      mediaType: "video",
      prompt: params.prompt,
      systemPrompt: params.system_prompt,
      temperature: params.temperature,
      maxTokens: params.max_tokens,
      provider: params.provider,
    });

    return { content: [{ type: "text", text: result }] };
  }
);

// --- list_providers ---

server.tool(
  "list_providers",
  "List all configured vision providers and their capabilities",
  {},
  async () => {
    const { providers, default: defaultName } = loadProviders();
    const lines: string[] = ["Available vision providers:\n"];

    for (const [name, cfg] of Object.entries(providers)) {
      const isDefault = name === defaultName ? " (default)" : "";
      lines.push(`  - ${name}${isDefault}`);
      lines.push(`    Model: ${cfg.model}`);
      lines.push(`    API: ${cfg.api_base}`);
      lines.push(`    Auth: ${cfg.auth_type || "bearer"}`);
      lines.push("");
    }

    return { content: [{ type: "text", text: lines.join("\n") }] };
  }
);

// --- vision://config resource ---

server.resource("config", "vision://config", async () => {
  try {
    const { providers, default: defaultName } = loadProviders();
    const limits = getMediaLimits();
    const lines: string[] = ["Vision MCP Configuration\n"];
    lines.push(`Default provider: ${defaultName}\n`);

    for (const [name, cfg] of Object.entries(providers)) {
      const key = cfg.api_key || "";
      let masked = "not set";
      if (key.length >= 10) masked = `${key.slice(0, 6)}...${key.slice(-4)}`;
      else if (key.length > 0) masked = "***";

      const isDefault = name === defaultName ? " (default)" : "";
      lines.push(`[${name}]${isDefault}`);
      lines.push(`  API Base: ${cfg.api_base}`);
      lines.push(`  Model: ${cfg.model}`);
      lines.push(`  API Key: ${masked}`);
      lines.push(`  Auth: ${cfg.auth_type || "bearer"}`);
      lines.push("");
    }

    lines.push("Media Limits:");
    lines.push(
      `  Image: max ${limits.max_images} files, ${limits.max_image_size_mb}MB each`
    );
    lines.push(
      `  Audio: max ${limits.max_audios} files, ${limits.max_audio_size_mb}MB each`
    );
    lines.push(
      `  Video: max ${limits.max_videos} files, ${limits.max_video_size_mb}MB each`
    );

    return {
      contents: [{ uri: "vision://config", text: lines.join("\n") }],
    };
  } catch (err: any) {
    return {
      contents: [{ uri: "vision://config", text: `Configuration error: ${err.message}` }],
    };
  }
});

// ============================================================================
// Entry Point
// ============================================================================

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
