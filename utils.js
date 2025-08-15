// ===== utils.js (shared precise helpers) =====

function generateUUID(){
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c=>{
    const r = Math.random()*16|0, v = c==='x'? r : (r&0x3|0x8);
    return v.toString(16);
  });
}

function debounce(fn, wait){
  let t; return (...args)=>{ clearTimeout(t); t = setTimeout(()=>fn.apply(this,args), wait); };
}

// Date helpers (dd/mm/yyyy)
function parseDateDMY(str){
  if(!str) return null;
  const [dd,mm,yyyy] = str.split('/').map(n=>parseInt(n,10));
  if(!dd||!mm||!yyyy) return null;
  const d = new Date(yyyy, mm-1, dd);
  if(isNaN(d)) return null;
  d.setHours(0,0,0,0);
  return d;
}
function formatDateDMY(date){
  if(!(date instanceof Date)) return '';
  const dd = String(date.getDate()).padStart(2,'0');
  const mm = String(date.getMonth()+1).padStart(2,'0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}
function toISODate(dmy){
  const d = parseDateDMY(dmy);
  if(!d) return '';
  const z = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  return z.toISOString().slice(0,10);
}
function fromISODate(iso){
  if(!iso) return '';
  const d = new Date(iso+'T00:00:00');
  return formatDateDMY(d);
}

// inclusive days between a and b
function diffDays(a,b){
  const A = Date.UTC(a.getFullYear(),a.getMonth(),a.getDate());
  const B = Date.UTC(b.getFullYear(),b.getMonth(),b.getDate());
  return Math.floor((B-A)/(1000*60*60*24));
}

// clamp date
function clampDate(d, min, max){
  const dd = new Date(d);
  if(dd < min) return new Date(min);
  if(dd > max) return new Date(max);
  return dd;
}

// range generate
function addDays(d, n){ const x=new Date(d); x.setDate(x.getDate()+n); x.setHours(0,0,0,0); return x; }
function isSameDay(a,b){ return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate(); }

// Download page as image
function downloadPageAsImage(filename='download.png'){
  html2canvas(document.body, { scrollY: -window.scrollY }).then(canvas=>{
    canvas.toBlob(blob=>{
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
    });
  });
}
