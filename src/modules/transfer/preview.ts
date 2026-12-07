import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function preview(
  data: Buffer,
  mode: 'text' | 'image',
  offset: number,
  limit: number,
): Promise<Buffer> {
  if (data.length > 20 * 1024 * 1024)
    throw new Error('Preview limit: 20 MiB. Download the attachment instead.');
  const script = fileURLToPath(
    new URL('../../../scripts/preview.py', import.meta.url),
  );
  return new Promise((resolve, reject) => {
    const child = execFile(
      process.platform === 'win32' ? 'python' : 'python3',
      ['-I', script, mode, String(offset), String(limit)],
      {
        encoding: 'buffer',
        timeout: 12000,
        maxBuffer: 4 * 1024 * 1024,
        windowsHide: true,
        env: {
          PATH: process.env.PATH,
          SystemRoot: process.env.SystemRoot,
          LANG: 'C.UTF-8',
        },
      },
      (err, stdout, stderr) => {
        if (!err) return resolve(stdout);
        const reason = stderr.toString().includes('ModuleNotFoundError')
          ? 'Missing Python package (Pillow for thumbnails or pypdf for PDF).'
          : 'Unsupported, damaged or over-limit attachment. Check Python 3 and use download_feishu_attachments.';
        reject(new Error(reason));
      },
    );
    child.stdin!.on('error', (err) => {
      if ((err as NodeJS.ErrnoException).code !== 'EPIPE') reject(err);
    });
    child.stdin!.end(data);
  });
}
