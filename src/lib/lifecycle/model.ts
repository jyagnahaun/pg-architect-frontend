export const objectTypes = ['Tables', 'Constraints', 'Indexes', 'Functions', 'Triggers', 'Views', 'Procedures', 'Sequences', 'Types', 'Extensions', 'Grants', 'RLS Policies', 'Materialized Views', 'Schemas', 'Collations', 'Aggregates', 'Event Triggers', 'Rules', 'Roles', 'Default Privileges'] as const;
export type ObjectType = typeof objectTypes[number];
export type Status = 'identical' | 'missing' | 'modified' | 'extra';
export interface Column { name: string; type: string; nullable: boolean; default: string | null; identity: string; generated: string; collation: string | null; comment: string | null; position: number }
export interface DbObject { key: string; objectType: ObjectType; schema: string; name: string; attributes: Record<string, unknown>; columns: Column[]; dependsOn: string[] }
export interface Snapshot { database: string; version: string; capturedAt: string; objects: DbObject[]; warnings: string[] }
export interface Change { attribute: string; from: unknown; to: unknown }
export interface ColumnDifference { name: string; source?: Column; target?: Column; status: Status; changes: Change[] }
export interface Difference { key: string; objectType: ObjectType; schema: string; name: string; status: Status; changes: Change[]; severity: 'Low' | 'Medium' | 'High' | 'Destructive'; dependsOn: string[]; columns: ColumnDifference[]; source?: DbObject; target?: DbObject }
export interface IgnoreRules { columnOrder: boolean; owner: boolean; grants: boolean; comments: boolean; storage: boolean }
export const defaultRules: IgnoreRules = { columnOrder: true, owner: true, grants: false, comments: false, storage: false };
export function objectKey(type: ObjectType, schema: string, name: string) { return JSON.stringify([type, schema, name]); }
export interface Script { sql: string; statements: string[]; warnings: string[]; blockers: string[]; destructive: boolean }
export interface Comparison { id: string; source: Snapshot; target: Snapshot; differences: Difference[]; rules: IgnoreRules; createdAt: string }