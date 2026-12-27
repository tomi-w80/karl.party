// Eigene Shader auf Basis der three.js-Materialien, damit Licht, Schatten und Nebel erhalten bleiben.
// Alle Modelle teilen sich ein Material: Jeder Eckpunkt nennt seine Lage im Texturstapel (siehe models.js).
import * as THREE from '/vendor/three.module.js';
import { rng } from '/shared/rules.js';
import { layers } from './models.js';

// ---------- Rauschtextur (kachelbar) für große Flecken, Wolken und das Auflösen ----------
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
export const SUN = new THREE.Vector3(-9, 14, 10).normalize();
const shared = {
  uTime: { value: 0 }, uNoise: { value: noiseTexture() }, uAlb: { value: layers.albedo }, uRel: { value: layers.relief },
  uSun: { value: SUN }, uSky: { value: new THREE.Color('#58b7f0') }, uHor: { value: new THREE.Color('#d9f3c4') }, uSunCol: { value: new THREE.Color('#fff') },
};
export const tickShaders = (t) => { shared.uTime.value = t; };
/** Himmelsfarben der gezeigten Welt, für Spiegelungen. */
export function setSky(top, horizon, sun) { shared.uSky.value.set(top); shared.uHor.value.set(horizon); shared.uSunCol.value.set(sun); }

// ---------- Grundgerüst ----------
const COMMON = 'varying vec3 vW; uniform float uTime; uniform sampler2D uNoise;\n#define ss smoothstep\n';
const FRAG = `uniform highp sampler2DArray uAlb, uRel; uniform vec3 uSun, uSky, uHor, uSunCol;
vec3 kEnv( vec3 r ) { return mix( mix( vec3( 0.16, 0.13, 0.11 ), uHor, ss( -0.25, 0.08, r.y ) ), uSky, ss( 0.05, 0.75, r.y ) ); }
// Relief ohne vorberechnete Tangenten: Achsen aus den Bildschirmableitungen
vec3 kBump( vec3 n, vec2 uv, vec2 m, float f ) {
  vec3 q0 = dFdx( - vViewPosition ), q1 = dFdy( - vViewPosition ); vec2 a = dFdx( uv ), b = dFdy( uv );
  vec3 x = cross( q1, n ), y = cross( n, q0 ), T = x * a.x + y * b.x, B = x * a.y + y * b.y; float d = max( dot( T, T ), dot( B, B ) );
  return d <= 0.0 ? n : normalize( n + ( T * m.x + B * m.y ) * inversesqrt( d ) * f ); }
`;
/**
 * Erweitert ein Standard- oder Lambert-Material.
 * vert: verändert `transformed` · color: verändert `diffuseColor` · bump: verändert `normal`
 * rough: setzt `roughnessFactor` · light: nach der Beleuchtung · out: verändert `outgoingLight`
 */
export function extend(m, key, { vpars = '', vert = '', pars = '', color = '', bump = '', rough = '', light = '', out = '', uniforms = {}, flat = false } = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COMMON}${vpars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 kW = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\nkW = instanceMatrix * kW;\n#endif\nvW = ( modelMatrix * kW ).xyz;');
    let f = s.fragmentShader.replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${COMMON}${FRAG}${pars}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`)
      .replace('#include <normal_fragment_maps>', bump)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`)
      .replace('#include <aomap_fragment>', light)
      .replace('#include <opaque_fragment>', `${out}\n#include <opaque_fragment>`);
    // Blätter: Normale nie umdrehen, sonst werden Rückseiten schwarz
    if (flat) f = f.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `karl-${key}`;
  return m;
}
const share = (m) => { m.shared = true; return m; };

// ---------- Material aller Modelle ----------
const WORLD = {
  vpars: 'attribute vec4 aTint; attribute vec2 aUv; attribute float aLayer; varying vec4 vTint; varying vec2 vUvK; varying float vLay;\n',
  vert: `vTint = vec4( pow( aTint.rgb, vec3( 2.2 ) ), aTint.a ); vUvK = aUv / 1024.0; vLay = aLayer;
    #ifdef USE_INSTANCING
    vTint.rgb *= 0.9 + 0.2 * fract( sin( dot( instanceMatrix[3].xz, vec2( 12.99, 78.23 ) ) ) * 437.58 );
    #endif\n`,
  pars: 'varying vec4 vTint; varying vec2 vUvK; varying float vLay; vec4 kRel;\n',
  color: `float kL = floor( vLay + 0.5 ), kMetal = step( 15.5, kL ), kGlow = step( 14.5, kL ) * ( 1.0 - kMetal ), kLay = kMetal > 0.5 ? 0.0 : kL;
    kRel = texture( uRel, vec3( vUvK, kLay ) ); diffuseColor.rgb *= texture( uAlb, vec3( vUvK, kLay ) ).rgb * vTint.rgb;`,
  bump: 'normal = kBump( normal, vUvK, kRel.xy * 2.0 - 1.0, 0.9 );',
  rough: 'roughnessFactor = kMetal > 0.5 ? 0.3 : kRel.b;',
  light: `reflectedLight.indirectDiffuse *= vTint.a; reflectedLight.directDiffuse *= 0.45 + 0.55 * vTint.a;
    if ( kMetal > 0.5 ) { vec3 kR = inverseTransformDirection( reflect( - normalize( vViewPosition ), normal ), viewMatrix ); reflectedLight.directDiffuse *= 0.35; reflectedLight.indirectDiffuse = diffuseColor.rgb * kEnv( kR ) * 1.15 * ( 0.4 + 0.6 * vTint.a ); reflectedLight.directSpecular *= diffuseColor.rgb * 9.0; }
    totalEmissiveRadiance += diffuseColor.rgb * kGlow * 1.7;`,
};
const std = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
export const worldMat = share(extend(std(), 'welt', WORLD));
/** Gespenster: halb durchsichtig, die Ränder leuchten von selbst. */
export const ghostMat = share(extend(std({ transparent: true, opacity: 0.86 }), 'geist', { ...WORLD,
  light: `${WORLD.light} float kG = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ); totalEmissiveRadiance += diffuseColor.rgb * ( vec3( 0.3, 0.42, 0.62 ) + vec3( 0.35, 0.6, 0.95 ) * kG * kG ); diffuseColor.a *= 0.55 + 0.45 * ss( 0.0, 0.5, vUvK.y * 0.0 + kG + 0.25 );`,
}));
/** Dunkelheit über dem Spielfeld von „Licht aus“. Jede Lampe: x, z, Richtung, Helligkeit. */
export function darkMat(n, half, reach) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    uniforms: { uLamp: { value: Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 0)) }, uMe: { value: new THREE.Vector4(0, 0, 0, 0) }, uAim: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec2 vP; uniform vec4 uLamp[ ${n} ]; uniform vec4 uMe; uniform float uAim;
      float cone( vec2 o, float dir, float soft ) { vec2 d = vP - o; float l = length( d ), a = atan( d.x, d.y ) - dir; a = abs( atan( sin( a ), cos( a ) ) );
        return max( smoothstep( ${(half + 0.04).toFixed(3)}, ${(half - 0.07).toFixed(3)}, a ) * smoothstep( ${reach.toFixed(2)}, ${(reach - 1).toFixed(2)}, l ) * ( 1.0 - 0.35 * l / ${reach.toFixed(2)} ), smoothstep( 1.0, 0.2, l ) * soft ); }
      void main() { float warm = 0.0, dim = uMe.w * 0.72 * smoothstep( 2.3, 0.3, length( vP - uMe.xy ) ); for ( int i = 0; i < ${n}; i ++ ) if ( uLamp[ i ].w > 0.01 ) warm = max( warm, uLamp[ i ].w * cone( uLamp[ i ].xy, uLamp[ i ].z, 1.0 ) );
        dim = max( dim, uAim * uMe.w * 0.3 * cone( uMe.xy, uMe.z, 0.0 ) ); float a = 0.94 * ( 1.0 - max( warm, dim ) ); gl_FragColor = vec4( vec3( 0.02, 0.025, 0.07 ) * a + vec3( 0.34, 0.27, 0.13 ) * warm, a ); }`,
  });
}
/** Pflanzen: biegen sich im Wind, je höher, desto stärker. */
export const windMat = share(extend(std({ side: THREE.DoubleSide }), 'wind', {
  ...WORLD, flat: true,
  vert: `${WORLD.vert}
    #ifdef USE_INSTANCING
    vec2 kP = instanceMatrix[3].xz; float kB = max( 0.0, transformed.y ); kB = min( kB * kB, 5.0 );
    transformed.x += ( sin( uTime * 1.5 + kP.x * 0.6 + kP.y * 0.4 ) * 0.02 + sin( uTime * 3.7 + kP.x * 2.0 + position.z * 3.0 ) * 0.007 ) * kB;
    transformed.z += cos( uTime * 1.2 + kP.y * 0.7 + position.x * 2.0 ) * 0.013 * kB;
    #endif`,
  // Durchscheinendes Laub im Gegenlicht
  light: `${WORLD.light} reflectedLight.directDiffuse += diffuseColor.rgb * uSunCol * 0.16 * vTint.a * step( 10.5, kL ) * step( kL, 11.5 );`,
}));
/** Lack: glatte Oberfläche mit leichter Himmelsspiegelung, für Spielfiguren und Felder. */
const GLOSS = 'float kF = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 4.0 ); outgoingLight += kEnv( inverseTransformDirection( reflect( - normalize( vViewPosition ), normal ), viewMatrix ) ) * ( 0.035 + 0.4 * kF );';
export const lacquer = (o = {}) => extend(std({ roughness: 0.32, ...o }), 'lack', { out: GLOSS });

/** Baut eine Geometrie so um, dass sie das gemeinsame Material nutzen kann. */
export function dress(g, layer, tint = '#ffffff', scale = 1) {
  const f = g.index ? g.toNonIndexed() : g, P = f.attributes.position, N = f.attributes.normal, n = P.count, c = new THREE.Color(tint).convertLinearToSRGB(), T = new Float32Array(n * 4), U = new Float32Array(n * 2), L = new Float32Array(n).fill(layer);
  for (let i = 0; i < n; i++) {
    const x = Math.abs(N.getX(i)), y = Math.abs(N.getY(i)), z = Math.abs(N.getZ(i)), top = y >= x && y >= z; T.set([c.r, c.g, c.b, 1], i * 4);
    U.set([(top || z > x ? P.getX(i) : P.getZ(i)) * scale * 1024, (top ? P.getZ(i) : P.getY(i)) * scale * 1024], i * 2);
  }
  f.setAttribute('aTint', new THREE.BufferAttribute(T, 4)); f.setAttribute('aUv', new THREE.BufferAttribute(U, 2)); f.setAttribute('aLayer', new THREE.BufferAttribute(L, 1));
  return f;
}

// ---------- Auflösen (Wurmloch) ----------
/** Hängt einen Auflöse-Effekt an ein Material. amount.value: 0 ganz da, 1 ganz weg. */
export function dissolve(m, amount) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uGone: amount });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n#define ss smoothstep\nvarying vec3 vO; uniform float uGone; uniform sampler2D uNoise;\n${m.isMeshStandardMaterial ? FRAG : ''}`)
      .replace('#include <opaque_fragment>', `${m.isMeshStandardMaterial ? GLOSS : ''} float kN = texture2D( uNoise, vO.xy * 0.45 + vO.z * 0.2 ).r * 0.96 + 0.04; if ( kN < uGone ) discard;
        outgoingLight = mix( outgoingLight, vec3( 0.35, 1.0, 0.85 ), step( 0.001, uGone ) * ( 1.0 - ss( 0.0, 0.12, kN - uGone ) ) );\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'karl-dissolve';
  return m;
}

// ---------- Gelände ----------
const L = { grass: 1, sand: 2, rock: 3, snow: 4, path: 5, stone: 6, crop: 12, planks: 13, water: 14, metal: 16 };
const CLOUD = (k) => `diffuseColor.rgb *= 1.0 - ${k} * ss( 0.5, 0.75, texture2D( uNoise, vW.xz * 0.014 + uTime * vec2( 0.005, 0.0025 ) ).g );`;
/** Tischdecke: kariertes Leinen, auf dem Weg liegt verstreutes Mehl. */
const clothMat = (w) => extend(std(), `land-${w.id}`, {
  vpars: 'attribute float aPath; varying float vPath;', vert: 'vPath = aPath;',
  uniforms: { uHell: { value: new THREE.Color(w.cloth[0]) }, uKaro: { value: new THREE.Color(w.cloth[1]) } }, pars: 'varying float vPath; uniform vec3 uHell, uKaro; vec4 kRel; vec2 kUv;',
  color: `vec2 p = vW.xz; vec4 n1 = texture2D( uNoise, p * 0.045 ), n2 = texture2D( uNoise, p * 0.23 );
    // Karo aus zwei Streifenrichtungen, wo sie sich kreuzen, ist es doppelt so kräftig
    vec2 q = p * 0.42, w = fwidth( q ) + 0.012, k = abs( fract( q ) - 0.5 ), s = ss( 0.25 - w, 0.25 + w, k ), fd = 0.86 + 0.14 * step( 0.5, fract( p.yx * 9.0 ) );
    vec3 c = mix( uHell, uKaro, dot( s * fd, vec2( 0.46 ) ) ); vec2 li = ss( 0.012 + w, vec2( 0.012 ), abs( k - 0.02 ) ); c = mix( c, uKaro * 0.86, max( li.x, li.y ) * 0.4 );
    kUv = p * 1.3; vec3 tx = texture( uAlb, vec3( kUv, 10.0 ) ).rgb; float lu = dot( tx, vec3( 0.34 ) ); c *= 0.8 + 0.32 * lu; c *= 0.9 + 0.2 * n1.r; kRel = texture( uRel, vec3( kUv, 10.0 ) ); kRel.xy = mix( vec2( 0.5 ), kRel.xy, 0.45 );
    float m = 1.0 - ss( 0.35, 1.25, vPath + ( n2.r - 0.5 ) * 1.5 ); m = max( m, ss( 0.66, 0.8, n2.g ) * ( 1.0 - ss( 1.0, 2.3, vPath ) ) * 0.7 );
    c = mix( c, texture( uAlb, vec3( p * 0.7, 4.0 ) ).rgb * vec3( 1.02, 0.985, 0.93 ), m * 0.93 ); kRel = mix( kRel, texture( uRel, vec3( p * 0.7, 4.0 ) ), m );
    diffuseColor.rgb = c;`,
  bump: 'normal = kBump( normal, kUv, kRel.xy * 2.0 - 1.0, 0.8 );', rough: 'roughnessFactor = 0.95;',
  light: 'float kAo = 0.84 + 0.16 * ss( 0.0, 1.2, vPath ); reflectedLight.indirectDiffuse *= kAo;',
});
/** Mischt Rasen, Sand, Weg, Fels und Schnee nach Neigung, Höhe und Abstand zum Weg. */
export function terrainMat(w) {
  if (w.cloth) return clothMat(w);
  const sand = w.id === 'nordsee', g = w.tint || '#ffffff';
  return extend(std(), `land-${w.id}`, {
    vpars: 'attribute float aPath; varying float vPath; varying vec3 vN;', vert: 'vPath = aPath; vN = normal;',
    uniforms: { uTint: { value: new THREE.Color(g) }, uRock: { value: new THREE.Color(w.rock || '#ffffff') } }, pars: 'varying float vPath; varying vec3 vN; uniform vec3 uTint, uRock; vec4 kRel; vec2 kUv;',
    color: `vec3 kN = normalize( vN ); vec2 p = vW.xz; vec4 n1 = texture2D( uNoise, p * 0.045 ), n2 = texture2D( uNoise, p * 0.23 ); float wob = n2.r - 0.5;
      // Grund: zwei Maßstäbe gegen sichtbare Wiederholung
      kUv = p * 0.52; vec3 c = texture( uAlb, vec3( kUv, ${sand ? 2 : 1}.0 ) ).rgb; c = mix( c, texture( uAlb, vec3( p.yx * 0.171 + 0.3, ${sand ? 2 : 1}.0 ) ).rgb, 0.42 ) * uTint; kRel = texture( uRel, vec3( kUv, ${sand ? 2 : 1}.0 ) );
      ${sand
        ? `float gr = ss( 0.62, 0.95, vW.y + n1.r * 0.45 + wob * 0.5 ); vec3 g = texture( uAlb, vec3( p * 0.55, 1.0 ) ).rgb * vec3( 1.12, 1.05, 0.72 ); c = mix( c, g, gr * 0.9 ); kRel = mix( kRel, texture( uRel, vec3( p * 0.55, 1.0 ) ), gr );`
        : 'c *= mix( vec3( 0.84, 0.92, 0.8 ), vec3( 1.16, 1.1, 0.94 ), ss( 0.3, 0.7, n1.r ) ) * ( 0.86 + 0.28 * n1.g );'}
      ${w.snowAt ? `float sn = ss( ${(w.snowAt - 0.35).toFixed(2)}, ${(w.snowAt + 0.35).toFixed(2)}, vW.y + wob * 1.1 + ( n1.r - 0.5 ) * 0.9 ); vec2 su = p * 0.3; c = mix( c, texture( uAlb, vec3( su, 4.0 ) ).rgb * ( 0.93 + 0.07 * n1.g ), sn ); kRel = mix( kRel, texture( uRel, vec3( su, 4.0 ) ), sn );` : 'float sn = 0.0;'}
      // Ausgetretener Weg
      float kT = ( 1.0 - ss( 0.5, 0.98, vPath + wob * 0.75 ) ) * mix( 1.0, 0.8, sn ); vec3 pt = texture( uAlb, vec3( p * 0.6, 5.0 ) ).rgb * ${sand ? 'vec3( 1.18, 1.12, 1.0 )' : 'vec3( 1.12 )'}; c = mix( c, pt, kT * 0.92 ); kRel = mix( kRel, texture( uRel, vec3( p * 0.6, 5.0 ) ), kT );
      // Hänge: Fels, von der Seite aufgetragen
      float kS = ss( 0.1, 0.3, 1.0 - kN.y + wob * 0.16 ${sand ? '- 0.12' : ''} ); vec2 ru = ( abs( kN.x ) > abs( kN.z ) ? vW.zy : vW.xy ) * vec2( 0.42, 0.5 ); vec3 rk = texture( uAlb, vec3( ru, 3.0 ) ).rgb * uRock * ( 0.75 + 0.4 * n1.g );
      c = mix( c, rk, kS ); kRel = mix( kRel, texture( uRel, vec3( ru, 3.0 ) ), kS ); if ( kS > 0.5 ) kUv = ru;
      ${sand ? 'float wet = 1.0 - ss( -0.4, 0.02, vW.y + wob * 0.2 ); c *= mix( vec3( 1.0 ), vec3( 0.62, 0.58, 0.52 ), wet ); kRel.b = mix( kRel.b, 0.35, wet );' : ''}
      diffuseColor.rgb = c; ${w.id === 'burg' ? '' : CLOUD('0.2')}`,
    bump: 'normal = kBump( normal, kUv, kRel.xy * 2.0 - 1.0, 0.95 );', rough: 'roughnessFactor = kRel.b;',
    light: 'float kAo = 0.82 + 0.18 * ss( 0.0, 1.2, vPath ); reflectedLight.indirectDiffuse *= kAo;',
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
/** Maße der Felder, auch für die Bäume an den Feldrändern. */
export const FIELD = { w: 13, h: 9.5, cos: 0.955, sin: 0.296, shift: 5 };
const SEA = {
  // Wasser: Tiefe schluckt Licht, Wellen spiegeln Himmel und Sonne, am Ufer bricht Schaum.
  water: `vec2 w1 = texture( uRel, vec3( p * 0.085 + uTime * vec2( 0.012, 0.007 ), 14.0 ) ).xy, w2 = texture( uRel, vec3( p.yx * 0.21 - uTime * vec2( 0.017, 0.011 ), 14.0 ) ).xy, w3 = texture( uRel, vec3( p * 0.021 + uTime * 0.0025, 14.0 ) ).xy;
    float calmF = 1.0 / ( 1.0 + far * 0.018 ); vec2 wv = ( ( w1 + w2 ) - 1.0 ) * 0.42 * calmF + ( w3 - 0.5 ) * 0.3; kNor = normalize( vec3( - wv.x, 1.0, - wv.y ) );
    float d = max( 0.0, depth + ( w1.x - 0.5 ) * 0.12 ), ab = 1.0 - exp( - d * 1.5 ); vec3 c = mix( uA, uB, ab ); c *= 0.86 + 0.28 * n0.r;
    float e = depth + ( n0.g - 0.5 ) * 0.22, tx = texture( uAlb, vec3( p * 0.33 + wv * 0.3, 14.0 ) ).r, tide = 0.5 + 0.5 * sin( uTime * 0.8 + n0.r * 9.0 );
    float foam = ss( 0.16 + 0.1 * tide, 0.0, e ) * ( 0.55 + 0.45 * tx ) + ss( 0.62, 0.2, e ) * ss( 0.12, 0.3, e ) * tx * ss( 0.3, 0.9, sin( e * 11.0 + uTime * 1.1 ) ) * 0.8;
    foam = saturate( foam ); c = mix( c, uC, foam ); kA = mix( 0.5 + 0.5 * ab, 1.0, foam ); kFoam = foam; kWet = 1.0;`,
  // Felder und Wiesen rund um die Kleingartenanlage, an den Rändern Hecken
  fields: `vec2 q = mat2( ${FIELD.cos}, ${FIELD.sin}, -${FIELD.sin}, ${FIELD.cos} ) * p, g = vec2( ${FIELD.w.toFixed(1)}, ${FIELD.h.toFixed(1)} ); q.x += step( 1.0, mod( floor( q.y / g.y ), 2.0 ) ) * ${FIELD.shift.toFixed(1)};
    vec2 id = floor( q / g ), f = fract( q / g ) * g; float h = fract( sin( dot( id, vec2( 12.99, 78.23 ) ) ) * 437.58 ); vec2 cu = h > 0.72 ? q.yx : q; float lay = h < 0.45 ? 1.0 : 12.0; vec2 tu = lay < 2.0 ? p * 0.4 : cu * 0.26;
    vec3 c = texture( uAlb, vec3( tu, lay ) ).rgb; if ( lay < 2.0 ) c = mix( c, texture( uAlb, vec3( p.yx * 0.13, 1.0 ) ).rgb, 0.4 ); kR2 = texture( uRel, vec3( tu, lay ) );
    c *= h < 0.45 ? mix( uA, uB, h * 2.2 ) : h < 0.72 ? uC : uD; c *= 0.8 + 0.4 * n0.r; float e = min( min( f.x, g.x - f.x ), min( f.y, g.y - f.y ) ) + ( n1.r - 0.5 ) * 0.7; vec3 hd = texture( uAlb, vec3( p * 0.5, 1.0 ) ).rgb;
    c = mix( hd * vec3( 0.62, 0.72, 0.5 ), c, ss( 0.25, 0.65, e ) ); c *= mix( 0.5, 1.0, ss( 0.0, 1.6, depth ) ); kUv = tu;`,
  // Küchentisch: breite geölte Bohlen, dicht an der Decke liegt ihr Schatten
  table: `vec2 q = p.yx * vec2( 0.055, 0.13 ); float pl = floor( q.y ), h = fract( sin( pl * 91.7 ) * 437.58 ), fy = fract( q.y ); vec2 tu = vec2( p.x * 0.17 + h * 3.0, p.y * 0.05 + h * 7.0 );
    vec3 c = texture( uAlb, vec3( tu, 7.0 ) ).rgb; kR2 = texture( uRel, vec3( tu, 7.0 ) ); c *= mix( uA, uD, h ) * ( 0.82 + 0.36 * n0.r ); c *= 0.45 + 0.55 * ss( 0.0, 0.018 + far * 0.0006, min( fy, 1.0 - fy ) );
    c *= mix( 0.4, 1.0, ss( 0.0, 0.75, depth ) ); kUv = tu;`,
  // Wolkenmeer: weiche Ballen, von der Sonnenseite beleuchtet
  clouds: `vec2 dr = uTime * vec2( 0.0028, 0.0009 ); vec2 l = vec2( -0.012, 0.013 );
    #define KD( q ) ( texture2D( uNoise, ( q ) * 0.016 + dr ).r * 0.62 + texture2D( uNoise, ( q ) * 0.043 - dr * 1.4 ).g * 0.28 + texture2D( uNoise, ( q ) * 0.12 + dr ).r * 0.1 )
    float n = KD( p ), nl = KD( p + vec2( -1.1, 1.2 ) ), nl2 = KD( p + vec2( -3.2, 3.5 ) ), up = 0.22 * ( 1.0 - ss( 0.0, 2.2, depth ) ); n += up; float cov = ss( 0.36, 0.6, n ), lit = saturate( 0.62 + ( n - nl - up ) * 3.2 + ( n - nl2 - up ) * 1.5 );
    vec3 c = mix( uB, mix( uA, uC, lit ), cov );`,
};
/** kind: water | fields | clouds. floes: Liste (x, z, Radius) für Schaum um bewegliche Inseln. */
export function seaMat(kind, colors, haze, { hm = null, floes = 0, opacity = null } = {}) {
  const u = { uMap: { value: hm?.map ?? NOMAP }, uArea: { value: hm?.area ?? new THREE.Vector4(1, 1, 1, 1) }, uHaze: { value: new THREE.Color(haze) }, uFog: { value: new THREE.Vector2(40, 150) }, uFloe: { value: Array.from({ length: Math.max(1, floes) }, () => new THREE.Vector3(0, 0, -99)) } };
  ['uA', 'uB', 'uC', 'uD'].forEach((k, i) => { u[k] = { value: new THREE.Color(colors[i] ?? colors[0]) }; });
  const water = kind === 'water';
  const m = extend(std({ transparent: water, roughness: 0.95 }), `sea-${kind}-${!!hm}-${floes}-${opacity}`, {
    uniforms: u, pars: `uniform vec3 uA, uB, uC, uD, uHaze; uniform sampler2D uMap; uniform vec4 uArea; uniform vec2 uFog; uniform vec3 uFloe[ ${Math.max(1, floes)} ]; float kFar, kFoam = 0.0, kWet = 0.0; vec3 kNor = vec3( 0.0, 1.0, 0.0 ); vec4 kR2 = vec4( 0.5, 0.5, 0.9, 1.0 ); vec2 kUv = vec2( 0.0 );`,
    color: `vec2 p = vW.xz; kUv = p; float far = length( cameraPosition - vW ), depth = 9.0, kA = 1.0; kFar = far; vec4 n0 = texture2D( uNoise, p * 0.018 ), n1 = texture2D( uNoise, p * 0.12 );
      ${hm ? 'vec2 hu = p / uArea.xy + 0.5; if ( hu.x > 0.0 && hu.x < 1.0 && hu.y > 0.0 && hu.y < 1.0 ) depth = vW.y - texture2D( uMap, ( hu * ( uArea.zw - 1.0 ) + 0.5 ) / uArea.zw ).r; depth = mix( depth, 9.0, ss( 0.36, 0.47, max( abs( hu.x - 0.5 ), abs( hu.y - 0.5 ) ) ) );' : ''}
      ${floes ? `for ( int i = 0; i < ${floes}; i ++ ) depth = min( depth, ( length( p - uFloe[ i ].xy ) - uFloe[ i ].z ) * 0.8 );` : ''}
      ${SEA[kind]} diffuseColor = vec4( c, ${opacity ?? 'kA'} ); ${['clouds', 'table'].includes(kind) ? '' : CLOUD('0.16')}`,
    bump: water ? 'normal = normalize( ( viewMatrix * vec4( kNor, 0.0 ) ).xyz );' : ['fields', 'table'].includes(kind) ? 'normal = kBump( normal, kUv, kR2.xy * 2.0 - 1.0, 0.8 );' : '',
    rough: water ? 'roughnessFactor = 0.9;' : '',
    out: `${water ? `vec3 kV = normalize( cameraPosition - vW ), kR = reflect( - kV, kNor ); kR.y = abs( kR.y ); float kF = 0.03 + 0.97 * pow( 1.0 - saturate( dot( kNor, kV ) ), 5.0 ), kSp = pow( saturate( dot( kR, uSun ) ), 220.0 );
      outgoingLight = mix( outgoingLight, kEnv( kR ), saturate( kF * 1.25 ) * ( 1.0 - kFoam ) ) + uSunCol * kSp * 2.6 * ( 1.0 - kFoam );` : ''}
      outgoingLight = mix( outgoingLight, uHaze, 0.8 * ss( uFog.x, uFog.y, kFar ) );`,
  });
  m.fog = false; m.uniformsKarl = u;
  return m;
}

/** Umgebung einer Welt als große Fläche. */
export function surroundings(w, hm = null) {
  const s = w.sea, m = new THREE.Mesh(new THREE.CircleGeometry(260, 40).rotateX(-Math.PI / 2), seaMat(s.kind, s.colors, w.sky[1], { hm }));
  m.position.y = s.y; m.receiveShadow = ['fields', 'table'].includes(s.kind);
  return m;
}
/** Weltraum: Staubwolken und Sterne verschiedener Helligkeit. */
export function nebula() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: shared,
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform float uTime; uniform sampler2D uNoise;
      float h3( vec3 p ) { return fract( sin( dot( p, vec3( 12.99, 78.23, 37.7 ) ) ) * 4375.8 ); }
      float stars( vec3 d, float s, float k ) { vec3 q = d * s, i = floor( q ), f = fract( q ) - 0.5; float h = h3( i ); vec3 o = ( vec3( h3( i + 3.1 ), h3( i + 7.7 ), h3( i + 1.9 ) ) - 0.5 ) * 0.6; return step( k, h ) * smoothstep( 0.11, 0.0, length( f - o ) ) * ( 0.35 + 0.65 * h3( i + 5.0 ) ); }
      float cl( vec3 d, float s ) { vec3 w = abs( d ); w = w * w * w; w /= w.x + w.y + w.z; return texture2D( uNoise, d.zy * s ).r * w.x + texture2D( uNoise, d.xz * s + 0.3 ).r * w.y + texture2D( uNoise, d.xy * s + 0.7 ).r * w.z; }
      void main() { vec3 d = normalize( vD );
        float a = cl( d, 0.55 ), b = cl( d + a * 0.12, 1.3 ), n = a * 0.62 + b * 0.38, dust = cl( d + 0.4, 2.1 );
        vec3 c = mix( vec3( 0.003, 0.003, 0.012 ), vec3( 0.014, 0.012, 0.045 ), smoothstep( 0.3, 0.5, n ) );
        c += vec3( 0.12, 0.035, 0.17 ) * pow( smoothstep( 0.44, 0.8, n ), 1.6 ) * 1.5 + vec3( 0.32, 0.09, 0.14 ) * pow( smoothstep( 0.58, 0.88, n ), 2.0 ) * 1.4 + vec3( 0.008, 0.04, 0.08 ) * smoothstep( 0.45, 0.8, n ) * smoothstep( 0.6, 0.35, b );
        c *= 0.45 + 0.75 * smoothstep( 0.3, 0.6, dust );
        c += vec3( 1.0, 0.95, 0.88 ) * stars( d, 42.0, 0.93 ) + vec3( 0.75, 0.85, 1.0 ) * stars( d.zxy, 95.0, 0.9 ) * 0.6;
        gl_FragColor = vec4( c, 1.0 );
        #include <colorspace_fragment>
      }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), m); s.frustumCulled = false; s.renderOrder = -10;
  return s;
}
/** Dünne Lufthülle um einen Planeten. */
export function atmosphere(r, color) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, uSun: shared.uSun },
    vertexShader: 'varying vec3 n, v, w; void main() { vec4 p = modelViewMatrix * vec4( position, 1.0 ); n = normalize( normalMatrix * normal ); w = normalize( mat3( modelMatrix ) * normal ); v = normalize( - p.xyz ); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 n, v, w; uniform vec3 c, uSun; void main() { float f = pow( clamp( - dot( normalize( n ), normalize( v ) ) * 1.9, 0.0, 1.0 ), 2.4 ); gl_FragColor = vec4( c * f * ( 0.25 + 0.75 * smoothstep( -0.3, 0.6, dot( w, uSun ) ) ), 1.0 ); }',
  });
  return new THREE.Mesh(new THREE.SphereGeometry(r * 1.13, 40, 28), m);
}

// ---------- Lichtsäule über der Krone ----------
export function beam() {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared,
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec2 vU; uniform float uTime; void main() {
      float f = ( 1.0 - vU.y ); f *= f; float s = 0.55 + 0.45 * smoothstep( 0.2, 0.8, sin( vU.x * 37.7 + uTime * 0.9 ) * 0.5 + 0.5 );
      gl_FragColor = vec4( vec3( 1.0, 0.82, 0.32 ) * f * s * 0.4, 1.0 ); }`,
  });
  return new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.85, 5.5, 32, 1, true).translate(0, 2.75, 0), m);
}

// ---------- Böden der Minispiele ----------
/** Eisscholle: klares Eis mit Rissen, außen Schnee. */
export const iceMat = (radius) => extend(std(), 'ice', {
  uniforms: { uRad: radius }, pars: 'uniform float uRad; vec4 kRel; vec2 kUv; float kIce;',
  color: `kUv = vW.xz * 0.3; vec4 a = texture2D( uNoise, vW.xz * 0.05 ), b = texture2D( uNoise, vW.xz * 0.075 + 0.37 ), f = texture2D( uNoise, vW.xz * 0.21 ); float up = step( -0.05, vW.y ), r = length( vW.xz ) + ( b.r - 0.5 ) * 0.9;
    float sn = max( ss( uRad - 1.1, uRad - 0.5, r ), ss( 0.56, 0.72, a.g * 0.6 + f.r * 0.4 ) ), crack = 1.0 - ss( 0.0, 0.016, abs( a.r - b.g ) ), fine = 1.0 - ss( 0.0, 0.02, abs( f.r - f.g ) );
    vec3 c = mix( vec3( 0.17, 0.42, 0.58 ), vec3( 0.42, 0.68, 0.79 ), a.r * 0.6 + f.g * 0.4 ); c = mix( c, vec3( 0.86, 0.95, 1.0 ), max( crack * 0.75, fine * 0.22 ) ); c = mix( c, texture( uAlb, vec3( kUv, 4.0 ) ).rgb, sn );
    vec3 side = mix( vec3( 0.2, 0.52, 0.68 ), vec3( 0.72, 0.89, 0.95 ), ss( -0.9, -0.05, vW.y ) ) * ( 0.75 + 0.5 * texture2D( uNoise, vec2( atan( vW.x, vW.z ) * 2.0, vW.y * 0.4 ) ).r );
    diffuseColor.rgb = mix( side, c, up ); kRel = texture( uRel, vec3( kUv, 4.0 ) ); kIce = up * ( 1.0 - sn );`,
  bump: 'normal = kBump( normal, kUv, ( kRel.xy * 2.0 - 1.0 ) * ( 1.0 - kIce ), 1.0 );', rough: 'roughnessFactor = mix( 0.75, 0.16, kIce );',
  out: 'vec3 kR = inverseTransformDirection( reflect( - normalize( vViewPosition ), normal ), viewMatrix ); outgoingLight = mix( outgoingLight, kEnv( kR ), kIce * 0.16 );',
});
/** Lava: dunkle Kruste, darunter fließende Glut. */
export const lavaMat = (scale = 0.09, o = {}) => extend(std({ roughness: 0.9, ...o }), `lava-${scale}`, {
  pars: 'float kHot;',
  color: `vec2 q = vW.xz * float( ${scale} ), fl = uTime * vec2( 0.006, 0.0035 ); vec4 a = texture2D( uNoise, q + fl ), b = texture2D( uNoise, q * 2.3 - fl * 1.7 + a.rg * 0.12 ); float v = abs( a.r - b.g );
    kHot = 1.0 - ss( 0.02, 0.24, v ); kHot = max( kHot, ss( 0.62, 0.85, b.r ) * 0.8 ) * ( 0.82 + 0.18 * sin( uTime * 1.7 + a.g * 20.0 ) ); diffuseColor.rgb = mix( vec3( 0.045, 0.02, 0.018 ), vec3( 0.5, 0.06, 0.01 ), kHot );`,
  light: 'totalEmissiveRadiance += mix( vec3( 0.16, 0.012, 0.0 ), mix( vec3( 1.1, 0.16, 0.01 ), vec3( 1.7, 0.85, 0.2 ), ss( 0.55, 1.0, kHot ) ), ss( 0.05, 0.75, kHot ) );',
});
/** Fahne, die am linken Rand befestigt ist. */
export const flagMat = (o = {}) => extend(std({ side: THREE.DoubleSide, ...o }), 'fahne', { vert: 'float kX = position.x; vec3 kO = modelMatrix[3].xyz; transformed.z += ( sin( uTime * 5.2 - kX * 5.0 + kO.x ) * 0.11 + sin( uTime * 8.3 - kX * 9.0 + kO.z ) * 0.03 ) * min( 1.0, kX * 1.6 ); transformed.y -= kX * kX * 0.1;' });
/** Seifenblase für das Schutzschild. */
export const bubbleMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 1 } },
  vertexShader: 'varying vec3 n, v; void main() { vec4 p = modelViewMatrix * vec4( position, 1.0 ); n = normalize( normalMatrix * normal ); v = normalize( - p.xyz ); gl_Position = projectionMatrix * p; }',
  fragmentShader: 'varying vec3 n, v; uniform float uA; void main() { float f = pow( 1.0 - abs( dot( normalize( n ), normalize( v ) ) ), 2.0 ); gl_FragColor = vec4( mix( vec3( 0.15, 0.45, 1.0 ), vec3( 0.7, 1.0, 0.95 ), f ) * ( 0.12 + f ) * uA, 1.0 ); }',
});
/** Boden mit Material aus dem Stapel; map oder color färben ihn ein. */
export const floorMat = (o, layer = L.grass, scale = 0.5, gain = 1) => extend(std(o), `floor-${layer}-${scale}-${gain}`, {
  pars: 'vec4 kRel; vec2 kUv;',
  color: `kUv = vW.xz * float( ${scale} ); kRel = texture( uRel, vec3( kUv, ${layer}.0 ) ); diffuseColor.rgb *= texture( uAlb, vec3( kUv, ${layer}.0 ) ).rgb * float( ${gain} ) * ( 0.86 + 0.28 * texture2D( uNoise, vW.xz * 0.06 ).r );`,
  bump: 'normal = kBump( normal, kUv, kRel.xy * 2.0 - 1.0, 0.95 );', rough: 'roughnessFactor = kRel.b;',
});
export { L as LAYER };
