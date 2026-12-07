import { sheetRange, targetId } from '../utils/tableReference.js';

// Operate on the fresh Zod parse, shared by CLI and MCP. No last-table state.
interface SheetTarget {
  range?: string;
  ranges?: string[];
  sheetId?: string;
}
interface ValueTarget extends SheetTarget {
  values: unknown[][];
}
interface TargetParams extends SheetTarget {
  base?: string;
  tableId?: string;
  viewId?: string;
  spreadsheet?: string;
  dimension?: SheetTarget;
  operation?: SheetTarget;
  valueRange?: ValueTarget;
  valueRanges?: ValueTarget[];
}

export function resolveTargets(params: TargetParams): void {
  const { base, spreadsheet } = params;
  if (base && 'tableId' in params) {
    params.tableId = targetId(base, 'table', params.tableId);
    if (!params.tableId)
      throw new Error(
        'Supply a link with ?table= or use list_feishu_bitable_tables and pass tableId.',
      );
    if ('viewId' in params && !('automaticFields' in params)) {
      const view = targetId(base, 'view', params.viewId);
      if (!view || !/^vew[A-Za-z0-9]+$/.test(view))
        throw new Error('Supply a valid viewId or a link with view=.');
      params.viewId = view;
    }
  }
  if (!spreadsheet) return;
  const rows =
    params.valueRanges ?? (params.valueRange ? [params.valueRange] : []);
  for (const { values } of rows)
    if (
      values.some((r: unknown[]) => !r.length) ||
      values.some((r: unknown[]) => r.length !== values[0].length)
    )
      throw new Error(
        'Use non-empty rectangular rows. Supply explicit empty cells where needed.',
      );

  for (const obj of [
    params,
    params.dimension,
    params.operation,
    params.valueRange,
    ...(params.valueRanges ?? []),
  ]) {
    if (!obj) continue;
    if ('sheetId' in obj) {
      obj.sheetId = targetId(spreadsheet, 'sheet', obj.sheetId);
      if (!obj.sheetId)
        throw new Error('Supply sheetId or a link with ?sheet=.');
    }
    if (obj.range) obj.range = sheetRange(spreadsheet, obj.range);
    if (obj.ranges)
      obj.ranges = obj.ranges.map((r: string) => sheetRange(spreadsheet, r));
  }
}
