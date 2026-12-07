import { logTool } from '../../tableTools.js';
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { formatErrorMessage } from '../../../utils/error.js';
import { FeishuApiService } from '../../../services/feishuApiService.js';
import { Logger } from '../../../utils/logger.js';
import {
  createDocument,
  importMarkdownToFeishuDocument,
  WikiMovePartialFailureError,
  getDocumentInfo,
  getDocumentBlocks,
  searchDocuments,
} from '../toolApi/documentToolApi.js';
import {
  errorResponse,
} from './toolHelpers.js';
import {
  DocumentIdSchema,
  DocumentIdOrWikiIdSchema,
  DocumentTypeSchema,
  SearchKeySchema,
  SearchTypeSchema,
  PageTokenSchema,
  OffsetSchema,
  DocumentTitleSchema,
  DocumentTitleOptionalSchema,
  FolderTokenOptionalSchema,
  WikiSpaceNodeContextSchema,
  MarkdownContentSchema,
  MarkdownFileNameSchema,
} from '../../../types/documentSchema.js';

/**
 * 注册飞书文档相关的MCP工具
 */
export function registerDocumentTools(server: McpServer, feishuService: FeishuApiService): void {
  server.tool(
    'create_feishu_document',
    'Creates a new Feishu document and returns its information. Supports two modes: (1) Feishu Drive folder mode: use folderToken to create a document in a folder. (2) Wiki space node mode: use wikiContext with spaceId (and optional parentNodeToken) to create a node (document) in a wiki space. IMPORTANT: In wiki spaces, documents are nodes themselves - they can act as parent nodes containing child documents, and can also be edited as regular documents. The created node returns both node_token (node ID, can be used as parentNodeToken for creating child nodes) and obj_token (document ID, can be used for document editing operations like get_feishu_document_blocks, batch_create_feishu_blocks, etc.). Only one mode can be used at a time - provide either folderToken OR wikiContext, not both.',
    {
      title: DocumentTitleSchema,
      folderToken: FolderTokenOptionalSchema,
      wikiContext: WikiSpaceNodeContextSchema,
    },
    async ({ title, folderToken, wikiContext }) => {
      try {
        const result = await createDocument({ title, folderToken, wikiContext }, feishuService);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      } catch (error) {
        Logger.error(`创建文档失败:`, error);
        return errorResponse(`创建文档失败: ${formatErrorMessage(error)}`);
      }
    }
  );

  server.tool(
    'import_markdown_to_feishu_document',
    'Imports Markdown into a Feishu docx document. Use wikiContext to target a Wiki space and optional parent node. folderToken and wikiContext are mutually exclusive. If neither is provided, the document is imported to the personal Drive root.',
    {
      markdown: MarkdownContentSchema,
      title: DocumentTitleOptionalSchema,
      folderToken: FolderTokenOptionalSchema,
      wikiContext: WikiSpaceNodeContextSchema,
      fileName: MarkdownFileNameSchema,
    },
    async (params) => {
      try {
        const {
          markdown,
          title,
          folderToken,
          wikiContext,
          fileName,
        } = params as any;
        const result = await importMarkdownToFeishuDocument(
          {
            markdown,
            title,
            folderToken,
            wikiContext,
            fileName,
          },
          feishuService,
        );
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        Logger.error('Failed to import Markdown into a Feishu document:', error);
        return errorResponse(
          `Failed to import Markdown into a Feishu document: ${formatMarkdownImportError(error)}`,
        );
      }
    },
  );

  server.tool(
    'get_feishu_document_info',
    'Identify a Docx, Wiki, Sheets or Base link. Wiki resolves obj_type and obj_token. Direct table URLs are parsed locally, not permission-checked.',
    {
      documentId: DocumentIdOrWikiIdSchema,
      documentType: DocumentTypeSchema,
    },
    async ({ documentId, documentType }) => {
      try {
        const docInfo = await getDocumentInfo({ documentId, documentType }, feishuService);
        return { content: [{ type: 'text', text: JSON.stringify(docInfo, null, 2) }] };
      } catch (error) {
        Logger.error(`获取飞书文档信息失败:`, error);
        return errorResponse(formatErrorMessage(error, '获取飞书文档信息失败'));
      }
    }
  );

  server.tool(
    'get_feishu_document_blocks',
    'Read Docx or Wiki. Use text for bounded reading, attachments for file.token and file.name, raw for editing blocks.',
    {
      documentId: DocumentIdSchema,
      mode:z.enum(['raw','text','attachments']).optional(),
      offset:z.number().int().nonnegative().optional(),
      limit:z.number().int().min(1).max(32000).optional(),
    },
    async ({ documentId, ...options }) => {
      const start=Date.now();
      try {
        const responseText = await getDocumentBlocks(documentId, feishuService, options);
        logTool('get_feishu_document_blocks','ok',{ms:Date.now()-start,mode:options.mode??'raw',bytes:Buffer.byteLength(responseText)});
        return { content: [{ type: 'text', text: responseText }] };
      } catch (error) {
        logTool('get_feishu_document_blocks','failed',{ms:Date.now()-start});
        return errorResponse(`获取飞书文档块失败: ${formatErrorMessage(error)}`);
      }
    }
  );

  server.tool(
    'search_feishu_documents',
    'Searches for documents and/or Wiki knowledge base nodes in Feishu. Supports keyword-based search with type filtering (document, wiki, or both). Returns document and wiki information including title, type, and owner. Supports pagination: use offset for document search pagination and pageToken for wiki search pagination. Each type (document or wiki) can return up to 100 results maximum per search. Default page size is 20 items.',
    {
      searchKey: SearchKeySchema,
      searchType: SearchTypeSchema,
      offset: OffsetSchema,
      pageToken: PageTokenSchema,
    },
    async ({ searchKey, searchType, offset, pageToken }) => {
      try {
        const searchResult = await searchDocuments(
          { searchKey, searchType, offset, pageToken },
          feishuService
        );
        return { content: [{ type: 'text', text: JSON.stringify(searchResult, null, 2) }] };
      } catch (error) {
        Logger.error(`搜索失败:`, error);
        return errorResponse(`搜索失败: ${formatErrorMessage(error)}`);
      }
    }
  );
}

export function formatMarkdownImportError(error: unknown): string {
  const message = formatErrorMessage(error);
  if (!(error instanceof WikiMovePartialFailureError)) return message;

  return (
    `${message}\n\n` +
    'The Markdown document was created in Feishu Drive, but the Wiki move did not complete. ' +
    `Recovery information:\n${JSON.stringify(error.recovery, null, 2)}`
  );
}
