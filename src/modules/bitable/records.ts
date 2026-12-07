export type Row = { record_id: string; fields: Record<string, unknown> };
export type Page = {
  items?: Row[];
  total?: number;
  has_more: boolean;
  page_token?: string;
};
export type FileCell = {
  file_token: string;
  name: string;
  url?: string;
  size?: number;
  type?: string;
};

export function isFile(value: unknown): value is FileCell {
  return (
    typeof value === 'object' &&
    value !== null &&
    'file_token' in value &&
    typeof value.file_token === 'string' &&
    'name' in value &&
    typeof value.name === 'string'
  );
}

export function summarize(rows: Row[], fields?: string[]) {
  const names = fields
    ? [...new Set(fields)]
    : [...new Set(rows.flatMap((r) => Object.keys(r.fields)))];
  const counts = new Map<string, number>();
  let total = 0;
  const fieldStats = Object.fromEntries(
    names.map((name) => {
      let filled = 0;
      for (const row of rows) {
        const v = row.fields[name];
        if (
          v == null ||
          (typeof v === 'string' && !v.trim()) ||
          (Array.isArray(v) && !v.length)
        )
          continue;
        filled++;
        if (Array.isArray(v))
          for (const file of v.filter(isFile)) {
            const ext =
              /\.([a-z0-9]{1,10})$/i.exec(file.name)?.[1].toLowerCase() ??
              'other';
            counts.set(ext, (counts.get(ext) ?? 0) + 1);
            total++;
          }
      }
      return [name, { filled, empty: rows.length - filled }];
    }),
  );
  return {
    fieldStats,
    attachments: { total, byExtension: Object.fromEntries(counts) },
  };
}

export function compact(row: Row) {
  return {
    record_id: row.record_id,
    fields: Object.fromEntries(
      Object.entries(row.fields).map(([key, value]) => {
        if (!Array.isArray(value)) return [key, value];
        if (
          value.length &&
          value.every((v) => v?.type === 'text' && typeof v.text === 'string')
        )
          return [key, value.map((v) => v.text).join('')];
        return [
          key,
          value.map((v) =>
            isFile(v)
              ? {
                  name: v.name,
                  file_token: v.file_token,
                  size: v.size,
                  type: v.type,
                }
              : v,
          ),
        ];
      }),
    ),
  };
}

export async function collectPages(
  fetch: (cursor?: string) => Promise<Page>,
  start?: string,
  limit = 1,
) {
  const seen = new Set<string>();
  const rows = new Map<string, Row>();
  let cursor = start;
  let firstTotal: number | undefined;
  let changed = false;
  for (let page = 1; page <= limit; page++) {
    if (cursor) seen.add(cursor);
    const result = await fetch(cursor);
    if (
      typeof result.has_more !== 'boolean' ||
      (result.items != null && !Array.isArray(result.items))
    )
      throw new Error('Incomplete page metadata. Retry the original query.');
    if (page === 1) firstTotal = result.total;
    if (result.total !== firstTotal) changed = true;
    for (const row of result.items ?? []) {
      if (!row.record_id || !row.fields)
        throw new Error('Record missing record_id. Retry the original query.');
      if (rows.has(row.record_id)) changed = true;
      rows.set(row.record_id, row);
    }
    cursor = result.page_token;
    if (result.has_more && (!cursor || seen.has(cursor)))
      throw new Error(
        'Incomplete pagination: missing or repeated page_token. Start again from the original link.',
      );
    if (!result.has_more || page === limit) {
      const complete =
        !start &&
        !result.has_more &&
        !changed &&
        (firstTotal === undefined || firstTotal === rows.size);
      return {
        items: [...rows.values()],
        total: firstTotal,
        has_more: result.has_more,
        page_token: result.has_more ? cursor : undefined,
        returnedRecords: rows.size,
        pages: page,
        complete,
        scope: complete ? 'all' : 'returned',
        changed,
      };
    }
  }
  throw new Error('maxPages must be positive.');
}
