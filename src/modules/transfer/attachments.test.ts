import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';
import '../../services/feishuApiService.js';
import type { AuthService } from '../../services/feishuAuthService.js';
import { FeishuTransferService } from './FeishuTransferService.js';
import { transferTools } from './tools.js';

async function withRoot(run: (root: string) => Promise<void>) {
  const previous = process.env.FEISHU_FILE_ROOT;
  const root = await mkdtemp(path.join(os.tmpdir(), 'feishu-attachments-'));
  process.env.FEISHU_FILE_ROOT = root;
  try {
    await run(root);
  } finally {
    if (previous === undefined) delete process.env.FEISHU_FILE_ROOT;
    else process.env.FEISHU_FILE_ROOT = previous;
    await rm(root, { recursive: true, force: true });
  }
}

test('downloads binary attachments and preserves Base permissions and API errors', async () => {
  const extra = JSON.stringify({
    bitablePerm: { tableId: 'tblExample', rev: 32 },
  });
  const payload = Buffer.from([0x50, 0x4b, 3, 4, 255, 0]);
  const calls: URL[] = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url!, 'http://localhost');
    calls.push(url);
    if (url.pathname.includes('denied')) {
      res.writeHead(url.pathname.includes('denied200') ? 200 : 403, {
        'content-type': 'application/json',
      });
      res.end(JSON.stringify({ code: 1061004, msg: 'permission denied' }));
      return;
    }
    res.writeHead(200, { 'content-type': 'application/octet-stream' });
    res.end(payload);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { port: number };
  const service = new FeishuTransferService({} as AuthService);
  Object.assign(service, {
    getBaseUrl: () => `http://127.0.0.1:${port}`,
    getAccessToken: async () => 'test',
  });
  try {
    await withRoot(async (root) => {
      const batch = await service.downloadAttachments([
        { fileToken: 'doc_token', fileName: '文档.docx' },
        { fileToken: 'denied', fileName: 'denied.pdf' },
        { fileToken: 'denied200', fileName: 'error.pdf' },
        {
          fileToken:
            'https://open.feishu.cn/open-apis/drive/v1/medias/base-token/download?extra=' +
            encodeURIComponent(extra),
          fileName: 'slides.pptx',
        },
      ]);
      assert.equal(batch.downloaded, 2);
      assert.equal(batch.failed, 2);
      assert.equal(calls[0].pathname, '/drive/v1/medias/doc_token/download');
      assert.equal(calls[3].searchParams.get('extra'), extra);
      const [doc, denied, denied200] = batch.results;
      assert.ok('bytes' in doc && 'error' in denied && 'error' in denied200);
      assert.equal(doc.bytes, payload.length);
      assert.match(denied.error, /1061004/);
      assert.match(denied200.error, /permission denied/);
      assert.deepEqual(await readFile(path.join(root, '文档.docx')), payload);
      assert.deepEqual((await readdir(root)).sort(), [
        'slides.pptx',
        '文档.docx',
      ]);
    });
  } finally {
    server.close();
  }
});

test('rejects unsafe paths and URLs, preserves existing files and removes partial downloads', async () => {
  const service = new FeishuTransferService({} as AuthService);
  let calls = 0;
  Object.assign(service, {
    request: async () => {
      calls++;
      return Readable.from(
        (async function* () {
          yield Buffer.from('sample');
          if (calls === 2) throw new Error('connection dropped');
        })(),
      );
    },
  });
  await withRoot(async (root) => {
    const original = path.join(root, 'keep.pdf');
    await writeFile(original, 'old');
    await assert.rejects(
      service.downloadAttachments([
        { fileToken: 'file', fileName: '../outside' },
        { fileToken: 'file', fileName: '..\\outside' },
        {
          fileToken:
            'https://example.org/open-apis/drive/v1/medias/file/download',
          fileName: 'external',
        },
        { fileToken: 'file', fileName: 'keep.pdf' },
        { fileToken: 'file', fileName: 'partial' },
      ]),
      /already exists.*connection dropped/,
    );
    assert.equal(calls, 2);
    assert.equal(await readFile(original, 'utf8'), 'old');
    assert.deepEqual(await readdir(root), ['keep.pdf']);
  });
});

test('automatic names do not overwrite and keep record provenance', async () => {
  const service = new FeishuTransferService({} as AuthService);
  Object.assign(service, { request: async () => Readable.from(['ok']) });
  await withRoot(async (root) => {
    const result = await service.downloadAttachments(
      ['A', 'B'].map((recordId) => ({
        fileToken: 'token',
        fileName: 'sample.docx',
        recordId,
      })),
      true,
    );
    assert.equal(result.downloaded, 2);
    assert.equal(result.results[1].recordId, 'B');
    assert.equal(result.results[1].fileName, 'sample (1).docx');
    assert.equal((await readdir(root)).length, 2);
  });
});

test('download tool requires a bounded nonempty batch and declares local writes', () => {
  const tool = transferTools.find(
    (t) => t.name === 'download_feishu_attachments',
  )!;
  assert.equal(tool.readOnly, false);
  const file = { fileToken: 'file', fileName: 'file.docx' };
  assert.ok(tool.schema.safeParse({ files: [file] }).success);
  assert.ok(!tool.schema.safeParse({ files: [] }).success);
  assert.ok(!tool.schema.safeParse({ files: Array(31).fill(file) }).success);
});
