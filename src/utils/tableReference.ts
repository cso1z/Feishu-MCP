interface WikiNodeResult {
  node: { obj_token: string; obj_type: string };
}

/** Extract tokens locally. Only Wiki resolution makes an API request. */
export async function resolveTableToken(
  reference: string,
  type: 'sheet' | 'bitable',
  getWikiNode: (token: string) => Promise<WikiNodeResult>,
): Promise<string> {
  if (/^[A-Za-z0-9_-]+$/.test(reference)) return reference;

  const url = new URL(reference);
  const [, kind, token] = url.pathname.split('/');
  if (!token || !/^[A-Za-z0-9_-]+$/.test(token)) {
    throw new Error(
      'Provide a spreadsheet/Base token or a /sheets/, /base/, or /wiki/ URL.',
    );
  }
  if (kind === 'wiki') {
    const { node } = await getWikiNode(token);
    if (node.obj_type !== type)
      throw new Error(
        `Expected ${type}, but the Wiki node contains ${node.obj_type}.`,
      );
    return node.obj_token;
  }
  const expectedKind = type === 'sheet' ? 'sheets' : 'base';
  if (kind !== expectedKind)
    throw new Error(`Expected a /${expectedKind}/ URL.`);
  return token;
}

/** A link is a constraint, never a default that can silently be overridden. */
export function targetId(
  reference: string,
  key: 'table' | 'view' | 'sheet',
  explicit?: string,
) {
  const values = URL.parse(reference)?.searchParams.getAll(key) ?? [];
  if (explicit) values.push(explicit);
  if (new Set(values).size > 1 || values.some((id) => !/^[\w-]+$/.test(id)))
    throw new Error(
      'Conflicting or invalid ' +
        key +
        ' ID. Use the original link without overriding its target.',
    );
  return values[0];
}

export function sheetRange(reference: string, range: string) {
  const [first, cells] = range.split('!');
  const sheet = targetId(reference, 'sheet', cells ? first : undefined);
  if (!sheet)
    throw new Error(
      'Include sheet_id! in the range or supply a URL with ?sheet=.',
    );
  return sheet + '!' + (cells ?? first);
}
