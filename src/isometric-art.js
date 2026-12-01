import { HOUSES, FOUNTAIN } from './navigation.js';

export const TILE_X = 10;
export const TILE_Y = 5;
export const GROUND_EDGE = 134;

export function project(x, z, height = 0) {
  return [(x - z) * TILE_X, (x + z) * TILE_Y - height];
}

export function groundAt(x, y) {
  return { x: (x / TILE_X + y / TILE_Y) / 2, z: (y / TILE_Y - x / TILE_X) / 2 };
}

function polygon(ctx, points, fill, stroke, weight = 1) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
}

function line(ctx, points, color, weight = 1) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.stroke();
}

function oval(ctx, x, y, rx, ry, fill, stroke) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function patch(ctx, x1, z1, x2, z2, color, stroke) {
  polygon(ctx, [project(x1,z1), project(x2,z1), project(x2,z2), project(x1,z2)], color, stroke);
}

function ink(ctx, label, x, y, size, color) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 ' + size + 'px Georgia, serif';
  ctx.fillStyle = color;
  ctx.fillText(label, x, y);
}

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function drawGround(ctx) {
  const edge = GROUND_EDGE;
  const [north, east, south, west] = [project(-edge,-edge),project(edge,-edge),project(edge,edge),project(-edge,edge)];
  const grass = ctx.createLinearGradient(-850,-450,950,730);
  grass.addColorStop(0,'#9b9e70');
  grass.addColorStop(.48,'#a4a675');
  grass.addColorStop(1,'#737d58');
  polygon(ctx,[north,east,south,west],grass);

  const random = seededRandom(407);
  const greens = ['#65764a33','#c6bd802c','#d6c19a29','#56684722'];
  for (let i=0;i<1300;i++) {
    const x=random()*edge*2-edge, z=random()*edge*2-edge;
    const [sx,sy]=project(x,z);
    const radius=18+random()*80;
    const wash=ctx.createRadialGradient(sx,sy,0,sx,sy,radius);
    wash.addColorStop(0,greens[i%greens.length]);
    wash.addColorStop(1,'#82774d00');
    ctx.fillStyle=wash;
    ctx.fillRect(sx-radius,sy-radius,radius*2,radius*2);
  }
  for(let i=0;i<12000;i++) {
    const [x,y]=project(random()*edge*2-edge,random()*edge*2-edge);
    ctx.fillStyle=greens[i%greens.length];
    ctx.fillRect(x,y,1+random()*5,1+random()*2);
  }
  for (const h of HOUSES) {
    const garden = h.x < 0 ? '#b1aa77' : '#879268';
    patch(ctx,h.x-7.9,h.z-7.6,h.x+7.9,h.z+7.6,garden,'#6c795577');
    if (h.x < 0) {
      for (let row=0; row<3; row++) {
        const z=h.z+5.4+row*.68;
        patch(ctx,h.x-5.8,z,h.x-.9,z+.52,'#816c4e');
        for (let x=h.x-5.5;x<h.x-1;x+=.55) {
          oval(ctx,...project(x,z+.25,2),3.7,2.1,row===1?'#737f49':'#536b42');
          oval(ctx,...project(x-.08,z+.25,3),1.6,1.1,'#a0a567');
        }
      }
    } else {
      for (let x=h.x-6.7;x<h.x+6.8;x+=.52) {
        const [sx,sy]=project(x,h.z+6.4,4);
        oval(ctx,sx,sy,7,5,'#617450');
        oval(ctx,sx+1,sy-2,4,3,'#869362');
        if (Math.round(x*10)%3===0) oval(ctx,sx,sy-4,2,1.5,'#ddaf9c');
      }
    }
    const doorSide = h.z > 0 ? -1 : 1;
    const curb = h.z + doorSide * (Math.abs(h.z) - 5.2);
    patch(ctx,h.x-1.1,Math.min(curb,h.z),h.x+1.1,Math.max(curb,h.z),'#d0c497','#e1d7ad');
  }
  patch(ctx,5,5,15,15,'#bdc697','#e1dbae');
  patch(ctx,6.3,6.3,13.7,13.7,'#c7cba3','#e5dbaf');

  patch(ctx,-edge,-4.8,edge,4.8,'#e3d6b3');
  patch(ctx,-4.8,-edge,4.8,edge,'#ebddbc');
  patch(ctx,-edge,-3.45,edge,3.45,'#747775');
  patch(ctx,-3.45,-edge,3.45,edge,'#747775');
  for (const dir of [-1,1]) {
    const near = 3.8 * dir;
    line(ctx,[project(-edge,near),project(-4.4,near)],'#f2e7c7',2);
    line(ctx,[project(4.4,near),project(edge,near)],'#f2e7c7',2);
    line(ctx,[project(near,-edge),project(near,-4.4)],'#f2e7c7',2);
    line(ctx,[project(near,4.4),project(near,edge)],'#f2e7c7',2);
    for (let i=8;i<edge;i+=5) {
      line(ctx,[project(i*dir,0),project((i+2.2)*dir,0)],'#e4d7b4',2);
      line(ctx,[project(0,i*dir),project(0,(i+2.2)*dir)],'#e4d7b4',2);
    }
    for (let i=-3;i<3;i+=1.2) {
      patch(ctx,i,Math.min(dir*5.7,dir*4.5),i+.46,Math.max(dir*5.7,dir*4.5),'#d9d2b7');
      patch(ctx,Math.min(dir*5.7,dir*4.5),i,Math.max(dir*5.7,dir*4.5),i+.46,'#d9d2b7');
    }
  }

  for (let i=0;i<7500;i++) {
    const x=random()*edge*2-edge, z=random()*edge*2-edge;
    if (Math.abs(x)>4.4 && Math.abs(z)>4.4) continue;
    const [sx,sy]=project(x,z);
    ctx.fillStyle=i%2?'#3f44372b':'#e7d2ab33';
    ctx.fillRect(sx,sy,1+random()*3,1+random()*1.5);
  }
  for (let i=0;i<370;i++) {
    const x=random()*61-30.5,z=random()*61-30.5;
    if (Math.abs(x)<5.4||Math.abs(z)<5.4||HOUSES.some(h=>Math.abs(x-h.x)<7&&Math.abs(z-h.z)<7)) continue;
    const [sx,sy]=project(x,z);
    if(i % 7 === 0) {
      oval(ctx,sx,sy,2.1,1.3,['#e7d4a0','#f0b481','#f1e2c5'][i%3]);
      line(ctx,[[sx-2,sy+3],[sx,sy]],'#769354',1);
    } else {
      line(ctx,[[sx-2,sy+1],[sx,sy-1],[sx+2,sy]],i%2?'#78925766':'#e0db9d88',1);
    }
  }
}

const houses = [
  { wall:'#f3ce9c', shade:'#d99c72', roof:'#bd633e', dark:'#8c422d', light:'#e28b57', trim:'#477469', door:'#427066' },
  { wall:'#e8dfbe', shade:'#c2bb95', roof:'#577b82', dark:'#375961', light:'#85a4a4', trim:'#ad754e', door:'#496f73' },
  { wall:'#f5dca0', shade:'#ceaf77', roof:'#b58a43', dark:'#8c612e', light:'#dec174', trim:'#61816b', door:'#6d7350' },
  { wall:'#efd8bd', shade:'#caab91', roof:'#728452', dark:'#51653d', light:'#a3ab6e', trim:'#975a49', door:'#426b5d' }
];

export function houseSilhouette(h) {
  const {x,z}=h;
  const {wall, ridge, span}=houseProfile(h);
  return [project(x-4.6,z+span,wall),project(x-4.6,z,ridge),project(x-4.6,z-span,wall),project(x+4.6,z-span,wall),project(x+4.6,z-span),project(x+4.6,z+span),project(x-4.6,z+span)];
}

function houseProfile(h) {
  if (h.x > 0 && h.z < 0) return {wall:72,ridge:114,span:3.55};
  if (h.x < 0 && h.z > 0) return {wall:43,ridge:72,span:4.7};
  return {wall:50,ridge:82,span:4.35};
}

export function drawHouse(ctx,h,index) {
  const c=houses[index], edge='#544737';
  const {wall,ridge,span}=houseProfile(h);
  const x1=h.x-4.1,x2=h.x+4.1,z1=h.z-span+.6,z2=h.z+span-.6;
  const a=h.x-4.6,b=h.x+4.6,n=h.z-span,s=h.z+span;
  polygon(ctx,[project(x1,z2),project(x2,z2),project(x2+3.1,z2+1.6),project(x2+3.1,z1+1.6),project(x2,z1)],'#383c2960');
  patch(ctx,x1-.25,z1-.25,x2+.25,z2+.25,'#776d49');
  polygon(ctx,[project(x1,z2),project(x2,z2),project(x2,z2,wall),project(x1,z2,wall)],c.wall,edge,1.25);
  polygon(ctx,[project(x2,z1),project(x2,z2),project(x2,z2,wall),project(x2,h.z,ridge-4),project(x2,z1,wall)],c.shade,edge,1.25);
  line(ctx,[project(x1,z2,5),project(x2,z2,5),project(x2,z1,5)],'#8d6a53',2);
  const rng=seededRandom(index+197);
  for (let i=0;i<460;i++) {
    const x=x1+.09+rng()*8, z=z1+.1+rng()*(z2-z1-.2), y=3+rng()*(wall-5);
    const shade=i%3===0?'#683e302b':'#fff1c842';
    line(ctx,[project(x,z2,y),project(x+.11,z2,y-.5)],shade,1);
    line(ctx,[project(x2,z,y),project(x2,z+.15,y-.5)],shade,1);
  }
  if(index===1) {
    for(let y=9;y<wall;y+=6) {
      line(ctx,[project(x1,z2,y),project(x2,z2,y)],'#856a4644',.8);
      for(let x=x1+.35+(y%4)*.23;x<x2;x+=.61) {
        line(ctx,[project(x,z2,y),project(x,z2,y-5.8)],'#856a463d',.8);
      }
    }
  }

  function frontWindow(x,height=25) {
    polygon(ctx,[project(x-.92,z2,height-10),project(x+.92,z2,height-10),project(x+.92,z2,height+7),project(x-.92,z2,height+7)],'#f8eaca',edge,1.2);
    polygon(ctx,[project(x-.65,z2,height-7),project(x+.65,z2,height-7),project(x+.65,z2,height+5),project(x-.65,z2,height+5)],'#557a79');
    line(ctx,[project(x,z2,height-7),project(x,z2,height+5)],'#eedfb9',1.2);
    line(ctx,[project(x-.65,z2,height),project(x+.65,z2,height)],'#eedfb9',1);
    line(ctx,[project(x-1,z2,height-11),project(x+1,z2,height-11)],'#ad9673',2.4);
    line(ctx,[project(x-.56,z2,height+4),project(x-.15,z2,height-.5)],'#a5c1a8',1);
    for(const dir of [-1,1]) line(ctx,[project(x+dir*1.1,z2,height-7),project(x+dir*1.1,z2,height+4)],c.trim,3);
  }
  frontWindow(h.x-2.55);
  frontWindow(h.x+2.55);
  if(index===1) for(const offset of [-2.55,0,2.55]) frontWindow(h.x+offset,56);
  polygon(ctx,[project(h.x-.9,z2,1),project(h.x+.9,z2,1),project(h.x+.9,z2,27),project(h.x-.9,z2,27)],c.door,edge,1);
  oval(ctx,...project(h.x+.55,z2,13),1.25,1.25,'#f1cb79');
  for(let i=0;i<2;i++) {
    const z=h.z-2.45+i*4.9;
    polygon(ctx,[project(x2,z-.75,16),project(x2,z+.75,16),project(x2,z+.75,31),project(x2,z-.75,31)],'#567573','#e7d3a9',2);
    line(ctx,[project(x2,z,17),project(x2,z,29)],'#e7d3a9');
  }

  polygon(ctx,[project(a,n,wall+2),project(b,n,wall+2),project(b,h.z,ridge),project(a,h.z,ridge)],c.light,edge,1.25);
  polygon(ctx,[project(a,h.z,ridge),project(b,h.z,ridge),project(b,s,wall+2),project(a,s,wall+2)],c.roof,edge,1.4);
  for(let row=1;row<=11;row++) {
    const t=row/12,z=h.z+(s-h.z)*t,y=ridge+(wall+2-ridge)*t;
    line(ctx,[project(a+.1,z,y),project(b-.1,z,y)],c.dark,.8);
    for(let i=a+.6+(row%2)*.34;i<b-.15;i+=.42) {
      const next=Math.min(1,t+1/12);
      const tileEnd=h.z+(s-h.z)*next, tileHeight=ridge+(wall+2-ridge)*next;
      line(ctx,[project(i,z,y),project(i,tileEnd,tileHeight)],'#3e302856',1);
      if(rng()>.48) line(ctx,[project(i+.13,z,y),project(i+.13,tileEnd,tileHeight)],c.light,.55);
    }
  }
  line(ctx,[project(a,h.z,ridge),project(b,h.z,ridge)],c.light,3);
  line(ctx,[project(a,s,wall+2),project(b,s,wall+2)],c.dark,3);
  const [cx,cy]=project(h.x+1.9,h.z-.65,ridge-6);
  polygon(ctx,[[cx-5,cy],[cx+6,cy+4],[cx+6,cy-15],[cx-5,cy-19]],'#a76b53',edge);
  polygon(ctx,[[cx-5,cy-19],[cx+6,cy-15],[cx+12,cy-19],[cx+1,cy-23]],'#e3b18a',edge);
  polygon(ctx,[[cx+6,cy+4],[cx+12,cy],[cx+12,cy-19],[cx+6,cy-15]],'#805743',edge);
  if(index===0) {
    const left=h.x-1.6, right=h.x+1.6, porch=z2+.91;
    polygon(ctx,[project(left,z2,34),project(right,z2,34),project(right,porch,26),project(left,porch,26)],'#916c4f',edge);
    for(const x of [left+.1,right-.1]) line(ctx,[project(x,porch,1),project(x,porch,26)],'#e4c69a',2.8);
    patch(ctx,left,porch-.5,right,porch+.22,'#ac9474');
  }
  for(const delta of [-2.7,2.7]) {
    const [px,py]=project(h.x+delta,z2+.55);
    oval(ctx,px,py-2,10,3,'#596a4360');
    oval(ctx,px,py-5,7,5,'#698651','#546b46');
    oval(ctx,px-2,py-7,4,3,'#a6ab6c');
  }
}

export function drawTree(ctx,x,z,index) {
  const [sx,sy]=project(x,z);
  const size=index%3===0?1.13:.9;
  const treeColors=['#687e47','#829751','#9baa62','#b0b86d'];
  ctx.save();
  ctx.translate(sx,sy);
  ctx.scale(size,size);
  oval(ctx,7,1,25,10,'#4b674a42');
  polygon(ctx,[[-4,3],[4,2],[5,-34],[-2,-34]],'#967455','#6f583e');
  line(ctx,[[1,-7],[-2,-33],[-10,-45]],'#c19b67',2);
  for (const [ox,oy,rx,ry,c] of [[0,-37,24,17,0],[16,-52,17,18,0],[-13,-49,19,21,1],[2,-64,21,21,1],[-5,-66,18,15,2],[12,-56,16,13,2],[-13,-54,13,11,2],[-6,-70,11,7,3]]) {
    oval(ctx,ox,oy,rx,ry,treeColors[c]);
  }
  for(const [ox,oy] of [[-13,-67],[-23,-48],[7,-72],[17,-58],[3,-46],[-3,-57]]) {
    line(ctx,[[ox,oy+2],[ox+4,oy],[ox+8,oy+1]],'#e3d79477',1.2);
  }
  const rng=seededRandom(index+513);
  for (let i=0;i<215;i++) {
    const angle=rng()*Math.PI*2, radius=Math.sqrt(rng());
    const x=Math.cos(angle)*27*radius, y=-55+Math.sin(angle)*24*radius;
    const color=x+y<-52?'#c5bf818e':'#425d395c';
    oval(ctx,x,y,1+rng()*2.9,.7+rng()*1.5,color);
  }
  ctx.restore();
}

export function drawBench(ctx,bench) {
  const {x,z}=bench;
  const corner=(dx,dz,h)=>project(x+dx,z+dz,h);
  patch(ctx,x-1.9,z-.8,x+2.45,z+.95,'#4f634751');
  for(const xx of [-1.4,1.4]) line(ctx,[corner(xx,.5,0),corner(xx,.5,10),corner(xx,-.47,12)],'#4d543e',3.3);
  polygon(ctx,[corner(-1.75,-.57,9),corner(1.75,-.57,9),corner(1.75,-.57,22),corner(-1.75,-.57,22)],'#9e6843','#694d38');
  polygon(ctx,[corner(-1.8,-.52,10),corner(1.8,-.52,10),corner(1.8,.58,10),corner(-1.8,.58,10)],'#cca36d','#72513a');
  line(ctx,[corner(-1.72,-.57,18),corner(1.72,-.57,18)],'#d3aa73',1.8);
}

export function drawFountain(ctx) {
  const [x,y]=project(FOUNTAIN.x,FOUNTAIN.z);
  oval(ctx,x+5,y+4,47,24,'#56684a3b');
  oval(ctx,x,y+5,43,22,'#92836f','#6c6455');
  oval(ctx,x,y,43,22,'#ded1a6','#9b8c70');
  oval(ctx,x,y-1,36,17,'#659b9a','#aabdac');
  oval(ctx,x,y-2,26,12,'#88b7af');
  oval(ctx,x,y-12,9,5,'#dccc9c');
  oval(ctx,x,y-14,6,6,'#e4d8b6');
  line(ctx,[[x-17,y-5],[x-8,y-10],[x,y-26],[x+8,y-10],[x+17,y-5]],'#d7efdd',1.5);
  line(ctx,[[x+13,y+3],[x+22,y+3],[x+26,y]],'#d7efdd',1.1);
}

const residentLooks={
  lea:{coat:'#bd614c',light:'#f1b293',hair:'#503b36',skin:'#eabb94',pants:'#305e57'},
  noe:{coat:'#527c97',light:'#a1c9d6',hair:'#59433d',skin:'#daaf83',pants:'#455665'},
  ines:{coat:'#c69341',light:'#f3d288',hair:'#332d37',skin:'#b78061',pants:'#59654d'},
  sacha:{coat:'#687e57',light:'#b4c596',hair:'#9d653b',skin:'#f3cb9c',pants:'#65586a'}
};

export function drawResident(ctx,actor,selected,moving) {
  const {coat,light,hair,skin,pants}=residentLooks[actor.id];
  const sitting=actor.action?.kind==='rest'&&actor.action.phase==='resting';
  const [x,y]=project(actor.x,actor.z);
  const stride=moving?Math.sin((actor.step||0)*4)*4:0;
  ctx.save();
  ctx.translate(x,y);
  oval(ctx,3,1,15,6,'#253d385e');
  if(selected) {
    oval(ctx,0,1,16,7,'#edc57644','#ffe7a4');
    oval(ctx,0,1,13,5,'#edc57622','#8e6439');
  }
  if(sitting)ctx.translate(0,4);
  const foot=sitting?-4:0;
  line(ctx,[[-4,-13],[-5+stride,foot]],pants,5.5);
  line(ctx,[[4,-13],[5-stride,foot+1]],pants,5.5);
  oval(ctx,-5+stride,foot,4,2.3,'#433936');
  oval(ctx,5-stride,foot+1,4,2.3,'#433936');
  polygon(ctx,[[-12,-14],[-9,-28],[-3,-31],[6,-30],[11,-24],[12,-13],[2,-9],[-8,-10]],coat,'#53463a',1.2);
  line(ctx,[[-9,-23],[-12,-15+stride/2]],coat,5);
  line(ctx,[[9,-23],[12,-15-stride/2]],coat,5);
  oval(ctx,-12,-14+stride/2,2.4,3,skin);
  oval(ctx,12,-14-stride/2,2.4,3,skin);
  line(ctx,[[-6,-28],[0,-23],[5,-27]],light,3);
  line(ctx,[[0,-22],[0,-12]],'#fbe5be88',1);
  oval(ctx,0,-36,10,11,hair,'#4e4038');
  if(actor.id==='lea') oval(ctx,-7,-37,4.8,9,hair);
  if(actor.id==='ines') oval(ctx,6,-36,5.5,9.5,hair);
  oval(ctx,actor.id==='ines'?1:0,-33,7.7,7.9,skin);
  polygon(ctx,[[-8,-36],[-9,-41],[-4,-46],[6,-45],[9,-39],[5,-36],[1,-40],[-3,-36]],hair);
  if(actor.id==='noe') line(ctx,[[-8,-42],[0,-46],[8,-42]],light,3);
  oval(ctx,-2.8,-33,1.05,1.1,'#473a37');
  oval(ctx,3.3,-33,1.05,1.1,'#473a37');
  line(ctx,[[-.6,-29],[1.5,-29]],'#945c54',1);
  if(selected) {
    polygon(ctx,[[-6,-57],[0,-62],[6,-57],[0,-52]],'#fbe29b','#93684b',1.4);
    ink(ctx,'Léa',0,-73,13,'#fff0c8');
  }
  ctx.restore();
}
