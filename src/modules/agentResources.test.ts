import assert from 'node:assert/strict';
import test from 'node:test';
import { Readable } from 'node:stream';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import '../services/feishuApiService.js';
import type { FeishuApiService } from '../services/feishuApiService.js';
import type { AuthService } from '../services/feishuAuthService.js';
import { bitableTools } from './bitable/tools.js';
import { sheetsTools } from './sheets/tools.js';
import { transferTools } from './transfer/tools.js';
import { FeishuBitableService } from './bitable/FeishuBitableService.js';
import { FeishuTransferService } from './transfer/FeishuTransferService.js';
import { collectPages, compact, summarize } from './bitable/records.js';
import { registerTableTools } from './tableTools.js';
import {
  getDocumentBlocks,
  getDocumentInfo,
} from './document/toolApi/documentToolApi.js';
import { sheetRange } from '../utils/tableReference.js';
import { UserContextManager } from '../utils/auth/index.js';

const base = 'https://example.feishu.cn/wiki/node?table=tblDemo&view=vewDemo';
const records = Array.from({ length: 26 }, (_, i) => ({
  record_id: 'rec' + i,
  fields:
    i < 24
      ? {
          Name: [{ type: 'text', text: 'Sample ' + i }],
          Count: 0,
          Enabled: false,
          Files: Array.from({ length: i < 2 ? 2 : 1 }, () => ({
            file_token: 'file',
            name: 'item.docx',
            url: 'https://example.invalid/large',
          })),
        }
      : {},
}));
const auth = {} as AuthService;

test('counts are per returned row and attachment, preserving zero and false', () => {
  const info = summarize(records, [
    'Name',
    'Enabled',
    'Count',
    'Files',
    'Empty',
    'Files',
  ]);
  assert.deepEqual(info.fieldStats.Name, { filled: 24, empty: 2 });
  assert.equal(info.fieldStats.Enabled.filled, 24);
  assert.equal(info.fieldStats.Count.filled, 24);
  assert.equal(info.fieldStats.Empty.empty, 26);
  assert.equal(info.attachments.total, 26);
  assert.equal(compact(records[0]).fields.Name, 'Sample 0');
  assert.ok(
    JSON.stringify(records.map(compact)).length <
      JSON.stringify(records).length,
  );
});

test('MCP accepts a link alone, keeps views separate and rejects inconsistent IDs before writing', async () => {
  const svc = new FeishuBitableService(auth);
  let reads = 0;
  Object.assign(svc, {
    get: async () => ({ node: { obj_type: 'bitable', obj_token: 'real' } }),
    post: async (path: string, body: { view_id: string }) => {
      assert.match(path, /apps\/real\/tables\/tblDemo\/records/);
      assert.equal(body.view_id, 'vewDemo');
      const page = path.includes('page_token=second');
      reads++;
      return {
        total: 26,
        items: page ? records.slice(15) : records.slice(0, 15),
        has_more: !page,
        page_token: page ? undefined : 'second',
      };
    },
  });
  const api = {
    searchBitableRecords: svc.searchRecords.bind(svc),
    readSheetCells: async (_: string, r: string) => ({ range: r }),
    listBitableFields: async () => {
      throw { apiError: { code: 91402 }, err: 'NOTEXIST' };
    },
  } as unknown as FeishuApiService;
  const server = new McpServer({ name: 'test', version: '1' });
  registerTableTools(server, api, [...bitableTools, ...sheetsTools]);
  const client = new Client({ name: 'test', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(b);
  await client.connect(a);
  const invoke = async (name: string, args: object, fail = false) => {
    const result = await client.callTool({ name, arguments: { ...args } });
    assert.equal(!!result.isError, fail, JSON.stringify(result.content));
    return JSON.parse((result.content as { text: string }[])[0].text);
  };
  try {
    const full = await invoke('search_feishu_bitable_records', {
      base,
      mode: 'summary',
      maxPages: 2,
    });
    assert.equal(full.complete, true);
    assert.equal(full.source.baseToken, 'real');
    assert.equal(full.returnedRecords, 26);
    assert.equal(full.attachments.total, 26);
    const first = await invoke('search_feishu_bitable_records', {
      base,
      mode: 'compact',
    });
    assert.equal(first.complete, false);
    assert.equal(first.page_token, 'second');
    assert.equal(first.items.length, 15);
    await invoke(
      'search_feishu_bitable_records',
      { base, viewId: 'vewOther' },
      true,
    );
    await invoke(
      'delete_feishu_bitable_records',
      { base, tableId: 'other', recordIds: ['r'] },
      true,
    );
    await invoke('search_feishu_bitable_records', { base: 'noTable' }, true);
    assert.equal(reads, 3);
    const err = await invoke('list_feishu_bitable_fields', { base }, true);
    assert.equal(err.code, 91402);
    assert.equal(err.retryable, false);
    const sheet = await invoke('read_feishu_sheet_cells', {
      spreadsheet: 'https://example.feishu.cn/sheets/doc?sheet=abc',
      range: 'A1:C2',
    });
    assert.equal(sheet.range, 'abc!A1:C2');
  } finally {
    await client.close();
    await server.close();
  }
});

test('cursor cycles fail, duplicates or a resumed page cannot claim completeness', async () => {
  let i = 0;
  await assert.rejects(
    collectPages(
      async () => ({
        items: [],
        has_more: true,
        page_token: ['a', 'b', 'a'][i++],
      }),
      undefined,
      5,
    ),
    /repeated/,
  );
  await assert.rejects(
    collectPages(async () => ({ has_more: true })),
    /missing/,
  );
  const part = await collectPages(
    async () => ({ items: [records[1], records[1]], has_more: false }),
    'cursor',
  );
  assert.equal(part.returnedRecords, 1);
  assert.equal(part.complete, false);
  assert.equal(part.changed, true);
});

test('sheets reject crossed targets, invalid shapes and ambiguous links', () => {
  assert.throws(() =>
    sheetRange('https://example.feishu.cn/sheets/doc?sheet=a', 'b!A1'),
  );
  assert.throws(() => sheetRange('doc', 'A1'));
  const write = sheetsTools.find((t) => t.name === 'write_feishu_sheet_cells')!;
  assert.throws(() =>
    write.execute(
      {
        spreadsheet: 'https://example.feishu.cn/sheets/doc?sheet=a&sheet=b',
        valueRanges: [{ range: 'A1', values: [[1]] }],
      },
      {} as FeishuApiService,
    ),
  );
  assert.throws(() =>
    write.execute(
      {
        spreadsheet: 'doc',
        valueRanges: [{ range: 'a!A1', values: [[1], [1, 2]] }],
      },
      {} as FeishuApiService,
    ),
  );
});

test('field validation rejects unknown, computed and mistyped fields before writes', async () => {
  const api = new FeishuBitableService(auth);
  Object.assign(api, {
    listFields: async () => ({
      items: [
        { field_name: 'Date', type: 5 },
        { field_name: 'Computed', type: 20 },
        { field_name: 'Photo', type: 17 },
      ],
      has_more: false,
    }),
  });
  for (const row of [
    { Date: '2026-01-01' },
    { Computed: 0 },
    { Typo: 1 },
    { Photo: ['x'] },
  ])
    await assert.rejects(api.checkFields('base', 'tbl', [row]));
  await api.checkFields('base', 'tbl', [
    { Date: 1767225600000, Photo: [{ file_token: 'x' }] },
  ]);
});

test('field cache is scoped to user and refresh bypasses it', async (t) => {
  const ctx = UserContextManager.getInstance();
  let who = 'A',
    calls = 0;
  t.mock.method(ctx, 'getUserKey', () => who);
  t.mock.method(ctx, 'isUserKeyProvided', () => true);
  const api = new FeishuBitableService(auth);
  Object.assign(api, {
    get: async () => {
      calls++;
      return { items: [], has_more: false };
    },
  });
  await api.listFields('base', 'tbl', 100);
  await api.listFields('base', 'tbl', 100);
  assert.equal(calls, 1);
  who = 'B';
  await api.listFields('base', 'tbl', 100);
  await api.listFields('base', 'tbl', 100, undefined, true);
  assert.equal(calls, 3);
});

test('attachments use explicit fields, preserve origin and report absent records', async () => {
  const tool = transferTools.find(
    (t) => t.name === 'download_feishu_attachments',
  )!;
  const api = {
    searchBitableRecords: async () => ({ items: records, has_more: false }),
    downloadAttachments: async (files: unknown[], rename: boolean) => ({
      files,
      rename,
    }),
  } as unknown as FeishuApiService;
  const out = (await tool.execute(
    {
      source: { base, field: 'Files', recordIds: ['rec0', 'rec25', 'unknown'] },
    },
    api,
  )) as {
    files: { recordId: string }[];
    rename: boolean;
    missing: string[];
    notInPage: string[];
  };
  assert.equal(out.files.length, 2);
  assert.equal(out.files[0].recordId, 'rec0');
  assert.equal(out.rename, true);
  assert.deepEqual(out.missing, ['rec25']);
  assert.deepEqual(out.notInPage, ['unknown']);
  await assert.rejects(
    tool.execute({ source: { base, field: 'Name' } }, api),
    /attachment field/,
  );
});

test('document modes preserve links and offsets without retrieving raw blocks', async () => {
  const api = {
    getDocumentInfo: async () => ({ obj_type: 'docx', obj_token: 'doc' }),
    getDocumentContent: async (id: string) => {
      assert.equal(id, 'doc');
      return 'ABCDEFG';
    },
  } as unknown as FeishuApiService;
  assert.deepEqual(
    JSON.parse(
      await getDocumentBlocks('https://example.feishu.cn/wiki/node', api, {
        mode: 'text',
        offset: 2,
        limit: 3,
      }),
    ),
    { text: 'CDE', nextOffset: 5, total: 7 },
  );
  assert.equal(
    (
      await getDocumentInfo(
        { documentId: 'https://example.feishu.cn/base/demo?table=tbl1' },
        api,
      )
    ).tableId,
    'tbl1',
  );
});

test('read attachment is bounded and never accepts arbitrary URLs', async () => {
  const svc = new FeishuTransferService(auth);
  Object.assign(svc, {
    request: async () => Readable.from([Buffer.from('hello world')]),
  });
  await assert.rejects(
    svc.readAttachment('https://untrusted.invalid/file', undefined, 0, 5),
  );
  assert.deepEqual(await svc.readAttachment('file', undefined, 0, 5), {
    text: 'hello',
    total: 11,
    nextOffset: 5,
  });
});
