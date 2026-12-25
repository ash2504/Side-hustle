import * as THREE from 'three';

export function createCourt(container, rally) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#9ec7dc');
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 100);
  camera.position.set(0, 13, 15.8); camera.lookAt(0, 0, -0.4);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x59836b, 2.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.3); sun.position.set(-5, 12, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); scene.add(sun);
  const mat = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
  const mint = mat('#4e9a59'), lineMat = new THREE.MeshBasicMaterial({ color: '#fffef2' });
  function box(w,h,d,x,y,z,m,shadow=false) { const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); o.position.set(x,y,z); o.receiveShadow=true; o.castShadow=shadow; scene.add(o); return o; }
  box(22,.15,25,0,-.12,0,mat('#376f45'));
  for (let i=0;i<5;i++) {
    const shade=mat(i%2?'#4b9554':'#559f5b');
    box(8.4,.009,2.56,0,.054,-5.12+i*2.56,shade);
  }
  const stand=mat('#315142'), seat=mat('#55705b'), rail=mat('#d7dbc6');
  for (let i=0;i<4;i++) {
    const height=.55+i*.38;
    for (const side of [-1,1]) box(2.1,height,20,side*(6.1+i*2.1),height/2,-.2,i%2?seat:stand);
    box(21,height,1.15,0,height/2,-8.4-i*1.15,i%2?seat:stand);
  }
  for (const side of [-1,1]) box(.07,1.3,20,side*5.05,.7,0,rail);
  const crowd=[];
  const headGeometry=new THREE.SphereGeometry(.16,8,6);
  const bodyGeometry=new THREE.SphereGeometry(.22,8,6);
  const armGeometry=new THREE.CylinderGeometry(.055,.055,.38,6);
  const skinTones=['#e5a67f','#b87854','#f4c59c','#8c593e'].map(c=>mat(c));
  const shirtTones=['#f5ead5','#d5c4e2','#85b9a2','#e7a69a','#ead68a'].map(c=>mat(c));
  function spectator(x,y,z,index){
    const group=new THREE.Group(); group.position.set(x,y,z);
    const skin=skinTones[index%skinTones.length], shirt=shirtTones[index%shirtTones.length];
    const body=new THREE.Mesh(bodyGeometry,shirt);body.position.y=.42;group.add(body);
    const head=new THREE.Mesh(headGeometry,skin);head.position.y=.79;group.add(head);
    const arms=[];
    for(const side of [-1,1]){
      const pivot=new THREE.Group();pivot.position.set(side*.21,.51,0);
      const arm=new THREE.Mesh(armGeometry,shirt);arm.position.y=-.17;pivot.add(arm);
      group.add(pivot);arms.push(pivot);
    }
    scene.add(group);crowd.push({group,arms,baseY:y});
  }
  for(let row=0;row<2;row++) for(let i=0;i<8;i++){
    spectator(-7.1+i*2.02,.55+row*.38,-8.4-row*1.15,crowd.length);
  }
  for(const side of [-1,1]) for(let i=0;i<4;i++){
    spectator(side*6.1,.55,-5.6+i*3.5,crowd.length);
  }
  box(8.4,.08,12.8,0,.01,0,mint);
  const stripe=(w,d,x,z)=>box(w,.012,d,x,.065,z,lineMat);
  for(const x of [-4.1,4.1,-3.1,3.1]) stripe(.045,12.85,x,0);
  for(const z of [-6.4,0,6.4]) stripe(8.25,.045,0,z);
  stripe(.045,7.3,0,0); stripe(6.2,.045,0,-3.5);stripe(6.2,.045,0,3.5);
  const net = box(8.5,.78,.045,0,.53,0,new THREE.MeshBasicMaterial({color:'#effdf4',transparent:true,opacity:.55}));
  net.receiveShadow=false;
  box(8.6,.045,.055,0,.94,0,lineMat); for(const x of [-4.25,4.25]) box(.09,1.1,.09,x,.5,0,mat('#376755'));
  function character(color,shirt,z,hand='right') {
    const group=new THREE.Group(); scene.add(group);
    const skin=mat('#f6bd91'), shorts=mat('#f4f3e7'), top=mat(shirt), dark=mat(color);
    const sphere=(r,m,x,y,zz=0)=>{ const o=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),m);o.position.set(x,y,zz);o.castShadow=true;group.add(o);return o;};
    sphere(.33,skin,0,1.65);sphere(.12,dark,0,1.91);sphere(.38,top,0,1.03);sphere(.27,shorts,0,.58);
    for(const side of [-1,1]){sphere(.14,skin,side*.38,1.02);sphere(.15,dark,side*.17,.2);}
    const racket=new THREE.Group(); racket.position.set(hand==='right'?.54:-.54,.84,.07); group.add(racket);
    const frame=mat('#292d39'), strings=new THREE.LineBasicMaterial({color:'#e7eee9'});
    const handle=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,.65,8),frame);handle.position.y=.28;handle.castShadow=true;racket.add(handle);
    const hoop=new THREE.Mesh(new THREE.TorusGeometry(.29,.035,8,24),frame);hoop.scale.y=1.25;hoop.position.y=.78;hoop.castShadow=true;racket.add(hoop);
    for(let i=-2;i<=2;i++){
      const x=i*.085, span=Math.sqrt(Math.max(0,.29*.29-x*x))*1.22;
      const vertical=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x,.78-span,0),new THREE.Vector3(x,.78+span,0)]);
      racket.add(new THREE.Line(vertical,strings));
      const y=i*.1, hspan=Math.sqrt(Math.max(0,.29*.29-(y/1.25)**2));
      const horizontal=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-hspan,.78+y,0),new THREE.Vector3(hspan,.78+y,0)]);
      racket.add(new THREE.Line(horizontal,strings));
    }
    group.userData.racket=racket;
    group.position.z=z; return group;
  }
  const player=character('#315c78','#f5f3e8',4.5), cpu=character('#744c77','#f5f3e8',-4.5);
  const ball=new THREE.Mesh(new THREE.SphereGeometry(.13,20,14),mat('#e6fa6c'));
  ball.castShadow=true; scene.add(ball);
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.16,18),new THREE.MeshBasicMaterial({color:'#174f38',transparent:true,opacity:.3}));
  shadow.rotation.x=-Math.PI/2; shadow.position.y=.08;scene.add(shadow);
  let last=performance.now(), frame, disposed=false;
  const crowdStart=last;
  function resize(){const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  const ro=new ResizeObserver(resize);ro.observe(container);resize();
  function loop(now){if(disposed)return;frame=requestAnimationFrame(loop);rally.step((now-last)/1000);last=now;
    ball.position.set(rally.ball.x,rally.ball.y,rally.ball.z);shadow.position.set(rally.ball.x,.08,rally.ball.z);shadow.scale.setScalar(1+Math.max(0,rally.ball.y)*.45);
    player.position.x=rally.playerX;cpu.position.x=rally.cpuX;
    player.userData.racket.position.x = rally.hand==='right' ? .54 : -.54;
    player.userData.racket.rotation.z = .14*Math.sin(now/380);
    cpu.userData.racket.rotation.z = -.13*Math.sin(now/490);
    const waveTime=((now-crowdStart)/1000)%20-4;
    for(let i=0;i<crowd.length;i++){
      const person=crowd[i], phase=(waveTime-i*.13)/.9;
      const lift=phase>0&&phase<1 ? Math.sin(Math.PI*phase) : 0;
      person.group.position.y=person.baseY+lift*.27;
      person.arms[0].rotation.z=-2.5*lift;
      person.arms[1].rotation.z=2.5*lift;
    }
    renderer.render(scene,camera);
  } frame=requestAnimationFrame(loop);
  return { dispose(){disposed=true;cancelAnimationFrame(frame);ro.disconnect();renderer.dispose();container.replaceChildren();} };
}
