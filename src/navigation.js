// Géométrie navigable, partagée entre simulation et décor. Repères du prototype Les Tilleuls.
export const WORLD_LIMIT = 30;
export const HOUSES = Object.freeze([
  {x:-18,z:17,wall:'#f5e1c8',roof:'#bd8471',side:-1},
  {x:18,z:-18,wall:'#e9ded8',roof:'#7d949b',side:1},
  {x:19,z:17,wall:'#f3e8d5',roof:'#c69561',side:1},
  {x:-18,z:-17,wall:'#e4e6d5',roof:'#8fa78a',side:-1}
]);
export const TREES = Object.freeze([[-28,28],[28,28],[-28,-28],[28,-28],[-7,19],[8,23],[-9,-23],[10,-20],[-25,3],[24,3],[6,9]]);
export const FOUNTAIN = Object.freeze({x:10,z:10,radius:3.4});
export const BENCHES = Object.freeze([
  {id:'west',x:-9,z:11,stand:{x:-9,z:8.7}},
  {id:'east',x:9,z:-11,stand:{x:9,z:-13.3}}
]);
const clamp = (n) => Math.min(WORLD_LIMIT,Math.max(-WORLD_LIMIT,Number.isFinite(n)?n:0));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function isWalkable(x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>WORLD_LIMIT||Math.abs(z)>WORLD_LIMIT)return false;
  // Marges comprenant la largeur des avatars, les fondations et les obstacles bas.
  if(HOUSES.some(h=>Math.abs(x-h.x)<5.05&&Math.abs(z-h.z)<5.3))return false;
  if(Math.hypot(x-FOUNTAIN.x,z-FOUNTAIN.z)<4.0)return false;
  if(BENCHES.some(b=>Math.abs(x-b.x)<2.05&&Math.abs(z-b.z)<1.17))return false;
  if(TREES.some(([tx,tz],i)=>Math.hypot(x-tx,z-tz)<(i%3===0?1.08:.95)))return false;
  return true;
}
export function nearestWalkable(x,z){
  const origin={x:clamp(x),z:clamp(z)};
  if(isWalkable(origin.x,origin.z))return origin;
  // Recherche radiale déterministe. Une sauvegarde ancienne ne peut pas placer un habitant dans un mur.
  for(let radius=.5;radius<=16;radius+=.5){
    for(let i=0;i<48;i++){
      const angle=i*Math.PI/24;
      const p={x:clamp(origin.x+radius*Math.cos(angle)),z:clamp(origin.z+radius*Math.sin(angle))};
      if(isWalkable(p.x,p.z))return p;
    }
  }
  return null;
}
export function segmentClear(a,b){
  if(!a||!b||!isWalkable(a.x,a.z)||!isWalkable(b.x,b.z))return false;
  const n=Math.max(1,Math.ceil(distance(a,b)/.32));
  for(let i=1;i<n;i++){
    const t=i/n;
    if(!isWalkable(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false;
  }
  return true;
}
// A* sur grille 2 m, liaison au point exact du personnage et à la destination réelle.
// Pas de diagonales coupant les angles : chaque segment est testé contre les obstacles.
export function findRoute(start,goal){
  if(!start||!goal||!isWalkable(start.x,start.z)||!isWalkable(goal.x,goal.z))return null;
  if(segmentClear(start,goal))return [{x:goal.x,z:goal.z}];
  const grid=new Map();
  for(let i=0;i<=30;i++)for(let j=0;j<=30;j++){
    const p={x:-30+i*2,z:-30+j*2,i,j};
    if(isWalkable(p.x,p.z))grid.set(i+','+j,p);
  }
  const sources=[...grid.entries()].filter(([,p])=>distance(start,p)<=3.2&&segmentClear(start,p));
  if(!sources.length)return null;
  const open=new Set(),g=new Map(),prior=new Map();
  for(const [key,p] of sources){open.add(key);g.set(key,distance(start,p));prior.set(key,null);}
  let found=null;
  for(let rounds=0;open.size&&rounds<2000;rounds++){
    let best=null,score=Infinity;
    for(const key of open){
      const p=grid.get(key),v=g.get(key)+distance(p,goal);
      if(v<score){score=v;best=key;}
    }
    open.delete(best);
    const p=grid.get(best);
    if(distance(p,goal)<=3.2&&segmentClear(p,goal)){found=best;break;}
    for(const di of [-1,0,1])for(const dj of [-1,0,1]){
      if(di===0&&dj===0)continue;
      const key=(p.i+di)+','+(p.j+dj),q=grid.get(key);
      if(!q||!segmentClear(p,q))continue;
      const candidate=g.get(best)+distance(p,q);
      if(candidate+1e-8<(g.get(key)??Infinity)){
        g.set(key,candidate);prior.set(key,best);open.add(key);
      }
    }
  }
  if(!found)return null;
  const waypoints=[];
  for(let key=found;key!==null;key=prior.get(key)){
    const p=grid.get(key);waypoints.push({x:p.x,z:p.z});
  }
  waypoints.reverse();
  waypoints.push({x:goal.x,z:goal.z});
  // Supprime les zigzags inutiles sans jamais traverser d'obstacle.
  const result=[],all=[{x:start.x,z:start.z},...waypoints];
  let at=0;
  while(at<all.length-1){
    let next=at+1;
    for(let i=all.length-1;i>at+1;i--)if(segmentClear(all[at],all[i])){next=i;break;}
    result.push(all[next]);at=next;
  }
  return result;
}
export function homeApproach(home){
  const h=HOUSES.reduce((best,c)=>!best||Math.hypot(c.x-home[0],c.z-home[1])<Math.hypot(best.x-home[0],best.z-home[1])?c:best,null);
  return {x:h.x,z:h.z+(h.z>0?-6.5:6.5)};
}
