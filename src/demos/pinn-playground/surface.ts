import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { center, negative, positive } from '../../lib/panel';

// The heatmap and this mesh consume exactly the same row-major u(t,x) grid.
export { negative, center, positive };
export function solutionViewer(nx: number, nt: number) {
  const canvas = document.querySelector<HTMLCanvasElement>('#model-surface')!;
  const panel = document.querySelector<HTMLElement>('.solution')!;
  const mode = document.querySelector<HTMLButtonElement>('#view-mode')!;
  const home = document.querySelector<HTMLButtonElement>('#view-home')!;
  const hint = document.querySelector<HTMLElement>('#view-hint')!;
  let renderer: T.WebGLRenderer;
  try {
    renderer = new T.WebGLRenderer({canvas, alpha: true, antialias: true});
  } catch {
    panel.dataset.view = 'flat';
    mode.hidden = home.hidden = true;
    hint.textContent = 'Position runs left to right. Time runs down from 0 to 1.';
    return () => {};
  }
  const scene = new T.Scene();
  const cam = new T.OrthographicCamera(-5, 5, 3, -3, .1, 70);
  cam.position.set(-4.4, 6.7, 11);
  const orbit = new OrbitControls(cam,canvas);
  orbit.enablePan = orbit.enableZoom = false;
  orbit.minPolarAngle = .08;
  orbit.maxPolarAngle = Math.PI / 2;
  orbit.update();
  orbit.saveState();
  const geometry = new T.PlaneGeometry(7, 4.2, nx - 1, nt - 1).rotateX(-Math.PI/2);
  const points = geometry.getAttribute('position');
  const colors = new T.BufferAttribute(new Float32Array(nx*nt*3),3);
  geometry.setAttribute('color', colors);
  const surface = new T.Mesh(geometry, new T.MeshBasicMaterial({
    side: T.DoubleSide, vertexColors:true, polygonOffset:true, polygonOffsetFactor:2, polygonOffsetUnits:2
  }));
  surface.frustumCulled = false;
  scene.add(surface);

  // Trace every fifth section of the same surface, without drawing triangle diagonals.
  const lines = new T.BufferGeometry();
  lines.setAttribute('position',points);
  const edges: number[] = [];
  for(let y=0;y<nt;y++) for(let x=0;x<nx;x++){
    const i=y*nx+x;
    if(x<nx-1 && (y%5===0 || y===nt-1))edges.push(i,i+1);
    if(y<nt-1 && (x%4===0 || x===nx-1))edges.push(i,i+nx);
  }
  lines.setIndex(edges);
  const mesh = new T.LineSegments(lines,new T.LineBasicMaterial({color:0x14213a,transparent:true,opacity:.5}));
  mesh.frustumCulled=false;
  scene.add(mesh);
  const grid=new T.GridHelper(7,14,0x6b80a8,0x3a4d74);
  grid.scale.z=.60;
  grid.position.y=-1.42;
  scene.add(grid);
  const start = new T.BufferGeometry().setFromPoints(Array.from({length:nx},(_,i)=>{
    const x=2*i/(nx-1)-1;
    return new T.Vector3(x*3.5,-1.34*Math.sin(Math.PI*x),-2.16);
  }));
  const target=new T.Line(start,new T.LineDashedMaterial({color:0xffb938,dashSize:.13,gapSize:.065}));
  target.computeLineDistances();
  scene.add(target);
  const cold=new T.Color(negative), neutral=new T.Color(center), warm=new T.Color(positive), c=new T.Color();
  function render(){
    if(!canvas.clientWidth || panel.dataset.view!=='surface')return;
    renderer.render(scene,cam);
  }
  function size(){
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if(!w || !h)return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    renderer.setSize(w,h,false);
    const half = Math.max(2.62,4.35*h/w);
    cam.top=half;cam.bottom=-half;cam.left=-half*w/h;cam.right=-cam.left;
    cam.updateProjectionMatrix();
    render();
  }
  new ResizeObserver(size).observe(canvas);
  orbit.addEventListener('change',render);
  home.onclick=()=>{orbit.reset();render()};
  mode.onclick=()=>{
    const flat=panel.dataset.view==='surface';
    panel.dataset.view=flat?'flat':'surface';
    mode.textContent=flat?'3D surface':'Heatmap';
    home.hidden=flat;
    hint.textContent=flat?'Position runs left to right. Time runs down from 0 to 1.':'Drag to rotate. The dashed curve is the prescribed wave at t = 0.';
    size();
  };
  return (grid: Float32Array)=>{
    for(let i=0;i<grid.length;i++){
      const u=grid[i];
      points.setY(i,u*1.34);
      c.copy(neutral).lerp(u<0?cold:warm,Math.min(1,Math.abs(u)));
      colors.setXYZ(i,c.r,c.g,c.b);
    }
    colors.needsUpdate=points.needsUpdate=true;
    render();
  };
}
