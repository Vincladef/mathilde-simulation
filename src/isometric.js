import { BENCHES, FOUNTAIN, HOUSES, TREES, WORLD_LIMIT } from './navigation.js';
import { placeMarker } from './marker-layout.js';
import {
  GROUND_EDGE, drawGround, drawHouse, drawTree, drawBench, drawFountain,
  drawResident, groundAt, houseSilhouette, project
} from './isometric-art.js';

function contains(points, x, y) {
  let inside = false;
  for (let i=0, j=points.length-1; i<points.length; j=i++) {
    const [ax,ay]=points[i], [bx,by]=points[j];
    if ((ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax) inside=!inside;
  }
  return inside;
}

export function createNeighborhood(host, world, { onGround, onPerson, onBench }) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label','Quartier des Tilleuls en vue isométrique');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');
  host.appendChild(canvas);

  const marker = document.createElement('span');
  marker.className = 'home-marker';
  marker.textContent = 'Maison de Léa';
  marker.hidden = true;
  host.appendChild(marker);

  const board = document.createElement('canvas');
  board.width = project(GROUND_EDGE, -GROUND_EDGE)[0] * 2;
  board.height = project(GROUND_EDGE, GROUND_EDGE)[1] * 2;
  const ground = board.getContext('2d');
  ground.translate(board.width / 2, board.height / 2);
  drawGround(ground);

  const viewport = { width: 0, height: 0 };
  const panels = [...host.parentElement.querySelectorAll('.panel')];
  let panelBounds = [];
  let resolution = 1;
  let zoom = 1;
  let panX = 0, panY = 0;
  let drag = null;
  let layer = [];
  const previous = new Map();

  // Paint stationary scenery once. The live frame only composites the sprites.
  function scenerySprite(x, z, width, height, paint) {
    const [anchorX, anchorY] = project(x, z);
    const left = Math.floor(anchorX - width / 2);
    const top = Math.floor(anchorY - height + 80);
    const sprite = document.createElement('canvas');
    sprite.width = width * 2;
    sprite.height = height * 2;
    const brush = sprite.getContext('2d');
    brush.scale(2, 2);
    brush.translate(-left, -top);
    paint(brush);
    return () => ctx.drawImage(sprite, left, top, width, height);
  }

  const outskirts = [];
  for (let x = -76; x <= 76; x += 8) {
    for (let z = -76; z <= 76; z += 8) {
      if (Math.max(Math.abs(x), Math.abs(z)) < 35 || Math.min(Math.abs(x), Math.abs(z)) < 7) continue;
      const offset = Math.sin(x * 13 + z * 7);
      if (offset > .08) continue;
      outskirts.push([x + offset * 3, z + Math.cos(x + z) * 2.4]);
    }
  }
  // Beyond the navigable lots, trees are part of the continuous backdrop.
  outskirts.sort(([ax,az], [bx,bz]) => ax + az - bx - bz)
    .forEach(([x,z], index) => drawTree(ground, x, z, index));

  const scenery = [
    ...HOUSES.map((house,index)=>{
      const silhouette=houseSilhouette(house);
      return { depth:house.x+house.z+4, draw:scenerySprite(house.x, house.z, 300, 240, brush=>drawHouse(brush,house,index)),
        hit:(x,y)=>contains(silhouette,x,y) };
    }),
    ...TREES.map(([x,z],index)=>({ depth:x+z,draw:scenerySprite(x, z, 130, 195, brush=>drawTree(brush,x,z,index)) })),
    ...BENCHES.map(bench=>{
      const [x,y]=project(bench.x,bench.z);
      return { depth:bench.x+bench.z, draw:()=>drawBench(ctx,bench),
        hit:(hitX,hitY)=>Math.abs(hitX-x)<26&&hitY>y-26&&hitY<y+8,
        activate:()=>onBench?.(bench.id) };
    }),
    {depth:FOUNTAIN.x+FOUNTAIN.z,draw:()=>drawFountain(ctx)}
  ];

  function resize() {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    const dpr=Math.min(window.devicePixelRatio || 1,2);
    if(width!==viewport.width||height!==viewport.height||dpr!==resolution) {
      viewport.width=width;
      viewport.height=height;
      resolution=dpr;
      canvas.width=Math.round(width*dpr);
      canvas.height=Math.round(height*dpr);
    }
    const origin=host.getBoundingClientRect();
    panelBounds=panels.map(panel=>panel.getBoundingClientRect())
      .filter(rect=>rect.width&&rect.height)
      .map(rect=>({left:rect.left-origin.left,right:rect.right-origin.left,
        top:rect.top-origin.top,bottom:rect.bottom-origin.top}));
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  panels.forEach(panel=>observer.observe(panel));
  resize();

  function view() {
    const scale = Math.max(viewport.width / 1120, viewport.height / 700) * zoom;
    const clampPan = (offset, worldLimit) => Math.max(-worldLimit * scale, Math.min(worldLimit * scale, offset));
    panX = clampPan(panX, 380);
    panY = clampPan(panY, 190);
    return { scale, x: viewport.width * .5 + panX, y: viewport.height * .52 + panY };
  }

  function pointer(event) {
    const rect=canvas.getBoundingClientRect();
    return { x:event.clientX-rect.left,y:event.clientY-rect.top };
  }
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0) return;
    drag={...pointer(event),panX,panY,moved:false};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    if(!drag) return;
    const point=pointer(event);
    const dx=point.x-drag.x,dy=point.y-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<6) return;
    drag.moved=true;
    panX=drag.panX+dx;
    panY=drag.panY+dy;
    canvas.classList.add('panning');
  });
  canvas.addEventListener('pointerup',event=>{
    const action=drag;
    drag=null;
    canvas.classList.remove('panning');
    if(!action||action.moved) return;
    const point=pointer(event),camera=view();
    const x=(point.x-camera.x)/camera.scale,y=(point.y-camera.y)/camera.scale;
    for(let i=layer.length-1;i>=0;i--) {
      if(!layer[i].hit?.(x,y)) continue;
      layer[i].activate?.();
      return;
    }
    const groundPoint=groundAt(x,y);
    if(Math.abs(groundPoint.x)<=WORLD_LIMIT&&Math.abs(groundPoint.z)<=WORLD_LIMIT) onGround(groundPoint.x,groundPoint.z);
  });
  canvas.addEventListener('pointercancel',()=>{
    drag=null;
    canvas.classList.remove('panning');
  });
  canvas.addEventListener('wheel',event=>{
    event.preventDefault();
    const point=pointer(event),camera=view();
    const next=Math.max(.78,Math.min(2.6,zoom*Math.exp(-Math.sign(event.deltaY)*.14)));
    const change=next/zoom-1;
    panX-=(point.x-camera.x)*change;
    panY-=(point.y-camera.y)*change;
    zoom=next;
  },{passive:false});

  function residentLayer(actor) {
    const [x,y]=project(actor.x,actor.z);
    const step=previous.get(actor.id);
    previous.set(actor.id,actor.step);
    const moving=world.speed>0&&step!==actor.step;
    return {depth:actor.x+actor.z,draw:()=>drawResident(ctx,actor,actor.id===world.selectedId,moving),
      hit:(px,py)=>Math.abs(px-x)<14&&py>y-48&&py<y+6,
      activate:()=>onPerson?.(actor.id)};
  }

  function drawOrder(actor) {
    if(!actor?.target||!['walk','meal','rest'].includes(actor.action?.kind)) return;
    const points=[actor,...(actor.route?.length?actor.route:[actor.target])];
    ctx.beginPath();
    for(const [index,point] of points.entries()) {
      const [x,y]=project(point.x,point.z);
      if(index===0) ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
    }
    ctx.lineWidth=2;
    ctx.strokeStyle='#f9edc3cb';
    ctx.setLineDash([3,5]);
    ctx.stroke();
    ctx.setLineDash([]);
    const [tx,ty]=project(actor.target.x,actor.target.z);
    ctx.beginPath();
    ctx.ellipse(tx,ty,9,4,0,0,Math.PI*2);
    ctx.strokeStyle='#fff0c1';
    ctx.stroke();
  }

  function drawMarker(actor,camera) {
    if(actor?.action?.kind!=='meal'||!actor.target) {
      marker.hidden=true;
      return;
    }
    const [x,y]=project(actor.target.x,actor.target.z);
    const anchor={x:Math.round(camera.x+x*camera.scale),y:Math.round(camera.y+y*camera.scale)};
    marker.hidden=anchor.x<0||anchor.x>viewport.width||anchor.y<0||anchor.y>viewport.height;
    if(marker.hidden) return;
    const label={width:marker.offsetWidth,height:marker.offsetHeight};
    const position=placeMarker(anchor,label,viewport,panelBounds);
    if(!position) {
      marker.hidden=true;
      return;
    }
    const dx=anchor.x-position.x-label.width/2;
    const dy=(anchor.y-position.y-label.height/2)||(dx===0?1:0);
    const edge=Math.min(label.width/(2*Math.abs(dx)),label.height/(2*Math.abs(dy)));
    marker.style.transform='translate3d('+position.x+'px,'+position.y+'px,0)';
    marker.style.setProperty('--pointer-x',(label.width/2+dx*edge-1)+'px');
    marker.style.setProperty('--pointer-y',(label.height/2+dy*edge-1)+'px');
    marker.style.setProperty('--pointer-angle',Math.atan2(-dx,dy)+'rad');
  }

  function draw() {
    if (!viewport.width || !viewport.height) return;
    ctx.setTransform(resolution,0,0,resolution,0,0);
    ctx.clearRect(0,0,viewport.width,viewport.height);
    const camera=view();
    ctx.translate(camera.x,camera.y);
    ctx.scale(camera.scale,camera.scale);
    ctx.drawImage(board, -board.width / 2, -board.height / 2);
    const player=world.residents.find(actor=>actor.id===world.selectedId);
    drawOrder(player);
    layer=[...scenery,...world.residents.map(residentLayer)].sort((a,b)=>a.depth-b.depth);
    layer.forEach(item=>item.draw());
    drawMarker(player,camera);
  }

  draw();
  return {draw};
}
