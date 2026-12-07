const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app/index.htm'),'utf8');
const cab=JSON.parse(src.match(/const GATTERKA_CABINET_INLINE_HTML=(.*);\r?\n/)[1]);
const code=cab.slice(cab.indexOf('function cabinetBays('),cab.indexOf('function cabinetBayText('));
const get=new Function('baseShelfBack',code+';return {cabinetBays,cabinetDoorPieces,set:(data)=>cabinetDoorPlans=data}')(p=>p.inset||0);
const p={w:800,h:900,d:600,t:18,bodyBottomOffset:0,hasTop:true,hasBottom:true,inset:30};
const F={kind:'f',index:0,x1:320,x2:338,z1:18,z2:882};
const V={kind:'v',index:0,x1:18,x2:320,z1:310,z2:328};
test('T connection yields three true openings and accounts for the back',()=>{
 const bays=get.cabinetBays(p,[F,V]);
 assert.deepEqual(bays.map(b=>[b.w,b.h,b.d]),[[302,554,570],[444,864,570],[302,292,570]]);
 assert(bays.every(b=>b.usable));
 assert.equal(new Set(bays.map(b=>b.key)).size,3);
});
test('a short divider does not produce phantom rectangles or doors',()=>{
 const bays=get.cabinetBays(p,[F,{...V,x2:300}]);
 assert.equal(bays.length,2);
 const left=bays.find(b=>b.x1===18);
 assert.equal(left.rectangle,false);
 assert.equal(left.usable,false);
 assert(left.cz<left.z2&&left.cz>left.z1);
});
test('an attached door follows its boundaries but never jumps to a new opening',()=>{
 const original=get.cabinetBays(p,[F,V]);
 const left=original[0];get.set({[left.key]:{id:7,gap:3,hinge:'right'}});
 const [newDoor]=get.cabinetDoorPieces(p,get.cabinetBays({...p,h:980},[{...F,z2:962},V]));
 assert.equal(newDoor.key,'bay-door-7');
 assert.equal(newDoor.w,296);
 assert.equal(newDoor.h,628);
 assert.equal(newDoor.plan.hinge,'right');
 assert.deepEqual(get.cabinetDoorPieces(p,get.cabinetBays(p,[F])),[]);
 assert.equal(get.cabinetDoorPieces(p,original).length,1);
});
test('sloped shelf clearance is conservative and does not create guessed doors',()=>{
 const bays=get.cabinetBays(p,[{...V,kind:'shelf',x2:782,y0:20,y1:120,angle:15}]);
 assert.equal(bays.length,2);
 assert(bays.every(b=>b.tilted&&!b.usable));
 assert(bays[0].h<554);
});
