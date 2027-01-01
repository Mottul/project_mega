// Eigenständige mobile Steuerseite (vom Fernsteuerungs-Server ausgeliefert).
// Bewusst Vanilla-HTML/CSS/JS ohne Build-Schritt. Spricht api/state, api/library,
// api/command (POST), api/upload und api/events (SSE für Live-Updates) – RELATIV,
// damit die Seite auch unter der Fernsteuer-App (/player/) läuft. Kein
// Template-Literal und kein ${} im Client-JS, da diese Datei selbst ein Template-
// Literal ist (Icons daher als zusammengesetzte SVG-Strings). Verbindung über den Baustein in
// remotePwa.ts.
//
// Ein Knopf schickt den Zielzustand, den er zeigt (Play → play, „Zufall“ aus → an), nie
// „umschalten“: Zwei schnelle Tipps bei trägem WLAN drehten sich sonst gegenseitig um. `toggle`
// bleibt für Companion, Stream Deck und die Tastatur. Im schnellen WLAN hält `mbTipp` (remotePwa.ts)
// den zweiten Tipp eines doppelten auf.

import {
  CONN_BANNER,
  CONN_DOT,
  FS_BUTTON,
  HOME_BUTTON,
  PWA_SCRIPT,
  pwaHead
} from '../remote/remotePwa'

export const MOBILE_PAGE = `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<title>Player-Fernsteuerung</title>
${pwaHead('#09090b')}
<style>
  :root { --bg:#09090b; --card:#18181b; --muted:#27272a; --fg:#fafafa; --sub:#a1a1aa; --gold:#ffce2c; }
  * { box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
  body { margin:0; background:var(--bg); color:var(--fg);
    font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif; padding:14px; padding-bottom:120px; }
  h3 { margin:18px 0 8px; font-size:14px; color:var(--sub); font-weight:600; }
  .card { background:var(--card); border:1px solid var(--muted); border-radius:12px; padding:12px; }
  .row { display:flex; align-items:center; gap:8px; }
  .head { justify-content:space-between; }
  #title { font-size:18px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  #meta { font-size:12px; color:var(--sub); margin-top:2px; }
  .times { display:flex; justify-content:space-between; font-size:12px; color:var(--sub); margin-top:4px; }
  input[type=range]{ width:100%; accent-color:var(--gold); height:28px; }
  .volrow { display:flex; align-items:center; gap:10px; margin-top:10px; }
  .volrow input[type=range]{ flex:1 1 auto; width:auto; }
  .volic { color:var(--sub); flex:0 0 auto; display:inline-flex; align-items:center; }
  #volpct { min-width:3.4em; text-align:right; font-size:13px; color:var(--sub); font-variant-numeric:tabular-nums; }
  .transport { justify-content:center; gap:14px; margin:14px 0 4px; }
  button { font:inherit; color:var(--fg); background:var(--muted); border:1px solid #3f3f46;
    border-radius:10px; padding:12px 14px; min-height:46px; cursor:pointer; }
  button:active { filter:brightness(1.25); }
  .transport button { min-width:64px; display:flex; align-items:center; justify-content:center; }
  #play { background:var(--gold); color:#1a1505; border-color:var(--gold); min-width:84px; }
  .modes { display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; margin-top:8px; }
  .modes button { display:flex; align-items:center; justify-content:center; gap:6px; font-size:14px; }
  .modes button.on { background:var(--gold); color:#1a1505; border-color:var(--gold); }
  .list { display:flex; flex-direction:column; gap:6px; }
  .item { display:flex; align-items:center; gap:10px; background:var(--card); border:1px solid var(--muted);
    border-radius:10px; padding:8px; }
  .item.cur { border-color:var(--gold); }
  /* Mit und ohne Griff und ✕ gleich hoch: Startet ein Tipp eine angesehene Playlist, trifft der zweite
     eines doppelten sonst einen anderen Titel */
  #playlist .item { min-height:66px; }
  .item img { width:64px; height:36px; object-fit:cover; border-radius:6px; background:#000; flex:0 0 auto; }
  .item .t { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-size:14px; }
  .item .d { font-size:12px; color:var(--sub); flex:0 0 auto; }
  .x { background:transparent; border:none; color:var(--sub); padding:12px 12px; min-height:0; font-size:18px; }
  .grip { background:transparent; border:none; color:var(--sub); padding:8px 6px; min-height:0; font-size:20px;
    cursor:grab; touch-action:none; flex:0 0 auto; }
  .item.dragging { opacity:0.6; border-color:var(--gold); }
  .empty { color:var(--sub); font-size:13px; text-align:center; padding:14px; }
  /* Abstände so knapp, dass alles auch bei 360 px Breite in eine Zeile passt (329 von 332 px) */
  .libhead { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-top:22px; margin-bottom:12px; }
  .libhead h3 { margin:0; }
  #lib-auf { position:relative; display:flex; align-items:center; gap:7px; min-height:40px; padding:0; border:none;
    background:transparent; color:inherit; font-weight:600; }
  /* Nimmt keinen Platz weg: Sie ragt dorthin, wo aufgeklappt der Knopf für die Ansicht steht */
  #libzahl { position:absolute; left:100%; margin-left:7px; font-size:12px; }
  .libtools { display:flex; align-items:center; gap:6px; }
  .uploadbtn { background:var(--muted); border:1px solid #3f3f46; border-radius:10px;
    padding:9px 12px; font-size:14px; cursor:pointer; flex:0 0 auto; }
  .iconbtn { background:var(--muted); border:1px solid #3f3f46; border-radius:10px; padding:9px;
    min-height:0; display:flex; align-items:center; justify-content:center; cursor:pointer; flex:0 0 auto; }
  /* Hochladen: klebt unten am Rand. So bleibt es im Bild, wohin man auch scrollt, und unter dem Finger
     verrutscht nichts, wenn es kommt und geht (der Platz dafür ist das padding-bottom am body) */
  #uprog { position:fixed; left:0; right:0; bottom:0; z-index:40; padding:10px 14px 16px;
    background:var(--card); border-top:1px solid #3f3f46; }
  /* Ohne Verbindung ist unbekannt, was der Rechner macht. Wie viel geladen ist, weiß das Handy selbst */
  html.mb-offline #uprog { pointer-events:auto; }
  html.mb-offline #uprog.laedt { opacity:1; }
  .upkopf { display:flex; gap:10px; font-size:14px; font-weight:600; }
  #upwas { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  #upzahl { flex:0 0 auto; font-variant-numeric:tabular-nums; }
  .upbahn { height:8px; margin:7px 0 6px; border-radius:99px; background:var(--muted); overflow:hidden; }
  #upbalken { width:0; height:100%; border-radius:99px; background:var(--gold); }
  #upbalken.laeuft { width:33.3%; animation:laeuft 1.6s ease-in-out infinite; }
  @keyframes laeuft { from { transform:translateX(-100%); } to { transform:translateX(300%); } }
  @media (prefers-reduced-motion: reduce){ #upbalken.laeuft { width:100%; opacity:.4; animation:none; } }
  #upklein { font-size:12px; color:var(--sub); font-variant-numeric:tabular-nums; }
  #upklein.stockt { color:#eab308; }
  #upwach { margin-top:3px; font-size:12px; color:var(--sub); }
  #upfehler { display:flex; align-items:flex-start; gap:8px; margin-bottom:4px; font-size:13px; line-height:1.4; color:#fca5a5; }
  #upgrund { flex:1; min-width:0; max-height:40vh; overflow:auto; overflow-wrap:anywhere; }
  #upfehler .x { margin:-10px -12px 0 0; }
  #schild { position:fixed; top:0; right:0; bottom:0; left:0; z-index:60; }
  .chips { display:flex; flex-wrap:wrap; gap:8px; }
  .chip { background:var(--muted); border:1px solid #3f3f46; border-radius:999px;
    padding:10px 16px; font-size:15px; color:var(--fg); cursor:pointer; }
  .chip .n { color:var(--sub); font-size:12px; margin-left:7px; }
  .chip.offen { border-color:var(--gold); background:rgba(255,206,44,.16); }
  .chip.weg { color:var(--sub); }
  .chip svg { display:inline-block !important; vertical-align:-1px; margin-right:6px; color:var(--gold); }
  /* Immer gleich hoch, mit und ohne „Starten“: Sonst rückt die Liste, und der zweite Tipp trifft einen Titel */
  #wand { display:flex; align-items:center; gap:10px; min-height:46px; margin:8px 0; }
  #wandtext { flex:1; min-width:0; font-size:13px; line-height:1.35; color:var(--sub); overflow-wrap:anywhere; }
  #starten { flex:0 0 auto; display:flex; align-items:center; gap:7px; font-weight:600;
    background:var(--gold); color:#1a1505; border-color:var(--gold); }
  #starten:disabled { opacity:.5; cursor:default; filter:none; }
  .setcard { display:flex; flex-direction:column; gap:14px; }
  .setlabel { font-size:12px; color:var(--sub); margin-bottom:6px; }
  .setpanel { margin-bottom:14px; }
  .setpanel > summary { cursor:pointer; list-style:none; display:flex; align-items:center; gap:8px;
    font-size:14px; font-weight:600; color:var(--sub); padding:11px 12px;
    background:var(--card); border:1px solid var(--muted); border-radius:12px; }
  .setpanel > summary::-webkit-details-marker { display:none; }
  .setpanel[open] > summary { border-radius:12px 12px 0 0; }
  .caret { width:0; height:0; border-left:6px solid currentColor;
    border-top:5px solid transparent; border-bottom:5px solid transparent; transition:transform .15s; }
  .setpanel[open] .caret, [aria-expanded=true] > .caret { transform:rotate(90deg); }
  .setpanel .setcard { border-radius:0 0 12px 12px; border-top:none; }
  @media (prefers-reduced-motion: reduce){ .caret { transition:none; } }
  .modes.two { grid-template-columns:1fr 1fr; margin-top:0; }
  .modes.three { grid-template-columns:1fr 1fr 1fr; margin-top:0; }
  .modes.two { grid-template-columns:1fr 1fr; margin-top:6px; }
  .stepper { display:flex; align-items:center; gap:8px; }
  .stepper button { min-width:48px; font-size:22px; }
  .stepper .v { font-size:16px; min-width:64px; text-align:center; }
  .timerow { display:flex; gap:12px; }
  .timecol { flex:1 1 0; min-width:0; }
  .timecol > .setlabel { margin-bottom:8px; }
  .timecol .stepper { justify-content:space-between; }
  .timecol .stepper button { min-width:44px; }
  .timecol .stepper .v { min-width:0; }
  .grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
  .grid .item { flex-direction:column; align-items:stretch; padding:6px; gap:6px; }
  .grid .item img { width:100%; aspect-ratio:16/9; object-fit:cover; }
  .grid .item .t { white-space:normal; font-size:13px; }
  .grid .item .d { display:none; }
  .phead { position:sticky; top:0; z-index:50; display:flex; align-items:center; gap:10px;
    margin:-14px -14px 14px; padding:10px 14px; background:var(--bg); border-bottom:1px solid var(--muted); }
  .phead b { font-size:17px; }
</style>
</head>
<body>
  <header class="phead">${HOME_BUTTON}${CONN_DOT}<b>Video-Player</b>${FS_BUTTON}${CONN_BANNER}</header>
  <details class="setpanel">
    <summary><span class="caret"></span>Einstellungen</summary>
    <div class="card setcard">
      <div>
        <div class="setlabel">Verarbeitung (neue Uploads)</div>
        <div class="modes three">
          <button id="fit-blur">Blur</button>
          <button id="fit-bars">Letterbox</button>
          <button id="fit-stretch">Strecken</button>
        </div>
        <div class="modes two">
          <button id="fit-original">Unverändert</button>
        </div>
      </div>
      <div>
        <div class="setlabel">Übergang</div>
        <div class="modes two">
          <button id="tr-cut">Schnitt</button>
          <button id="tr-xf">Überblenden</button>
        </div>
      </div>
      <div class="timerow">
        <div id="xfcol" class="timecol" style="display:none">
          <div class="setlabel">Überblendzeit</div>
          <div class="stepper">
            <button id="xf-dec" aria-label="kürzer">−</button>
            <span id="xf-val" class="v">0.5s</span>
            <button id="xf-inc" aria-label="länger">+</button>
          </div>
        </div>
        <div class="timecol">
          <div class="setlabel">Bild-Standzeit</div>
          <div class="stepper">
            <button id="dur-dec" aria-label="weniger">−</button>
            <span id="dur-val" class="v">10s</span>
            <button id="dur-inc" aria-label="mehr">+</button>
          </div>
        </div>
      </div>
    </div>
  </details>

  <div class="card">
    <div class="row head">
      <div style="min-width:0">
        <div id="title">—</div>
        <div id="meta"></div>
      </div>
    </div>
    <input id="seek" type="range" min="0" max="100" value="0" />
    <div class="times"><span id="pos">0:00</span><span id="dur">0:00</span></div>
    <div class="row transport">
      <button id="prev" data-cmd="prev" aria-label="Zurück"></button>
      <button id="play" aria-label="Play/Pause"></button>
      <button id="next" data-cmd="next" aria-label="Weiter"></button>
    </div>
    <div class="modes">
      <button id="loop"></button>
      <button id="shuffle"></button>
      <button id="mute"></button>
    </div>
    <div class="volrow">
      <span id="volic" class="volic"></span>
      <input id="vol" type="range" min="0" max="100" value="100" aria-label="Lautstärke" />
      <span id="volpct">100 %</span>
    </div>
  </div>

  <div id="plwrap" style="display:none">
    <h3>Playlists</h3>
    <div id="playlists" class="chips"></div>
  </div>

  <h3>Playlist</h3>
  <div id="wand" style="display:none"><span id="wandtext"></span><button id="starten"></button></div>
  <div id="playlist" class="list"></div>

  <div class="libhead">
    <h3><button id="lib-auf" aria-controls="library"><span class="caret"></span>Bibliothek<span id="libzahl"></span></button></h3>
    <div class="libtools">
      <button id="view-toggle" class="iconbtn" aria-label="Ansicht umschalten"></button>
      <label class="iconbtn" aria-label="Foto aufnehmen"><span id="cam-ic"></span>
        <input id="cam" type="file" accept="image/*" capture="environment" hidden />
      </label>
      <label class="iconbtn" aria-label="Video aufnehmen"><span id="vid-ic"></span>
        <input id="vidcam" type="file" accept="video/*" capture="environment" hidden />
      </label>
      <label class="uploadbtn">+ Hochladen
        <input id="file" type="file" accept="image/*,video/*" multiple hidden />
      </label>
    </div>
  </div>
  <div id="library" class="list"></div>

  <div id="uprog" style="display:none">
    <div id="upfehler" role="alert" style="display:none">
      <div id="upgrund"></div>
      <button id="upweg" class="x" aria-label="Meldung ausblenden" title="Meldung ausblenden">✕</button>
    </div>
    <div id="upstand">
      <div class="upkopf"><span id="upwas"></span><span id="upzahl"></span></div>
      <div class="upbahn"><div id="upbalken"></div></div>
      <div id="upklein"></div>
      <div id="upwach">Display anlassen, bis alles hochgeladen ist</div>
    </div>
  </div>
  <div id="schild" style="display:none"></div>

<script>
(function(){
  var state=null, lib=null, seeking=false, volSeeking=false, volLast=0; // lib: null = noch nicht geladen
  var dragging=false, dragEl=null, dragFrom=-1;
  // Die Medien der Playlist, wie sie dastehen: Rückt sie nach, liegt unter dem Finger das ✕ des nächsten
  // Titels (gemessen nach 25 bis 55 ms, bei 20 bis 50 ms Laufzeit im Netz). Deshalb nimmt ✕ nach einem
  // Tipp und nach jeder neuen Reihenfolge kurz nichts an
  var folge='';
  // Der offene Reiter, nur auf diesem Handy: Ansehen ändert auf der Wand nichts (B64). null = immer die
  // laufende Playlist, auch wenn sie wechselt
  var offen=null;
  var libView='list';
  try{ var lv=localStorage.getItem('av-libview'); if(lv==='grid'||lv==='list') libView=lv; }catch(_e){}
  var libZu=false;
  try{ libZu=localStorage.getItem('av-libzu')==='1'; }catch(_e){}

  function el(id){ return document.getElementById(id); }
  function api(cmd){ fetch('api/command',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(cmd)}); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]; }); }
  function fmt(t){ t=Math.max(0,t||0); var m=Math.floor(t/60), s=Math.floor(t%60); return m+':'+(s<10?'0':'')+s; }

  // Inline-SVG-Icons (gleiche Formen wie im Desktop, lucide-Stil).
  function svg(inner,sz){ return '<svg viewBox="0 0 24 24" width="'+(sz||20)+'" height="'+(sz||20)+'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block">'+inner+'</svg>'; }
  var IC = {
    prev:'<polygon points="19 20 9 12 19 4" fill="currentColor" stroke="none"/><rect x="4" y="4" width="2.2" height="16" rx="1" fill="currentColor" stroke="none"/>',
    next:'<polygon points="5 4 15 12 5 20" fill="currentColor" stroke="none"/><rect x="17.8" y="4" width="2.2" height="16" rx="1" fill="currentColor" stroke="none"/>',
    play:'<polygon points="7 4 19 12 7 20" fill="currentColor" stroke="none"/>',
    pause:'<rect x="6.5" y="4" width="3.6" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="13.9" y="4" width="3.6" height="16" rx="1" fill="currentColor" stroke="none"/>',
    repeat:'<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    shuffle:'<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>',
    vol:'<polygon points="11 5 6 9 2 9 2 15 6 15 11 19" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
    volx:'<polygon points="11 5 6 9 2 9 2 15 6 15 11 19" fill="currentColor" stroke="none"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>',
    list:'<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3.5" y1="6" x2="3.51" y2="6"/><line x1="3.5" y1="12" x2="3.51" y2="12"/><line x1="3.5" y1="18" x2="3.51" y2="18"/>',
    grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    cam:'<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z"/><circle cx="12" cy="13" r="3.2"/>',
    video:'<path d="m22 8-6 4 6 4V8Z"/><rect x="2" y="6" width="14" height="12" rx="2"/>'
  };

  // Regeln wie am Rechner (tools/video-player/layout.ts): laufendePlaylist, angesehenePlaylist,
  // vorhandeneMedien
  function gespeichert(name){
    var pls=(state&&state.savedPlaylists)||[];
    for(var i=0;i<pls.length;i++) if(name!==null&&pls[i].name===name) return pls[i];
    return null;
  }
  function laufende(){ return state?gespeichert(state.playlistName):null; }
  function angesehene(){ return state&&offen!==state.playlistName?gespeichert(offen):null; }
  // Was von einer gespeicherten noch da ist, je mit dem Platz in mediaIds (dort zählt der Befehl)
  function vorhandene(p){
    var je={}, da=[];
    if(lib) lib.forEach(function(m){ je[m.id]=m; });
    p.mediaIds.forEach(function(id,i){ if(je[id]) da.push({m:je[id],platz:i}); });
    return da;
  }
  function starte(platz){
    var p=angesehene();
    if(p&&vorhandene(p).length) api({type:'replace',mediaIds:p.mediaIds,name:p.name,index:platz});
  }

  function curItem(){ return state && state.index>=0 ? state.playlist[state.index] : null; }

  var FITS = { blur:'Blur', bars:'Letterbox', stretch:'Strecken', original:'Unverändert' };
  function render(){
    if(!state) return;
    // Sie läuft jetzt oder ist gelöscht: Von hier an folgt die Liste wieder der Wand
    if(offen!==null&&!angesehene()) offen=null;
    var c=curItem();
    el('title').textContent = c ? c.title : 'Nichts ausgewählt';
    el('meta').textContent = c ? (c.width+'×'+c.height+' · '+(FITS[c.fitMode]||c.fitMode)) : (state.playlist.length+' in der Playlist');
    var play=el('play');
    play.innerHTML = svg(state.playing?IC.pause:IC.play, 26);
    play.dataset.cmd = state.playing?'pause':'play'; // schickt, was er zeigt
    var dur = state.durationSec || (c && c.durationSec) || 0;
    el('dur').textContent = fmt(dur);
    var seek=el('seek');
    seek.max = Math.max(1, dur);
    seek.disabled = !(c && c.kind!=='image' && dur>0);
    if(!seeking){ seek.value = Math.min(state.positionSec||0, dur||1); el('pos').textContent = fmt(state.positionSec||0); }
    var loopBtn=el('loop');
    loopBtn.innerHTML = svg(IC.repeat,18)+'<span>'+(state.loop==='one'?'Eines':state.loop==='all'?'Alle':'Aus')+'</span>';
    loopBtn.className = state.loop!=='none' ? 'on' : '';
    var shBtn=el('shuffle'); shBtn.innerHTML = svg(IC.shuffle,18)+'<span>Zufall</span>'; shBtn.className = state.shuffle ? 'on' : '';
    var muteBtn=el('mute'); muteBtn.innerHTML = svg(state.muted?IC.volx:IC.vol,18)+'<span>'+(state.muted?'Stumm':'Ton')+'</span>'; muteBtn.className = state.muted ? '' : 'on';
    // Lautstärke-Regler: zeigt den hörbaren Pegel (0 bei Stumm). Nicht überschreiben,
    // während der Nutzer gerade zieht.
    if(!volSeeking){
      var vmuted=!!state.muted, veff=vmuted?0:(typeof state.volume==='number'?state.volume:1);
      var vp=Math.round(veff*100);
      el('vol').value=vp; el('volpct').textContent=vp+' %';
      el('volic').innerHTML=svg((vmuted||veff===0)?IC.volx:IC.vol,18);
    }
    // Übergang + Überblendzeit
    el('tr-cut').className = state.transition==='crossfade' ? '' : 'on';
    el('tr-xf').className = state.transition==='crossfade' ? 'on' : '';
    el('xfcol').style.display = state.transition==='crossfade' ? '' : 'none';
    el('xf-val').textContent = ((state.transitionMs||500)/1000).toFixed(1)+'s';
    // Verarbeitung (Fit für neue Uploads)
    var f=state.defaultFit||'blur';
    el('fit-blur').className = f==='blur'?'on':'';
    el('fit-bars').className = f==='bars'?'on':'';
    el('fit-stretch').className = f==='stretch'?'on':'';
    el('fit-original').className = f==='original'?'on':'';
    el('dur-val').textContent = (state.imageDurationSec||10)+'s';
    renderSaved();
    renderPlaylist();
  }

  function chip(name,zahl,pl,an,laeuft,weg){
    return '<button class="chip'+(an?' offen':'')+(weg?' weg':'')+'" data-pl="'+pl+'" aria-pressed="'+an+'">'
      + (laeuft?svg(IC.play,12):'')+esc(name)+'<span class="n">'+zahl+'</span></button>';
  }
  // Ein Tipp zeigt die Playlist nur, ▶ trägt die laufende. Der Reiter zählt, was beim Starten in der
  // Liste steht: Gelöschtes nicht – wie am Rechner (playlistReiter in tools/video-player/layout.ts)
  function renderSaved(){
    var wrap=el('plwrap'), box=el('playlists');
    var pls=(state&&state.savedPlaylists)||[];
    el('wand').style.display=pls.length?'':'none';
    if(!pls.length){ wrap.style.display='none'; box.innerHTML=''; return; }
    wrap.style.display='';
    var p=angesehene(), l=laufende(), leer=!state.playlist.length, h='';
    // Von Hand zusammengestellt: Ohne eigenen Reiter käme man von einer angesehenen nicht zurück
    if(!l) h+=chip('Ohne Namen',state.playlist.length,-1,!p,!leer,false);
    for(var i=0;i<pls.length;i++){
      var alle=pls[i].mediaIds.length, n=lib?vorhandene(pls[i]).length:alle, da=pls[i]===l;
      h+=chip(pls[i].name,n===alle?alle:n+' von '+alle,i,p?pls[i]===p:da,da,!n&&alle>0);
    }
    box.innerHTML=h;
    var name=l?l.name:'Ohne Namen';
    el('wandtext').textContent=p
      ? 'Nicht auf der Wand. '+(leer?'Es läuft nichts':(state.playing?'Es läuft: ':'Angehalten: ')+name)
      : leer?'Nichts auf der Wand':'Auf der Wand: '+name;
    el('starten').style.display=p?'':'none';
    el('starten').disabled=!p||!vorhandene(p).length;
  }

  // Nur ansehen: ohne Griff und ✕. Ein Tipp auf einen Titel startet die Playlist ab dort
  function renderAngesehen(p){
    var da=vorhandene(p), h='';
    folge='';
    for(var i=0;i<da.length;i++){
      var m=da[i].m;
      h += '<div class="item" data-start="'+da[i].platz+'">'
        + (m.thumbUrl?'<img src="'+esc(m.thumbUrl)+'" />':'<img />')
        + '<div class="t">'+(i+1)+'. '+esc(m.title)+'</div>'
        + '<div class="d">'+(m.durationSec?fmt(m.durationSec):'Bild')+'</div>'
        + '</div>';
    }
    if(!h&&lib) h='<div class="empty">'+(p.mediaIds.length?'Alle Medien dieser Playlist sind gelöscht':'Diese Playlist ist leer')+'</div>';
    el('playlist').innerHTML=h;
  }

  function renderPlaylist(){
    if(dragging) return; // während des Ziehens nicht neu aufbauen
    var p=angesehene();
    if(p){ renderAngesehen(p); return; }
    var neu=state?state.playlist.map(function(m){ return m.id; }).join():'';
    if(neu!==folge){ folge=neu; mbTipp.sperren('x'); }
    var box=el('playlist');
    if(!state || state.playlist.length===0){ box.innerHTML='<div class="empty">Playlist leer</div>'; return; }
    var h='';
    for(var i=0;i<state.playlist.length;i++){
      var m=state.playlist[i];
      h += '<div class="item'+(i===state.index?' cur':'')+'" data-goto="'+i+'">'
        + '<button class="grip" data-drag="'+i+'">⠿</button>'
        + (m.thumbUrl?'<img src="'+esc(m.thumbUrl)+'" />':'<img />')
        + '<div class="t">'+(i+1)+'. '+esc(m.title)+'</div>'
        + '<div class="d">'+(m.durationSec?fmt(m.durationSec):'Bild')+'</div>'
        + '<button class="x" data-remove="'+i+'" data-medium="'+esc(m.id)+'" title="Aus Playlist entfernen" aria-label="Aus Playlist entfernen">✕</button>'
        + '</div>';
    }
    box.innerHTML=h;
  }

  // Eingeklappt bleibt die Kopfzeile: mit der Zahl der Medien und allem zum Hochladen. Der Knopf für die
  // Ansicht wird nur unsichtbar und hält seinen Platz. Sonst bräche die Zeile auf einem schmalen Handy
  // aufgeklappt um und eingeklappt nicht, und „+ Hochladen“ spränge unter dem Finger weg
  function renderLib(){
    var box=el('library');
    box.className = libView==='grid' ? 'grid' : 'list';
    box.style.display = libZu ? 'none' : '';
    el('view-toggle').style.visibility = libZu ? 'hidden' : '';
    el('lib-auf').setAttribute('aria-expanded',String(!libZu));
    el('libzahl').textContent = libZu&&lib ? String(lib.length) : '';
    if(!lib) return;
    if(lib.length===0){ box.innerHTML='<div class="empty">Bibliothek leer</div>'; return; }
    var h='';
    for(var i=0;i<lib.length;i++){
      var m=lib[i];
      h += '<div class="item" data-add="'+esc(m.id)+'">'
        + (m.thumbUrl?'<img src="'+esc(m.thumbUrl)+'" />':'<img />')
        + '<div class="t">'+esc(m.title)+'</div>'
        + '<div class="d">+</div>'
        + '</div>';
    }
    box.innerHTML=h;
  }

  function updateViewToggle(){ el('view-toggle').innerHTML = svg(libView==='grid'?IC.list:IC.grid,20); }
  function setLibView(v){ libView=v; try{ localStorage.setItem('av-libview',v); }catch(_e){} renderLib(); updateViewToggle(); }
  function setLibZu(zu){ libZu=zu; try{ localStorage.setItem('av-libzu',zu?'1':'0'); }catch(_e){} renderLib(); }

  // Unter dem Finger liegt gleich etwas anderes, und ein doppelter Tipp träfe es: kurz eine Fläche darüber
  function schild(){ el('schild').style.display=''; setTimeout(function(){ el('schild').style.display='none'; },mbTipp.MS); }

  // Tippen: Transport. Play/Pause bekommt seinen Befehl erst mit dem ersten Stand (render), und
  // Schleife, Zufall und Stumm schicken bis dahin nichts – ihr Ziel wäre geraten
  document.querySelector('.transport').addEventListener('click',function(e){
    var b=e.target.closest('button'); if(!b||!b.dataset.cmd) return;
    // Weiter und Zurück zählen bei jedem Tipp, Play/Pause kurz nicht: Es zeigt dann schon das Gegenteil
    if(b.id==='play'&&!mbTipp(e,'play')) return;
    // Läuft nichts, startet Play die Playlist, die man gerade ansieht
    if(b.dataset.cmd==='play'&&state&&state.index<0&&angesehene()) starte(0);
    else api({type:b.dataset.cmd});
  });
  el('loop').addEventListener('click',function(){
    if(!state) return;
    var order=['all','one','none']; var n=order[(order.indexOf(state.loop)+1)%3]; api({type:'setLoop',loop:n});
  });
  el('shuffle').addEventListener('click',function(){ if(state) api({type:'setShuffle',shuffle:!state.shuffle}); });
  el('mute').addEventListener('click',function(){ if(state) api({type:'setMuted',muted:!state.muted}); });
  el('tr-cut').addEventListener('click',function(){ api({type:'setTransition',transition:'cut'}); });
  el('tr-xf').addEventListener('click',function(){ api({type:'setTransition',transition:'crossfade'}); });
  el('xf-dec').addEventListener('click',function(){ var v=(state&&state.transitionMs)||500; api({type:'setTransition',transition:'crossfade',transitionMs:Math.max(100,v-100)}); });
  el('xf-inc').addEventListener('click',function(){ var v=(state&&state.transitionMs)||500; api({type:'setTransition',transition:'crossfade',transitionMs:Math.min(5000,v+100)}); });
  el('fit-blur').addEventListener('click',function(){ api({type:'setDefaultFit',fit:'blur'}); });
  el('fit-bars').addEventListener('click',function(){ api({type:'setDefaultFit',fit:'bars'}); });
  el('fit-stretch').addEventListener('click',function(){ api({type:'setDefaultFit',fit:'stretch'}); });
  el('fit-original').addEventListener('click',function(){ api({type:'setDefaultFit',fit:'original'}); });
  el('dur-dec').addEventListener('click',function(){ var v=(state&&state.imageDurationSec)||10; api({type:'setImageDuration',seconds:Math.max(1,v-1)}); });
  el('dur-inc').addEventListener('click',function(){ var v=(state&&state.imageDurationSec)||10; api({type:'setImageDuration',seconds:Math.min(3600,v+1)}); });
  el('view-toggle').addEventListener('click',function(){ setLibView(libView==='grid'?'list':'grid'); });
  // Wird die Seite dabei kürzer, rutscht ein Titel der Playlist unter den Finger – ein Tipp darauf springt
  el('lib-auf').addEventListener('click',function(){ setLibZu(!libZu); schild(); });
  el('playlists').addEventListener('click',function(e){
    var b=e.target.closest('[data-pl]'); if(!b||!state) return;
    var p=(state.savedPlaylists||[])[+b.dataset.pl];
    offen=p&&p.name!==state.playlistName?p.name:null;
    renderSaved(); renderPlaylist();
  });
  el('starten').addEventListener('click',function(){ starte(0); });

  var seek=el('seek');
  seek.addEventListener('input',function(){ seeking=true; el('pos').textContent=fmt(+seek.value); });
  seek.addEventListener('change',function(){ api({type:'seek',positionSec:+seek.value}); seeking=false; });

  // Lautstärke: live (gedrosselt) beim Ziehen, endgültig beim Loslassen. Ziehen
  // hebt Stumm auf, damit der Pegel auch hörbar wird.
  var vol=el('vol');
  function sendVol(v){ api({type:'setVolume',volume:v}); if(state&&state.muted&&v>0) api({type:'setMuted',muted:false}); }
  vol.addEventListener('input',function(){
    volSeeking=true;
    var v=+vol.value;
    el('volpct').textContent=v+' %';
    el('volic').innerHTML=svg(v===0?IC.volx:IC.vol,18);
    var now=Date.now(); if(now-volLast>140){ volLast=now; sendVol(v/100); }
  });
  vol.addEventListener('change',function(){ sendVol(+vol.value/100); volSeeking=false; });

  el('playlist').addEventListener('click',function(e){
    if(e.target.closest('[data-drag]')) return; // Griff -> kein Sprung
    var rm=e.target.closest('[data-remove]');
    if(rm){
      e.stopPropagation();
      if(!mbTipp(e,'x')) return;
      // mit dem Medium: Steht am Rechner dort schon ein anderes, bleibt es
      api({type:'remove',index:+rm.dataset.remove,mediaId:rm.dataset.medium});
      return;
    }
    var st=e.target.closest('[data-start]'); if(st){ starte(+st.dataset.start); return; }
    var go=e.target.closest('[data-goto]'); if(go) api({type:'goto',index:+go.dataset.goto});
  });

  // Playlist per Drag&Drop umordnen (Pointer-Events -> Touch + Maus).
  function onDragMove(e){
    if(!dragging) return;
    e.preventDefault();
    var box=el('playlist'), nodes=box.querySelectorAll('.item'), y=e.clientY, after=null;
    for(var i=0;i<nodes.length;i++){
      var n=nodes[i]; if(n===dragEl) continue;
      var r=n.getBoundingClientRect();
      if(y < r.top + r.height/2){ after=n; break; }
    }
    if(after){ if(after!==dragEl.nextSibling) box.insertBefore(dragEl, after); }
    else box.appendChild(dragEl);
  }
  function onDragEnd(){
    if(!dragging) return;
    document.removeEventListener('pointermove', onDragMove);
    document.removeEventListener('pointerup', onDragEnd);
    document.removeEventListener('pointercancel', onDragEnd);
    var nodes=el('playlist').querySelectorAll('.item'), to=-1;
    for(var i=0;i<nodes.length;i++){ if(nodes[i]===dragEl){ to=i; break; } }
    if(dragEl) dragEl.classList.remove('dragging');
    var from=dragFrom; dragging=false; dragEl=null; dragFrom=-1;
    // DOM bleibt wie gezogen; der autoritative State-Broadcast rendert gleich neu.
    if(to>=0 && to!==from) api({type:'move',from:from,to:to});
  }
  el('playlist').addEventListener('pointerdown',function(e){
    var h=e.target.closest('[data-drag]'); if(!h) return;
    var item=h.closest('.item'); if(!item) return;
    e.preventDefault();
    dragging=true; dragEl=item; dragFrom=+h.dataset.drag;
    item.classList.add('dragging');
    document.addEventListener('pointermove', onDragMove);
    document.addEventListener('pointerup', onDragEnd);
    document.addEventListener('pointercancel', onDragEnd);
  });
  el('library').addEventListener('click',function(e){
    var a=e.target.closest('[data-add]'); if(!a) return;
    // Es kommt in die laufende: Die zeigt die Liste dann auch, sonst landete es ungesehen auf der Wand
    if(offen!==null){ offen=null; render(); }
    api({type:'add',mediaIds:[a.dataset.add]});
  });

  // Hochladen: Dateien gehen nacheinander als roher Body an den Rechner, auch die der Kamera-Knöpfe.
  // Danach zeigt dieselbe Leiste, was der Rechner damit macht. Er meldet den Stand aller Importe, die
  // von einem Handy kamen (handyImporte.ts); hier stehen nur die eigenen, auch nach einem Neuladen.
  var warte=[], gesamt=0, nr=0, laedt=null;  // laedt: die Datei, die gerade unterwegs ist
  var importe=null, importeVon=0, meine=[], geschafft=0, letzter='', fehler=[], fehlerHtml='', geht=0;
  try{ var mu=JSON.parse(localStorage.getItem('av-uploads')); if(Array.isArray(mu)) meine=mu; }catch(_e){}

  function onPick(){
    var neu=Array.prototype.slice.call(this.files||[]); this.value='';
    if(!neu.length) return;
    // Ist noch etwas unterwegs, zählt es mit. Sonst beginnt es von vorn, alte Meldungen sind erledigt
    if(!laedt&&!meine.length){ gesamt=nr=geschafft=0; fehler=[]; }
    gesamt+=neu.length; warte=warte.concat(neu);
    if(laedt) uploadZeigen(); else weiter();
  }
  el('file').addEventListener('change', onPick);
  el('cam').addEventListener('change', onPick);
  el('vidcam').addEventListener('change', onPick);

  // Abgewiesene Dateien (zu groß, kein Platz, Typ) halten die anderen nicht auf
  function daneben(name,grund){ fehler.push({name:name,grund:grund}); weiter(); }
  function weiter(){
    var f=warte.shift(), jetzt=performance.now();
    laedt=null;
    if(!f){ auswerten(); return; }
    nr++;
    // Grenze des Rechners vorab prüfen – sonst ginge die Datei erst ganz über das WLAN.
    var max=state&&state.maxUploadBytes;
    if(max&&f.size>max){ daneben(f.name,'zu groß (höchstens '+Math.round(max/1073741824)+' GB)'); return; }
    laedt={name:f.name,alles:f.size,da:0,beginn:jetzt,zuletzt:jetzt,proben:[],tempo:'',gemessen:0};
    var xhr=new XMLHttpRequest();
    xhr.open('POST','api/upload');
    xhr.setRequestHeader('x-filename', encodeURIComponent(f.name));
    xhr.setRequestHeader('content-type','application/octet-stream');
    xhr.upload.onprogress=function(e){ unterwegs(e.loaded); };
    xhr.onload=function(){
      var a={}; try{ a=JSON.parse(xhr.responseText)||{}; }catch(_e){}
      if(xhr.status<200||xhr.status>=300){ daneben(f.name,a.error||('Fehler '+xhr.status)); return; }
      if(a.auftrag){ meine.push({id:a.auftrag,name:f.name,seit:performance.now()}); merken(); }
      else { geschafft++; letzter=f.name; }
      weiter();
    };
    xhr.onerror=function(){ daneben(f.name,'Verbindung abgebrochen'); };
    xhr.send(f);
    uploadZeigen();
  }
  function unterwegs(da){
    var jetzt=performance.now(), p=laedt.proben;
    // Reißt die Verbindung ab, beginnt der Browser von selbst noch einmal von vorn
    if(da<laedt.da){ p.length=0; laedt.tempo=''; laedt.gemessen=0; }
    if(da!==laedt.da) laedt.zuletzt=jetzt;
    laedt.da=da;
    // Zuerst füllt sich nur der Puffer des Handys, das zählt nicht als Tempo
    if(jetzt-laedt.beginn>1000) p.push([jetzt,da]);
    while(p.length>2&&jetzt-p[0][0]>10000) p.shift();
    uploadZeigen();
  }
  // Wie schnell es gerade geht: Im langsamen WLAN steht der Balken lange auf demselben Prozent, das hier
  // bewegt sich (B68). Aus den letzten 5 s, einmal je Sekunde neu – die Zahl soll nicht zappeln
  function tempo(){
    var jetzt=performance.now(), p=laedt.proben, b=p[p.length-1], i=0;
    if(!b||b[0]-p[0][0]<3000||jetzt-laedt.gemessen<1000) return laedt.tempo;
    // Bis zum letzten Stück gerechnet: Auf langsamer Leitung meldet der Browser nur alle 1 bis 1,5 s eins
    // (gemessen). Bleibt es länger als 2 s aus, zählt die Zeit mit – das Tempo sinkt, bis dort „stockt“ steht
    var bis=Math.max(b[0],jetzt-2000);
    while(i<p.length-2&&bis-p[i+1][0]>=5000) i++;
    var n=(b[1]-p[i][1])*1000/(bis-p[i][0]), kb=n/1024;
    laedt.gemessen=jetzt;
    laedt.tempo=' · '+(kb<1000 ? (kb<100?Math.round(kb):Math.round(kb/10)*10)+' KB' : groesse(n))+'/s';
    return laedt.tempo;
  }
  // aus dem Tempo der letzten 10 s, gerundet: Im WLAN schwankt es, die Zahl soll nicht zappeln
  function restzeit(){
    var p=laedt.proben, a=p[0], b=p[p.length-1];
    if(!a||b[0]-a[0]<3000||b[1]<=a[1]) return '';
    var s=(laedt.alles-b[1])*(b[0]-a[0])/(b[1]-a[1])/1000;
    return s<10?' · gleich da':' · noch etwa '+(s<95?Math.round(s/10)*10+' s':Math.round(s/60)+' min');
  }
  // 1024er-Stufen wie im Explorer und wie die Grenze des Rechners
  function groesse(n){
    var mb=n/1048576;
    if(mb>=1024) return (mb/1024).toFixed(1).replace('.',',')+' GB';
    return (mb<10?mb.toFixed(1).replace('.',','):Math.round(mb))+' MB';
  }

  function merken(){
    try{ localStorage.setItem('av-uploads',JSON.stringify(meine.map(function(m){ return {id:m.id,name:m.name}; }))); }catch(_e){}
  }
  // Was wurde aus meinen Dateien? Kennt der Rechner eine nicht, wurde die App neu gestartet, und es
  // gibt nichts mehr zu zeigen. Das sagt aber nur ein Stand, der nach der Datei kam: Hängt gerade die
  // Verbindung, ist der letzte älter und weiß noch nichts von ihr (3 s Luft für einen, der noch
  // unterwegs war – danach gilt der Strom als tot, und der Rechner schickt alles neu).
  function auswerten(){
    var vorher=meine.length, da={};
    if(importe){
      importe.forEach(function(i){ da[i.id]=i; });
      meine=meine.filter(function(m){
        var s=m.stand=da[m.id];
        if(!s) return importeVon-m.seit<3000;
        if(s.fertig){ geschafft++; letzter=m.name; }
        if(s.fehler) fehler.push({name:m.name,grund:s.fehler});
        return !s.fertig&&!s.fehler;
      });
    }
    if(meine.length!==vorher) merken();
    uploadZeigen();
  }
  function importeNeu(liste){ if(liste){ importe=liste; importeVon=performance.now(); auswerten(); } }

  function uploadZeigen(){
    var jetzt=performance.now(), was='', zahl='', klein='', anteil=0, laeuft=false, stockt=false;
    // „Fertig“ geht von selbst, ein Fehler erst, wenn ihn jemand wegtippt
    if(laedt||meine.length||fehler.length||!geschafft) geht=0;
    else if(!geht) geht=jetzt+6000;
    else if(jetzt>=geht) geht=geschafft=0;
    if(laedt){
      var ganz=laedt.da>=laedt.alles, still=jetzt-laedt.zuletzt;
      stockt=!ganz&&still>5000;
      was='Lädt '+(gesamt>1?nr+'/'+gesamt+' · ':'')+laedt.name;
      anteil=laedt.da/(laedt.alles||1);
      zahl=Math.floor(anteil*100)+' %';
      klein=ganz?'Ganz da – der Rechner legt sie ab'
        :groesse(laedt.da)+' von '+groesse(laedt.alles)+(stockt?' · stockt seit '+Math.round(still/1000)+' s':tempo()+restzeit());
    } else if(meine.length){
      // die, an der gearbeitet wird – sonst die erste, die wartet
      var m=meine.filter(function(x){ return x.stand&&x.stand.progress!==0; })[0]||meine[0], s=m.stand;
      was=(s?s.text:'Hochgeladen')+' · '+m.name;
      laeuft=!s||s.progress===null;
      anteil=laeuft?0:s.progress;
      if(anteil>0&&anteil<1) zahl=Math.round(anteil*100)+' %';
      klein=meine.length>1?'Noch '+meine.length+' Dateien – das macht der Rechner allein':'Hochgeladen – den Rest macht der Rechner allein';
    } else if(geschafft){
      var alle=geschafft+fehler.length;
      was='Fertig · '+(alle===1?letzter:(fehler.length?geschafft+' von ':'')+alle+' Dateien');
      anteil=1; klein='In der Bibliothek';
    }
    el('upwas').textContent=was;
    el('upzahl').textContent=zahl;
    el('upklein').textContent=klein;
    el('upklein').className=stockt?'stockt':'';
    // Gesperrt hält manches Handy das Hochladen an, und wach halten darf es eine Seite über http nicht
    el('upwach').style.display=laedt?'':'none';
    el('upbalken').className=laeuft?'laeuft':'';
    el('upbalken').style.width=laeuft?'':(anteil*100).toFixed(1)+'%';
    el('upstand').style.display=was?'':'none';
    fehlerZeigen();
    el('uprog').className=laedt?'laedt':'';
    el('uprog').style.display=was||fehler.length?'':'none';
  }
  // Gleiche Gründe zusammen: 30 Fotos und kein Platz auf dem Rechner sind eine Meldung, nicht 30
  function fehlerZeigen(){
    var gruende=[], je={}, h='';
    fehler.forEach(function(f){
      if(!je['#'+f.grund]){ je['#'+f.grund]=[]; gruende.push(f.grund); }
      je['#'+f.grund].push(f.name);
    });
    gruende.forEach(function(g){
      var n=je['#'+g];
      h+='<div><b>'+esc(n.length>3?n.slice(0,2).join(', ')+' und '+(n.length-2)+' weitere':n.join(', '))+'</b> – '+esc(g)+'</div>';
    });
    // nur Neues zeichnen: Sonst spränge ein langer Grund beim Lesen jede Sekunde nach oben
    if(h!==fehlerHtml){ fehlerHtml=h; el('upgrund').innerHTML=h; el('upfehler').style.display=h?'':'none'; }
  }
  el('upweg').addEventListener('click',function(){
    fehler=[]; geschafft=0; uploadZeigen();
    schild(); // Unter dem ✕ liegt jetzt die Bibliothek: Ein doppelter Tipp legte ein Medium in die Playlist
  });
  setInterval(function(){ if(meine.length) auswerten(); else if(laedt||geht) uploadZeigen(); },1000);

  function loadLib(){ fetch('api/library').then(function(r){return r.json();}).then(function(l){ lib=l; renderLib(); renderSaved(); renderPlaylist(); }).catch(function(){}); }

  // Zustand und Ticks über den Verbindungs-Baustein. Die Bibliothek schickt der Server beim
  // Verbinden nicht mit -> bei jedem (Wieder-)Verbinden neu holen, unterwegs Verpasstes inklusive
  function connect(){
    mbVerbindung({ events:'api/events', state:'api/state', staleMs:3000,
      onState:function(s){ state=s; importeNeu(s.importe); render(); },
      onMessage:function(msg){
        if(msg.type==='tick'){ if(state){ state.positionSec=msg.payload.positionSec; state.durationSec=msg.payload.durationSec; }
          if(!seeking){ var d=msg.payload.durationSec||0; el('seek').max=Math.max(1,d); el('seek').value=Math.min(msg.payload.positionSec,d||1); el('pos').textContent=fmt(msg.payload.positionSec); el('dur').textContent=fmt(d); } }
        else if(msg.type==='library'){ loadLib(); }
        else if(msg.type==='importe'){ importeNeu(msg.payload); }
      },
      onOpen:function(){ loadLib(); }
    });
  }

  // statische Icons setzen
  el('prev').innerHTML = svg(IC.prev,22);
  el('next').innerHTML = svg(IC.next,22);
  el('cam-ic').innerHTML = svg(IC.cam,20);
  el('vid-ic').innerHTML = svg(IC.video,20);
  el('starten').innerHTML = svg(IC.play,16)+'<span>Starten</span>';
  updateViewToggle();
  renderLib();

  connect();
})();
</script>
${PWA_SCRIPT}
</body>
</html>`
