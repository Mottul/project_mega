// Mobile Steuerseite des Jingle-Players (eine selbständige HTML-Seite). Zeigt die
// Pads der aktuellen Bank als Raster; Tippen feuert den Jingle, großer Stopp-
// Button faded alles aus. Live-Updates per SSE, Verbindung über den Baustein in remotePwa.ts.
// Bewusst ohne Framework/Build.
// API-Pfade relativ (api/…), damit die Seite auch unter der Fernsteuer-App läuft.

import {
  CONN_BANNER,
  CONN_DOT,
  FS_BUTTON,
  HOME_BUTTON,
  PWA_SCRIPT,
  pwaHead
} from '../remote/remotePwa'

export const JINGLE_MOBILE_PAGE = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>Jingles</title>
${pwaHead()}
<style>
:root{--bg:#0f0f12;--card:#1b1b20;--border:#2c2c34;--text:#e8e8ec;--dim:#8a8a99;--gold:#eab308}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,'Segoe UI',sans-serif}
header{position:sticky;top:0;background:var(--bg);padding:10px 14px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:10px}
header b{font-size:17px}
#bank{color:var(--dim);font-size:13px}
#warn{display:none;margin:10px 14px;padding:10px 12px;border-radius:8px;background:rgba(234,179,8,.12);border:1px solid rgba(234,179,8,.35);color:var(--gold);font-size:13px}
#grid{display:grid;gap:10px;padding:14px;grid-template-columns:repeat(2,minmax(0,1fr))}
.pad{border:none;border-radius:12px;min-height:96px;color:#000;font-size:15px;font-weight:700;padding:10px;cursor:pointer;display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.2;overflow-wrap:anywhere;transition:transform .05s,filter .1s}
.pad:active{transform:scale(.97)}
.pad.empty{background:var(--card);color:var(--dim);border:1px dashed var(--border);font-weight:400}
.pad.playing{outline:3px solid #fff;filter:brightness(1.1)}
footer{position:sticky;bottom:0;padding:12px 14px;background:var(--bg);border-top:1px solid var(--border)}
#stop{width:100%;padding:16px;border:none;border-radius:12px;background:#ef4444;color:#fff;font-size:17px;font-weight:700;cursor:pointer}
#stop:active{filter:brightness(.9)}
</style>
</head>
<body>
<header>${HOME_BUTTON}${CONN_DOT}<b>Jingles</b><span id="bank"></span>${FS_BUTTON}${CONN_BANNER}</header>
<div id="warn" data-online-only>Jingle-Player ist nicht geöffnet. Auf dem Rechner das Werkzeug „Jingle-Player" öffnen.</div>
<div id="grid"></div>
<footer><button id="stop">■ Alles stoppen</button></footer>
<script>
var state={connected:false,bankName:'',columns:2,pads:[],playing:[]}, bekannt=false;
function post(cmd){fetch('api/command',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cmd)}).catch(function(){});}
function render(){
  document.getElementById('bank').textContent=state.bankName||'';
  // Erst mit dem ersten Stand: Bis dahin ist unbekannt, ob der Jingle-Player offen ist
  document.getElementById('warn').style.display=(bekannt&&!state.connected)?'block':'none';
  var cols=Math.max(1,Math.min(6,state.columns||2));
  var grid=document.getElementById('grid');
  grid.style.gridTemplateColumns='repeat('+cols+',minmax(0,1fr))';
  var playing={};(state.playing||[]).forEach(function(id){playing[id]=true;});
  grid.innerHTML='';
  (state.pads||[]).forEach(function(p){
    var b=document.createElement('button');
    if(!p.loaded){b.className='pad empty';b.textContent='—';}
    else{b.className='pad'+(playing[p.id]?' playing':'');b.style.background=p.color||'#64748b';b.textContent=p.label||'Jingle';
      // Toggle-Pad: den Zielzustand schicken, und nach einem Tipp kurz nichts annehmen (mbTipp) – sonst
      // stoppte ein doppelter Tipp den Jingle gleich wieder. One-Shot spielt bei jedem Tipp von vorn
      b.onclick=function(e){
        if(!p.toggle)post({type:'trigger',padId:p.id});
        else if(mbTipp(e,p.id))post({type:'setPlaying',padId:p.id,playing:!playing[p.id]});
      };}
    grid.appendChild(b);
  });
}
document.getElementById('stop').onclick=function(){post({type:'stopAll'});};
function applyState(s){state=s;bekannt=true;render();}
mbVerbindung({events:'api/events',state:'api/state',staleMs:3000,onState:applyState});
render();
</script>
${PWA_SCRIPT}
</body>
</html>`
