import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RESIDENTS } from './simulation.js';
import { HOUSES, TREES, BENCHES, FOUNTAIN } from './navigation.js';
import { placeMarker } from './marker-layout.js';

/** The rendering layer reads simulation state; it never invents game events. */
export function createNeighborhood(host, world, { onGround, onPerson, onBench }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#bbdbd9');
  scene.fog = new THREE.Fog('#bbdbd9', 46, 105);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 170);
  camera.position.set(33, 39, 43);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  host.appendChild(renderer.domElement);
  const homeMarker = document.createElement('span');
  homeMarker.className = 'home-marker';
  homeMarker.textContent = 'Maison de Léa';
  homeMarker.hidden = true;
  host.appendChild(homeMarker);
  const destination = new THREE.Vector3();
  const viewSize = { width: 0, height: 0 };
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0, 0);
  controls.minDistance = 11;
  controls.maxDistance = 90;
  controls.maxPolarAngle = Math.PI / 2.12;
  controls.enableDamping = true;
  controls.dampingFactor = 0.085;
  controls.screenSpacePanning = true;
  controls.update();

  scene.add(new THREE.HemisphereLight('#f0f8ff', '#76967e', 2.45));
  const sun = new THREE.DirectionalLight('#fff4d8', 3.2);
  sun.position.set(-24, 40, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -45;
  sun.shadow.camera.right = 45;
  sun.shadow.camera.top = 45;
  sun.shadow.camera.bottom = -45;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 110;
  scene.add(sun);

  const material = (color, roughness = 1) => new THREE.MeshStandardMaterial({ color, roughness });
  const grass = material('#83ae83');
  const turf = new THREE.Mesh(new THREE.PlaneGeometry(67, 67), grass);
  turf.rotation.x = -Math.PI / 2;
  turf.receiveShadow = true;
  turf.userData.ground = true;
  scene.add(turf);

  function box(width, height, depth, color, x, y, z, options = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = options.castShadow !== false;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  function disk(radius, color, x, y, z, depth = 0.07) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, 24), material(color));
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }

  // A small inhabited neighborhood, not an inaccessible city-shaped backdrop.
  box(66, 0.045, 7.5, '#a2aeb3', 0, 0.03, 0, { castShadow: false });
  box(7.5, 0.046, 66, '#a2aeb3', 0, 0.035, 0, { castShadow: false });
  box(66, 0.055, 0.65, '#d7dbcd', 0, 0.065, 4.12, { castShadow: false });
  box(66, 0.055, 0.65, '#d7dbcd', 0, 0.065, -4.12, { castShadow: false });
  box(0.65, 0.055, 66, '#d7dbcd', -4.12, 0.065, 0, { castShadow: false });
  box(0.65, 0.055, 66, '#d7dbcd', 4.12, 0.065, 0, { castShadow: false });

  for (let i = -29; i <= 29; i += 9) {
    box(4.2, 0.015, 0.12, '#e8ede7', i, 0.068, 0, { castShadow: false });
    box(0.12, 0.015, 4.2, '#e8ede7', 0, 0.07, i, { castShadow: false });
  }

  const houses = HOUSES;
  const occluders=[];
  const benchPickables=[];
  houses.forEach((h) => {
    box(9, 0.12, 9.5, '#a4a48e', h.x, 0.12, h.z);
    occluders.push(box(7.7, 5.2, 7.6, h.wall, h.x, 2.75, h.z));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.7, 3.2, 4), material(h.roof));
    roof.position.set(h.x, 6.85, h.z);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    scene.add(roof);
    occluders.push(roof);
    // Windows face the street, doors are decorative in this early build.
    box(1.5, 1.8, .14, '#8baea8', h.x - 2, 3.1, h.z + (h.z > 0 ? -3.86 : 3.86));
    box(1.5, 1.8, .14, '#8baea8', h.x + 2, 3.1, h.z + (h.z > 0 ? -3.86 : 3.86));
    box(1.25, 2.4, .16, '#a47b64', h.x, 1.35, h.z + (h.z > 0 ? -3.89 : 3.89));
    const gateZ = h.z > 0 ? h.z - 5.4 : h.z + 5.4;
    box(2.2, .07, 3.2, '#c6c5a5', h.x, .09, gateZ, {castShadow:false});
  });

  // Street trees, benches, fountain and park; all static scenery in v0.2.
  function tree(x, z, size = 1) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.23 * size, .32 * size, 2.35 * size, 8), material('#86694f'));
    trunk.position.set(x, 1.17 * size, z);
    trunk.castShadow = true;
    scene.add(trunk);
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75 * size, 1), material(['#7ca37c','#86ac7f','#729878'][Math.abs(Math.round(x)) % 3]));
    leaf.position.set(x, 3.15 * size, z);
    leaf.castShadow = true;
    scene.add(leaf);
  }
  TREES.forEach(([x,z],i) => tree(x,z,i%3===0?1.12:.84));
  disk(FOUNTAIN.radius, '#a9bdad', FOUNTAIN.x, .09, FOUNTAIN.z, .17);
  disk(2.85, '#93bec1', 10, .21, 10, .12);
  disk(1.2, '#d9e3dd', 10, .36, 10, .3);
  const fountain = new THREE.Mesh(new THREE.SphereGeometry(.9, 14, 12),material('#9bcad1', .25));
  fountain.position.set(10, .9, 10);
  scene.add(fountain);
  BENCHES.forEach(({id,x,z}) => {
    const seat=box(3.4, .3, 1.25, '#a87d5c', x, .82, z);
    seat.userData.benchId=id;
    benchPickables.push(seat);
    const register = mesh => { mesh.userData.benchId=id; benchPickables.push(mesh); };
    for(const dx of [-1.25,1.25]) register(box(.2, .84, .2, '#625a52', x+dx, .39, z));
    register(box(3.4, 1, .2, '#a87d5c', x, 1.35, z+.47));
  });
  const flowerColors=['#cf8d91','#f1cd7a','#f7f1df','#b1a0d4'];
  for(let i=0;i<48;i++){
    const theta=i*2.399963, radius=5+Math.sqrt(i)*1.8;
    const x=10+Math.cos(theta)*radius,z=10+Math.sin(theta)*radius;
    if(Math.abs(x)<4.8||Math.abs(z)<4.8||Math.abs(x)>31||Math.abs(z)>31)continue;
    disk(.16,flowerColors[i%flowerColors.length],x,.08,z,.12);
  }

  const residentModels=new Map();
  const pickables=[];
  RESIDENTS.forEach((person)=>{
    const group=new THREE.Group();
    group.name=person.name;
    group.userData.residentId=person.id;
    const shirt=material(person.color);
    const skin=material('#e9bfa6');
    const pants=material('#586472');
    const body=new THREE.Mesh(new THREE.CylinderGeometry(.52,.63,1.22,10),shirt);
    body.position.y=1.18;
    group.add(body);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.46,14,12),skin);
    head.position.y=2.15;
    group.add(head);
    const hair=new THREE.Mesh(new THREE.SphereGeometry(.47,12,10),material(person.id==='lea'?'#6a4b41':person.id==='noe'?'#644e42':person.id==='ines'?'#342c31':'#bfa879'));
    hair.scale.y=.45;hair.position.y=2.46;group.add(hair);
    const limbs=[];
    const rig=new THREE.Group();
    group.add(rig);
    for(const mesh of [body,head,hair]) rig.add(mesh);
    for(const side of [-.25,.25]){
      const leg=new THREE.Mesh(new THREE.CylinderGeometry(.16,.18,.7,8),pants);
      leg.position.set(side,.41,0);rig.add(leg);
      const arm=new THREE.Mesh(new THREE.CylinderGeometry(.14,.14,.95,8),shirt);
      arm.position.set(side<0?-.64:.64,1.16,0);arm.rotation.z=side<0?-.15:.15;rig.add(arm);
      const shin=new THREE.Mesh(new THREE.CylinderGeometry(.14,.16,.38,8),pants);
      shin.visible=false;rig.add(shin);
      limbs.push({leg,arm,shin,sign:Math.sign(side)});
    }
    const halo=new THREE.Mesh(new THREE.RingGeometry(.9,1.07,32),new THREE.MeshBasicMaterial({color:'#fff5cc',side:THREE.DoubleSide,transparent:true,opacity:.95}));
    halo.rotation.x=-Math.PI/2;halo.position.y=.075;halo.visible=person.id==='lea';group.add(halo);
    group.traverse(o=>{if(o.isMesh && o!==halo){o.castShadow=true;pickables.push(o);}});
    scene.add(group);
    residentModels.set(person.id,{group,halo,rig,limbs,lastX:null,lastZ:null,lastStep:null});
  });

  const raycaster=new THREE.Raycaster();
  const pointer=new THREE.Vector2();
  let pointerStart=null;
  function pick(evt){
    const rect=renderer.domElement.getBoundingClientRect();
    pointer.set(((evt.clientX-rect.left)/rect.width)*2-1,-((evt.clientY-rect.top)/rect.height)*2+1);
    raycaster.setFromCamera(pointer,camera);
    const personHit=raycaster.intersectObjects(pickables.filter(o=>o.visible),false)[0];
    const benchHit=raycaster.intersectObjects(benchPickables,false)[0];
    const obstacleHit=raycaster.intersectObjects(occluders,false)[0];
    const groundHit=raycaster.intersectObject(turf,false)[0];
    const nearest=[personHit,benchHit,obstacleHit,groundHit].filter(Boolean).sort((a,b)=>a.distance-b.distance)[0];
    if(!nearest||nearest===obstacleHit)return; // Pas de clic à travers un bâtiment.
    if(nearest===benchHit){onBench?.(benchHit.object.userData.benchId);return;}
    if(nearest===personHit){
      let node=personHit.object;
      while(node&&!node.userData.residentId)node=node.parent;
      if(node?.userData.residentId){onPerson(node.userData.residentId);return;}
    }
    if(nearest===groundHit)onGround(groundHit.point.x,groundHit.point.z);
  }
  renderer.domElement.addEventListener('pointerdown',evt=>{pointerStart={x:evt.clientX,y:evt.clientY,button:evt.button};});
  renderer.domElement.addEventListener('pointerup',evt=>{
    if(!pointerStart||evt.button!==0||pointerStart.button!==0)return;
    const delta=Math.hypot(evt.clientX-pointerStart.x,evt.clientY-pointerStart.y);
    pointerStart=null;
    if(delta<5)pick(evt);
  });
  renderer.domElement.addEventListener('pointercancel',()=>{pointerStart=null;});
  const panels = [...host.parentElement.querySelectorAll('.panel')];
  let panelBounds = [];
  function resize(){
    const w=host.clientWidth,h=host.clientHeight;
    if(w<2||h<2)return;
    if(w!==viewSize.width||h!==viewSize.height){
      viewSize.width=w;
      viewSize.height=h;
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
      renderer.setSize(w,h,false);
    }
    const origin=host.getBoundingClientRect();
    panelBounds=panels.map(panel=>panel.getBoundingClientRect())
      .filter(rect=>rect.width>0&&rect.height>0)
      .map(({left,right,top,bottom})=>({left:left-origin.left,right:right-origin.left,
        top:top-origin.top,bottom:bottom-origin.top}));
  }
  const resizeObserver=new ResizeObserver(resize);
  resizeObserver.observe(host);
  for(const panel of panels)resizeObserver.observe(panel);
  resize();
  function resetPose(model){
    model.rig.position.set(0,0,0);
    for(const {leg,arm,shin,sign} of model.limbs){
      leg.scale.y=1;leg.rotation.x=0;leg.position.set(sign*.25,.41,0);
      arm.rotation.x=0;arm.position.z=0;shin.visible=false;
    }
  }
  function sync(){
    for(const actor of world.residents){
      const model=residentModels.get(actor.id);
      if(!model)continue;
      model.group.position.set(actor.x,0,actor.z);
      model.halo.visible=actor.id===world.selectedId;
      const dx=model.lastX===null?0:actor.x-model.lastX;
      const dz=model.lastZ===null?0:actor.z-model.lastZ;
      const moved=Math.hypot(dx,dz)>1e-5;
      if(moved) model.group.rotation.y=Math.atan2(dx,dz);
      const bench=actor.action?.kind==='rest'&&actor.action.phase==='resting'
        ? BENCHES.find(b=>b.id===actor.action.benchId):null;
      if(bench){
        const slot=actor.action.slotId;
        if(slot===0||slot===1){
          model.group.rotation.y=Math.PI;
          model.rig.position.set(actor.x-bench.x+(slot===0?.8:-.8),.48,actor.z-bench.z);
          for(const {leg,arm,shin,sign} of model.limbs){
            leg.scale.y=.65;leg.rotation.x=Math.PI/2;leg.position.set(sign*.25,.55,.22);
            shin.visible=true;shin.position.set(sign*.25,.27,.45);
            arm.rotation.x=-.45;arm.position.z=.12;
          }
        }else resetPose(model);
      }else{
        model.rig.position.set(0,0,0);
        if(world.speed!==0||model.limbs.some(l=>l.shin.visible)){
          resetPose(model);
          const swing=moved?Math.sin((actor.step||0)*4)*.55:0;
          for(const {leg,arm,sign} of model.limbs){
            leg.rotation.x=sign*swing;leg.position.z=-Math.sin(sign*swing)*.28;
            arm.rotation.x=-sign*swing;arm.position.z=Math.sin(sign*swing)*.35;
          }
        }
      }
      model.lastX=actor.x;model.lastZ=actor.z;
    }
  }
  function drawHomeMarker(){
    const lea=world.residents.find(actor=>actor.id==='lea');
    if(lea?.action?.kind!=='meal'||!lea.target){
      homeMarker.hidden=true;
      return;
    }
    destination.set(lea.target.x,.15,lea.target.z).project(camera);
    homeMarker.hidden=Math.abs(destination.x)>1||Math.abs(destination.y)>1||Math.abs(destination.z)>1;
    if(homeMarker.hidden)return;
    const anchor={x:Math.round((destination.x+1)*viewSize.width/2),y:Math.round((1-destination.y)*viewSize.height/2)};
    const label={width:homeMarker.offsetWidth,height:homeMarker.offsetHeight};
    const position=placeMarker(anchor,label,viewSize,panelBounds);
    if(!position){
      homeMarker.hidden=true;
      return;
    }
    const dx=anchor.x-position.x-label.width/2;
    const dy=(anchor.y-position.y-label.height/2)||(dx===0?1:0);
    const edge=Math.min(label.width/(2*Math.abs(dx)),label.height/(2*Math.abs(dy)));
    homeMarker.style.transform=`translate3d(${position.x}px, ${position.y}px, 0)`;
    homeMarker.style.setProperty('--pointer-x',`${label.width/2+dx*edge-1}px`);
    homeMarker.style.setProperty('--pointer-y',`${label.height/2+dy*edge-1}px`);
    homeMarker.style.setProperty('--pointer-angle',`${Math.atan2(-dx,dy)}rad`);
  }
  function draw(){
    sync();
    controls.update();
    renderer.render(scene,camera);
    drawHomeMarker();
  }
  function dispose(){
    resizeObserver.disconnect();
    controls.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    homeMarker.remove();
  }
  draw();
  return {draw,dispose,scene,renderer,camera};
}
