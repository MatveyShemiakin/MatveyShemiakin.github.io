#!/usr/bin/env node
// Source of truth: assets/data/ophthalmology-events.{ru,en}.json
// Usage: node scripts/sync-ophthalmology-events.mjs [--check]
// Commit regenerated HTML alongside every JSON change; the live JS still refreshes data.
import fs from 'node:fs';
const check=process.argv.includes('--check');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const day=s=>Math.floor(Date.parse(String(s).slice(0,10)+'T00:00:00Z')/86400000);
const human=(s,ru)=>new Intl.DateTimeFormat(ru?'ru-RU':'en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(String(s).slice(0,10)+'T12:00:00Z'));
function block(html,prefix,inner){
  const at=html.indexOf(prefix);
  if(at<0)throw new Error('Missing prerender block: '+prefix);
  const a=at+prefix.length,b=html.indexOf('</div></section>',a);
  if(b<0)throw new Error('Unclosed prerender block: '+prefix);
  return html.slice(0,a)+inner+html.slice(b);
}
function build(html,d,ru){
  const asof=d.verifiedAt||'2026-11-30',today=day(asof);
  const up=d.events.filter(e=>e.end>=asof).sort((a,b)=>a.start.localeCompare(b.start));
  const dead=d.events.flatMap(e=>(e.deadlines||[]).map(x=>({...x,event:e}))).filter(x=>String(x.date).slice(0,10)>=asof).sort((a,b)=>a.date.localeCompare(b.date));
  const cards=up.map(e=>{
    const ds=(e.deadlines||[]).filter(x=>String(x.date).slice(0,10)>=asof).slice(0,2);
    return '<article class="event-card" data-prerender-event-id="'+esc(e.id)+'"><div class="event-head"><div class="event-datebox"><span class="event-day">'+esc(e.start.slice(8,10))+'</span><span class="event-month">'+esc(human(e.start,ru))+'</span></div></div><div class="event-org">'+esc(e.org)+'</div><h3>'+esc(e.title)+'</h3><div class="event-location"><span>'+esc(e.city)+'</span><span>'+esc(e.country)+'</span><span>'+esc(e.mode)+'</span></div><p class="dialog-description"><time datetime="'+esc(e.start)+'">'+esc(human(e.start,ru))+'</time> – <time datetime="'+esc(e.end)+'">'+esc(human(e.end,ru))+'</time></p><p class="dialog-description">'+esc(e.description)+'</p><div class="tag-row">'+(e.categories||[]).map(c=>'<span class="tag">'+esc(c)+'</span>').join('')+'</div>'+(ds.length?'<div class="event-deadlines">'+ds.map(x=>'<div class="event-deadline"><span>'+esc(x.label)+'</span><strong><time datetime="'+esc(x.date)+'">'+esc(human(x.date,ru))+'</time></strong></div>').join('')+'</div>':'')+'<div class="event-actions"><a class="card-btn" href="'+esc(e.official)+'" target="_blank" rel="noopener noreferrer">'+(ru?'Официальный сайт ↗':'Official website ↗')+'</a></div><div class="source-line"><span>'+(ru?'Проверено ':'Verified ')+esc(e.verified)+'</span></div></article>';
  }).join('\n');
  const radar=dead.slice(0,6).map(x=>'<article class="deadline-card level-ok"><h3>'+esc(x.event.title)+' · '+esc(x.label)+'</h3><div class="deadline-date"><time datetime="'+esc(x.date)+'">'+esc(human(x.date,ru))+'</time></div><div class="deadline-actions"><a class="small-btn primary" href="'+esc(x.url||x.event.official)+'" target="_blank" rel="noopener noreferrer">'+(ru?'Официальный источник ↗':'Official source ↗')+'</a></div></article>').join('');
  html=block(html,'<div class="event-grid" id="events-grid" data-events-prerendered="true">',cards);
  html=block(html,'<div class="deadline-radar" id="radar-list">',radar);
  const open=up.filter(e=>{const c=(e.deadlines||[]).filter(x=>x.kind==='abstract');return !!(e.submissionOpen||e.submissionOpens)&&(!e.submissionOpens||e.submissionOpens.slice(0,10)<=asof)&&(!c.length||c.some(x=>x.date.slice(0,10)>=asof))}).length;
  const soon=dead.filter(x=>day(x.date)-today<=30).length;
  for(const [id,n] of [['stat-events',up.length],['stat-open',open],['stat-deadlines',soon]]){
    const re=new RegExp('(id="'+id+'">)\\d+');
    if(!re.test(html))throw new Error('Missing statistic '+id);
    html=html.replace(re,'$1'+n);
  }
  html=html.replace(/(<div class="results-meta" id="results-meta">)[^<]*/,'$1'+(ru?'Найдено: ':'Found: ')+up.length);
  return html;
}
const catalog={};
for(const lang of ['ru','en']){
  const json=JSON.parse(fs.readFileSync('assets/data/ophthalmology-events.'+lang+'.json','utf8'));
  catalog[lang]=json;
  const file=lang==='ru'?'for-doctors/events/index.html':'en/for-doctors/events/index.html';
  const original=fs.readFileSync(file,'utf8'),generated=build(original,json,lang==='ru');
  if(check){if(original!==generated)throw new Error(file+' is out of sync. Run node scripts/sync-ophthalmology-events.mjs');}
  else if(original!==generated)fs.writeFileSync(file,generated);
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
console.log(check?'Static HTML and event catalogues are synchronized':'Static HTML regenerated');
