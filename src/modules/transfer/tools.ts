import { targetId } from '../../utils/tableReference.js';
import { isFile, type Page } from '../bitable/records.js';
import { BaseSchema, TableIdSchema } from '../bitable/schemas.js';
import type { Attachment } from './FeishuTransferService.js';
import { z } from 'zod';
import { tableTool } from '../tableTools.js';
const kind = z.enum(['sheet', 'bitable']);
export const transferTools = [
  tableTool(
    'download_feishu_attachments',
    'Save up to 30 attachments in FEISHU_FILE_ROOT. Pass files OR source with original Base URL and attachment field. For text use read_feishu_attachment. Does not export online docs.',
    {
      files: z
        .array(
          z.object({
            fileToken: z
              .string()
              .trim()
              .min(1)
              .describe(
                'Document file.token, Base file_token or Feishu media download URL.',
              ),
            fileName: z
              .string()
              .min(1)
              .describe(
                'Unique local filename with the original extension, no directories.',
              ),
            extra: z
              .string()
              .optional()
              .describe(
                'Optional raw permission JSON from Feishu, without URL encoding.',
              ),
          }),
        )
        .min(1)
        .max(30)
        .optional(),
      source: z
        .object({
          base: BaseSchema,
          tableId: TableIdSchema,
          viewId: z.string().min(1).optional(),
          field: z.string().trim().min(1),
          recordIds: z.array(z.string().min(1)).min(1).max(30).optional(),
          pageSize: z.number().int().min(1).max(30).default(10),
          pageToken: z.string().min(1).optional(),
          maxPages: z.number().int().min(1).max(20).default(1),
        })
        .optional(),
      onConflict: z.enum(['fail', 'rename']).optional(),
    },
    false,
    async ({ files, source, onConflict }, api) => {
      if (!!files === !!source)
        throw new Error('Pass exactly one of files or source.');
      if (files) return api.downloadAttachments(files, onConflict === 'rename');
      const {
        base,
        tableId,
        viewId,
        field,
        recordIds,
        pageSize,
        pageToken,
        maxPages,
      } = source!;
      const table = targetId(base, 'table', tableId);
      if (!table)
        throw new Error('Use a link with table= or pass source.tableId.');
      const page = (await api.searchBitableRecords(base, table, {
        viewId,
        pageSize,
        pageToken,
        maxPages,
        automaticFields: false,
        fieldNames: [field],
        mode: 'raw',
      })) as Page;
      if (page.has_more && (!page.page_token || page.page_token === pageToken))
        throw new Error('Missing or repeated cursor. Nothing downloaded.');
      const selected = (page.items ?? []).filter(
        (r) => !recordIds || recordIds.includes(r.record_id),
      );
      const batch: Attachment[] = [];
      const missing: string[] = [];
      for (const row of selected) {
        const cell = row.fields[field];
        if (cell == null || (Array.isArray(cell) && !cell.length)) {
          missing.push(row.record_id);
          continue;
        }
        if (!Array.isArray(cell) || !cell.every(isFile))
          throw new Error('Choose an attachment field (type 17).');
        for (const file of cell) {
          batch.push({
            recordId: row.record_id,
            field,
            fileName: file.name,
            fileToken: file.url || file.file_token,
          });
        }
      }
      if (batch.length > 30)
        throw new Error(
          'More than 30 attachments. Reduce pageSize or select recordIds. Nothing downloaded.',
        );
      const result = batch.length
        ? await api.downloadAttachments(batch, onConflict !== 'fail')
        : { downloaded: 0, failed: 0, results: [] };
      return {
        ...result,
        missing,
        notInPage: recordIds?.filter(
          (id) => !selected.some((r) => r.record_id === id),
        ),
        has_more: page.has_more,
        page_token: page.has_more ? page.page_token : undefined,
      };
    },
  ),
  tableTool(
    'read_feishu_attachment',
    'Extract text from DOCX, PPTX, XLSX, PDF or UTF-8 (20 MiB). Pass file_token or Feishu media URL. Continue with nextOffset. No OCR.',
    {
      fileToken: z.string().min(1),
      extra: z.string().optional(),
      offset: z.number().int().nonnegative().default(0),
      limit: z.number().int().min(1).max(32000).default(8000),
    },
    true,
    (p, api) => api.readAttachment(p.fileToken, p.extra, p.offset, p.limit),
  ),
  tableTool(
    'import_feishu_table_file',
    'Import a local CSV/XLSX/XLS file inside FEISHU_FILE_ROOT as a NEW spreadsheet or Base. Uses native conversion. Returns an asynchronous ticket; query status until job_status=0. Do not repeat an import while it is running.',
    {
      localPath: z.string().min(1),
      type: kind,
      folderToken: z.string().default(''),
      title: z.string().min(1).optional(),
    },
    false,
    (p, a) => a.importTableFile(p.localPath, p.type, p.folderToken, p.title),
  ),
  tableTool(
    'export_feishu_table_file',
    'Start a native CSV/XLSX export. subId is the worksheet ID for CSV or the data table ID for Base. Query status, then download using the returned ticket and token.',
    {
      table: z.string().min(1),
      type: kind,
      format: z.enum(['csv', 'xlsx']),
      subId: z.string().min(1).optional(),
    },
    false,
    (p, a) => a.exportTableFile(p.table, p.type, p.format, p.subId),
  ),
  tableTool(
    'get_feishu_table_transfer_status',
    'Read an import/export job. job_status=0 means success, 1/2 waiting/running, others failure. Imports return the new token and URL. Exports require the source token.',
    {
      direction: z.enum(['import', 'export']),
      ticket: z.string().min(1),
      token: z.string().min(1).optional(),
    },
    true,
    (p, a) => a.getTableTransferStatus(p.direction, p.ticket, p.token),
  ),
  tableTool(
    'download_feishu_table_export',
    'Save a completed export inside FEISHU_FILE_ROOT. fileName has no directories and must match the export extension. Preserve existing files unless overwrite=true is explicitly requested.',
    {
      ticket: z.string().min(1),
      token: z.string().min(1),
      fileName: z.string().min(1),
      overwrite: z.boolean().default(false),
    },
    false,
    (p, a) => a.downloadTableExport(p.ticket, p.token, p.fileName, p.overwrite),
  ),
];
