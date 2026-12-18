'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const node = (tag, text, className) => {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  const iso = date => date.toISOString().slice(0, 10);
  const dt = date => new Date(date + 'T12:00:00Z');
  const add = (date, days) => iso(new Date(dt(date).getTime() + days * 86400000));
  const monday = date => add(date, -((dt(date).getUTCDay() + 6) % 7));
  const dayFmt = new Intl.DateTimeFormat('es-MX', {weekday:'long', day:'numeric', month:'long', timeZone:'UTC'});
  const fullFmt = new Intl.DateTimeFormat('es-MX', {weekday:'long', day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
  const monthFmt = new Intl.DateTimeFormat('es-MX', {month:'long', year:'numeric', timeZone:'UTC'});
  const format = s => s ? dayFmt.format(dt(s)) : 'Sin fecha confirmada';
  const days = ['L','M','X','J','V','S','D'];
  const names = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
  const statusNames = {published:'Publicado', scheduled:'Programado', planned:'Por confirmar'};
  let data, selected, view = 'month', filter = '';
  const channels = () => data.channels.filter(channel => !filter || channel.key === filter);
  const entriesAt = date => (data.days[date] || []).filter(entry => !filter || entry.key === filter);
  const productionAt = date => data.production.filter(work => work.date === date &&
    (!filter || channels().some(c => c.name === work.channel || c.key === work.channel || c.key === work.key)));
  function safeUrl(value) {
    try { const parsed = new URL(value); return /^https?:$/.test(parsed.protocol) ? parsed.href : ''; }
    catch { return ''; }
  }
  function tint(el, color) {
    if (/^#[\da-f]{6}$/i.test(color || '')) el.style.setProperty('--channel', color);
  }
  function hero() {
    const today = productionAt(data.today);
    const next = filter ? data.production.find(work => work.date >= data.today && productionAt(work.date).includes(work))
      : data.nextWork;
    const card = node('div');
    card.append(node('p','PLAN DE PRODUCCIÓN','eyebrow'));
    const unknown = !next && !channels().some(c => c.coveredThrough);
    card.append(node('h2', today.length ? 'Hoy toca: ' + today.map(p => p.channel).join(' · ') : unknown ? 'Sin cola confirmada' : 'Hoy descansas'));
    const nextText = next ? 'Próximo trabajo: ' + format(next.date) + ' · ' +
      (next.title && next.title.includes(next.channel) ? next.title : [next.channel,next.title].filter(Boolean).join(' · ')) :
      'Próximo trabajo: falta confirmar una fecha.';
    card.append(node('p',nextText));
    const off = node('div',null,'off');
    const count = filter && next ? Math.max(0,Math.round((dt(next.date)-dt(data.today))/86400000)) : data.daysOffRemaining;
    off.append(node('strong',typeof count === 'number' && !unknown ? count : '—'),node('small','días libres'));
    $('summary').replaceChildren(card,off);
  }
  function pill(entry,state) {
    const n = entry[state];
    const item = node('span',null,'pill '+state);
    tint(item,entry.color);
    item.title = entry.channel + ' ×' + n + ' · ' + statusNames[state];
    item.setAttribute('aria-label',item.title);
    const show = entry.channel.split(/\s/).length > 1 ? entry.channel.split(/\s/).map(s => s[0]).join('').slice(0,2)
      : entry.channel.slice(0,2);
    item.append(node('span',entry.channel+' ×'+n,'wide'),node('span',show+' '+n,'narrow'));
    return item;
  }
  function grid() {
    const periodStart = view === 'month' ? selected.slice(0,7)+'-01' : monday(selected);
    const start = monday(periodStart);
    const end = view === 'month' ? add(iso(new Date(Date.UTC(dt(selected).getUTCFullYear(), dt(selected).getUTCMonth()+1, 1))),-1)
      : add(start,6);
    const n = view === 'month' ? 7*(Math.ceil((Math.round((dt(end)-dt(start))/86400000)+1)/7)) : 7;
    $('period').textContent = view === 'month' ? monthFmt.format(dt(selected)) : 'Del '+format(start)+' al '+format(end);
    const calendar = $('grid');
    calendar.replaceChildren(...days.map((day,i) => { const el=node('span',day,'weekday');el.title=names[i];return el; }));
    for (let i=0;i<n;i++) {
      const date = add(start,i);
      const button = node('button',null,'day');
      button.type = 'button';
      button.dataset.date = date;
      button.setAttribute('aria-label',fullFmt.format(dt(date)));
      button.setAttribute('aria-pressed',String(date === selected));
      if (date === data.today) button.setAttribute('aria-current','date');
      if (view === 'month' && date.slice(0,7)!==selected.slice(0,7)) button.classList.add('outside');
      const top = node('span',null,'day-top');top.append(node('span',String(dt(date).getUTCDate()),'day-number'));
      if (productionAt(date).length) {
        const tool = node('span','⚒');tool.title='Día de producción';tool.setAttribute('aria-label','Día de producción');top.append(tool);
      }
      button.append(top);
      for (const entry of entriesAt(date)) {
        for (const state of Object.keys(statusNames)) if (entry[state]>0) button.append(pill(entry,state));
      }
      button.addEventListener('click',() => { selected=date; render(); $('grid').querySelector('[data-date="'+date+'"]')?.focus({preventScroll:true}); });
      calendar.append(button);
    }
  }
  function detail() {
    const target = $('day-detail');
    target.replaceChildren(node('h2',fullFmt.format(dt(selected))));
    const work = productionAt(selected), entries = entriesAt(selected);
    if (!work.length && !entries.length) target.append(node('p','Sin actividad registrada para este día.','small'));
    for (const item of work) target.append(node('p','⚒ '+[item.channel,item.title].filter(Boolean).join(' · ')));
    for (const entry of entries) {
      const quantities = Object.entries(statusNames).filter(([state])=>entry[state]>0).map(([state,label])=>entry[state]+' '+label.toLowerCase());
      target.append(node('h3', entry.channel + (quantities.length ? ' · ' + quantities.join(' · ') : '')));
      const list = node('ul');
      for (const video of entry.videos || []) {
        const line = node('li'), url = safeUrl(video.url);
        if (url && video.state === 'published') {
          const link = node('a',video.title);link.href=url; link.target='_blank';link.rel='noopener noreferrer';line.append(link);
        } else line.append(node('span',video.title));
        line.append(node('span',statusNames[video.state] || '', 'video-state'));
        list.append(line);
      }
      if (list.childElementCount) target.append(list);
    }
  }
  function cards() {
    const container = $('cards'); container.replaceChildren();
    for (const item of channels()) {
      const card = node('article',null,'panel card'); tint(card,item.color);
      const top = node('div',null,'card-top'), signal = node('span',item.traffic || 'SIN DATOS','traffic');
      signal.dataset.level = item.traffic || 'SIN DATOS';top.append(node('h3',item.name),signal);
      card.append(top,node('p',item.feedState === 'Falta ID' ? 'Publicaciones sin datos' : String(item.publishedThisWeek ?? 0)+(item.publishedThisWeek === 1 ? ' publicado esta semana' : ' publicados esta semana'),'small'));
      const strip = node('div',null,'week-strip');
      for (let i=0;i<7;i++) {
        const date = add(data.weekStart,i);const active = (item.activeDays || []).includes(date);
        const badge = node('span',days[i],active ? 'active' : '');badge.title = format(date) + (active ? ' · publicación' : ' · sin publicación');
        badge.setAttribute('aria-label',badge.title);strip.append(badge);
      }
      card.append(strip,node('p','Colchón hasta: '+format(item.coveredThrough),'meta'),node('p','Próxima producción: '+format(item.workDate),'meta'));
      if (item.suggestedWorkDate) card.append(node('p','Fecha sugerida para '+(item.workTitle ?? item.name)+': '+format(item.suggestedWorkDate),'meta'));
      if (item.feedState === 'Falta ID') card.append(node('p','Falta verificar el canal de YouTube.','meta'));
      else if (item.feedState?.startsWith('RSS no disponible')) card.append(node('p','El feed no se pudo actualizar; el conteo puede estar incompleto.','meta'));
      const instruction = node('details');
      instruction.append(node('summary','Registrar video programado','meta'),node('p','Añade en schedule.json el canal '+item.key+', el título, la fecha y el ID de YouTube. Marca como programado solo si Studio lo confirmó y ejecuta npm run sync.','meta'));
      card.append(instruction); container.append(card);
    }
  }
  function render() { hero();grid();detail();cards(); $('month').setAttribute('aria-pressed',String(view==='month')); $('week').setAttribute('aria-pressed',String(view==='week')); }
  function move(delta) {
    if (view==='week') selected=add(selected,7*delta);
    else { const d=dt(selected); selected=iso(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+delta,1))); }
    render();
  }
  async function start() {
    const local = new URL('../data/status.json',location.href);
    let error;
    for (const url of [...new Set([local.href,new URL('/data/status.json',location.href).href])]) {
      try {
        const res = await fetch(url,{cache:'no-store'}); if (!res.ok) throw Error('HTTP '+res.status);
        const result=await res.json();
        if (!result.today || !result.weekStart || !Array.isArray(result.channels) || !result.days) throw Error('Datos inválidos');
        data=result;break;
      } catch (caught) { error=caught; }
    }
    if (!data) throw error;
    data.production ||= [];
    selected=data.today;
    for (const channel of data.channels) { const option=node('option',channel.name); option.value=channel.key; $('filter').append(option); }
    $('previous').onclick=()=>move(-1); $('next').onclick=()=>move(1); $('today').onclick=()=>{selected=data.today;render();};
    $('month').onclick=()=>{view='month';render();}; $('week').onclick=()=>{view='week';render();};
    $('filter').onchange=e=>{filter=e.target.value;render();};
    if (data.channels.some(c => c.feedState && !['ok','fresh','RSS confirmado'].includes(c.feedState))) {
      $('notice').textContent='Algunos feeds no se actualizaron. Los registros conservados y los pendientes siguen marcados por separado.';
      $('notice').hidden=false;
    }
    render();
  }
  start().catch(() => { $('summary').textContent='No se encontró el calendario. Ejecuta npm run sync y vuelve a abrir la página.'; });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
})();
