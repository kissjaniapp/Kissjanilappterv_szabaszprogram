'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'../app/index.htm'),'utf8');
const token=app.match(/const GATTERKA_CABINET_INLINE_HTML=("(?:\\.|[^"\\])*");/s);
assert.ok(token);
const html=JSON.parse(token[1]);
const start=html.indexOf('function cncSupportRegions(p,boards,which){');
const end=html.indexOf('let currentParts=[];',start);
assert.ok(start>=0&&end>start);

const b=(kind,i,x1,x2,z1,z2)=>({
  kind,index:i,key:kind==='v'?'v-divider-'+i:kind==='shelf'?'shelf-'+i:'f-divider-'+i,
  name:kind==='v'?'V-osztó':kind==='shelf'?'Polc '+i:'F-osztó '+i,
  x1,x2,z1,z2,y0:10,y1:390,angle:0,undercutDegrees:0,
  a:kind==='f'?z2-z1:x2-x1,b:380
});
function fixture(drilling,boards){
  const c={fixedDividerPieces:()=>boards,fmt:String,baseShelfBack:()=>4,shelfBackAt:()=>60};
  vm.createContext(c);vm.runInContext(html.slice(start,end),c);
  const p={w:1000,h:1500,d:450,t:18,n:1,holes:3,raster:32,
    supportInset:50,drilling,distribution:'equal',hasTop:true,hasBottom:true,
    top:'between',bottom:'between',innerW:964,innerH:1464,bodyBottomOffset:0,
    sideH:1500,front:0,backType:'none',rabbet:false,fullBack:false,
    fullBackSetback:0,cncGapBottom:0,cncGapTop:0,cncGapDivider:0,fCount:1};
  return c.getStructuredParts(p);
}
const own=(rows,key)=>rows.find(r=>r.key===key).cncInstances[0];
test('V-osztó LAPA/ELF; polctartós polc nem fúródik, csak a tényleges oldallap és F-lapoldal kap XBO-t',()=>{
  const rows=fixture('local',[
    b('v',1,18,490,850,868),b('shelf',1,18,490,490,508),b('f',1,490,508,18,1482)
  ]);
  const [left,right]=rows[0].cncInstances, f=own(rows,'f-divider-1');
  const fixed=own(rows,'v-divider-1'), movable=own(rows,'shelf-1');
  assert.equal(rows.find(r=>r.key==='v-divider-1').fixedDrilling,true);
  assert.equal(rows.find(r=>r.key==='shelf-1').fixedDrilling,false);
  assert.match(rows.find(r=>r.key==='shelf-1').remark,/Polctartós.*nincs saját kötésfurat.*60 mm/);
  assert.ok(fixed.operations.some(o=>o.macro==='ELF3'));
  assert.ok(fixed.operations.some(o=>o.macro==='ELF2'));
  assert.equal(movable.noCnc,true);
  assert.equal(movable.operations.length,0);
  assert.ok(left.operations.some(o=>o.macro==='LAPA'&&o.X===859));
  assert.equal(left.operations.some(o=>o.macro==='LAPA'&&o.X===499),false);
  assert.equal(left.operations.filter(o=>o.macro==='XBO').length,2);
  assert.equal(right.operations.filter(o=>o.macro==='XBO').length,0);
  assert.equal(f.operations.filter(o=>o.macro==='XBO'&&o.face==='primary').length,2);
  assert.equal(f.operations.filter(o=>o.macro==='XBO'&&o.face==='reverse').length,0);
});
test('Régi fix polc megtartja a saját két kötésfuratsorát és nem kér polctartó XBO-t',()=>{
  const rows=fixture('fixed',[b('shelf',1,18,982,490,508)]);
  const piece=own(rows,'shelf-1');
  assert.deepEqual(Array.from(piece.operations,o=>o.macro),['ELF3','ELF2']);
  assert.match(rows.find(r=>r.key==='shelf-1').remark,/Fix befúrás/);
  assert.ok(rows[0].cncInstances.every(side=>!side.operations.some(o=>o.macro==='XBO')));
});
test('Külön látható V-osztó és polctartós polc a szerkesztőben és a Gatterka alkatrészlistáján',()=>{
  assert.match(html,/V-osztó – fix polc \(db\)/);
  assert.match(html,/Polctartós polcok száma/);
  assert.match(html,/id="shelfDrillModeHint"/);
  assert.match(app,/data-shelf-drilling/);
});
