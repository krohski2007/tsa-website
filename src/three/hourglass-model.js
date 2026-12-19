/** All dimensions are in the same space as the terrain. One draw per rigid assembly. */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seed } from '../gfx/seed.js';

const TAU = Math.PI * 2;
const inks = ['--clock-enamel', '--clock-edge', '--clock-silver', '--clock-gilt', '--clock-ice',
  '--clock-window', '--snow', '--clock-pine', '--led-r', '--clock-green'];
const [enamel, edge, silver, gold, ice, amber, snow, pine, red, green] =
  inks.map((key, i) => ({ color: new T.Color().setStyle(getComputedStyle(document.documentElement).getPropertyValue(key).trim(), T.LinearSRGBColorSpace),
    metal: [1, .8, .9, 1, .1, 0, .08, .18, 0, 0][i], light: [0, 0, 0, 0, .84, 1, .06, .02, 1, 1][i] }));

// Reflections of two long studio lights and a cold horizon in the polished edges.
// Snow and fir use the same material with the reflectivity dialled down.
function lacquer() {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
      attribute vec3 tint;
      attribute vec2 finish;
      varying vec3 N, V, ink;
      varying vec2 coat;
      void main(){
        vec4 eye = modelViewMatrix * vec4(position,1.);
        N = normalMatrix * normal; V = -eye.xyz; ink = tint; coat = finish;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec3 N, V, ink;
      varying vec2 coat;
      void main(){
        vec3 n = normalize(N) * (gl_FrontFacing ? 1. : -1.);
        vec3 v = normalize(V);
        vec3 r = reflect(-v, n);
        float key = max(0.,dot(n,normalize(vec3(-.55,.8,.68))));
        float rim = pow(1.-max(0., dot(n,v)), 3.);
        float strip = smoothstep(.82,.99,abs(r.x*.84 + r.y*.51));
        float horizon = exp(-38.*abs(r.y-.22));
        float flash = pow(max(0.,dot(r,normalize(vec3(-.55,.8,.58)))), 30.);
        float sheen = .27*rim + .48*strip + .48*horizon + .84*flash;
        vec3 paint = ink * (.58 + key*.55 + n.y*.08);
        vec3 metal = ink * (.51 + .32*key + .3*r.y) + (ink*.56+.44)*sheen;
        gl_FragColor = vec4(mix(mix(paint,metal,coat.x),ink,coat.y), 1.);
      }`,
  });
}

function batch() {
  const parts = [];
  function add(shape, surface, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z);
    g.deleteAttribute('uv');
    const count = g.attributes.position.count;
    const tint = new Float32Array(count * 3);
    const finish = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      surface.color.toArray(tint, 3 * i);
      finish[2 * i] = surface.metal;
      finish[2 * i + 1] = surface.light;
    }
    g.setAttribute('tint', new T.BufferAttribute(tint, 3));
    g.setAttribute('finish', new T.BufferAttribute(finish, 2));
    parts.push(g);
  }
  const band = (r, h, y, surface, bevel = 0) => add(new T.CylinderGeometry(r - bevel, r + bevel, h, 72), surface, 0, y);
  const box = (w, h, d, surface, ...pose) => add(new T.BoxGeometry(w, h, d), surface, ...pose);
  const gem = (w, h, surface, ...pose) => add(new T.OctahedronGeometry(1).scale(w,h,w), surface, ...pose);
  function build(material) {
    const geo = mergeGeometries(parts);
    parts.forEach(g => g.dispose());
    return new T.Mesh(geo, material);
  }
  return { add, band, box, gem, build };
}

function frame(material) {
  const b = batch();
  for (const s of [-1, 1]) {
    // A stepped bezel with an enamel dial, sixty graduations and twelve applied gold markers.
    b.band(1.48,.11,2.12*s, silver);
    b.band(1.65,.17,2.23*s, edge, -.1*s);
    b.band(1.74,.043,2.318*s, gold);
    b.band(1.701,.18,2.424*s, enamel);
    b.band(1.73,.045,2.531*s, ice);
    b.band(1.71,.11,2.602*s, silver, .086*s);
    b.band(1.46,.07,2.69*s, enamel, .05*s);
    b.band(1.12,.07,2.748*s, gold, .08*s);
    b.band(1,.08,2.796*s, edge, .1*s);
    b.band(.47,.052,2.851*s, ice);
    for (let i = 0; i < 60; i++) {
      const a = TAU * i / 60, major = i % 5 === 0;
      b.box(major ? .076 : .021,major ? .157 : .074,.024,major ? gold : silver,
        Math.sin(a)*1.706,2.42*s,Math.cos(a)*1.706,0,a);
    }
    for (const x of [-1.73,1.73]) {
      b.box(.43,.21,.42,enamel,x*.947,2.424*s,0);
      b.box(.32,.086,.36,gold,x*.974,2.541*s,0);
      b.gem(.113,.29,ice,x,2.595*s,0);
      b.add(new T.CylinderGeometry(.06,.06,2.28,10),silver,x,s*1.22);
      b.add(new T.CylinderGeometry(.096,.096,.2,12),gold,x,s*2.2);
      b.gem(.124,.48,edge,x,s*1.86,0);
      b.gem(.07,.39,ice,x,s*1.86,.072);
      b.gem(.105,.39,gold,x,s*.46,0);
    }
  }
  return b.build(material);
}

// Raised central rib on each swept vane: the two faces catch different light as the view turns.
function vane(b, side, stations, front, back) {
  const positions = [];
  for (const [x,y,width,z] of stations) {
    positions.push(side*x,y+width,z, side*x,y,z+width*.89, side*x,y-width,z);
  }
  for (let face = 0; face < 2; face++) {
    const indices = [];
    for (let i=0; i<stations.length-1; i++) {
      const j = i*3+face;
      indices.push(j,j+1,j+3,j+1,j+4,j+3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    b.add(g,face ? back : front);
  }
}

function wings(material) {
  const b = batch();
  for (const s of [-1,1]) {
    for (let i=0;i<5;i++) {
      const y = .91 - i*.405;
      const reach = 4.77 - i*.335;
      const sweep = 1.21 - i*.136;
      const z = -.18 - i*.027;
      const rows = [
        [1.73, .28-i*.16, .105, .04], [2.38, y, .233, z],
        [reach-.94, y+.15, .178, z-.1], [reach-.37, y+sweep*.49, .107, z+.02],
        [reach,y+sweep, .002,z+.23],
      ];
      vane(b,s,rows,silver,edge);
      vane(b,s,rows.map(([x,h,w,d])=>[x,h+w*.88,w*.13,d+w*.22]),i===0 ? gold : ice,ice);
      vane(b,s,rows.slice(1).map(([x,h,w,d])=>[x,h-w*.83,w*.19,d+w*.28]),enamel,edge);
    }
    vane(b,s,[[1.72,-.22,.13,.14],[2.18,.12,.32,.22],[2.72,.66,.1,.16],[3.27,.93,0,.14]],gold,edge);
    vane(b,s,[[1.78,-.27,.1,.15],[2.11,-.34,.15,.11],[2.66,-.07,0,.2]],silver,enamel);
    const x=s*1.73;
    for (const [r,d,z,finish] of [[.36,.33,.16,enamel],[.31,.08,.36,gold],[.251,.09,.42,edge],[.19,.04,.48,enamel]]) {
      b.add(new T.CylinderGeometry(r,r,d,24),finish,x,0,z,Math.PI/2);
    }
    b.gem(.123,.196,ice,x,0,.53);
  }
  return b.build(material);
}

function village(material, lamps) {
  const b = batch(), rand = seed('snow-village');
  b.add(new T.SphereGeometry(1,36,12).scale(1.42,.34,1.42),snow,0,-2.11,0);
  function house(x,y,z,k,a) {
    function part(w,h,d,finish,dx,dy,dz,tilt=0) {
      b.box(w*k,h*k,d*k,finish,x+(dx*Math.cos(a)+dz*Math.sin(a))*k,y+dy*k,z+(-dx*Math.sin(a)+dz*Math.cos(a))*k,0,a,tilt);
    }
    part(.61,.45,.52,edge,0,.19,0);
    for (const sign of [-1,1]) {
      part(.55,.1,.7,enamel,sign*.188,.547,0,-sign*.765);
      part(.56,.078,.72,snow,sign*.193,.61,0,-sign*.765);
      part(.112,.16,.021,amber,sign*.182,.213,.266);
      lamps.push([x + k*(sign*.182*Math.cos(a) + .31*Math.sin(a)), y + k*.213,
        z + k*(.31*Math.cos(a) - sign*.182*Math.sin(a)), .58*k]);
      part(.124,.018,.026,enamel,sign*.182,.218,.27);
      part(.13,.15,.026,amber,.303*sign,.21,0);
    }
    part(.35,.35,.527,edge,0,.39,0,Math.PI/4);
    part(.082,.078,.032,amber,0,.489,.266);
    part(.117,.269,.032,enamel,0,.107,.264);
    part(.126,.36,.121,edge,.18,.608,-.1);
    part(.146,.059,.138,snow,.18,.795,-.1);
  }
  house(-.42,-1.82,.44,.91,.32);
  house(.75,-1.87,.34,.66,-.51);
  house(.06,-1.785,-.62,.72,-.34);
  function fir(x,z,h,lit=false) {
    const base = -1.75-.115*(x*x+z*z);
    for (let i=0;i<4;i++) {
      const r = h*(.28-i*.045), y=base+h*(.29+.172*i);
      b.add(new T.ConeGeometry(r,h*.46,8),pine,x,y,z);
      b.add(new T.ConeGeometry(.94*r,h*.417,8),snow,x,y+h*.064,z);
      if (lit) for (let j=0;j<6;j++) {
        const a=TAU*j/6+i;
        b.gem(.035,.045,[red,amber,green][(i+j)%3],x+r*.93*Math.sin(a),y-h*.144,z+r*.93*Math.cos(a));
      }
    }
    if (lit) {
      b.gem(.084,.143,amber,x,base+1.14*h,z);
      lamps.push([x, base+1.14*h, z+.09, .64]);
    }
  }
  fir(.28,.11,1.01,true);
  fir(-.89,.1,.81);
  for(let i=0;i<17;i++) {
    const a=i*TAU/17;
    fir(Math.cos(a)*1.12,Math.sin(a)*1.05,.22+rand()*(Math.sin(a)>.43?.19:.55));
  }
  return b.build(material);
}

function northernStar(material) {
  const b = batch();
  for(let i=0;i<8;i++) {
    const angle=i*Math.PI/4;
    const length = i%2 ? .39 : i%4 ? .61 : .78;
    b.add(new T.OctahedronGeometry(1).scale(.106,length*.54,.117),i%2 ? gold : amber,
      -Math.sin(angle)*length*.45,Math.cos(angle)*length*.45,0,0,0,angle);
  }
  b.gem(.19,.24,ice,0,0,.09);
  for(let i=0;i<24;i++){
    const a=i*TAU/24;
    b.gem(.023,.052,gold,Math.cos(a)*.506,Math.sin(a)*.506,0,0,0,a-Math.PI/2);
  }
  const star=b.build(material);
  star.position.y=1.32;
  return star;
}

// One small set of warm glints. Depth testing hides windows on the far side of a house.
function firelight(lamps, uniforms) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(lamps.flatMap(([x,y,z]) => [x,y,z]), 3));
  geometry.setAttribute('size', new T.Float32BufferAttribute(lamps.map(l => l[3]), 1));
  const material = new T.ShaderMaterial({
    transparent: true, blending: T.AdditiveBlending, depthWrite: false,
    uniforms: { pixels: uniforms.pixels, amber: { value: amber.color } },
    vertexShader: `
      uniform float pixels;
      attribute float size;
      varying float large;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        gl_PointSize = pixels * size;
        large = step(1., size);
      }`,
    fragmentShader: `
      varying float large;
      uniform vec3 amber;
      void main() {
        vec2 p = abs(gl_PointCoord - .5);
        float d = length(p);
        float glow = exp(-d*6.) * (1.-smoothstep(.3,.5,d));
        float flare = exp(-min(p.x,p.y)*92.) * (1.-smoothstep(0.,.48,d));
        gl_FragColor = vec4(amber, .82*glow + large*flare);
      }`,
  });
  const lights = new T.Points(geometry, material);
  lights.renderOrder = 3;
  return lights;
}

export function makeClock(uniforms) {
  const material = lacquer();
  const lamps = [[0, 1.32, .32, 1.85]];
  const town = village(material, lamps);
  town.add(firelight(lamps, uniforms));
  return { frame: frame(material), wings: wings(material), village: town, star: northernStar(material) };
}
