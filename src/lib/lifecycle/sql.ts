import type { Column, DbObject, Difference, Script, Snapshot } from './model';
export const quote = (v: string) => '"' + v.replace(/"/g, '""') + '"';
export const literal = (v: string) => "'" + v.replace(/'/g, "''") + "'";
const qualified = (o: DbObject) => `${quote(o.schema)}.${quote(o.name)}`;
const table = (o: DbObject) => `${quote(o.schema)}.${quote(String(o.attributes.table))}`;
const ranks: Record<string, number> = { Extensions: 0, Schemas: 1, Types: 2, Sequences: 3, Tables: 4, Constraints: 5, Indexes: 6, Functions: 7, Procedures: 7, Views: 8, 'Materialized Views': 8, Triggers: 9, Rules: 9, Grants: 10, 'RLS Policies': 11 };
export function ordered(diffs: Difference[]): Difference[] {
  const pending = new Map(diffs.map(d => [d.key, d])), out: Difference[] = [];
  const rank = (d: Difference) => d.objectType === 'Constraints' && d.source?.attributes.kind === 'f' ? 7 : ranks[d.objectType] ?? 20;
  while (pending.size) {
    const ready = [...pending.values()].filter(d => d.dependsOn.every(k => !pending.has(k))).sort((a,b) => rank(a)-rank(b) || a.key.localeCompare(b.key));
    if (!ready.length) throw new Error('Circular object dependencies require manual ordering.');
    const d = ready[0]; if (!d) break; out.push(d); pending.delete(d.key);
  }
  return out;
}
function column(c: Column): string {
  return `${quote(c.name)} ${c.type}${c.collation ? ' COLLATE ' + c.collation.split('.').map(quote).join('.') : ''}${c.generated ? ` GENERATED ALWAYS AS (${c.default}) STORED` : c.identity ? ` GENERATED ${c.identity === 'a' ? 'ALWAYS' : 'BY DEFAULT'} AS IDENTITY` : c.default !== null ? ` DEFAULT ${c.default}` : ''}${c.nullable ? ' NULL' : ' NOT NULL'}`;
}
export function generateScript(differences: Difference[], source: Snapshot, target: Snapshot, options: { destructive?: boolean; extrasOnly?: boolean; direction?: string } = {}): Script {
  const statements: string[] = [], warnings: string[] = [], blockers: string[] = [], preview: string[] = [];
  let destructive = false;
  const emit = (sql: string, dangerous = false) => { destructive ||= dangerous; if (dangerous) preview.push('-- DESTRUCTIVE'); if (dangerous && !options.destructive) { preview.push(...sql.split('\n').map(l => '-- ' + l)); blockers.push('Destructive changes are disabled; enable them or exclude these objects.'); } else { preview.push(sql); statements.push(sql); } };
  const block = (d: Difference, reason: string) => { blockers.push(`${d.schema}.${d.name}: ${reason}`); preview.push(`-- MANUAL REVIEW: ${reason.replace(/[\r\n]/g,' ')}`); };
  const drop = (o: DbObject) => {
    const a = o.attributes, q = qualified(o);
    switch(o.objectType) {
      case 'Tables': return `DROP TABLE IF EXISTS ${q};`;
      case 'Sequences': return `DROP SEQUENCE IF EXISTS ${q};`;
      case 'Schemas': return `DROP SCHEMA IF EXISTS ${quote(o.name)};`;
      case 'Types': return `DROP TYPE IF EXISTS ${q};`;
      case 'Views': return `DROP VIEW IF EXISTS ${q};`;
      case 'Materialized Views': return `DROP MATERIALIZED VIEW IF EXISTS ${q};`;
      case 'Indexes': return `DROP INDEX IF EXISTS ${q};`;
      case 'Constraints': return `ALTER TABLE ${table(o)} DROP CONSTRAINT IF EXISTS ${quote(String(a.name))};`;
      case 'Triggers': return `DROP TRIGGER IF EXISTS ${quote(String(a.name))} ON ${table(o)};`;
      case 'RLS Policies': return `DROP POLICY IF EXISTS ${quote(String(a.name))} ON ${table(o)};`;
      case 'Rules': return `DROP RULE IF EXISTS ${quote(String(a.name))} ON ${table(o)};`;
      case 'Functions': case 'Procedures': return `DROP ${o.objectType === 'Functions' ? 'FUNCTION' : 'PROCEDURE'} IF EXISTS ${quote(o.schema)}.${quote(String(a.name))}(${a.signature});`;
      case 'Extensions': return `DROP EXTENSION IF EXISTS ${quote(o.name)};`;
      case 'Grants': return `REVOKE ${a.privilege} ON ${a.sequence ? 'SEQUENCE' : 'TABLE'} ${table(o)} FROM ${a.grantee === 'PUBLIC' ? 'PUBLIC' : quote(String(a.grantee))};`;
      default: return null;
    }
  };
  const create = (d: Difference, o: DbObject) => {
    const a = o.attributes, q = qualified(o);
    switch(o.objectType) {
      case 'Schemas': emit(`CREATE SCHEMA IF NOT EXISTS ${quote(o.name)};`); break;
      case 'Tables':
        if (a.partitionbound || (Array.isArray(a.parents) && a.parents.length)) { block(d, 'Partition children and inherited tables require manual DDL.'); break; }
        emit(`CREATE ${a.relpersistence === 'u' ? 'UNLOGGED ' : ''}TABLE ${q} (\n  ${o.columns.map(column).join(',\n  ')}\n)${a.partitionkey ? ` PARTITION BY ${a.partitionkey}` : ''};`); break;
      case 'Constraints': emit(`ALTER TABLE ${table(o)} ADD CONSTRAINT ${quote(String(a.name))} ${a.definition};`); break;
      case 'Indexes': case 'Functions': case 'Procedures': case 'Rules': emit(String(a.definition).replace(/;\s*$/, '') + ';'); break;
      case 'Triggers': emit(String(a.definition).replace(/;\s*$/, '') + ';'); emit(`ALTER TABLE ${table(o)} ${a.enabled === 'D' ? 'DISABLE' : a.enabled === 'A' ? 'ENABLE ALWAYS' : a.enabled === 'R' ? 'ENABLE REPLICA' : 'ENABLE'} TRIGGER ${quote(String(a.name))};`); break;
      case 'Views': emit(`CREATE OR REPLACE VIEW ${q} AS ${String(a.definition).replace(/;\s*$/, '')};`); break;
      case 'Materialized Views': emit(`CREATE MATERIALIZED VIEW ${q} AS ${String(a.definition).replace(/;\s*$/, '')} WITH NO DATA;`); warnings.push(`${o.name}: materialized view needs REFRESH before reading.`); break;
      case 'Sequences': if (a.identityOwned) break; emit(`CREATE SEQUENCE ${q} AS ${a.type} INCREMENT BY ${a.increment} MINVALUE ${a.min} MAXVALUE ${a.max} START WITH ${a.start} CACHE ${a.cache} ${a.cycle ? 'CYCLE' : 'NO CYCLE'};`); break;
      case 'Types': if (a.kind === 'e') emit(`CREATE TYPE ${q} AS ENUM (${(a.labels as string[]).map(literal).join(', ')});`); else if (a.kind === 'd') { block(d, 'Domain constraints are not yet generated.'); } else block(d, 'Composite/range/aggregate types require manual DDL.'); break;
      case 'Extensions': emit(`CREATE EXTENSION IF NOT EXISTS ${quote(o.name)} WITH SCHEMA ${quote(o.schema)} VERSION ${literal(String(a.version))};`); break;
      case 'Grants': emit(`GRANT ${a.privilege} ON ${a.sequence ? 'SEQUENCE' : 'TABLE'} ${table(o)} TO ${a.grantee === 'PUBLIC' ? 'PUBLIC' : quote(String(a.grantee))}${a.grantable ? ' WITH GRANT OPTION' : ''};`); break;
      case 'RLS Policies': { const cmds: Record<string,string> = { '*':'ALL',r:'SELECT',a:'INSERT',w:'UPDATE',d:'DELETE' }; emit(`CREATE POLICY ${quote(String(a.name))} ON ${table(o)} AS ${a.permissive ? 'PERMISSIVE' : 'RESTRICTIVE'} FOR ${cmds[String(a.command)]} TO ${(a.roles as string[]).map(r => r === 'PUBLIC' ? r : quote(r)).join(', ')}${a.using ? ` USING (${a.using})` : ''}${a.check ? ` WITH CHECK (${a.check})` : ''};`); break; }
      default: block(d, `${o.objectType} synchronization requires manual review.`);
    }
  };
  const active = differences.filter(d => d.status !== 'identical' && (!options.extrasOnly || d.status === 'extra'));
  for (const d of ordered(active.filter(d => d.status !== 'extra'))) {
    const o = d.source; if (!o) continue;
    preview.push(`-- ${o.objectType}: ${o.schema}.${o.name}`.replace(/[\r\n]/g, ' '));
    if (d.status === 'missing') create(d,o);
    else if (o.objectType === 'Tables') {
      for (const c of d.columns) {
        const s = c.source, t = c.target, tq = qualified(o);
        if (c.status === 'missing' && s) {
          if (!s.nullable && s.default === null && !s.identity && !s.generated) { emit(`ALTER TABLE ${tq} ADD COLUMN IF NOT EXISTS ${column({...s,nullable:true})};`); block(d, `${s.name}: backfill required before SET NOT NULL.`); }
          else emit(`ALTER TABLE ${tq} ADD COLUMN IF NOT EXISTS ${column(s)};`);
        } else if (c.status === 'extra') emit(`ALTER TABLE ${tq} DROP COLUMN IF EXISTS ${quote(c.name)};`, true);
        else if (s && t && c.status === 'modified') {
          const cq = `ALTER TABLE ${tq} ALTER COLUMN ${quote(c.name)}`;
          for (const change of c.changes) {
            switch(change.attribute) {
              case 'type': {
                const dependents = target.objects.filter(x => x.dependsOn.includes(o.key) && ['Views','Materialized Views','Functions'].includes(x.objectType));
                if (dependents.length) block(d, `Type change has dependent objects: ${dependents.map(x=>x.name).join(', ')}.`);
                if (t.default !== null) emit(`${cq} DROP DEFAULT;`);
                emit(`${cq} TYPE ${s.type} USING ${quote(c.name)}::${s.type};`, true);
                if (s.default !== null) emit(`${cq} SET DEFAULT ${s.default};`);
                warnings.push(`${o.name}.${c.name}: type conversion may rewrite the table and lose data.`); break;
              }
              case 'nullable': if (!s.nullable) emit(`DO $precheck$ BEGIN IF EXISTS (SELECT 1 FROM ${tq} WHERE ${quote(c.name)} IS NULL) THEN RAISE EXCEPTION 'NULL rows prevent SET NOT NULL'; END IF; END $precheck$;`); emit(`${cq} ${s.nullable ? 'DROP' : 'SET'} NOT NULL;`); break;
              case 'default': if (!s.generated && !s.identity) emit(`${cq} ${s.default === null ? 'DROP DEFAULT' : `SET DEFAULT ${s.default}`};`); break;
              case 'identity': if (t.identity) emit(`${cq} DROP IDENTITY IF EXISTS;`, true); if (s.identity) emit(`${cq} ADD GENERATED ${s.identity === 'a' ? 'ALWAYS' : 'BY DEFAULT'} AS IDENTITY;`); break;
              case 'comment': emit(`COMMENT ON COLUMN ${tq}.${quote(c.name)} IS ${s.comment === null ? 'NULL' : literal(s.comment)};`); break;
              case 'generated': case 'collation': case 'position': block(d, `${c.name}: ${change.attribute} change requires manual migration.`); break;
            }
          }
        }
      }
      for (const c of d.changes.filter(c=>!c.attribute.startsWith('column.'))) {
        if (c.attribute === 'rls') emit(`ALTER TABLE ${qualified(o)} ${o.attributes.rls ? 'ENABLE' : 'DISABLE'} ROW LEVEL SECURITY;`, !o.attributes.rls);
        else if (c.attribute === 'forceRls') emit(`ALTER TABLE ${qualified(o)} ${o.attributes.forceRls ? 'FORCE' : 'NO FORCE'} ROW LEVEL SECURITY;`, !o.attributes.forceRls);
        else if (c.attribute !== 'comment') block(d, `${c.attribute} change requires manual migration.`);
      }
    } else if (o.objectType === 'Sequences') {
      if (!o.attributes.identityOwned) emit(`ALTER SEQUENCE ${qualified(o)} AS ${o.attributes.type} INCREMENT BY ${o.attributes.increment} MINVALUE ${o.attributes.min} MAXVALUE ${o.attributes.max} START WITH ${o.attributes.start} CACHE ${o.attributes.cache} ${o.attributes.cycle ? 'CYCLE' : 'NO CYCLE'};`);
    } else if (o.objectType === 'Types' && o.attributes.kind === 'e' && d.target) {
      const labels = o.attributes.labels as string[], old = d.target.attributes.labels as string[];
      if (old.some(v=>!labels.includes(v)) || old.filter(v=>labels.includes(v)).join('\0') !== labels.filter(v=>old.includes(v)).join('\0')) block(d,'Enum removal/reordering requires a type rebuild.');
      else for (let i=0;i<labels.length;i++) { const v=labels[i]; if (!v || old.includes(v)) continue; const next = labels.slice(i+1).find(x=>old.includes(x)); emit(`ALTER TYPE ${qualified(o)} ADD VALUE IF NOT EXISTS ${literal(v)}${next ? ` BEFORE ${literal(next)}` : ''};`); }
    } else if (['Functions','Procedures','Views'].includes(o.objectType)) create(d,o);
    else { const sql = d.target && drop(d.target); if (sql) { emit(sql,true); create(d,o); } else block(d, `${o.objectType} modification requires manual review.`); }
    if (o.objectType === 'Tables' && d.status === 'missing') {
      if (o.attributes.rls) emit(`ALTER TABLE ${qualified(o)} ENABLE ROW LEVEL SECURITY;`);
      if (o.attributes.forceRls) emit(`ALTER TABLE ${qualified(o)} FORCE ROW LEVEL SECURITY;`);
      for (const c of o.columns) if (c.comment !== null) emit(`COMMENT ON COLUMN ${qualified(o)}.${quote(c.name)} IS ${literal(c.comment)};`);
      if (o.attributes.options) block(d,'Table storage parameters require manual review.');
    }
    if (o.attributes.comment !== null && o.attributes.comment !== undefined && ['Tables','Views','Materialized Views','Sequences','Types','Schemas'].includes(o.objectType)) emit(`COMMENT ON ${o.objectType === 'Tables' ? 'TABLE' : o.objectType === 'Schemas' ? 'SCHEMA' : o.objectType === 'Materialized Views' ? 'MATERIALIZED VIEW' : o.objectType.slice(0,-1).toUpperCase()} ${o.objectType === 'Schemas' ? quote(o.name) : qualified(o)} IS ${literal(String(o.attributes.comment))};`);
  }
  // Ownership is applied after tables, never before dependent columns exist.
  for (const d of active.filter(d=>d.source?.objectType === 'Sequences' && d.source.attributes.ownedBy && !d.source.attributes.identityOwned)) {
    const o=d.source; if (!o) continue; const owned=o.attributes.ownedBy as {schema:string;table:string;column:string}; emit(`ALTER SEQUENCE ${qualified(o)} OWNED BY ${quote(owned.schema)}.${quote(owned.table)}.${quote(owned.column)};`);
  }
  for (const d of ordered(active.filter(d=>d.status === 'extra')).reverse()) {
    if (!d.target) continue;
    const dependents = target.objects.filter(o=>o.dependsOn.includes(d.key)).map(o=>`${o.schema}.${o.name}`);
    if (dependents.length) warnings.push(`${d.name} dependents: ${dependents.join(', ')}. No CASCADE is generated.`);
    const sql = drop(d.target); if (sql) emit(sql,true); else block(d,`${d.objectType} removal requires manual review.`);
  }
  const label = (s:string)=>s.replace(/[\r\n]/g,' ');
  return { sql: `-- PostgreSQL Object Lifecycle Pipeline\n-- Source: ${label(source.database)} | Target: ${label(target.database)}\n-- Direction: ${label(options.direction ?? 'Source → Target')}\n-- Generated: ${new Date().toISOString()}\n-- Review lock risk and take a backup before applying.\nBEGIN;\nSET LOCAL lock_timeout = '5s';\nSET LOCAL statement_timeout = '60s';\n${preview.join('\n')}\nCOMMIT;`, statements, warnings, blockers, destructive };
}
