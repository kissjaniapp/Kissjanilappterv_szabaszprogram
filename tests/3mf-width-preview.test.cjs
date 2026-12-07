'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../app/index.htm'),'utf8');
const start=html.indexOf('  const threeMfPreviewDimensionKeys=');
const end=html.indexOf('  const threeMfViewStates',start);
assert.ok(start>=0&&end>start);
const geometry=vm.runInNewContext(html.slice(start,end)+';threeMfPreviewGeometry');
const width=f=>geometry(f).parts;

function block(x,y,z,dx,dy,dz,isRectangular=true){
  return {originMm:[x,y,z],axisBoundsMm:[dx,dy,dz],dimensions:[dx,dy,dz].sort((a,b)=>b-a),
    isRectangular,previewTriangles:[[x,y,z,x+dx,y,z,x+dx,y+dy,z+dz]]};
}
function example(w=800){
  const parts=[block(-10,22,30,18,500,700),block(572,22,30,18,500,700),
    block(8,22,60,564,500,18),block(281,22,78,18,500,580),
    block(-10,22,730,600,500,38),block(10,25,60,9,11,10,false)];
  return {w,threeMfImport:{parts}};
}
const at=(n,expected)=>assert.ok(Math.abs(n-expected)<1e-8,`${n} != ${expected}`);
test('a szekrény szélessége változik, de a két oldallap, az F-osztó és a munkalap vastagsága nem',()=>{
  const f=example(),original=JSON.stringify(f.threeMfImport);
  const [left,right,shelf,divider,top,fitting]=width(f);
  at(left.originMm[0],-10);at(left.axisBoundsMm[0],18);
  at(right.originMm[0],772);at(right.axisBoundsMm[0],18);
  at(shelf.originMm[0],8);at(shelf.axisBoundsMm[0],764);
  at(divider.originMm[0],381);at(divider.axisBoundsMm[0],18);
  at(top.axisBoundsMm[0],800);at(top.axisBoundsMm[2],38);
  at(fitting.axisBoundsMm[0],9);
  at(shelf.previewTriangles[0][3],772);
  shelf.previewTriangles[0].slice(6).forEach((v,i)=>at(v,[772,522,78][i]));
  assert.equal(JSON.stringify(f.threeMfImport),original,'a forrásgeometria változatlan');
});
test('szűkítés, majd visszaállítás nem halmoz geometriai hibát',()=>{
  const f=example(480);
  const source=f.threeMfImport.parts;
  const [left,right,shelf]=width(f);
  at(right.originMm[0]+right.axisBoundsMm[0]-left.originMm[0],480);
  at(shelf.axisBoundsMm[0],444);
  f.w=600;assert.equal(width(f),source);
  f.w=480;at(width(f)[2].axisBoundsMm[0],444);
});
test('érvénytelen, üres vagy a lapvastagságoknál kisebb érték nem töri össze a rajzot',()=>{
  for(const v of (['',NaN,-2,32,10001])){
    const f=example(v);
    assert.equal(width(f),f.threeMfImport.parts);
  }
});
test('az SKP/SCN geometriája nem érintett',()=>{
  for(const source of ['skp','scn']){
    const f=example();f.threeMfImport.source=source;
    assert.equal(width(f),f.threeMfImport.parts);
  }
});
test('élő méretfrissítés újrarajzolja ugyanazokat a nézeteket',()=>{
  assert.match(html,/refreshThreeMfDimensionRows\(dxfFurniture\)/);
  assert.match(html,/threeMfRedrawDimensions\.get\(canvas\)\?\.\(f\)/);
  assert.match(html,/requestAnimationFrame\(\(\)=>\{\s*pendingDraw=false/);
});

test('egyidejű átméretezésnél a vízszintes lapok, a HDF és az álló lapok vastagsága megmarad',()=>{
  const f=example(800);
  f.ht=900;f.d=700;
  f.threeMfImport.parts.push(block(8,518,48,564,4,682),block(8,22,30,564,500,18));
  const before=JSON.stringify(f.threeMfImport);
  const [left,right,shelf,divider,top,fitting,back,bottom]=width(f);
  at(top.originMm[2]+top.axisBoundsMm[2]-bottom.originMm[2],900);
  at(top.axisBoundsMm[2],38);at(bottom.axisBoundsMm[2],18);at(shelf.axisBoundsMm[2],18);
  at(left.axisBoundsMm[0],18);at(right.axisBoundsMm[0],18);at(divider.axisBoundsMm[0],18);
  at(left.axisBoundsMm[1],700);at(back.axisBoundsMm[1],4);
  at(back.originMm[1]+4,722);
  at(fitting.axisBoundsMm[2],10);at(fitting.axisBoundsMm[1],11);
  at(top.previewTriangles[0][8],930);
  assert.equal(geometry(f).warnings.length,0);
  assert.equal(JSON.stringify(f.threeMfImport),before);
});
test('a nem teljesíthető magasság nem állítja vissza a helyesen módosított szélességet',()=>{
  const f=example(800);f.ht=40;
  const result=geometry(f);
  assert.match(result.warnings.join(','),/Magasság/);
  at(result.parts[4].axisBoundsMm[0],800);
  at(result.parts[4].originMm[2],730);
  at(result.parts[4].axisBoundsMm[2],38);
});

const syncCode=html.slice(html.indexOf('  function syncThreeMfPartDimensions('),html.indexOf('  function applyThreeMfSizeEdit('));
const sync=vm.runInNewContext(html.slice(start,end)+syncCode+';syncThreeMfPartDimensions');
function activeModel(){
  const f=example(800);
  const old=f.threeMfImport.parts;
  f.ht=900;f.d=700;
  f.threeMfImport.groups=[
    {indices:[0,1],dimensions:old[0].dimensions},
    {indices:[2],dimensions:old[2].dimensions}
  ];
  f.parts=[
    {id:'side',threeMfGenerated:true,cabinetDesignKey:'3mf-1',a:'H-38',b:'500',q:'2',edge:'1-0',threeMfThickness:18},
    {id:'shelf',threeMfGenerated:true,cabinetDesignKey:'3mf-2',a:'500',b:'564',q:'1',grainAxisSwapped:true,threeMfThickness:18},
    {id:'manual',a:'42',b:'100'}
  ];
  return f;
}
test('az új készméretek az alkatrészsorokba kerülnek, a szálirány, ABS és darabszám változatlan',()=>{
  const f=activeModel(),before=JSON.stringify(f.threeMfImport);
  assert.equal(sync(f).size,2);
  assert.deepEqual([f.parts[0].a,f.parts[0].b,f.parts[0].q,f.parts[0].edge],['862','700','2','1-0']);
  assert.deepEqual([f.parts[1].a,f.parts[1].b,f.parts[1].threeMfThickness],['700','764',18]);
  assert.equal(f.parts[0].threeMfBeforeResize.a,'H-38');
  assert.equal(f.parts[2].a,'42');
  assert.equal(JSON.stringify(f.threeMfImport),before);
  f.w=600;f.d=500;f.ht=738;sync(f);
  assert.deepEqual([f.parts[0].a,f.parts[0].b,f.parts[1].a,f.parts[1].b],['700','500','500','564']);
  assert.equal(f.parts[0].threeMfBeforeResize.a,'H-38');
});
test('a szálirány fizikai tengelye akkor sem cserélődik fel, ha a mélység lesz hosszabb',()=>{
  const f=activeModel();f.d=1600;sync(f);
  assert.deepEqual([f.parts[0].a,f.parts[0].b],['862','1600']);
});
test('vegyes méretre átszámolt dobott csoporthoz nem használunk az egyik darabból vett méretet',()=>{
  const f=activeModel();
  f.threeMfImport.groups[0].indices=[0,2];
  sync(f);
  assert.ok(f.parts[0].threeMfResizeIssue);
  assert.equal(f.parts[0].a,'H-38');
  assert.equal(f.parts[1].b,'764');
});
test('SKP és SCN alkatrészméretei nem íródnak át',()=>{
  for(const source of ['skp','scn']){
    const f=activeModel();f.threeMfImport.source=source;
    assert.equal(sync(f).size,0);
    assert.equal(f.parts[0].a,'H-38');
  }
});
