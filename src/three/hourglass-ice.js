import * as T from 'three';
import { seed } from '../gfx/seed.js';

const TAU = Math.PI*2;

// A single neck and two continuous, turned glass chambers. Render the far wall first.
export function blownGlass(clock, uniforms) {
  const curve = new T.SplineCurve([[.094,0],[.125,.15],[.37,.31],[1.08,.73],[1.39,1.13],
    [1.51,1.56],[1.46,1.93],[1.34,2.17]].map(([x,y])=>new T.Vector2(x,y)));
  const profile = curve.getPoints(39);
  const glass = new T.LatheGeometry([...profile.slice(1).reverse().map(p=>new T.Vector2(p.x,-p.y)), ...profile],72);
  for (const back of [true,false]) {
    const shell = new T.Mesh(glass, new T.ShaderMaterial({
      transparent:true, depthWrite:false, side:back ? T.BackSide : T.FrontSide,
      uniforms: { ...uniforms, back: { value:back } },
      vertexShader:`
        varying vec3 N, V;
        varying float altitude;
        void main(){
          vec4 eye=modelViewMatrix*vec4(position,1.);
          N = normalMatrix*normal;
          V = -eye.xyz;
          altitude=abs(position.y);
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`
        varying vec3 N,V;
        varying float altitude;
        uniform vec3 ink, light, frost;
        uniform bool back;
        float shine(float d,float w){return exp(-abs(d)*w);}
        void main(){
          vec3 n=normalize(N), v=normalize(V);
          float edge=1.-abs(dot(n,v));
          float rim=pow(edge,2.7);
          float throat=shine(altitude,6.);
          if(back) {
            vec3 c=mix(ink,light,.15+rim*.65+.22*abs(n.y));
            gl_FragColor=vec4(c,.81+.18*rim);
            return;
          }
          // Long reflected windows, a pair of fine engraved lines, then frost near the shoulders.
          float stripe=n.x+.12*n.y;
          float spec=shine(stripe+.61,21.)*.75+shine(stripe+.5,89.)*.52+shine(stripe-.74,48.)*.74;
          spec*=smoothstep(.4,1.3,altitude);
          float trim=shine(altitude-2.035,88.)+shine(altitude-1.992,150.)*.42;
          float veil=clamp(spec+rim*1.68+trim+throat*.9,0.,1.);
          vec3 c=mix(light,frost,veil);
          gl_FragColor=vec4(c,.075+veil*.91+.17*smoothstep(1.74,2.12,altitude));
        }`,
    }));
    shell.renderOrder=back ? 1 : 5;
    clock.add(shell);
  }
}

// Relative coordinates are immutable. Travel, the flurry at the minute boundary and
// the glints all use the existing scene clock, with no per-frame buffer uploads.
export function snowStream(uniforms, lite) {
  const count = lite ? 420 : 990;
  const random=seed('frozen-hourglass');
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:count*3},random),3));
  const material=new T.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    vertexShader:`
      uniform float elapsed, pixels, burst;
      varying float alpha;
      void main(){
        float k=fract(position.x+elapsed*(.144+.087*position.y));
        float y=mix(-1.62,2.07,k);
        float r=smoothstep(.01,1.85,abs(y));
        float a=position.z*6.283185+elapsed*.69+2.8*y;
        float spread=position.y<.43?.22:1.24;
        float radius=(.046 + spread*r)*sqrt(fract(position.y*41.6));
        vec3 p=vec3(cos(a)*radius,y,sin(a)*radius);
        alpha=sin(k*3.14159)*.85+.15;
        if(position.y>.82){
          // Individual flakes in the chambers themselves.
          float h=fract(k*2.);
          p.y=(position.z<.5?-1.:1.)*(.62+1.45*h);
          p.xz=vec2(cos(a),sin(a))*(.62+.6*h)*sqrt(fract(position.x*8.1));
          alpha=sin(h*3.14159);
        }
        p+=burst*vec3(cos(a),position.x-.5,sin(a))*(1.+position.y*2.2);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=max(1.,pixels*(.015+.035*position.z)*(1.+burst));
      }`,
    fragmentShader:`
      uniform vec3 frost;
      varying float alpha;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(frost,alpha*(1.-smoothstep(.18,.5,d)));
      }`,
  });
  const points=new T.Points(geometry,material);
  points.renderOrder=4;
  points.frustumCulled=false;
  return points;
}

// A swept ink stroke and a broken second pass follow the tips of the orbit.
function swash(color) {
  const positions = [], indices = [];
  function stroke(start, sweep, width, offset) {
    const n = 48;
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = start + t*sweep;
      const y = offset * (1 - t*t);
      const w = width * Math.sin(t*Math.PI) * (1-t) * (1+.14*Math.sin(53*t));
      const j = positions.length / 3;
      for (const h of [y+w, y-w]) positions.push(4.11*Math.sin(a), h, 2.24*Math.cos(a));
      if (i) indices.push(j-2, j-1, j, j-1, j+1, j);
    }
  }
  for (const a of [1.26, 1.26+Math.PI]) {
    stroke(a, 1.34, .074, 0);
    stroke(a+.19, .43, .023, -.096);
    stroke(a+.73, .35, .016, -.065);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide });
  material.color = color;
  return new T.Mesh(geometry, material);
}

export function halo(uniforms) {
  const arc = new T.Group();
  const pts=[];
  const point=(a,r)=> new T.Vector3(r*Math.cos(a),r*Math.sin(a),0);
  for(let i=0;i<120;i++){
    const a=i*TAU/120;
    pts.push(point(a,3.09),point(a,i%5?3.14:3.26));
    if(i%10<8) pts.push(point(a,3.02),point(a+TAU/120,3.02));
    pts.push(point(a,3.21),point(a+TAU/120,3.21));
  }
  const metal = new T.LineBasicMaterial({transparent:true,opacity:.52});
  metal.color=uniforms.dial.value;
  const marks = new T.LineSegments(new T.BufferGeometry().setFromPoints(pts),metal);
  arc.add(marks);
  arc.position.z=-.84;
  const trail=new T.LineLoop(new T.BufferGeometry().setFromPoints(
    Array.from({length:128},(_,i)=>new T.Vector3(4.11*Math.sin(TAU*i/128),0,2.24*Math.cos(TAU*i/128)))),metal);
  trail.rotation.set(.37,0,-.33,'ZXY');
  const chips=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),14);
  chips.material.color=uniforms.dial.value;
  const helper=new T.Object3D();
  for(let i=0;i<14;i++){
    const a=TAU*i/14;
    helper.position.set(4.11*Math.sin(a),0,2.24*Math.cos(a));
    helper.rotation.set(.2,a,.2);
    helper.scale.set(.043,.08+(i%4)*.033,.043);
    helper.updateMatrix();
    chips.setMatrixAt(i,helper.matrix);
  }
  trail.add(chips, swash(uniforms.dial.value));
  return {arc,trail};
}
