// Scriptable: guarde en iCloud Drive/Scriptable y seleccione este script al editar el widget.
// Opcional: indique la URL HTTPS directa de status.json. No publique datos privados sin permiso.
const remoteStatusUrl = "https://kovenstudio.github.io/content-calendar-dashboard/data/status.json";
const dashboardUrlOverride = "https://kovenstudio.github.io/content-calendar-dashboard/web/";
const family = config.widgetFamily === 'large' ? 'large' : 'medium';
const large = family === 'large';
const theme = (light,dark) => Color.dynamic(new Color(light),new Color(dark));
const ink = theme('#182331','#edf4fd');
const muted = theme('#526274','#afbfce');
const green = theme('#08674c','#87e5bd');
const amber = theme('#744700','#ffcf84');
const red = theme('#9b243a','#ffa5b2');
const color = hex => /^#[0-9a-f]{6}$/i.test(hex || '') ? new Color(hex) : muted;

function checked(data) {
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data.today) || !Array.isArray(data.channels)) throw Error('Estado inválido.');
  return data;
}
async function getStatus() {
  const statusPath = fm => fm.joinPath(fm.joinPath(fm.documentsDirectory(),'content-calendar'),'status.json');
  const newer = (a,b) => !a || b.today >= a.today ? b : a;
  let local, cache;
  try {
    cache = FileManager.local();
    const file = statusPath(cache);
    if (cache.fileExists(file)) local = checked(JSON.parse(cache.readString(file)));
  } catch (_) {}
  try {
    const cloud = FileManager.iCloud();
    const file = statusPath(cloud);
    if (cloud.fileExists(file)) {
      if (!cloud.isFileDownloaded(file)) await cloud.downloadFileFromiCloud(file);
      local = newer(local,checked(JSON.parse(cloud.readString(file))));
    }
  } catch (_) {}
  if (/^https:\/\//i.test(remoteStatusUrl)) {
    try {
      const request = new Request(remoteStatusUrl);
      request.timeoutInterval = 6;
      const remote = checked(await request.loadJSON());
      if (cache) {
        try {
          const folder = cache.joinPath(cache.documentsDirectory(),'content-calendar');
          if (!cache.fileExists(folder)) cache.createDirectory(folder,true);
          cache.writeString(statusPath(cache),JSON.stringify(remote));
        } catch (_) {}
      }
      return newer(local,remote);
    } catch (_) {}
  }
  if (local) return local;
  throw Error('Sin copia sincronizada.');
}
const weekday=['D','L','M','X','J','V','S'], shortDay=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
const month=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
function dateText(date) {
  const d = new Date(date + 'T12:00:00Z');
  return shortDay[d.getUTCDay()]+' '+d.getUTCDate()+' '+month[d.getUTCMonth()];
}
function text(parent,value,size,tone,bold=false) {
  const line=parent.addText(String(value));
  line.font=bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  line.textColor=tone;
  line.lineLimit=1;
  line.minimumScaleFactor=0.78;
  return line;
}
function titleFor(entry){ return entry.title && entry.title.includes(entry.channel) ? entry.title :
  [entry.channel,entry.title].filter(Boolean).join(' · '); }
function workAt(data){ return (data.production||[]).filter(item=>item.date===data.today); }
function widgetDate() {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const values=Object.fromEntries(parts.map(p=>[p.type,p.value]));
  return [values.year,values.month,values.day].join('-');
}
function dashboard(value) {
  return /^https?:\/\/[^\s]+$/i.test(value || '') ? value : null;
}

const w=new ListWidget();
w.setPadding(large?16:11,15,large?16:11,15);
w.backgroundColor=theme('#f0f5fa','#172432');
w.refreshAfterDate=new Date(Date.now()+60*60*1000);
try {
  const data=await getStatus();
  w.url=dashboard(dashboardUrlOverride) || dashboard(data.dashboardUrl);
  const work=workAt(data), stale=data.today!==widgetDate();
  const unknown=!data.nextWork && !data.channels.some(c=>c.coveredThrough);
  if (work.length && !stale) text(w,'HOY TOCA: '+work.map(i=>i.channel).join(' · ').toUpperCase(),large?17:15,
    data.channels.some(c=>c.traffic==='ROJO' && work.some(i=>i.channel===c.name || i.channel===c.key)) ? red : amber,true);
  else text(w, stale ? 'CORTE: '+dateText(data.today).toUpperCase() : unknown ? 'SIN COLA CONFIRMADA' : 'HOY DESCANSAS',large?17:15,stale||unknown?amber:green,true);
  const next=data.nextWork;
  text(w,next?'Próximo trabajo: '+dateText(next.date)+' — '+titleFor(next):'Próximo trabajo: falta confirmar fecha.',large?13:11,muted);
  w.addSpacer(large?13:5);
  text(w,'ESTA SEMANA · PUBLICADOS',large?12:9,muted,true);
  const rows=data.channels;
  const cols=!large && rows.length>4 ? 2 : 1;
  const count=large?12:cols===2?8:4;
  const selected=rows.slice(0,count);
  const boundary=Math.ceil(selected.length/cols);
  const list=w.addStack();list.layoutHorizontally();
  for(let col=0;col<cols;col++) {
    if(col)list.addSpacer(13);
    const outer=list.addStack();outer.layoutVertically();
    for(const item of selected.slice(col*boundary,(col+1)*boundary)) {
      const row=outer.addStack();row.centerAlignContent();
      text(row,'●',large?10:8,color(item.color),true);row.addSpacer(4);
      const days=(item.activeDays||[]).map(d=>weekday[new Date(d+'T12:00:00Z').getUTCDay()]).filter(Boolean).join(' ');
      text(row,item.name+' · '+(item.publishedThisWeek??0)+(days?' ('+days+')':''),large?14:10,ink,true);
      outer.addSpacer(large?6:3);
    }
  }
  if(rows.length>count)text(w,'+'+(rows.length-count)+' canales en el calendario',large?12:10,muted);
  if(large) {
    w.addSpacer();
    text(w,stale?'Estado sin sincronizar desde '+dateText(data.today):'Toca para abrir el calendario',12,muted);
  }
} catch (_) {
  w.url=dashboard(dashboardUrlOverride);
  text(w,'CALENDARIO DE CONTENIDO',14,ink,true);w.addSpacer(5);
  text(w,'Aún no hay un estado sincronizado.',12,muted);
  text(w,'Ejecuta npm run sync en la laptop.',11,muted);
}
if(config.runsInWidget) Script.setWidget(w);
else if(large) await w.presentLarge();
else await w.presentMedium();
Script.complete();
