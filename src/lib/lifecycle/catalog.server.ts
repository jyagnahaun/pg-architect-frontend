import type pg from 'pg';
import { objectKey, type DbObject, type ObjectType, type Snapshot } from './model';
import { withClient } from '@/lib/pg-pool.server';

export async function introspect(connectionString: string): Promise<Snapshot> {
  return withClient(connectionString, async client => {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    try {
      await client.query("SET LOCAL statement_timeout = '30000'");
      await client.query("SET LOCAL search_path = pg_catalog");
      return await catalog(client);
    } finally { await client.query('ROLLBACK'); }
  }, 30000);
}
export async function catalog(client: pg.Client): Promise<Snapshot> {
  const objects: DbObject[] = [];
  const info = (await client.query('SELECT current_database() AS database, version() AS version')).rows[0];
  const add = (type: ObjectType, schema: string, name: string, attributes: Record<string, unknown>, dependsOn: string[] = []) => {
    const o: DbObject = { key: objectKey(type, schema, name), objectType: type, schema, name, attributes, columns: [], dependsOn }; objects.push(o); return o;
  };
  const ns = `n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg\\_%'`;
  const schemas = await client.query(`SELECT n.nspname, pg_get_userbyid(n.nspowner) AS owner, obj_description(n.oid,'pg_namespace') AS comment FROM pg_namespace n WHERE ${ns} AND has_schema_privilege(n.oid,'USAGE')`);
  for (const r of schemas.rows) add('Schemas', r.nspname, r.nspname, { owner: r.owner, comment: r.comment });
  const relations = await client.query(`SELECT c.oid::int, n.nspname AS schema, c.relname AS name, c.relkind, c.relpersistence, c.relrowsecurity AS rls, c.relforcerowsecurity AS forceRls, c.reloptions AS options, pg_get_userbyid(c.relowner) AS owner, obj_description(c.oid,'pg_class') AS comment, c.reltuples::float8 AS rows,
    CASE WHEN c.relkind='p' THEN pg_get_partkeydef(c.oid) END AS partitionkey, CASE WHEN c.relispartition THEN pg_get_expr(c.relpartbound,c.oid) END AS partitionbound,
    CASE WHEN c.relkind IN ('v','m') THEN pg_get_viewdef(c.oid,false) END AS definition,
    ARRAY(SELECT pn.nspname||'.'||pc.relname FROM pg_inherits i JOIN pg_class pc ON pc.oid=i.inhparent JOIN pg_namespace pn ON pn.oid=pc.relnamespace WHERE i.inhrelid=c.oid ORDER BY i.inhseqno) AS parents
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE ${ns} AND c.relkind IN ('r','p','v','m','S') AND has_schema_privilege(n.oid,'USAGE')`);
  const byOid = new Map<number, DbObject>();
  for (const r of relations.rows) {
    const { oid, schema, name, relkind, ...attributes } = r;
    const type: ObjectType = relkind === 'v' ? 'Views' : relkind === 'm' ? 'Materialized Views' : relkind === 'S' ? 'Sequences' : 'Tables';
    byOid.set(oid, add(type, schema, name, { ...attributes, relkind }, [objectKey('Schemas', schema, schema)]));
  }
  const cols = await client.query(`SELECT a.attrelid::int AS oid, a.attname AS name, format_type(a.atttypid,a.atttypmod) AS type, NOT a.attnotnull AS nullable, pg_get_expr(d.adbin,d.adrelid) AS default, a.attidentity AS identity, a.attgenerated AS generated, CASE WHEN a.attcollation <> t.typcollation THEN cn.nspname||'.'||co.collname END AS collation, col_description(a.attrelid,a.attnum) AS comment, a.attnum AS position FROM pg_attribute a JOIN pg_type t ON t.oid=a.atttypid LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum LEFT JOIN pg_collation co ON co.oid=a.attcollation LEFT JOIN pg_namespace cn ON cn.oid=co.collnamespace WHERE a.attrelid=ANY($1::oid[]) AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attrelid,a.attnum`, [[...byOid.keys()]]);
  for (const { oid, ...c } of cols.rows) byOid.get(oid)?.columns.push(c);
  const constraints = await client.query(`SELECT con.conrelid::int AS oid, con.conname AS name, con.contype AS kind, con.convalidated AS validated, pg_get_constraintdef(con.oid,false) AS definition, con.confrelid::int AS referenced, obj_description(con.oid,'pg_constraint') AS comment FROM pg_constraint con WHERE con.conrelid=ANY($1::oid[])`, [[...byOid.keys()]]);
  const constraintIndexes = new Set<number>();
  for (const r of constraints.rows) { const table = byOid.get(r.oid); if (!table) continue; const ref = byOid.get(r.referenced); add('Constraints', table.schema, `${table.name}.${r.name}`, { table: table.name, name: r.name, kind: r.kind, validated: r.validated, definition: r.definition, comment: r.comment }, [table.key, ...(ref ? [ref.key] : [])]); }
  const ci = await client.query(`SELECT conindid::int AS oid FROM pg_constraint WHERE contype IN ('p','u','x') AND conrelid=ANY($1::oid[])`, [[...byOid.keys()]]); ci.rows.forEach(r => constraintIndexes.add(r.oid));
  const indexes = await client.query(`SELECT i.indexrelid::int AS idx, i.indrelid::int AS oid, c.relname AS name, pg_get_indexdef(i.indexrelid) AS definition, obj_description(c.oid,'pg_class') AS comment FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid WHERE i.indrelid=ANY($1::oid[])`, [[...byOid.keys()]]);
  for (const r of indexes.rows) { const t = byOid.get(r.oid); if (t && !constraintIndexes.has(r.idx)) add('Indexes', t.schema, r.name, { table: t.name, definition: r.definition, comment: r.comment }, [t.key]); }
  const routines = await client.query(`SELECT p.oid::int, n.nspname AS schema, p.proname AS name, pg_get_function_identity_arguments(p.oid) AS signature, p.prokind AS kind, CASE WHEN p.prokind IN ('f','p') THEN pg_get_functiondef(p.oid) END AS definition, pg_get_userbyid(p.proowner) AS owner, obj_description(p.oid,'pg_proc') AS comment FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE ${ns}`);
  for (const r of routines.rows) add(r.kind === 'p' ? 'Procedures' : r.kind === 'a' ? 'Aggregates' : 'Functions', r.schema, `${r.name}(${r.signature})`, { name: r.name, signature: r.signature, definition: r.definition, owner: r.owner, comment: r.comment }, [objectKey('Schemas', r.schema, r.schema)]);
  const triggers = await client.query(`SELECT t.tgrelid::int AS oid, t.tgname AS name, pg_get_triggerdef(t.oid,false) AS definition, t.tgenabled AS enabled, t.tgfoid::int AS functionoid, obj_description(t.oid,'pg_trigger') AS comment FROM pg_trigger t WHERE NOT t.tgisinternal AND t.tgrelid=ANY($1::oid[])`, [[...byOid.keys()]]);
  for (const r of triggers.rows) { const t = byOid.get(r.oid), f = routines.rows.find(f => f.oid === r.functionoid); if (t) add('Triggers', t.schema, `${t.name}.${r.name}`, { table: t.name, name: r.name, definition: r.definition, enabled: r.enabled, comment: r.comment }, [t.key, ...(f ? [objectKey('Functions', f.schema, `${f.name}(${f.signature})`)] : [])]); }
  const sequences = await client.query(`SELECT seqrelid::int AS oid, format_type(seqtypid,NULL) AS type, seqstart::text AS start, seqincrement::text AS increment, seqmax::text AS max, seqmin::text AS min, seqcache::text AS cache, seqcycle AS cycle FROM pg_sequence WHERE seqrelid=ANY($1::oid[])`, [[...byOid.keys()]]);
  for (const { oid, ...r } of sequences.rows) { const o = byOid.get(oid); if (o) Object.assign(o.attributes, r); }
  const ownership = await client.query(`SELECT d.objid::int AS oid, n.nspname AS schema, c.relname AS table, a.attname AS column, d.deptype FROM pg_depend d JOIN pg_class c ON c.oid=d.refobjid JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum=d.refobjsubid WHERE d.classid='pg_class'::regclass AND d.refclassid='pg_class'::regclass AND d.deptype IN ('a','i') AND d.objid=ANY($1::oid[])`, [[...byOid.keys()]]);
  for (const r of ownership.rows) { const o = byOid.get(r.oid); if (o?.objectType === 'Sequences') Object.assign(o.attributes, { ownedBy: { schema: r.schema, table: r.table, column: r.column }, identityOwned: r.deptype === 'i' }); }
  const types = await client.query(`SELECT t.oid::int, n.nspname AS schema, t.typname AS name, t.typtype AS kind, format_type(t.typbasetype,t.typtypmod) AS base, t.typnotnull AS notnull, t.typdefault AS default, obj_description(t.oid,'pg_type') AS comment, ARRAY(SELECT enumlabel::text FROM pg_enum e WHERE e.enumtypid=t.oid ORDER BY enumsortorder) AS labels, t.typrelid::int AS relationoid FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace LEFT JOIN pg_class c ON c.oid=t.typrelid WHERE ${ns} AND t.typtype IN ('e','d','c','r','m') AND (t.typrelid=0 OR c.relkind='c')`);
  for (const r of types.rows) { const { oid, schema, name, relationoid, ...attr } = r; add('Types', schema, name, attr, [objectKey('Schemas', schema, schema)]); }
  const extensions = await client.query(`SELECT e.extname AS name, n.nspname AS schema, e.extversion AS version FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace`);
  for (const r of extensions.rows) add('Extensions', r.schema, r.name, { version: r.version });
  const policies = await client.query(`SELECT p.polrelid::int AS oid, p.polname AS name, p.polcmd AS command, p.polpermissive AS permissive, ARRAY(SELECT (CASE WHEN role=0 THEN 'PUBLIC' ELSE pg_get_userbyid(role) END)::text FROM unnest(p.polroles) role ORDER BY role) AS roles, pg_get_expr(p.polqual,p.polrelid) AS using, pg_get_expr(p.polwithcheck,p.polrelid) AS check FROM pg_policy p WHERE p.polrelid=ANY($1::oid[])`, [[...byOid.keys()]]);
  for (const { oid, name, ...r } of policies.rows) { const t = byOid.get(oid); if (t) add('RLS Policies', t.schema, `${t.name}.${name}`, { table: t.name, name, ...r }, [t.key]); }
  const grants = await client.query(`SELECT c.oid::int, CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END AS grantee, a.privilege_type AS privilege, a.is_grantable AS grantable FROM pg_class c CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) a WHERE c.oid=ANY($1::oid[]) ORDER BY c.oid,grantee,privilege`, [[...byOid.keys()]]);
  for (const r of grants.rows) { const t = byOid.get(r.oid); if (t && r.grantee !== t.attributes.owner) add('Grants', t.schema, `${t.name}:${r.grantee}:${r.privilege}`, { table: t.name, grantee: r.grantee, privilege: r.privilege, grantable: r.grantable, sequence: t.objectType === 'Sequences' }, [t.key]); }
  const collations = await client.query(`SELECT n.nspname AS schema, c.collname AS name, c.collprovider AS provider, c.collcollate AS collate, c.collctype AS ctype FROM pg_collation c JOIN pg_namespace n ON n.oid=c.collnamespace WHERE ${ns}`);
  for (const { schema, name, ...r } of collations.rows) add('Collations', schema, name, r);
  const roles = await client.query(`SELECT rolname AS name, rolsuper AS superuser, rolinherit AS inherit, rolcreaterole AS createrole, rolcreatedb AS createdb, rolcanlogin AS login, rolreplication AS replication, rolbypassrls AS bypassrls FROM pg_roles WHERE rolname NOT LIKE 'pg\\_%'`);
  for (const { name, ...r } of roles.rows) add('Roles', '', name, r);
  const defaults = await client.query(`SELECT pg_get_userbyid(d.defaclrole) AS role, COALESCE(n.nspname,'') AS schema, d.defaclobjtype AS kind, d.defaclacl::text AS acl FROM pg_default_acl d LEFT JOIN pg_namespace n ON n.oid=d.defaclnamespace`);
  for (const { schema, role, kind, acl } of defaults.rows) add('Default Privileges', schema, `${role}:${kind}`, { role, kind, acl });
  const events = await client.query(`SELECT evtname AS name, evtevent AS event, evtenabled AS enabled, evtfoid::regprocedure::text AS function, evttags AS tags FROM pg_event_trigger`);
  for (const { name, ...r } of events.rows) add('Event Triggers', '', name, r);
  const rules = await client.query(`SELECT r.ev_class::int AS oid, r.rulename AS name, pg_get_ruledef(r.oid,false) AS definition FROM pg_rewrite r WHERE r.rulename <> '_RETURN' AND r.ev_class=ANY($1::oid[])`, [[...byOid.keys()]]);
  for (const r of rules.rows) { const t = byOid.get(r.oid); if (t) add('Rules', t.schema, `${t.name}.${r.name}`, { table: t.name, name: r.name, definition: r.definition }, [t.key]); }
  // Catalog dependencies for view rewrites; OIDs are resolved to stable object identities.
  const deps = await client.query(`SELECT r.ev_class::int AS oid, d.refobjid::int AS ref FROM pg_rewrite r JOIN pg_depend d ON d.objid=r.oid AND d.classid='pg_rewrite'::regclass AND d.refclassid='pg_class'::regclass WHERE r.ev_class=ANY($1::oid[])`, [[...byOid.keys()]]);
  for (const r of deps.rows) { const o = byOid.get(r.oid), ref = byOid.get(r.ref); if (o && ref && o !== ref && !o.dependsOn.includes(ref.key)) o.dependsOn.push(ref.key); }
  return { ...info, capturedAt: new Date().toISOString(), objects, warnings: ['Roles are metadata-only; role passwords and memberships are not synchronized.', 'Aggregates, ranges/composites, default privileges and collations are compared but require manual SQL review.', 'Only schemas accessible to the connected role are included. Extension-owned objects may need manual review.'] };
}
