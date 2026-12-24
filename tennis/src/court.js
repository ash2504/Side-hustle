import * as THREE from 'three';

export function createCourt(container, rally) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#8adbd1');
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 100);
  camera.position.set(0, 13, 15.8); camera.lookAt(0, 0, -0.4);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x59836b, 2.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.3); sun.position.set(-5, 12, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); scene.add(sun);
  const mat = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
  const mint = mat('#4bb991'), lineMat = new THREE.MeshBasicMaterial({ color: '#f4fff1' });
  function box(w,h,d,x,y,z,m,shadow=false) { const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); o.position.set(x,y,z); o.receiveShadow=true; o.castShadow=shadow; scene.add(o); return o; }
  box(22,.15,25,0,-.12,0,mat('#64ad85'));
  box(8.4,.08,12.8,0,.01,0,mint);
  const stripe=(w,d,x,z)=>box(w,.012,d,x,.065,z,lineMat);
  for(const x of [-4.1,4.1,-3.1,3.1]) stripe(.045,12.85,x,0);
  for(const z of [-6.4,0,6.4]) stripe(8.25,.045,0,z);
  stripe(.045,7.3,0,0); stripe(6.2,.045,0,-3.5);stripe(6.2,.045,0,3.5);
  const net = box(8.5,.78,.045,0,.53,0,new THREE.MeshBasicMaterial({color:'#effdf4',transparent:true,opacity:.55}));
  net.receiveShadow=false;
  box(8.6,.045,.055,0,.94,0,lineMat); for(const x of [-4.25,4.25]) box(.09,1.1,.09,x,.5,0,mat('#376755'));
  function character(color,shirt,z) {
    const group=new THREE.Group(); scene.add(group);
    const skin=mat('#f6bd91'), shorts=mat(color), top=mat(shirt), dark=mat('#233b4b');
    const sphere=(r,m,x,y,zz=0)=>{ const o=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),m);o.position.set(x,y,zz);o.castShadow=true;group.add(o);return o;};
    sphere(.33,skin,0,1.65);sphere(.12,dark,0,1.91);sphere(.38,top,0,1.03);sphere(.27,shorts,0,.58);
    for(const side of [-1,1]){sphere(.14,skin,side*.38,1.02);sphere(.15,dark,side*.17,.2);}
    group.position.z=z; return group;
  }
  const player=character('#2879ad','#fc805b',4.5), cpu=character('#9c5bca','#fff3a3',-4.5);
  const ball=new THREE.Mesh(new THREE.SphereGeometry(.13,20,14),mat('#e6fa6c'));
  ball.castShadow=true; scene.add(ball);
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.16,18),new THREE.MeshBasicMaterial({color:'#174f38',transparent:true,opacity:.3}));
  shadow.rotation.x=-Math.PI/2; shadow.position.y=.08;scene.add(shadow);
  let last=performance.now(), frame, disposed=false;
  function resize(){const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  const ro=new ResizeObserver(resize);ro.observe(container);resize();
  function loop(now){if(disposed)return;frame=requestAnimationFrame(loop);rally.step((now-last)/1000);last=now;
    ball.position.set(rally.ball.x,rally.ball.y,rally.ball.z);shadow.position.set(rally.ball.x,.08,rally.ball.z);shadow.scale.setScalar(1+Math.max(0,rally.ball.y)*.45);
    player.position.x=rally.playerX;cpu.position.x=rally.cpuX;
    renderer.render(scene,camera);
  } frame=requestAnimationFrame(loop);
  return { dispose(){disposed=true;cancelAnimationFrame(frame);ro.disconnect();renderer.dispose();container.replaceChildren();} };
}
