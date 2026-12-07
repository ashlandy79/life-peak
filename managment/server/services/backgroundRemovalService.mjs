import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { detectImageFormat } from './geminiImageService.mjs';

const execFileAsync = promisify(execFile);

/**
 * 从成片中提取带细腻绒毛 Alpha 通道的透明主体层 (subject.png)
 * - 优先使用 @imgly/background-removal-node
 * - 若因离线模型下载受阻失败，自动平滑降级桥接本地 Python rembg (若环境存在)
 */
export async function extractTransparentSubject(inputImagePath, outputSubjectPath) {
  if (!fs.existsSync(inputImagePath)) {
    throw new Error(`找不到输入图片: ${inputImagePath}`);
  }

  const outDir = path.dirname(outputSubjectPath);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  // 1. 优先尝试 Node 原生 @imgly/background-removal-node
  try {
    const { removeBackground } = await import('@imgly/background-removal-node');
    const fileBuf = fs.readFileSync(inputImagePath);
    const { mimeType: mime } = detectImageFormat(fileBuf, inputImagePath);
    const blob = new Blob([fileBuf], { type: mime });
    const resultBlob = await removeBackground(blob, {
      output: { format: 'image/png', quality: 1 },
    });
    const outBuf = Buffer.from(await resultBlob.arrayBuffer());
    fs.writeFileSync(outputSubjectPath, outBuf);
    return { engine: '@imgly/background-removal-node', outputPath: outputSubjectPath };
  } catch (nodeErr) {
    // 2. 自动桥接本地 Python rembg（若系统安装）
    const pythonCandidates = [
      process.env.LIFEPACK_PYTHON_PATH,
      'C:\\Users\\1\\AppData\\Local\\Programs\\Python\\Python311\\python.exe',
      'python',
    ].filter(Boolean);

    for (const pyBin of pythonCandidates) {
      if (pyBin.includes('\\') && !fs.existsSync(pyBin)) continue;
      try {
        const inlineScript = [
          'import sys, io',
          'from PIL import Image',
          'import numpy as np',
          'from rembg import remove',
          'src, dst = sys.argv[1], sys.argv[2]',
          'orig = Image.open(src).convert("RGBA")',
          'seg = remove(orig)',
          'alpha = np.asarray(seg)[:, :, 3]',
          'arr = np.asarray(orig).copy()',
          'arr[:, :, 3] = alpha',
          'arr[alpha == 0, :3] = 0',
          'Image.fromarray(arr).save(dst, format="PNG")',
        ].join('; ');
        await execFileAsync(pyBin, ['-c', inlineScript, inputImagePath, outputSubjectPath], {
          timeout: 120000,
        });
        if (fs.existsSync(outputSubjectPath)) {
          return { engine: `python-rembg (${pyBin})`, outputPath: outputSubjectPath };
        }
      } catch {
        // try next candidate
      }
    }

    throw new Error(
      `透明主体抠图失败: @imgly/background-removal-node 报错 (${nodeErr?.message || nodeErr})，且未检测到可用的本地 Python rembg 环境`
    );
  }
}
