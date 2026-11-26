// Reads a badge from Shields.io, StatusBadges, Badgen, ForTheBadge, Badge Fury or a GitHub workflow badge.
const SHCOL = { brightgreen: '#44cc11', green: '#97ca00', yellowgreen: '#a4a61d', yellow: '#dfb317', orange: '#fe7d37', red: '#e05d44', blue: '#007ec6', lightgrey: '#9f9f9f', lightgray: '#9f9f9f', grey: '#555555', gray: '#555555', success: '#44cc11', important: '#fe7d37', critical: '#e05d44', informational: '#007ec6', inactive: '#9f9f9f', purple: '#800080', pink: '#ffc0cb', cyan: '#00ffff', teal: '#008080', black: '#000000', white: '#ffffff', navy: '#000080', maroon: '#800000', lime: '#00ff00', olive: '#808000', aqua: '#00ffff', fuchsia: '#ff00ff', magenta: '#ff00ff', brown: '#a52a2a', gold: '#ffd700', indigo: '#4b0082', violet: '#ee82ee', coral: '#ff7f50', crimson: '#dc143c', silver: '#c0c0c0' };
function hex6(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((x) => x + x).join(''); return '#' + h.toLowerCase(); }
function toHex(c) {
  if (!c) return null; c = String(c).trim().toLowerCase();
  if (SHCOL[c]) return hex6(SHCOL[c]);
  return /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.test(c) ? hex6(c) : null;
}
var TBL=[['github/downloads/','ghdownloads',2],['github/actions/workflow/status/','ghbuild',3],['github/stars/','ghstars',2],['github/forks/','ghforks',2],['github/issues/','ghissues',2],['github/followers/','ghfollowers',1],['github/v/release/','ghrelease',2],['github/release/','ghrelease',2],['npm/v/','npmver',-1],['npm/dm/','npmdl',-1],['npm/dw/','npmdl',-1],['npm/dt/','npmdl',-1],['pypi/dm/','pypidl',-1],['docker/pulls/','dockerpulls',2],['youtube/channel/subscribers/','youtube',1],['reddit/subreddit-subscribers/','reddit',1],['crates/d/','crates',1],['crates/dr/','crates',1],['hackernews/user-karma/','hnkarma',1],['bluesky/followers/','bluesky',1],['discord/','discord',1]];
var SBTYPES={status:1,playing:1,vscode:1,intellij:1,spotify:1,crunchyroll:1};
function liveFromPath(segs){
  var p=segs.join('/')+'/';
  for(var i=0;i<TBL.length;i++)if(p.indexOf(TBL[i][0])===0){var rest=p.slice(TBL[i][0].length).replace(/\/$/,'').split('/'),n=TBL[i][2];return{src:TBL[i][1],id:(n>0?rest.slice(0,n):rest).join('/')}}
  return null;
}
function parseExternal(text){
  var URLRE=/https?:\/\/(?:[a-z0-9-]+\.)*(?:shields\.io|badgen\.net|statusbadges\.me|forthebadge\.com|badge\.fury\.io)\/[^\s)"'<>\]]+/i;
  var GHRE=/https?:\/\/github\.com\/[^\s\/)"'<>\]]+\/[^\s\/)"'<>\]]+\/(?:actions\/)?workflows\/[^\s)"'<>\]]+\/badge\.svg[^\s)"'<>\]]*/i;
  var LINKRE=/\]\(\s*<?(https?:\/\/(?!(?:[a-z0-9-]+\.)*(?:shields\.io|badgen\.net|statusbadges\.me|forthebadge\.com|badge\.fury\.io)\/)[^)\s>]+)/;
  var m=text.match(URLRE)||text.match(GHRE);if(!m)return null;
  var url;try{url=new URL(m[0])}catch(e){return null}
  var rest=text.replace(m[0],''),lm=rest.match(LINKRE)||rest.match(/<a[^>]+href=["']([^"']+)["']/i);
  var dec=function(x){try{return decodeURIComponent(x)}catch(e){return x}};
  var host=url.hostname.toLowerCase(),q=url.searchParams;
  var segs=url.pathname.replace(/\.(svg|png|json|jpg)$/i,'').split('/').filter(Boolean).map(dec);
  var r={link:lm?lm[1]:'',host:host,style:q.get('style'),logo:q.get('logo')||q.get('icon'),logoColor:q.get('logoColor'),labelColor:q.get('labelColor'),color:q.get('color'),label:q.get('label'),kind:null};
  if(/statusbadges\.me$/.test(host)){
    if(segs[0]==='badge'&&SBTYPES[segs[1]]&&segs[2]){r.kind='presence';r.ptype=segs[1];r.id=segs[2];r.fallback=q.get('fallback');r.simple=q.get('simple')==='true';r.hideLogo=q.get('hideLogo')==='true'}
    else r.kind='unsupported';
    return r;
  }
  if(/forthebadge\.com$/.test(host)){
    var nm=segs[segs.length-1]||'';
    r.kind='static';r.lab='';r.msg=nm.replace(/[-_]+/g,' ').replace(/^./,function(c){return c.toUpperCase()});r.style='for-the-badge';r.pc='1b1740';r.approx=true;return r;
  }
  if(/badge\.fury\.io$/.test(host)){
    if(segs[0]==='js'&&segs[1]){r.kind='live';r.src='npmver';r.id=segs.slice(1).join('/')}else r.kind='unsupported';
    return r;
  }
  if(host==='github.com'){var wi=segs.indexOf('workflows');r.kind='live';r.src='ghbuild';r.id=segs[0]+'/'+segs[1]+'/'+segs[wi+1];return r}
  if(/badgen\.net$/.test(host)&&segs[0]==='badge'&&segs.length>=2){r.kind='static';r.lab=segs[1]||'';r.msg=segs[2]||'';r.pc=segs[3]||null;return r}
  if(segs[0]==='badge'&&segs[1]){
    var t=segs[1].replace(/--/g,'\u0001').split('-').map(function(x){return x.replace(/\u0001/g,'-').replace(/__/g,'\u0002').replace(/_/g,' ').replace(/\u0002/g,'_')});
    if(t.length===1){r.lab='';r.msg=t[0]}
    else if(t.length===2){if(toHex(t[1])){r.lab='';r.msg=t[0];r.pc=t[1]}else{r.lab=t[0];r.msg=t[1]}}
    else{r.lab=t[0];r.pc=t[t.length-1];r.msg=t.slice(1,-1).join('-')}
    r.kind='static';return r;
  }
  if(segs[0]==='static'&&segs[1]==='v1'){r.kind='static';r.lab='';r.msg=q.get('message')||'';return r}
  var lv=liveFromPath(segs);
  if(lv){r.kind='live';r.src=lv.src;r.id=lv.id}else r.kind='unsupported';
  return r;
}
module.exports = { parseExternal, toHex, TBL };
