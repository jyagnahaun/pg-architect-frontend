import { defaultRules, type Change, type Column, type ColumnDifference, type DbObject, type Difference, type IgnoreRules, type Snapshot, type Status } from './model';

// Normalize syntax outside literals only. Literal casing, quoted identifiers and function bodies are significant.
export function normalize(value: unknown, attribute = ''): unknown {
  if (typeof value !== 'string') return value;
  if (attribute === 'type') return value.replace(/^int4$/, 'integer').replace(/^int8$/, 'bigint').replace(/^int2$/, 'smallint').replace(/^varchar(?=\(|$)/, 'character varying').replace(/^bool$/, 'boolean').replace(/^float8$/, 'double precision');
  if (attribute === 'default' && /^(now\(\)|current_timestamp)$/i.test(value.trim())) return 'CURRENT_TIMESTAMP';
  if (!['definition', 'default'].includes(attribute)) return value;
  return value.split(/('(?:''|[^'])*'|"(?:""|[^"])*"|\$[a-zA-Z_0-9]*\$[\s\S]*?\$[a-zA-Z_0-9]*\$)/g).map((s, i) => i % 2 ? s : s.replace(/\s+/g, ' ').trim().toLowerCase()).join(' ');
}
function equal(a: unknown, b: unknown, attribute: string) { return JSON.stringify(normalize(a, attribute)) === JSON.stringify(normalize(b, attribute)); }
function changes(a: Record<string, unknown>, b: Record<string, unknown>, rules: IgnoreRules): Change[] {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !(rules.owner && k === 'owner') && !(rules.comments && k === 'comment') && !(rules.storage && k === 'options') && !(rules.columnOrder && k === 'position') && !['oid', 'rows'].includes(k)).filter(k => !equal(a[k], b[k], k)).map(attribute => ({ attribute, from: b[attribute], to: a[attribute] }));
}
export function compareColumns(source: Column[], target: Column[], rules = defaultRules): ColumnDifference[] {
  const s = new Map(source.map(c => [c.name, c])), t = new Map(target.map(c => [c.name, c]));
  return [...new Set([...s.keys(), ...t.keys()])].map(name => {
    const a = s.get(name), b = t.get(name);
    const delta = a && b ? changes({ ...a }, { ...b }, rules) : [];
    const status: Status = !a ? 'extra' : !b ? 'missing' : delta.length ? 'modified' : 'identical';
    return { name, source: a, target: b, status, changes: delta };
  });
}
export function compareSnapshots(source: Snapshot, target: Snapshot, rules = defaultRules): Difference[] {
  const filter = (o: DbObject) => !(rules.grants && ['Grants', 'Default Privileges'].includes(o.objectType));
  const s = new Map(source.objects.filter(filter).map(o => [o.key, o])), t = new Map(target.objects.filter(filter).map(o => [o.key, o]));
  return [...new Set([...s.keys(), ...t.keys()])].sort().map(key => {
    const a = s.get(key), b = t.get(key), obj = a ?? b;
    if (!obj) throw new Error('Invalid snapshot');
    const columns = compareColumns(a?.columns ?? [], b?.columns ?? [], rules);
    const delta = a && b ? changes(a.attributes, b.attributes, rules) : [];
    for (const c of columns.filter(c => c.status !== 'identical')) delta.push({ attribute: `column.${c.name}`, from: c.target ?? null, to: c.source ?? null });
    const status: Status = !a ? 'extra' : !b ? 'missing' : delta.length ? 'modified' : 'identical';
    const destructive = status === 'extra' || columns.some(c => c.status === 'extra' || c.changes.some(x => ['type', 'generated'].includes(x.attribute)));
    return { key, objectType: obj.objectType, schema: obj.schema, name: obj.name, status, changes: delta, columns, source: a, target: b, dependsOn: obj.dependsOn, severity: destructive ? 'Destructive' : status === 'modified' ? 'High' : status === 'missing' ? 'Medium' : 'Low' };
  });
}