import fs from 'node:fs';

export type AllowedMimeType = 'image/png' | 'image/jpeg' | 'image/webp';

export type ImageInspectionResult =
  | {
      ok: true;
      width: number;
      height: number;
      hasAlpha: boolean;
      mimeType: AllowedMimeType;
      fileSize: number;
    }
  | {
      ok: false;
      reason: string;
    };

// 最大尺寸和像素限制（防恶意超大图或畸形数据引发内存暴涨）
const MAX_DIMENSION = 8192;
const MAX_TOTAL_PIXELS = 40_000_000; // 4000 万像素

/**
 * 严格检测并解析图片 Buffer 的真实签名、尺寸与 Alpha 通道
 */
export function inspectImageBuffer(buffer: Buffer, fileSize?: number): ImageInspectionResult {
  const size = fileSize ?? buffer.length;

  if (buffer.length === 0) {
    return { ok: false, reason: '文件为空或数据流长度为 0' };
  }

  // 1. 检查 PNG 签名: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 24 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);

    if (width === 0 || height === 0) {
      return { ok: false, reason: 'PNG 图像尺寸无效 (0x0)' };
    }
    if (width > MAX_DIMENSION || height > MAX_DIMENSION || width * height > MAX_TOTAL_PIXELS) {
      return { ok: false, reason: `PNG 图像尺寸超限 (${width}x${height}，单边上限 ${MAX_DIMENSION}px)` };
    }

    const colorType = buffer.length > 25 ? buffer[25] : 6;
    let hasAlpha = colorType === 4 || colorType === 6; // 4: Gray+Alpha, 6: RGBA

    if (!hasAlpha && colorType === 3) {
      // 索引色模式：扫描是否存在 tRNS 透明块
      let offset = 8;
      while (offset + 8 < buffer.length) {
        const chunkLen = buffer.readUInt32BE(offset);
        const chunkType = buffer.toString('ascii', offset + 4, offset + 8);
        if (chunkType === 'tRNS') {
          hasAlpha = true;
          break;
        }
        if (chunkType === 'IEND') break;
        offset += 12 + chunkLen;
      }
    }

    return {
      ok: true,
      width,
      height,
      hasAlpha,
      mimeType: 'image/png',
      fileSize: size,
    };
  }

  // 2. 检查 JPEG 签名: FF D8 FF
  if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    let offset = 2;
    let width = 0;
    let height = 0;

    while (offset + 4 < buffer.length) {
      if (buffer[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = buffer[offset + 1];
      // SOF0 (0xC0) ~ SOF3 (0xC3), SOF5 ~ SOF7, SOF9 ~ SOF11, SOF13 ~ SOF15
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        height = buffer.readUInt16BE(offset + 5);
        width = buffer.readUInt16BE(offset + 7);
        break;
      }
      const len = buffer.readUInt16BE(offset + 2);
      offset += 2 + len;
    }

    if (width === 0 || height === 0) {
      return { ok: false, reason: '无法从 JPEG 文件头部解析出有效尺寸' };
    }
    if (width > MAX_DIMENSION || height > MAX_DIMENSION || width * height > MAX_TOTAL_PIXELS) {
      return { ok: false, reason: `JPEG 图像尺寸超限 (${width}x${height}，单边上限 ${MAX_DIMENSION}px)` };
    }

    return {
      ok: true,
      width,
      height,
      hasAlpha: false,
      mimeType: 'image/jpeg',
      fileSize: size,
    };
  }

  // 3. 检查 WebP 签名: RIFF....WEBP
  if (
    buffer.length >= 30 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    const format = buffer.toString('ascii', 12, 16);
    let width = 0;
    let height = 0;
    let hasAlpha = false;

    if (format === 'VP8 ') {
      // Simple lossy WebP
      const keyframe = buffer[23] === 0x9d && buffer[24] === 0x01 && buffer[25] === 0x2a;
      if (keyframe) {
        width = buffer.readUInt16LE(26) & 0x3fff;
        height = buffer.readUInt16LE(28) & 0x3fff;
      }
    } else if (format === 'VP8L') {
      // Lossless WebP
      if (buffer[20] === 0x2f) {
        const b0 = buffer[21];
        const b1 = buffer[22];
        const b2 = buffer[23];
        const b3 = buffer[24];
        width = 1 + (((b1 & 0x3f) << 8) | b0);
        height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
        hasAlpha = true;
      }
    } else if (format === 'VP8X') {
      // Extended WebP
      const flags = buffer[20];
      hasAlpha = (flags & 0x10) !== 0;
      width = 1 + (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16));
      height = 1 + (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16));
    }

    if (width > 0 && height > 0) {
      if (width > MAX_DIMENSION || height > MAX_DIMENSION || width * height > MAX_TOTAL_PIXELS) {
        return { ok: false, reason: `WebP 图像尺寸超限 (${width}x${height}，单边上限 ${MAX_DIMENSION}px)` };
      }
      return {
        ok: true,
        width,
        height,
        hasAlpha,
        mimeType: 'image/webp',
        fileSize: size,
      };
    }
  }

  return {
    ok: false,
    reason: '不支持的文件格式或文件损坏，仅支持真实有效的 PNG、JPEG 和 WebP 图片',
  };
}

/**
 * 严格检测并解析图片真实签名、尺寸与 Alpha 通道
 * 绝不使用默认假数据兜底，任何损坏、不支持或伪造格式均返回失败
 */
export function inspectImageFile(filePath: string): ImageInspectionResult {
  try {
    if (!fs.existsSync(filePath)) {
      return { ok: false, reason: '文件不存在或无法读取' };
    }

    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size === 0) {
      return { ok: false, reason: '文件为空或不是常规文件' };
    }

    const buffer = fs.readFileSync(filePath);
    return inspectImageBuffer(buffer, stat.size);
  } catch (err: any) {
    return { ok: false, reason: `图片解析失败: ${err?.message || '未知错误'}` };
  }
}
