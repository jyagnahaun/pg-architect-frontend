import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
const rules = z.object({ columnOrder:z.boolean(),owner:z.boolean(),grants:z.boolean(),comments:z.boolean(),storage:z.boolean() });
const selection = z.object({id:z.string().uuid(),keys:z.array(z.string().max(1000)).min(1).max(20000),reverse:z.boolean(),destructive:z.boolean(),extrasOnly:z.boolean()});
const compareInput = z.union([
  z.object({sourceId:z.string().min(1).max(200),targetId:z.string().min(1).max(200),rules}),
  z.object({source:z.string().min(10).max(4096),target:z.string().min(10).max(4096),rules}),
]);
export const compareDatabases=createServerFn({method:'POST'}).inputValidator(compareInput).handler(async({data})=>{ const s=await import('./service.server'); if ('sourceId' in data) return JSON.stringify(await s.compareByIds(data)); return JSON.stringify(await s.compare(s.compareSchema.parse(data))); });
export const previewMigration=createServerFn({method:'POST'}).inputValidator(selection).handler(async({data})=>{ const s=await import('./service.server'); return s.plan(s.planSchema.parse(data)); });
export const applyMigration=createServerFn({method:'POST'}).inputValidator(selection.extend({confirmation:z.string().max(512),dryRun:z.boolean()})).handler(async({data})=>{ const s=await import('./service.server'); return JSON.stringify(await s.apply(s.applySchema.parse(data))); });
export const comparisonHistory=createServerFn({method:'POST'}).handler(async()=>{ const s=await import('./service.server'); return JSON.stringify(await s.history()); });
