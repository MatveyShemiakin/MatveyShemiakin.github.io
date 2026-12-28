#!/usr/bin/env node
// Source of truth: assets/data/ophthalmology-events.{ru,en}.json
// Usage: node scripts/sync-ophthalmology-events.mjs [--check]
// Commit regenerated HTML alongside every JSON change; the live JS still refreshes data.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const check=process.argv.includes('--check');
// Keep a single static HTML generator. Independent implementations can produce
// different deadline counts and markup from the very same bilingual catalogue.
const catalog={};
for(const lang of ['ru','en']){
  const json=JSON.parse(fs.readFileSync('assets/data/ophthalmology-events.'+lang+'.json','utf8'));
  catalog[lang]=json;
  const allIds=json.events.map(e=>e.id);
  if(new Set(allIds).size!==allIds.length)throw new Error('Duplicate event IDs in '+lang);
  const seen=new Set();
  for(const e of json.events){
    if(!e.id||!e.title||!e.start||!e.end||e.start>e.end||!e.official)throw new Error('Invalid event '+e.id);
    for(const d of e.deadlines||[]){
      const key=[d.kind,d.date,d.label].join('|');
      if(!d.date||!d.url)throw new Error('Invalid deadline '+e.id);
      if(seen.has(e.id+'|'+key))throw new Error('Duplicate deadline '+e.id+': '+key);
      seen.add(e.id+'|'+key);
    }
  }
  console.log(lang+': '+allIds.length+' records, '+json.events.filter(e=>e.end>=json.verifiedAt).length+' prerendered future events');
}
if(catalog.ru.events.map(e=>e.id).join('|')!==catalog.en.events.map(e=>e.id).join('|'))throw new Error('RU/EN ID order mismatch');
const result=spawnSync('python3', ['scripts/render_events.py', ...process.argv.slice(2)], {stdio:'inherit'});
if(result.error)throw result.error;
if(result.status!==0)process.exit(result.status ?? 1);
console.log(check?'Static HTML and event catalogues are synchronized':'Static HTML regenerated');
