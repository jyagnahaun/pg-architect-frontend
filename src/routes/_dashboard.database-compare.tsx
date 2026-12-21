import { createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMemo, useState } from 'react';
import { ArrowRight, GitCompareArrows, RefreshCw, Search, ChevronRight, ChevronDown, Check, Copy, Download, Maximize2, ShieldCheck, AlertTriangle, Database, History, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useConnectionStore } from '@/stores/connection.store';
import { getAuthToken } from '@/lib/api';
import { compareDatabases, previewMigration, applyMigration, comparisonHistory } from '@/lib/lifecycle/lifecycle.functions';
import { compareSnapshots } from '@/lib/lifecycle/diff';
import { generateScript } from '@/lib/lifecycle/sql';
import { defaultRules, objectTypes, type Comparison, type Difference, type Script, type Status } from '@/lib/lifecycle/model';
import { downloadBlob } from '@/lib/query-builder/api';
import { toast } from 'sonner';

export const Route=createFileRoute('/_dashboard/database-compare')({head:()=>({meta:[{title:'PostgreSQL Object Lifecycle Pipeline — SchemaPilot'},{name:'description',content:'Compare PostgreSQL schema objects, inspect column differences, and review safe synchronization scripts.'},{property:'og:title',content:'PostgreSQL Object Lifecycle Pipeline — SchemaPilot'},{property:'og:description',content:'Dependency-aware PostgreSQL comparison and synchronization.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),component:ComparisonPage});
const statusClass:Record<Status,string>={identical:'text-success bg-success/10',missing:'text-accent bg-accent/10',modified:'text-warning bg-warning/10',extra:'text-danger bg-danger/10'};
const pretty=(v:unknown)=>v===null||v===undefined?'—':typeof v==='object'?JSON.stringify(v):String(v);
function SqlView({sql, maxHeight = 550, isDanger = false}:{sql:string; maxHeight?: number; isDanger?: boolean}) { return <div className="overflow-auto bg-bg-base font-mono text-xs leading-6 p-3 border border-border-subtle rounded-md" style={{ maxHeight: `${maxHeight}px` }}><pre>{sql.split('\n').map((line,i)=><div key={i} className="flex min-w-max"><span className="select-none w-8 shrink-0 text-text-muted text-[11px]">{i+1}</span><span className={line.trim().startsWith('--')?'text-text-muted':isDanger||line.trim().startsWith('DROP')?'text-danger':/^(BEGIN|COMMIT|ALTER|CREATE|DROP|GRANT|REVOKE|SET|ADD)/.test(line.trim())?'text-accent':'text-text-primary'}>{line||' '}</span></div>)}</pre></div>; }

function SearchableConnectionSelect({
  label,
  value,
  onChange,
  connections,
  placeholder = 'Select PostgreSQL connection',
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
  connections: Array<{ id: string; label: string; database?: string; host?: string }>;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const selected = connections.find((c) => c.id === value);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return connections;
    return connections.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        (c.database && c.database.toLowerCase().includes(q)) ||
        (c.host && c.host.toLowerCase().includes(q)),
    );
  }, [connections, search]);

  return (
    <div className="flex-1 min-w-52 space-y-2">
      <span className="text-xs text-text-muted block">{label}</span>
      <Popover open={open} onOpenChange={(v) => { setOpen(v); if (!v) setSearch(''); }}>
        <PopoverTrigger asChild>
          <button
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-label={label}
            className="h-10 w-full bg-bg-base border border-border-subtle rounded-md px-3 text-sm flex items-center justify-between text-left hover:border-text-muted/40 focus:outline-none focus:ring-1 focus:ring-accent transition"
          >
            <span className={`truncate ${selected ? 'text-text-primary font-medium' : 'text-text-muted'}`}>
              {selected ? `${selected.label} · ${selected.database}` : placeholder}
            </span>
            <ChevronDown className={`size-4 text-text-muted shrink-0 ml-2 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={4}
          className="w-[var(--radix-popover-trigger-width)] min-w-[280px] p-2 bg-[#0e131f] border border-border-subtle rounded-md shadow-2xl z-50 text-text-primary"
        >
          <div className="relative mb-2">
            <Search className="size-3.5 absolute left-2.5 top-2.5 text-text-muted pointer-events-none" />
            <Input
              placeholder="Search connections..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pl-8 pr-7 text-xs bg-bg-base border-border-subtle rounded-md w-full"
              autoFocus
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-2 text-text-muted hover:text-text-primary text-xs"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <div className="max-h-56 overflow-y-auto space-y-0.5 pr-1">
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
                setSearch('');
              }}
              className={`w-full text-left px-2.5 py-1.5 rounded text-xs flex items-center justify-between transition ${
                !value ? 'bg-accent/15 text-accent font-medium' : 'text-text-muted hover:bg-white/5 hover:text-text-primary'
              }`}
            >
              <span>{placeholder}</span>
              {!value && <Check className="size-3.5 shrink-0" />}
            </button>
            {filtered.map((c) => {
              const isSelected = c.id === value;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onChange(c.id);
                    setOpen(false);
                    setSearch('');
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded text-xs flex items-center justify-between transition ${
                    isSelected ? 'bg-accent/15 text-accent font-medium' : 'text-text-primary hover:bg-white/5'
                  }`}
                >
                  <div className="truncate pr-2">
                    <span className="font-medium text-text-primary">{c.label}</span>
                    {c.database && <span className="text-text-muted ml-1.5">· {c.database}</span>}
                  </div>
                  {isSelected && <Check className="size-3.5 text-accent shrink-0 ml-2" />}
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="py-4 text-center text-xs text-text-muted">
                No connections match &ldquo;{search}&rdquo;
              </div>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
function ComparisonPage() {
 const connections=useConnectionStore(s=>s.connections).filter(c=>!c.dbType||c.dbType==='postgresql');
 const [sourceId,setSourceId]=useState(''),[targetId,setTargetId]=useState(''),[comparison,setComparison]=useState<Comparison|null>(null),[rules,setRules]=useState(defaultRules);
 const [reverse,setReverse]=useState(false),[type,setType]=useState('Tables'),[status,setStatus]=useState('all'),[search,setSearch]=useState(''),[prefix,setPrefix]=useState(''),[selected,setSelected]=useState<string[]>([]),[expanded,setExpanded]=useState<string|null>(null),[columnStatus,setColumnStatus]=useState('all');
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[script,setScript]=useState<Script|null>(null),[destructive,setDestructive]=useState(false),[extrasOnly,setExtrasOnly]=useState(false),[confirmation,setConfirmation]=useState(''),[confirmOpen,setConfirmOpen]=useState(false),[fullscreen,setFullscreen]=useState(false),[page,setPage]=useState(0),[saved,setSaved]=useState<Comparison[]>([]),[historyOpen,setHistoryOpen]=useState(false);
 const compare=useServerFn(compareDatabases),preview=useServerFn(previewMigration),apply=useServerFn(applyMigration),history=useServerFn(comparisonHistory);
 const diffs=useMemo(()=>comparison?compareSnapshots(reverse?comparison.target:comparison.source,reverse?comparison.source:comparison.target,rules):[],[comparison,reverse,rules]);
 const counts=useMemo(()=>Object.fromEntries(['all','identical','modified','missing','extra'].map(s=>[s,diffs.filter(d=>s==='all'||d.status===s).length])),[diffs]);
 const prefixes=useMemo(()=>{const m=new Map<string,number>(); diffs.filter(d=>d.objectType==='Tables'&&d.name.includes('_')).forEach(d=>{const p=d.name.split('_')[0]+'_';m.set(p,(m.get(p)??0)+1);});return [...m].sort((a,b)=>b[1]-a[1]).slice(0,12);},[diffs]);
 const statusRank: Record<Status, number> = { modified: 0, missing: 1, extra: 2, identical: 10 };
 const filtered=useMemo(() => {
   return diffs
     .filter(d=>d.objectType===type&&(status==='all'||d.status===status)&&(!prefix||d.name.startsWith(prefix))&&`${d.schema}.${d.name}`.toLowerCase().includes(search.toLowerCase()))
     .sort((a, b) => {
       const aDiff = a.status !== 'identical';
       const bDiff = b.status !== 'identical';
       if (aDiff && !bDiff) return -1;
       if (!aDiff && bDiff) return 1;
       const rankA = statusRank[a.status] ?? 5;
       const rankB = statusRank[b.status] ?? 5;
       if (rankA !== rankB) return rankA - rankB;
       return a.name.localeCompare(b.name);
     });
 }, [diffs, type, status, prefix, search]);
 const rows=filtered.slice(page*75,(page+1)*75);
 const targetName=comparison?(reverse?comparison.source.database:comparison.target.database):connections.find(c=>c.id===targetId)?.database;
 function invalidate(){setScript(null);setError('');setPage(0);setExpanded(null);setSelected([]);}
 function authHeaders(): Record<string, string> {
   const token = getAuthToken();
   return token ? { Authorization: `Bearer ${token}` } : {};
 }
 async function runCompare(){if(!sourceId||!targetId)return;setBusy('Inspecting both databases in read-only snapshots…');setError('');setScript(null);try{const c=JSON.parse(await compare({data:{sourceId,targetId,rules},headers:authHeaders()})) as Comparison;setComparison(c);setSelected(c.differences.filter(d=>d.status!=='identical').map(d=>d.key));setPage(0);}catch(e){setError(e instanceof Error?e.message:'Comparison failed');}finally{setBusy('');}}
 async function build(extras=false){setBusy('Generating dependency-ordered SQL…');setError('');setExtrasOnly(extras);try{if(!comparison)return;const p=await preview({data:{id:comparison.id,keys:selected,reverse,destructive,extrasOnly:extras},headers:authHeaders()});setScript(p);}catch(e){setError(e instanceof Error?e.message:'Preview failed');}finally{setBusy('');}}
 async function execute(dryRun:boolean){if(!comparison)return;setBusy(dryRun?'Checking script; all changes will be rolled back…':'Applying changes and re-comparing…');setError('');try{const result=JSON.parse(await apply({data:{id:comparison.id,keys:selected,reverse,destructive,extrasOnly,confirmation,dryRun},headers:authHeaders()})) as {result:string;comparison:Comparison;remaining:number};setComparison(result.comparison);setConfirmOpen(false);setScript(null);toast.success(`${result.result}. ${result.remaining} differences remain.`);}catch(e){setError(e instanceof Error?e.message:'Apply failed');}finally{setBusy('');}}
 function exportFile(format:'sql'|'json'|'md'){if(format==='sql'&&script)downloadBlob(new Blob([script.sql],{type:'text/plain'}),'schema-sync.sql');else if(comparison)downloadBlob(new Blob([format==='json'?JSON.stringify({...comparison,source:{...comparison.source,database:comparison.source.database},target:{...comparison.target,database:comparison.target.database}},null,2):`# PostgreSQL comparison\n\n| Object | Status | Risk |\n|---|---|---|\n${diffs.map(d=>`| ${d.schema}.${d.name.replace(/\|/g,'\\|')} | ${d.status} | ${d.severity} |`).join('\n')}`],{type:'text/plain'}),`comparison.${format}`);}
 function getSingleObjectSql(d: Difference, comp: Comparison | null) {
   if (!comp) return { applySql: '', deleteSql: '' };
   let applySql = '';
   try {
     const src = reverse ? comp.target : comp.source;
     const tgt = reverse ? comp.source : comp.target;
     const s = generateScript([d], src, tgt, { destructive: true });
     applySql = s.statements.join('\n');
   } catch {
     applySql = '-- Could not generate apply query automatically';
   }
   const qName = `"${d.schema}"."${d.name}"`;
   const stmts: string[] = [];
   if (d.objectType === 'Tables') {
     if (d.status === 'missing' || d.status === 'extra') {
       stmts.push(`DROP TABLE IF EXISTS ${qName} CASCADE;`);
     } else {
       for (const c of d.columns) {
         if (c.status === 'missing' || c.status === 'extra') {
           stmts.push(`ALTER TABLE ${qName} DROP COLUMN IF EXISTS "${c.name}";`);
         } else if (c.status === 'modified' && c.target) {
           stmts.push(`ALTER TABLE ${qName} ALTER COLUMN "${c.name}" TYPE ${c.target.type};`);
         }
       }
       if (!stmts.length) {
         stmts.push(`DROP TABLE IF EXISTS ${qName} CASCADE;`);
       }
     }
   } else if (d.objectType === 'Views') {
     stmts.push(`DROP VIEW IF EXISTS ${qName} CASCADE;`);
   } else if (d.objectType === 'Materialized Views') {
     stmts.push(`DROP MATERIALIZED VIEW IF EXISTS ${qName} CASCADE;`);
   } else if (d.objectType === 'Indexes') {
     stmts.push(`DROP INDEX IF EXISTS ${qName};`);
   } else if (d.objectType === 'Functions' || d.objectType === 'Procedures') {
     stmts.push(`DROP ${d.objectType === 'Functions' ? 'FUNCTION' : 'PROCEDURE'} IF EXISTS ${qName};`);
   } else if (d.objectType === 'Triggers') {
     const tbl = d.source?.attributes.table || d.target?.attributes.table;
     stmts.push(`DROP TRIGGER IF EXISTS "${d.name}" ON "${d.schema}"."${tbl}";`);
   } else if (d.objectType === 'Constraints') {
     const tbl = d.source?.attributes.table || d.target?.attributes.table;
     stmts.push(`ALTER TABLE "${d.schema}"."${tbl}" DROP CONSTRAINT IF EXISTS "${d.name}";`);
   } else {
     stmts.push(`DROP ${d.objectType.replace(/s$/, '').toUpperCase()} IF EXISTS ${qName};`);
   }
   return {
     applySql: applySql || '-- No changes to apply',
     deleteSql: stmts.join('\n') || '-- No delete query required',
   };
 }

 function detail(d:Difference){const {applySql,deleteSql}=getSingleObjectSql(d,comparison);const columns=d.columns.filter(c=>columnStatus==='all'||c.status===columnStatus).sort((a,b)=>{const aDiff=a.status!=='identical';const bDiff=b.status!=='identical';if(aDiff&&!bDiff)return -1;if(!aDiff&&bDiff)return 1;return a.name.localeCompare(b.name);}),o=d.source??d.target;const childCounts=(t:string)=>(reverse?comparison?.target:comparison?.source)?.objects.filter(x=>x.objectType===t&&x.dependsOn.includes(d.key)).length??0;const missing=d.dependsOn.filter(k=>!(reverse?comparison?.source:comparison?.target)?.objects.some(x=>x.key===k));return <div className="bg-bg-base p-5 border-b border-border-subtle space-y-4"><div className="flex flex-wrap gap-3 items-center text-xs"><span className="font-mono text-accent">{d.schema}</span><span>{d.objectType} · {d.columns.length} columns</span><span className={d.severity==='Destructive'?'text-danger':'text-warning'}>Risk: {d.severity}</span><span>Action: {d.status==='missing'?'Create object':d.status==='extra'?'Remove extra object':d.status==='identical'?'No change':'Alter changed attributes'}</span></div><div className="flex flex-wrap gap-4 text-xs text-text-muted"><span>{childCounts('Constraints')} constraints</span><span>{childCounts('Indexes')} indexes</span><span>{childCounts('Triggers')} triggers</span><span className={missing.length?'text-warning':'text-success'}>{missing.length?`${missing.length} prerequisites missing`:'Prerequisites satisfied'}</span></div>{d.columns.length>0?<><h3 className="text-sm font-semibold">Column Comparison Matrix</h3><div className="flex flex-wrap gap-1">{['all','identical','modified','missing','extra'].map(s=><Button key={s} size="sm" variant={columnStatus===s?'secondary':'ghost'} onClick={()=>setColumnStatus(s)}>{s==='identical'?'Same':s} {d.columns.filter(c=>s==='all'||c.status===s).length}</Button>)}</div><div className="overflow-x-auto"><table className="w-full text-xs"><thead className="text-text-muted text-left"><tr>{['Column','Source type','Target type','Nullable (target → source)','Default (target → source)','Status'].map(h=><th key={h} className="p-2 border-b border-border-subtle">{h}</th>)}</tr></thead><tbody>{columns.map(c=><tr key={c.name}><td className="p-2 font-mono">{c.name}</td><td className={`p-2 font-mono ${c.changes.some(x=>x.attribute==='type')?'text-warning bg-warning/10':''}`}>{c.source?.type??'—'}</td><td className="p-2 font-mono">{c.target?.type??'—'}</td><td className={`p-2 ${c.changes.some(x=>x.attribute==='nullable')?'text-warning':''}`}>{pretty(c.target?.nullable)} → {pretty(c.source?.nullable)}</td><td className={`p-2 font-mono max-w-72 break-words ${c.changes.some(x=>x.attribute==='default')?'text-warning':''}`}>{pretty(c.target?.default)} → {pretty(c.source?.default)}</td><td className="p-2"><span className={`px-2 py-1 rounded ${statusClass[c.status]}`}>{c.status==='identical'?'SAME':c.status.toUpperCase()}</span></td></tr>)}</tbody></table></div></>:<pre className="text-xs overflow-auto text-text-muted">{JSON.stringify(o?.attributes,null,2)}</pre>}{d.changes.length>0&&<div className="text-xs space-y-1">{d.changes.filter(c=>!c.attribute.startsWith('column.')).map(c=><div key={c.attribute} className="break-all"><span className="font-mono text-warning">{c.attribute}</span>: {pretty(c.from)} → {pretty(c.to)}</div>)}</div>}<div className="pt-3 border-t border-border-subtle space-y-3"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Synchronization Queries</h3><Button size="sm" variant="outline" onClick={()=>{setSelected([d.key]);setScript(null);}}>Select this object</Button></div><div className="grid grid-cols-1 lg:grid-cols-2 gap-4"><div className="border border-border-subtle rounded-md bg-bg-base overflow-hidden"><div className="flex items-center justify-between px-3 py-2 border-b border-border-subtle bg-bg-surface text-xs"><div className="flex items-center gap-2"><span className="size-2 rounded-full bg-accent"/><span className="font-semibold text-text-primary">Apply Source to Target</span></div><Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-text-muted hover:text-text-primary" onClick={async()=>{await navigator.clipboard.writeText(applySql);toast.success('Apply query copied');}}><Copy className="size-3.5 mr-1"/> Copy</Button></div><SqlView sql={applySql} maxHeight={160}/></div><div className="border border-border-subtle rounded-md bg-bg-base overflow-hidden"><div className="flex items-center justify-between px-3 py-2 border-b border-border-subtle bg-bg-surface text-xs"><div className="flex items-center gap-2"><span className="size-2 rounded-full bg-danger"/><span className="font-semibold text-danger">Delete from Target</span></div><Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-text-muted hover:text-danger" onClick={async()=>{await navigator.clipboard.writeText(deleteSql);toast.success('Delete query copied');}}><Copy className="size-3.5 mr-1"/> Copy</Button></div><SqlView sql={deleteSql} maxHeight={160} isDanger/></div></div></div></div>;}
 return <div className="min-h-full bg-bg-surface text-text-primary p-4 sm:p-6 space-y-5"><header className="flex flex-wrap items-start justify-between gap-4"><div><div className="flex items-center gap-2 text-accent text-xs font-mono mb-2"><GitCompareArrows className="size-4"/>SCHEMA OPERATIONS</div><h1 className="font-display font-semibold text-xl sm:text-2xl">PostgreSQL Object Lifecycle Pipeline</h1><p className="text-text-muted text-sm mt-1">Objects ordered by PostgreSQL dependency constraints</p></div><Button variant="outline" size="sm" onClick={async()=>{try{setSaved((JSON.parse(await history({headers:authHeaders()})) as {comparison:Comparison}[]).map(r=>r.comparison));setHistoryOpen(true);}catch(e){setError(e instanceof Error?e.message:'History unavailable');}}}><History/>History</Button></header>
 <div className="flex flex-wrap gap-2">{['all','modified','missing','extra'].map(s=><Button key={s} variant={status===s?'secondary':'ghost'} size="sm" onClick={()=>{setStatus(s);setPage(0);}} className={s==='extra'?'text-danger':s==='modified'?'text-warning':''}>{s==='all'?'All Objects':s[0]?.toUpperCase()+s.slice(1)}<span className="font-mono text-text-muted">{counts[s]??0}</span></Button>)}</div>
 <section className="border-y border-border-subtle py-4 flex flex-wrap items-end gap-4"><SearchableConnectionSelect label="Source · Development" value={sourceId} onChange={id=>{setSourceId(id);setComparison(null);invalidate();}} connections={connections}/><ArrowRight className="size-4 self-center text-text-muted shrink-0"/><SearchableConnectionSelect label="Target · Production" value={targetId} onChange={id=>{setTargetId(id);setComparison(null);invalidate();}} connections={connections}/><Button disabled={!sourceId||!targetId||sourceId===targetId||Boolean(busy)} onClick={runCompare}><RefreshCw className={busy?'animate-spin':''}/>Compare all</Button></section>
 <details className="text-xs text-text-muted"><summary className="cursor-pointer">Comparison ignore rules</summary><div className="flex flex-wrap gap-4 mt-3">{Object.entries(rules).map(([key,val])=><label key={key} className="flex items-center gap-2"><Checkbox checked={val} disabled={Boolean(comparison)} onCheckedChange={v=>setRules(r=>({...r,[key]:Boolean(v)}))}/>{key.replace(/([A-Z])/g,' $1')}</label>)}</div></details>
 {busy&&<div role="status" className="text-accent text-sm border-l-2 border-accent pl-3 py-2 flex items-center gap-2"><RefreshCw className="size-4 animate-spin"/>{busy}</div>}{error&&<div role="alert" className="border border-danger/30 rounded-md p-3 bg-danger/10 text-danger text-sm">{error}</div>}
 <div role="tablist" aria-label="Object pipeline" className="flex overflow-x-auto border-b border-border-subtle gap-1 pb-2">{objectTypes.map(t=><Button key={t} role="tab" aria-selected={type===t} size="sm" variant={type===t?'secondary':'ghost'} onClick={()=>{setType(t);setPage(0);}}>{t}<span className="font-mono text-text-muted">{diffs.filter(d=>d.objectType===t&&d.status!=='identical').length}</span></Button>)}</div>
 <div className="flex flex-wrap items-center gap-2"><div className="relative flex-1 min-w-48 max-w-sm"><Search className="size-4 absolute left-3 top-2.5 text-text-muted"/><Input aria-label="Search objects" placeholder="Search objects…" className="pl-9" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></div><Button size="sm" variant={!prefix?'secondary':'ghost'} onClick={()=>{setPrefix('');setPage(0);}}>All prefixes</Button>{prefixes.map(([p,count])=><Button key={p} size="sm" variant={prefix===p?'secondary':'ghost'} onClick={()=>{setPrefix(p);setPage(0);}}>{p}* <span className="text-text-muted">{count}</span></Button>)}</div>
 {!comparison?<div className="py-16 text-center text-text-muted space-y-3"><Database className="size-9 mx-auto opacity-50"/><h2 className="font-semibold text-text-primary">No comparison yet</h2><p className="text-sm">{connections.length<2?'Add two PostgreSQL connections to begin.':'Select Development and Production above.'}</p></div>:<><div className="flex justify-between items-center gap-2 text-xs text-text-muted"><label className="flex items-center gap-2"><Checkbox aria-label="Select visible objects" checked={filtered.length>0&&filtered.every(d=>selected.includes(d.key))} onCheckedChange={v=>{setSelected(v?[...new Set([...selected,...filtered.map(d=>d.key)])]:selected.filter(k=>!filtered.some(d=>d.key===k)));setScript(null);}}/>Select filtered objects · {selected.length} selected</label><div className="flex gap-1"><Button variant="ghost" size="icon-sm" title="Export JSON report" onClick={()=>exportFile('json')}><Download/></Button><Button size="sm" variant="ghost" onClick={()=>exportFile('md')}>Markdown</Button></div></div><div className="overflow-x-auto border border-border-subtle rounded-md"><div className="min-w-[650px]"><div className="grid grid-cols-[2fr_1fr_1fr_0.6fr_0.6fr_0.6fr] px-4 py-3 text-xs text-text-muted bg-bg-base border-b border-border-subtle">{['Object','Schema','Status','Columns','Indexes','Changes'].map(h=><span key={h}>{h}</span>)}</div>{rows.map(d=><div key={d.key}><div className="grid grid-cols-[2fr_1fr_1fr_0.6fr_0.6fr_0.6fr] items-center px-4 py-3 text-xs border-b border-border-subtle hover:bg-bg-base"><div className="flex items-center gap-2 min-w-0"><Checkbox aria-label={`Select ${d.name}`} checked={selected.includes(d.key)} onCheckedChange={v=>{setSelected(v?[...selected,d.key]:selected.filter(k=>k!==d.key));setScript(null);}}/><Button variant="ghost" size="icon-sm" aria-label={`Expand ${d.name}`} aria-expanded={expanded===d.key} onClick={()=>setExpanded(expanded===d.key?null:d.key)}><ChevronRight className={expanded===d.key?'rotate-90':''}/></Button><span className="font-mono break-all">{d.name}</span></div><span className="text-text-muted">{d.schema||'global'}</span><span><span className={`px-2 py-1 rounded text-[10px] font-semibold ${statusClass[d.status]}`}>{d.status.toUpperCase()}</span></span><span>{d.columns.length||'—'}</span><span>{comparison.source.objects.filter(o=>o.objectType==='Indexes'&&o.dependsOn.includes(d.key)).length||'—'}</span><span>{d.changes.length}</span></div>{expanded===d.key&&detail(d)}</div>)}{!rows.length&&<div className="p-10 text-center text-text-muted text-sm">No objects match these filters.</div>}</div></div><div className="flex justify-between text-xs text-text-muted items-center"><span>{filtered.length} objects · page {page+1} of {Math.max(1,Math.ceil(filtered.length/75))}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page===0} onClick={()=>setPage(page-1)}>Previous</Button><Button variant="outline" size="sm" disabled={(page+1)*75>=filtered.length} onClick={()=>setPage(page+1)}>Next</Button></div></div></>}
 <section className="border-t border-border-subtle pt-5 space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold text-base">SQL Preview & Synchronization</h2><select aria-label="Synchronization direction" value={reverse?'reverse':'forward'} className="bg-bg-base border border-border-subtle rounded px-3 py-2 text-xs" onChange={e=>{setReverse(e.target.value==='reverse');setScript(null);setExpanded(null);}}><option value="forward">Development → Production</option><option value="reverse">Production → Development</option></select></div><div className="flex flex-wrap gap-2 items-center"><Button size="sm" disabled={!comparison||!selected.length||Boolean(busy)} onClick={()=>build()}>Generate selected script</Button><Button size="sm" variant="outline" disabled={!script||Boolean(script.blockers.length)||Boolean(busy)} onClick={()=>{setConfirmation('');setConfirmOpen(true);}}><ShieldCheck/>Apply Source to Target</Button><Button size="sm" variant="outline" className="text-danger border-danger/30" disabled={!comparison||!selected.length||Boolean(busy)} onClick={()=>build(true)}>Remove Extras from Target</Button><label className="flex items-center gap-2 text-xs text-danger"><Checkbox checked={destructive} onCheckedChange={v=>{setDestructive(Boolean(v));setScript(null);}}/>Enable destructive SQL</label><div className="flex gap-1 ml-auto"><Button variant="ghost" size="icon-sm" title="Copy SQL" disabled={!script} onClick={async()=>{try{await navigator.clipboard.writeText(script?.sql??'');toast.success('SQL copied');}catch{toast.error('Copy failed');}}}><Copy/></Button><Button variant="ghost" size="icon-sm" title="Export SQL" disabled={!script} onClick={()=>exportFile('sql')}><Download/></Button><Button variant="ghost" size="icon-sm" title="Full screen SQL" disabled={!script} onClick={()=>setFullscreen(true)}><Maximize2/></Button></div></div><div className="flex flex-wrap gap-5 text-xs text-text-muted bg-bg-base border border-border-subtle p-3 rounded-md"><span>Target: <strong className="text-text-primary">{targetName??'Not selected'}</strong></span><span>{reverse?'Production → Development':'Development → Production'}</span><span>Intent: {extrasOnly?'Remove extra objects':'Match source schema'}</span><span>{script?`${script.statements.length} statements`:'Awaiting SQL preview'}</span></div>{script?<><SqlView sql={script.sql}/>{[...script.blockers,...script.warnings].map((w,i)=><p key={i} className="flex gap-2 text-xs text-warning"><AlertTriangle className="size-3.5 shrink-0"/>{w}</p>)}</>:<p className="text-sm text-text-muted py-8 text-center">No SQL generated.</p>}</section>
 {comparison&&<details className="text-xs text-text-muted"><summary className="cursor-pointer">Catalog coverage & limitations</summary>{[...new Set([...comparison.source.warnings,...comparison.target.warnings])].map(w=><p key={w} className="mt-2">{w}</p>)}</details>}
 <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}><DialogContent><DialogHeader><DialogTitle>Confirm target: {targetName}</DialogTitle><DialogDescription>{script?.destructive?'Selected changes may permanently remove or convert data. Take a backup first.':'Changes may acquire table locks. Take a backup first.'} Dry run executes DDL and rolls the transaction back; extension code can have external side effects.</DialogDescription></DialogHeader><label className="text-sm space-y-2">Type the target database name<Input aria-label="Confirm target database" value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label><div className="flex gap-2"><Button variant="outline" disabled={confirmation!==targetName||Boolean(busy)} onClick={()=>execute(true)}>Dry run</Button><Button variant={destructive?'destructive':'default'} disabled={confirmation!==targetName||Boolean(busy)} onClick={()=>execute(false)}>Confirm & apply</Button></div>{error&&<p className="text-danger text-sm">{error}</p>}</DialogContent></Dialog>
 <Dialog open={fullscreen} onOpenChange={setFullscreen}><DialogContent className="max-w-[95vw]"><DialogHeader><DialogTitle>Synchronization script</DialogTitle><DialogDescription>{targetName} · {selected.length} selected objects</DialogDescription></DialogHeader><SqlView sql={script?.sql??''}/></DialogContent></Dialog>
 <Dialog open={historyOpen} onOpenChange={setHistoryOpen}><DialogContent><DialogHeader><DialogTitle>Comparison history</DialogTitle><DialogDescription>Saved snapshots; apply is available for 24 hours.</DialogDescription></DialogHeader><div className="space-y-2 max-h-96 overflow-auto">{saved.map(c=><Button key={c.id} className="w-full h-auto justify-start whitespace-normal text-left py-3" variant="outline" onClick={()=>{setComparison(c);setRules(c.rules);setSelected(c.differences.filter(d=>d.status!=='identical').map(d=>d.key));setReverse(false);setScript(null);setHistoryOpen(false);}}>{c.source.database} → {c.target.database}<span className="text-text-muted text-xs">{new Date(c.createdAt).toLocaleString()}</span></Button>)}{!saved.length&&<p className="text-text-muted text-sm">No saved comparisons.</p>}</div></DialogContent></Dialog>
 </div>;
}
