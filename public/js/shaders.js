// Eigene Shader. Sie erweitern die Lambert-Materialien von three.js, damit Licht, Schatten und Nebel erhalten bleiben.
// Für Handys gebaut: eine kleine Rauschtextur statt berechnetem Rauschen, keine zusätzlichen Bildschirm-Durchgänge.
import * as THREE from '/vendor/three.module.js';
import { rng } from '/shared/rules.js';

// ---------- Rauschtextur (kachelbar): R und G weiche Wolken, B feines Korn ----------
function noiseTexture(N = 128) {
  const r = rng(4711), out = new Uint8Array(N * N * 4);
  const layer = (freqs) => {
    const v = new Float32Array(N * N); let lo = 9, hi = -9;
    freqs.forEach((f, k) => {
      const g = Array.from({ length: f * f }, () => r()), a = 0.55 ** k, s = f / N;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const X = x * s, Y = y * s, xi = X | 0, yi = Y | 0; let u = X - xi, w = Y - yi; u *= u * (3 - 2 * u); w *= w * (3 - 2 * w);
        const x1 = (xi + 1) % f, y1 = (yi + 1) % f, p = g[yi * f + xi], q = g[yi * f + x1], m = g[y1 * f + xi], n = g[y1 * f + x1];
        v[y * N + x] += a * (p + (q - p) * u + (m - p) * w + (p - q - m + n) * u * w);
      }
    });
    for (const x of v) { if (x < lo) lo = x; if (x > hi) hi = x; }
    return v.map((x) => (x - lo) / (hi - lo));
  };
  const R = layer([5, 10, 21, 42]), G = layer([4, 9, 19, 40]), B = layer([32, 64]);
  for (let i = 0; i < N * N; i++) { out[i * 4] = R[i] * 255; out[i * 4 + 1] = G[i] * 255; out[i * 4 + 2] = B[i] * 255; out[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(out, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
const shared = { uTime: { value: 0 }, uNoise: { value: noiseTexture() } };
export const tickShaders = (t) => { shared.uTime.value = t; };

// ---------- Grundgerüst ----------
const COMMON = 'varying vec3 vW; uniform float uTime; uniform sampler2D uNoise;\n#define ss smoothstep\n';
// Toon-Rampe: zwei weiche Stufen statt eines stufenlosen Verlaufs.
const RAMP = 'float kD = dot( geometryNormal, directLight.direction ); float dotNL = 0.5 * ss( 0.0, 0.1, kD ) + 0.42 * ss( 0.42, 0.56, kD );';

/**
 * Erweitert ein Lambert-Material.
 * vert: verändert `transformed` · color: verändert `diffuseColor` · out: verändert `outgoingLight`
 */
export function extend(m, key, { vpars = '', vert = '', pars = '', color = '', out = '', uniforms = {} } = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COMMON}${vpars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 kW = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\nkW = instanceMatrix * kW;\n#endif\nvW = ( modelMatrix * kW ).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}${pars}`)
      .replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', RAMP))
      .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`)
      .replace('#include <opaque_fragment>', `${out}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `karl-${key}`;
  return m;
}

// Lichtkante gegen den Himmel, macht runde Formen plastisch.
const RIM = 'float kR = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ); outgoingLight += diffuseColor.rgb * ss( 0.55, 0.85, kR ) * ( 0.22 + 0.3 * saturate( normal.y ) );';
export const lambert = (o) => extend(new THREE.MeshLambertMaterial(o), 'toon', { out: RIM });
const share = (m) => { m.shared = true; return m; };
export const vmat = share(lambert({ vertexColors: true }));
/** Pflanzen: biegen sich im Wind, je höher, desto stärker. */
export const windMat = share(extend(new THREE.MeshLambertMaterial({ vertexColors: true }), 'wind', {
  vert: `#ifdef USE_INSTANCING
    vec2 kP = instanceMatrix[3].xz; float kB = max( 0.0, transformed.y ); kB *= kB;
    transformed.x += ( sin( uTime * 1.7 + kP.x * 0.6 + kP.y * 0.4 ) * 0.022 + sin( uTime * 3.9 + kP.x * 2.0 ) * 0.008 ) * min( kB, 5.0 );
    transformed.z += cos( uTime * 1.3 + kP.y * 0.7 ) * 0.014 * min( kB, 5.0 );
    #endif`,
  out: RIM,
}));
/** Gold: ein Lichtstreifen wandert regelmäßig über die Krone. */
export const goldMat = share(extend(new THREE.MeshLambertMaterial({ vertexColors: true }), 'gold', {
  out: `${RIM} float kG = fract( ( vW.x * 0.5 + vW.y * 0.8 ) * 0.22 - uTime * 0.32 ); outgoingLight += vec3( 1.0, 0.9, 0.55 ) * ( ss( 0.86, 0.93, kG ) - ss( 0.93, 1.0, kG ) ) * 0.85;`,
}));

// ---------- Konturen (umgestülpte Hülle) ----------
const outMat = share(new THREE.MeshBasicMaterial({ color: '#1e1147', side: THREE.BackSide }));
/** Dunkle Kontur um Figuren. Normalen werden pro Ecke gemittelt, damit die Hülle an Kanten nicht aufreißt. */
export function outline(g, w = 0.035) {
  const P = g.attributes.position, N = g.attributes.normal, sum = new Map(), id = (i) => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`;
  for (let i = 0; i < P.count; i++) { const k = id(i), s = sum.get(k) || sum.set(k, [0, 0, 0]).get(k); s[0] += N.getX(i); s[1] += N.getY(i); s[2] += N.getZ(i); }
  const o = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const s = sum.get(id(i)), l = Math.hypot(...s) || 1; o[i * 3] = P.getX(i) + (s[0] / l) * w; o[i * 3 + 1] = P.getY(i) + (s[1] / l) * w; o[i * 3 + 2] = P.getZ(i) + (s[2] / l) * w; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(o, 3)); if (g.index) out.setIndex(g.index);
  return out;
}
export const outlineMesh = (g) => new THREE.Mesh(g, outMat);

// ---------- Auflösen (Wurmloch, Platztausch) ----------
/** Hängt einen Auflöse-Effekt an ein Material. amount.value: 0 ganz da, 1 ganz weg. */
export function dissolve(m, amount) {
  const lit = m.isMeshLambertMaterial;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uGone: amount });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n#define ss smoothstep\nvarying vec3 vO; uniform float uGone; uniform sampler2D uNoise;')
      .replace('#include <opaque_fragment>', `float kN = texture2D( uNoise, vO.xy * 0.45 + vO.z * 0.2 ).r * 0.96 + 0.04; if ( kN < uGone ) discard;
        outgoingLight = mix( outgoingLight, vec3( 0.35, 1.0, 0.85 ), step( 0.001, uGone ) * ( 1.0 - ss( 0.0, 0.12, kN - uGone ) ) );\n#include <opaque_fragment>`);
    if (lit) s.fragmentShader = s.fragmentShader.replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', RAMP));
  };
  m.customProgramCacheKey = () => 'karl-dissolve';
  return m;
}

// ---------- Gelände ----------
const CLOUD = (k) => `diffuseColor.rgb *= 1.0 - ${k} * ss( 0.52, 0.72, texture2D( uNoise, vW.xz * 0.016 + uTime * vec2( 0.006, 0.003 ) ).g );`;
export function terrainMat(w) {
  const snow = w.snowAt ? 1 : 0, sand = w.id === 'nordsee';
  return extend(new THREE.MeshLambertMaterial({ vertexColors: true }), `land-${w.id}`, {
    vpars: 'attribute float aPath; varying float vPath;', vert: 'vPath = aPath;',
    uniforms: { uTrail: { value: new THREE.Color(w.trail) }, uSide: { value: new THREE.Color(w.side) } }, pars: 'varying float vPath; uniform vec3 uTrail; uniform vec3 uSide;',
    color: `vec3 kF = normalize( cross( dFdx( vW ), dFdy( vW ) ) ); float kS = ss( 0.12, 0.32, 1.0 - abs( kF.y ) );
      vec4 n1 = texture2D( uNoise, vW.xz * 0.055 ); vec4 n2 = texture2D( uNoise, vW.xz * 0.21 );
      // Flecken in zwei Größen, dazu feines Korn
      float kM = ss( 0.42, 0.5, n1.r * 0.7 + n2.g * 0.3 ); diffuseColor.rgb *= mix( ${sand ? '0.95, 1.03' : '0.88, 1.06'}, kM ) * ( 0.94 + 0.12 * n2.b );
      // Ausgetretener Weg unter den Feldern
      float kT = 1.0 - ss( 0.62, 1.0, vPath + ( n2.r - 0.5 ) * 0.9 ); diffuseColor.rgb = mix( diffuseColor.rgb, uTrail * ( 0.94 + 0.12 * n2.b ), kT * ( 1.0 - kS ) * ${snow ? '0.75' : '0.85'} );
      // Gesteinsschichten an den Hängen
      float kL = ss( 0.35, 0.65, abs( fract( vW.y * 0.95 + n1.g * 0.9 ) - 0.5 ) * 2.0 ); diffuseColor.rgb = mix( diffuseColor.rgb, uSide * mix( 0.78, 1.12, kL ), kS * 0.8 );
      ${sand ? 'diffuseColor.rgb *= mix( 0.72, 1.0, ss( -0.42, 0.1, vW.y + ( n2.r - 0.5 ) * 0.25 ) );' : ''}
      ${w.id === 'burg' ? '' : CLOUD('0.17')}`,
  });
}

// ---------- Was die Insel umgibt ----------
const NOMAP = new THREE.DataTexture(new Float32Array([-9]), 1, 1, THREE.RedFormat, THREE.FloatType); NOMAP.needsUpdate = true;
/** Höhenkarte des Geländes, damit das Wasser weiß, wo das Ufer ist. */
export function heightMap(data, nx, nz, w, d) {
  const h = new Uint16Array(data.length); for (let i = 0; i < data.length; i++) h[i] = THREE.DataUtils.toHalfFloat(data[i]);
  const t = new THREE.DataTexture(h, nx, nz, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { map: t, area: new THREE.Vector4(w, d, nx, nz) };
}
const SEA = {
  // Comic-Wasser: Tiefe bestimmt die Farbe, Schaumringe laufen aufs Ufer zu.
  water: `vec4 a = texture2D( uNoise, p * 0.045 + uTime * vec2( 0.008, 0.005 ) ); vec4 b = texture2D( uNoise, p * 0.062 - uTime * vec2( 0.006, 0.009 ) );
    vec3 c = mix( uA, uB, ss( 0.0, 2.2, depth + ( a.r - 0.5 ) * 0.7 ) );
    vec4 l = texture2D( uNoise, mat2( 0.943, 0.333, -0.333, 0.943 ) * p * vec2( 0.043, 0.15 ) + uTime * vec2( 0.006, 0.004 ) );
    float line = ( 1.0 - ss( 0.012, 0.035 + 0.0006 * far, abs( l.r - 0.55 ) ) ) * ss( 0.5, 0.6, texture2D( uNoise, p.yx * 0.0137 ).r * 0.55 + l.g * 0.45 ); c = mix( c, uC, line * 0.55 * ( 1.0 - ss( uFog.x * 1.2, uFog.y * 0.9, far ) ) );
    float e = depth + ( b.r - 0.5 ) * 0.3; float ring = ss( 0.72, 0.86, sin( e * 9.0 + uTime * 1.5 ) ) * ( 1.0 - ss( 0.35, 1.25, e ) );
    float foam = max( 1.0 - ss( 0.05, 0.14, e ), ring * 0.75 ); c = mix( c, vec3( 0.96, 1.0, 1.0 ), foam );
    kA = mix( 0.62, 0.95, ss( 0.0, 1.3, depth ) ); kA = max( kA, foam );`,
  // Flickenteppich aus Feldern rund um die Kleingartenanlage
  fields: `vec2 q = mat2( 0.955, 0.296, -0.296, 0.955 ) * p; vec4 a = texture2D( uNoise, p * 0.05 ); vec2 g = vec2( 10.0, 7.5 ); q.x += step( 1.0, mod( floor( q.y / g.y ), 2.0 ) ) * 4.0;
    vec2 id = floor( q / g ), f = fract( q / g ) * g; float h = fract( sin( dot( id, vec2( 12.99, 78.23 ) ) ) * 437.58 );
    vec3 c = h < 0.38 ? uA : h < 0.66 ? uB : h < 0.84 ? uC : uD; float r = h > 0.5 ? q.x : q.y; c *= 1.0 - 0.13 * ss( 0.3, 0.7, abs( fract( r * 0.85 ) - 0.5 ) * 2.0 ) * ( 1.0 - ss( 30.0, 60.0, far ) );
    c *= 0.93 + 0.14 * a.r; float e = min( min( f.x, g.x - f.x ), min( f.y, g.y - f.y ) ) + ( a.b - 0.5 ) * 0.5; c = mix( uA * 0.5, c, ss( 0.28, 0.42, e ) );
    c *= mix( 0.62, 1.0, ss( 0.0, 1.3, depth ) );`,
  // Wolkenmeer unter dem Gipfel
  clouds: `float a = texture2D( uNoise, p * 0.022 + uTime * vec2( 0.0035, 0.001 ) ).r, b = texture2D( uNoise, p * 0.05 - uTime * vec2( 0.004, 0.002 ) ).g;
    float n = a * 0.62 + b * 0.38 + 0.28 * ( 1.0 - ss( 0.0, 1.4, depth ) ); vec3 c = mix( uB, uA, ss( 0.3, 0.42, n ) ); c = mix( c, uC, ss( 0.46, 0.53, n ) ); c = mix( c, vec3( 1.0 ), ss( 0.6, 0.66, n ) );`,
};
/** kind: water | fields | clouds. floes: vec3-Liste (x, z, Radius) für Schaum um bewegliche Inseln. */
export function seaMat(kind, colors, haze, { hm = null, floes = 0, opacity = null } = {}) {
  const u = { uMap: { value: hm?.map ?? NOMAP }, uArea: { value: hm?.area ?? new THREE.Vector4(1, 1, 1, 1) }, uHaze: { value: new THREE.Color(haze) }, uFog: { value: new THREE.Vector2(40, 150) }, uFloe: { value: Array.from({ length: Math.max(1, floes) }, () => new THREE.Vector3(0, 0, -99)) } };
  ['uA', 'uB', 'uC', 'uD'].forEach((k, i) => { u[k] = { value: new THREE.Color(colors[i] ?? colors[0]) }; });
  const m = extend(new THREE.MeshLambertMaterial({ transparent: kind === 'water' }), `sea-${kind}-${!!hm}-${floes}-${opacity}`, {
    uniforms: u, pars: `uniform vec3 uA, uB, uC, uD, uHaze; uniform sampler2D uMap; uniform vec4 uArea; uniform vec2 uFog; uniform vec3 uFloe[ ${Math.max(1, floes)} ];`,
    color: `vec2 p = vW.xz; float far = length( cameraPosition - vW ), depth = 9.0, kA = 1.0;
      ${hm ? 'vec2 hu = p / uArea.xy + 0.5; if ( hu.x > 0.0 && hu.x < 1.0 && hu.y > 0.0 && hu.y < 1.0 ) depth = vW.y - texture2D( uMap, ( hu * ( uArea.zw - 1.0 ) + 0.5 ) / uArea.zw ).r;' : ''}
      ${floes ? `for ( int i = 0; i < ${floes}; i ++ ) depth = min( depth, ( length( p - uFloe[ i ].xy ) - uFloe[ i ].z ) * 0.8 );` : ''}
      ${SEA[kind]} diffuseColor = vec4( c, ${opacity ?? 'kA'} ); ${kind === 'clouds' ? '' : CLOUD('0.13')}`,
    out: 'outgoingLight = mix( outgoingLight, uHaze, 0.85 * ss( uFog.x, uFog.y, far ) );',
  });
  m.fog = false; m.uniformsKarl = u;
  return m;
}

/** Umgebung einer Welt als große Fläche; im Weltraum stattdessen ein Nebel-Himmel. */
export function surroundings(w, hm = null) {
  const s = w.sea;
  const m = new THREE.Mesh(new THREE.CircleGeometry(260, 40).rotateX(-Math.PI / 2), seaMat(s.kind, s.colors, w.sky[1], { hm }));
  m.position.y = s.y; m.receiveShadow = s.kind !== 'water';
  return m;
}
export function nebula() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: shared,
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform float uTime; uniform sampler2D uNoise;
      void main() { vec3 d = normalize( vD ); vec2 p = d.xz / ( abs( d.y ) + 0.65 );
        float a = texture2D( uNoise, p * 0.42 + uTime * 0.0012 ).r, b = texture2D( uNoise, p * 0.8 + vec2( 0.3, a * 0.12 ) - uTime * 0.0016 ).g, n = a * 0.6 + b * 0.4;
        vec3 c = mix( vec3( 0.006, 0.003, 0.04 ), vec3( 0.035, 0.012, 0.13 ), smoothstep( 0.25, 0.45, n ) );
        c = mix( c, vec3( 0.16, 0.03, 0.3 ), smoothstep( 0.5, 0.62, n ) * 0.8 ); c = mix( c, vec3( 0.62, 0.1, 0.42 ), smoothstep( 0.66, 0.84, n ) * 0.5 );
        c = mix( c, vec3( 0.03, 0.26, 0.4 ), smoothstep( 0.55, 0.8, b ) * smoothstep( 0.55, 0.35, a ) * 0.65 );
        gl_FragColor = vec4( c, 1.0 ); #include <colorspace_fragment>
      }`.replace(' #include', '\n#include'),
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), m); s.frustumCulled = false; s.renderOrder = -10;
  return s;
}

// ---------- Lichtsäule über der Krone ----------
export function beam() {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared,
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec2 vU; uniform float uTime; void main() {
      float f = ( 1.0 - vU.y ); f *= f; float s = 0.55 + 0.45 * smoothstep( 0.2, 0.8, sin( vU.x * 37.7 + uTime * 0.9 ) * 0.5 + 0.5 );
      gl_FragColor = vec4( vec3( 1.0, 0.82, 0.32 ) * f * s * 0.62, 1.0 ); }`,
  });
  return new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.85, 5.5, 32, 1, true).translate(0, 2.75, 0), m);
}

// ---------- Eis ----------
export const iceMat = (radius) => extend(new THREE.MeshLambertMaterial({ vertexColors: true }), 'ice', {
  uniforms: { uRad: radius }, pars: 'uniform float uRad;',
  color: `vec4 a = texture2D( uNoise, vW.xz * 0.05 ), b = texture2D( uNoise, vW.xz * 0.075 + 0.37 ); float up = step( -0.05, vW.y );
    vec3 c = mix( vec3( 0.5, 0.76, 0.93 ), vec3( 0.84, 0.95, 1.0 ), ss( 0.32, 0.5, a.g * 0.6 + b.r * 0.4 ) );
    float crack = 1.0 - ss( 0.0, 0.022, abs( a.r - b.g ) ); c = mix( c, vec3( 0.28, 0.55, 0.82 ), crack * 0.55 );
    float glide = ss( 0.93, 0.97, sin( ( vW.x + vW.z * 0.6 ) * 0.7 - cameraPosition.z * 0.1 ) ) * ss( 0.45, 0.6, a.b ); c = mix( c, vec3( 1.0 ), glide * 0.8 );
    c = mix( c, vec3( 1.0 ), ss( uRad - 0.5, uRad - 0.32, length( vW.xz ) + ( b.b - 0.5 ) * 0.25 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, c, up );`,
});

/** Leichte Struktur für Arenaböden, damit sie nicht wie bedrucktes Papier wirken. */
export const floorMat = (o) => extend(new THREE.MeshLambertMaterial(o), 'floor', {
  color: 'vec4 kN = texture2D( uNoise, vW.xz * 0.11 ); diffuseColor.rgb *= 0.92 + 0.1 * ss( 0.4, 0.55, kN.r ) + 0.06 * kN.b;',
});
