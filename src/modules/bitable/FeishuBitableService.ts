import { createHash } from 'node:crypto';
import { UserContextManager } from '../../utils/auth/index.js';
import { Config } from '../../utils/config.js';
import { FeishuBaseApiService } from '../../services/feishu/FeishuBaseApiService.js';
import { collectPages, compact, summarize, type Page } from './records.js';
import { resolveTableToken, targetId } from '../../utils/tableReference.js';
import type { z } from 'zod';
import type { NewFieldSchema, SearchShape } from './schemas.js';
import {
  planUpsert,
  requirePreview,
  type ExistingRecord,
} from '../../utils/upsert.js';
import { formatErrorMessage } from '../../utils/error.js';

type SearchOptions = z.output<z.ZodObject<typeof SearchShape>>;
type RecordFields = Record<string, unknown>;

type Field = { field_name: string; type: number; is_readonly?: boolean };
type FieldPage = { items: Field[]; has_more: boolean; page_token?: string };
export class FeishuBitableService extends FeishuBaseApiService {
  private readonly fields = new Map<
    string,
    { expires: number; value: FieldPage }
  >();

  async createField(
    base: string,
    tableId: string,
    field: z.infer<typeof NewFieldSchema>,
  ): Promise<unknown> {
    this.fields.clear();
    return this.post(`${await this.path(base, tableId)}/fields`, field);
  }

  async updateField(
    base: string,
    tableId: string,
    fieldId: string,
    field: z.infer<typeof NewFieldSchema>,
  ): Promise<unknown> {
    this.fields.clear();
    return this.put(
      `${await this.path(base, tableId)}/fields/${encodeURIComponent(fieldId)}`,
      field,
    );
  }

  async deleteField(
    base: string,
    tableId: string,
    fieldId: string,
  ): Promise<unknown> {
    this.fields.clear();
    return this.delete(
      `${await this.path(base, tableId)}/fields/${encodeURIComponent(fieldId)}`,
    );
  }

  async listViews(
    base: string,
    tableId: string,
    pageSize: number,
    pageToken?: string,
  ): Promise<unknown> {
    return this.get(`${await this.path(base, tableId)}/views`, {
      page_size: pageSize,
      page_token: pageToken,
    });
  }

  async getView(
    base: string,
    tableId: string,
    viewId: string,
  ): Promise<unknown> {
    return this.get(
      `${await this.path(base, tableId)}/views/${encodeURIComponent(viewId)}`,
    );
  }

  async createView(
    base: string,
    tableId: string,
    viewName: string,
    viewType: string,
  ): Promise<unknown> {
    return this.post(`${await this.path(base, tableId)}/views`, {
      view_name: viewName,
      view_type: viewType,
    });
  }

  async updateView(
    base: string,
    tableId: string,
    viewId: string,
    view: Record<string, unknown>,
  ): Promise<unknown> {
    return this.patch(
      `${await this.path(base, tableId)}/views/${encodeURIComponent(viewId)}`,
      view,
    );
  }

  async deleteView(
    base: string,
    tableId: string,
    viewId: string,
  ): Promise<unknown> {
    return this.delete(
      `${await this.path(base, tableId)}/views/${encodeURIComponent(viewId)}`,
    );
  }

  async upsertRecords(
    base: string,
    tableId: string,
    keyField: string,
    records: RecordFields[],
    apply: boolean,
    previewToken?: string,
  ): Promise<unknown> {
    // Upsert must see keys outside the current view as well.
    if (targetId(base, 'view'))
      throw new Error(
        'Upsert scans the whole table. Remove view= only after confirming the scope.',
      );
    const token = await this.token(base);
    targetId(base, 'table', tableId);
    base = token;
    const seen = new Set<string>();
    const existing: ExistingRecord[] = [];
    let pageToken: string | undefined;
    do {
      const page = (await this.searchRecords(base, tableId, {
        pageSize: 100,
        pageToken,
        automaticFields: false,
      })) as {
        items: { record_id: string; fields: RecordFields }[];
        has_more: boolean;
        page_token?: string;
      };
      existing.push(
        ...(page.items ?? []).map((record) => ({
          id: record.record_id,
          fields: record.fields,
        })),
      );
      if (page.has_more && (!page.page_token || seen.has(page.page_token)))
        throw new Error(
          'Incomplete record pagination; no changes were written.',
        );
      if (page.page_token) seen.add(page.page_token);
      pageToken = page.has_more ? page.page_token : undefined;
    } while (pageToken);
    const plan = planUpsert(existing, records, keyField, { base, tableId });
    if (!apply) return { applied: false, ...plan };
    requirePreview(plan.previewToken, previewToken);
    await this.checkFields(base, tableId, records);
    // Each completed batch is reported if a later API call fails; do not retry creates blindly.
    const completed = { created: 0, updated: 0 };
    try {
      for (let i = 0; i < plan.updates.length; i += 500) {
        const batch = plan.updates
          .slice(i, i + 500)
          .map(({ record_id, fields }) => ({ record_id, fields }));
        await this.updateRecords(base, tableId, batch);
        completed.updated += batch.length;
      }
      for (let i = 0; i < plan.creates.length; i += 500) {
        const batch = plan.creates.slice(i, i + 500);
        await this.createRecords(base, tableId, batch);
        completed.created += batch.length;
      }
    } catch (error) {
      throw new Error(
        `Upsert stopped after ${JSON.stringify(completed)}. Read the table and preview again before retrying. ${formatErrorMessage(error)}`,
      );
    }
    return { applied: true, ...completed, unchanged: plan.unchanged };
  }
  private token(base: string) {
    return resolveTableToken(base, 'bitable', (token) =>
      this.get('/wiki/v2/spaces/get_node', { token }),
    );
  }
  private async path(base: string, tableId?: string): Promise<string> {
    if (tableId) targetId(base, 'table', tableId);
    const token = await this.token(base);
    const root = `/bitable/v1/apps/${token}/tables`;
    return tableId ? `${root}/${encodeURIComponent(tableId)}` : root;
  }

  createBase(name: string, folderToken?: string): Promise<unknown> {
    return this.post('/bitable/v1/apps', { name, folder_token: folderToken });
  }

  async listTables(
    base: string,
    pageSize: number,
    pageToken?: string,
  ): Promise<unknown> {
    return this.get(await this.path(base), {
      page_size: pageSize,
      page_token: pageToken,
    });
  }

  async createTable(
    base: string,
    name: string,
    fields?: z.infer<typeof NewFieldSchema>[],
  ): Promise<unknown> {
    return this.post(await this.path(base), { table: { name, fields } });
  }

  async listFields(
    base: string,
    tableId: string,
    pageSize: number,
    pageToken?: string,
    fresh = false,
  ): Promise<FieldPage> {
    const path = await this.path(base, tableId);
    const ctx = UserContextManager.getInstance();
    const config = Config.getInstance().feishu;
    const stdio =
      process.argv.includes('--stdio') || process.env.NODE_ENV === 'cli';
    const user = stdio
      ? config.userKey
      : ctx.isUserKeyProvided()
        ? ctx.getUserKey()
        : undefined;
    const cacheable = Boolean(user) && !fresh && !pageToken;
    const key = createHash('sha256')
      .update(
        JSON.stringify([config.appId, config.authType, user, path, pageSize]),
      )
      .digest('hex');
    if (fresh) this.fields.delete(key);
    const hit = this.fields.get(key);
    if (cacheable && hit && hit.expires > Date.now())
      return structuredClone(hit.value);
    const value = await this.get<FieldPage>(path + '/fields', {
      page_size: pageSize,
      page_token: pageToken,
    });
    if (cacheable && !value.has_more) {
      if (this.fields.size >= 64)
        this.fields.delete(this.fields.keys().next().value!);
      this.fields.set(key, {
        expires: Date.now() + 20000,
        value: structuredClone(value),
      });
    }
    return value;
  }

  async checkFields(base: string, tableId: string, rows: RecordFields[]) {
    const schema = new Map<string, Field>();
    const seen = new Set<string>();
    let cursor: string | undefined;
    do {
      const page = await this.listFields(base, tableId, 100, cursor, true);
      for (const field of page.items) schema.set(field.field_name, field);
      if (!page.has_more) break;
      if (!page.page_token || seen.has(page.page_token))
        throw new Error('Incomplete field metadata. No changes were written.');
      cursor = page.page_token;
      seen.add(cursor);
    } while (cursor);
    for (const row of rows)
      for (const [name, v] of Object.entries(row)) {
        const f = schema.get(name);
        if (!f)
          throw new Error(
            'Unknown field: ' + name + '. Refresh list_feishu_bitable_fields.',
          );
        if (
          f.is_readonly ||
          [19, 20, 1001, 1002, 1003, 1004, 1005].includes(f.type)
        )
          throw new Error('Read-only field: ' + name);
        if (v === null) continue;
        const expected = (
          { 2: 'number', 3: 'string', 5: 'number', 7: 'boolean' } as Record<
            number,
            string
          >
        )[f.type];
        if (expected && typeof v !== expected)
          throw new Error(
            name +
              ' expects ' +
              expected +
              (f.type === 5 ? ' (Unix milliseconds)' : ''),
          );
        if (
          [4, 11, 17].includes(f.type) &&
          (!Array.isArray(v) ||
            v.some((x) =>
              f.type === 4
                ? typeof x !== 'string'
                : typeof x?.[f.type === 11 ? 'id' : 'file_token'] !== 'string',
            ))
        )
          throw new Error(
            name +
              ' expects an array of ' +
              (
                { 4: 'option names', 11: '{id}', 17: '{file_token}' } as Record<
                  number,
                  string
                >
              )[f.type],
          );
      }
  }

  async searchRecords(
    base: string,
    tableId: string,
    options: SearchOptions,
  ): Promise<unknown> {
    const {
      pageSize,
      pageToken,
      fieldNames,
      filter,
      sort,
      automaticFields,
      maxPages = 1,
      mode = 'raw',
    } = options;
    const viewId = targetId(base, 'view', options.viewId);
    if (viewId && (filter || sort?.length))
      throw new Error(
        'Use a view alone or remove view= before filtering/sorting the whole table.',
      );
    const path = await this.path(base, tableId);
    const fetch = (cursor?: string) => {
      const query = new URLSearchParams({
        page_size: String(pageSize),
        user_id_type: 'open_id',
      });
      if (cursor) query.set('page_token', cursor);
      return this.post<Page>(path + '/records/search?' + query, {
        view_id: viewId,
        field_names: fieldNames,
        filter,
        sort,
        automatic_fields: automaticFields,
      });
    };
    if (mode === 'raw' && maxPages === 1) return fetch(pageToken);
    const { items, ...meta } = await collectPages(fetch, pageToken, maxPages);
    const source = {
      baseToken: path.split('/')[4],
      tableId,
      viewId,
      fieldNames,
    };
    if (mode === 'summary')
      return { source, ...meta, ...summarize(items, fieldNames) };
    return {
      source,
      ...meta,
      items: mode === 'compact' ? items.map(compact) : items,
    };
  }

  async createRecords(
    base: string,
    tableId: string,
    records: { fields: RecordFields }[],
  ): Promise<unknown> {
    return this.post(
      `${await this.path(base, tableId)}/records/batch_create?user_id_type=open_id`,
      { records },
    );
  }

  async updateRecords(
    base: string,
    tableId: string,
    records: { record_id: string; fields: RecordFields }[],
  ): Promise<unknown> {
    return this.post(
      `${await this.path(base, tableId)}/records/batch_update?user_id_type=open_id`,
      { records },
    );
  }

  async deleteRecords(
    base: string,
    tableId: string,
    records: string[],
  ): Promise<unknown> {
    return this.post(`${await this.path(base, tableId)}/records/batch_delete`, {
      records,
    });
  }
}
