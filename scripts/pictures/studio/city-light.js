/** What the city looks like: sky, sun and haze, walls and their windows, the sea, the street lamps. */
import * as THREE from "three";

import { MADE_OF } from "./city-shapes.js";
import { NOISE, RAD } from "./page.js";

const colour = (hex) => new THREE.Color(hex);

/** Values that all materials share. */
export function lightOf(light, eye, width, height) {
  const [direction, up] = light.sun.map((degrees) => degrees * RAD);
  return {
    uEye: { value: eye },
    uSun: {
      value: new THREE.Vector3(
        Math.sin(direction) * Math.cos(up),
        Math.sin(up),
        -Math.cos(direction) * Math.cos(up),
      ),
    },
    uZenith: { value: colour(light.zenith) },
    uHorizon: { value: colour(light.horizon) },
    uAnti: { value: colour(light.anti) },
    uMidSun: { value: colour(light.mid) },
    uMidAway: { value: colour(light.midAway) },
    uRise: { value: light.rise },
    uLow: { value: light.low },
    uGlow: { value: colour(light.glow).multiplyScalar(light.glowPower) },
    uSpread: { value: light.spread ?? 1 },
    uDisc: { value: light.disc ?? 0 },
    uCloud: { value: light.cloud },
    uCloudLight: { value: colour(light.cloudLight) },
    uCloudDark: { value: colour(light.cloudDark) },
    uSunLight: { value: colour(light.sunLight).multiplyScalar(light.sunPower) },
    uSkyPower: { value: light.skyPower },
    uWarm: { value: colour("#ffb765") },
    uLit: { value: light.lit },
    uLamp: { value: light.lamps },
    uHaze: { value: light.haze },
    uSeaDeep: { value: colour(light.sea) },
    uView: { value: new THREE.Vector2(width, height) },
    // These change with each pass.
    uLight: { value: new THREE.Vector3() },
    uSunMap: { value: null },
    uSunMat: { value: null },
    uSkyMap: { value: null },
    uSkyMat: { value: null },
    uMirror: { value: null },
    uFlip: { value: 0 },
    uPhase: { value: 0 },
  };
}

const LIGHT = /* glsl */ `
  uniform vec3 uEye, uSun, uLight, uZenith, uHorizon, uAnti, uMidSun, uMidAway, uGlow, uSunLight;
  uniform vec3 uCloudLight, uCloudDark, uWarm, uSeaDeep;
  uniform float uRise, uLow, uSpread, uDisc, uCloud, uSkyPower, uLit, uLamp, uHaze, uFlip, uPhase;
  uniform vec2 uView;
  uniform sampler2D uSunMap, uSkyMap, uMirror;
  uniform mat4 uSunMat, uSkyMat;
  ${NOISE}

  // The sky in one direction: brighter and warmer near the sun, thin clouds in long bands.
  vec3 skyOf(vec3 d, float disc) {
    float h = max(d.y, 0.);
    float a = dot(normalize(d.xz + 1e-5), normalize(uSun.xz)) * .5 + .5;
    vec3 rim = mix(uAnti, uHorizon, smoothstep(0., 1., a));
    vec3 c = mix(rim, mix(uMidAway, uMidSun, smoothstep(.1, 1., a)), 1. - exp(-h * uLow));
    c = mix(c, uZenith, 1. - exp(-h * uRise));
    float s = max(dot(d, uSun), 0.);
    c += uGlow * (pow(s, 6.) * .10 + pow(s, 60.) * .16 * uSpread + pow(s, 700.) * .5 * uSpread)
      * exp(-h * 1.5);
    c += disc * uDisc * vec3(1., .82, .52) * smoothstep(.99993, .99996, s);
    if (uCloud > 0. && d.y > .012) {
      vec2 q = mat2(.86, -.5, .5, .86) * d.xz / (d.y + .09);
      float f = vn(q * vec2(.55, 2.6) + 7.) * .5 + vn(q * vec2(1.3, 5.6) + 3.) * .3
        + vn(q * vec2(3.1, 12.) + 11.) * .2;
      float m = smoothstep(.50, .86, f) * smoothstep(.012, .10, d.y) * (1. - smoothstep(.42, .8, d.y));
      c = mix(c, mix(uCloudDark, uCloudLight, clamp(a * a * .75 + f * .25, 0., 1.)), m * uCloud);
    }
    return c;
  }
  vec3 sky(vec3 d) {
    return skyOf(d, 1.);
  }

  float reached(sampler2D map, mat4 matrix, vec3 p, vec3 n) {
    vec4 c = matrix * vec4(p + n * 2.5, 1.);
    vec3 s = c.xyz / c.w * .5 + .5;
    if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1.) return 1.;
    return step(s.z - .0006, texture2D(map, s.xy).r);
  }
  // Sunlight, and the light from the one part of the sky that this pass looks at.
  vec3 lightOn(vec3 p, vec3 n) {
    vec3 c = vec3(0.);
    float sun = max(dot(n, uSun), 0.);
    if (sun > 0. && uSunLight.r + uSunLight.g > 0.) c += uSunLight * sun * reached(uSunMap, uSunMat, p, n);
    float open = max(dot(n, uLight), 0.);
    if (open > 0.) c += sky(uLight) * uSkyPower * 2. * open * reached(uSkyMap, uSkyMat, p, n);
    return c;
  }
  // The farther away, the more of the sky's colour lies over it.
  vec3 haze(vec3 c, vec3 p) {
    vec3 v = p - uEye;
    float d = length(v);
    vec3 dir = v / d;
    dir.y = max(dir.y, .015);
    float t = 1. - exp(-d * uHaze * exp(-max(p.y, 0.) / 900.));
    return mix(c, skyOf(normalize(dir), 0.), clamp(t, 0., 1.));
  }
`;

/** `uFlip` turns the city upside down below the water, which makes its reflection. */
const PLACE = /* glsl */ `
  varying vec3 vP, vN, vAbout;
  varying vec2 vWall;
  uniform float uFlip;
  void put(vec3 p, vec3 n) {
    vP = p;
    vN = n;
    gl_Position = projectionMatrix * viewMatrix * vec4(p.x, uFlip > .5 ? -p.y : p.y, p.z, 1.);
  }
`;
const SHAPES = /* glsl */ `
  attribute vec3 about;
  attribute vec2 wall;
  ${PLACE}
  void main() {
    vAbout = about;
    vWall = wall;
    put(position, normal);
  }
`;
/** One box for each low building: moved to its place, stretched and turned there. */
const BOXES = /* glsl */ `
  attribute vec4 place;
  attribute vec3 about;
  ${PLACE}
  void main() {
    float a = 1.5707963 - about.x;
    mat2 turn = mat2(cos(a), -sin(a), sin(a), cos(a));
    vec2 q = position.xz * place.zw, spot = place.xy + turn * q, facing = turn * normal.xz;
    vec3 p = vec3(spot.x, position.y * about.y, spot.y);
    vAbout = vec3(about.z, about.y, normal.y > .5 ? ${MADE_OF.roof}. : ${MADE_OF.low}.);
    vWall = vec2(abs(normal.x) > .5 ? q.y : q.x, p.y);
    put(p, vec3(facing.x, normal.y, facing.y));
  }
`;

const CITY = /* glsl */ `
  precision highp float;
  varying vec3 vP, vN, vAbout;
  varying vec2 vWall;
  ${LIGHT}
  ${Object.entries(MADE_OF)
    .map(([name, number]) => `#define ${name.toUpperCase()} ${number}`)
    .join("\n")}

  void main() {
    if (uFlip > .5 && vP.y < .6) discard;
    vec3 n = normalize(vN);
    vec3 V = normalize(vP - uEye);
    float chance = vAbout.x, height = vAbout.y;
    int k = int(vAbout.z + .5);
    // Its colour, the light it gives itself, and how much it mirrors.
    vec3 a, e = vec3(0.);
    float gloss = 0.;

    if (k == WALL || k == TURNING) {
      // Windows in rows and columns; which kind of front it is, is chance.
      bool turning = k == TURNING;
      float front = fract(chance * 7.13);
      float storey = turning ? 3.6 : mix(3.3, 3.9, fract(chance * 3.3));
      float bay = turning ? 3.4 : mix(3.0, 5.4, fract(chance * 11.7));
      vec2 g = vec2(vWall.x / bay, vWall.y / storey);
      vec2 id = floor(g), f = fract(g);
      // Windows smaller than a pixel become an even tone instead of noise.
      vec2 perPixel = max(fwidth(g), 1e-4);
      float near = 1. - smoothstep(1.3, 3.2, max(perPixel.x, perPixel.y));
      vec3 stone = mix(vec3(.60, .50, .38), vec3(.80, .76, .70), fract(chance * 3.7));
      vec3 glass = mix(vec3(.045, .07, .10), vec3(.07, .11, .13), fract(chance * 5.1));
      vec3 frame = stone;
      float window, cover, shine;
      if (turning) {
        window = step(.34, f.x) * step(.26, f.y);
        frame = vec3(.80, .73, .62);
        glass = vec3(.05, .07, .09);
        shine = .4;
      } else if (front < .42) { // pale balconies, dark glass behind them
        window = step(.30, f.y) * step(.06, f.x);
        shine = .45;
      } else if (front < .70) { // glass all over
        window = step(.05, f.x) * step(.09, f.y);
        frame = vec3(.33, .36, .38);
        shine = .85;
      } else if (front < .86) { // windows in a wall
        window = step(.20, f.x) * step(f.x, .80) * step(.22, f.y) * step(f.y, .82);
        shine = .35;
      } else { // upright fins
        window = step(.34, f.x);
        frame = mix(stone, vec3(.75), .4);
        shine = .55;
      }
      cover = front < .42 ? .66 : front < .70 ? .86 : front < .86 ? .36 : .66;
      window = mix(cover, window, near);
      a = mix(frame, glass, window);
      gloss = window * shine;

      // Lit windows. Nobody knows who is at home: they are drawn by chance.
      float home = mix(.05, .30, pow(fract(chance * 17.3), 1.5)) * uLit;
      home *= mix(.5, 1.7, h1(vec2(floor(id.y / 3.), chance * 50.)));
      if (turning) home = .13 * uLit;
      float on = step(1. - home, h1(id + chance * 91.));
      vec3 lamp = mix(uWarm * vec3(1., .86, .7), vec3(1., .80, .56), h1(id + chance * 13.));
      if (h1(id * 1.7 + chance * 5.) > .95) lamp = vec3(.75, .86, 1.);
      float power = .32 + 1.15 * pow(h1(id + 3.1), 2.2);
      float glow = home * (.6 + .8 * h1(floor(g / vec2(6., 4.)) + chance * 31.));
      e += mix(uWarm * glow * .85, lamp * on * window * power, near);
      if (turning) e += uWarm * uLit * mix(.15, .02, window) * (.55 + .45 * smoothstep(0., 300., vP.y));
      else if (height > 110.) {
        float crown = smoothstep(height - 9., height - 6., vP.y) * step(.6, fract(chance * 23.));
        e += mix(uWarm, vec3(1., .78, .5), .5) * crown * uLit * .55;
      }
    } else if (k == RIM) {
      a = vec3(.75, .77, .8);
      e += mix(vec3(.55, .75, 1.), uWarm, .35) * uLit * 1.4;
    } else if (k == SPOKE) {
      a = vec3(.72, .74, .76);
      e += vec3(.5, .65, .9) * uLit * .12;
    } else if (k == ROOF) {
      a = mix(vec3(.58, .52, .44), vec3(.72, .69, .64), chance);
      a *= .85 + .15 * step(.5, vn(vWall * .12));
    } else if (k == LOW) {
      a = mix(vec3(.60, .50, .39), vec3(.80, .74, .66), chance);
      vec2 g = vec2(vWall.x / 3.4, vP.y / 3.3);
      vec2 id = floor(g), f = fract(g);
      float window = step(.3, f.x) * step(f.x, .7) * step(.3, f.y) * step(f.y, .75);
      a = mix(a, vec3(.12, .14, .17), window * .7);
      e += uWarm * window * step(1. - .16 * uLit, h1(id + chance * 77.)) * 1.1
        * (1. - smoothstep(.5, 1.6, max(fwidth(g.x), fwidth(g.y))));
      e += uWarm * uLit * .035 * (.4 + 1.2 * chance);
    } else if (k == SLOPE) {
      a = vec3(.20, .24, .28);
      gloss = .6;
    } else if (k == ROAD) {
      a = vec3(.17, .17, .18);
      e += uWarm * uLamp * (vAbout.x > 20. ? .16 : .07); // here the road's width
    } else if (k == PARK) {
      a = mix(vec3(.055, .085, .04), vec3(.13, .16, .08), vn(vWall * .02));
    } else { // sand, with some green in patches
      float g = vn(vWall * .0021) * .6 + vn(vWall * .009) * .4;
      a = mix(vec3(.40, .33, .24), vec3(.52, .45, .35), vn(vWall * .004));
      a = mix(a, vec3(.17, .21, .11), smoothstep(.42, .72, g) * .55);
      a *= .85 + .3 * vn(vWall * .05);
      e += uWarm * uLamp * .007 * smoothstep(.35, .8, vn(vWall * .012));
    }

    vec3 c = a * lightOn(vP, n);
    if (gloss > 0.) {
      vec3 r = reflect(V, n);
      float part = gloss * (.10 + .90 * pow(1. - max(dot(-V, n), 0.), 4.)) + gloss * .16;
      vec3 street = vec3(.06, .055, .05) * uSkyPower;
      vec3 s = r.y > 0. ? sky(r) : mix(sky(vec3(r.x, .02, r.z)), street, clamp(-r.y * 3., 0., 1.));
      c = mix(c, s, clamp(part, 0., .85));
    }
    // Darker towards the street, and lit from below by its lamps.
    bool house = k == WALL || k == LOW;
    if (house) c *= mix(.5, 1., smoothstep(0., 30., vP.y));
    c += e + uWarm * uLamp * .04 * exp(-vP.y / 14.) * (house ? 1. : k == ROOF ? 0. : .12);
    gl_FragColor = vec4(haze(c, vP), 1.);
  }
`;

const SEA = /* glsl */ `
  precision highp float;
  varying vec3 vP;
  ${LIGHT}
  void main() {
    float far = distance(vP, uEye);
    vec3 V = normalize(vP - uEye);
    vec2 p = vP.xz;
    // The waves move from pass to pass, which makes the reflection long and soft.
    vec2 o = vec2(uPhase * 17., uPhase * 9.);
    float s1 = vn(p * .05 + o) - .5, s2 = vn(p * .13 - o.yx) - .5, s3 = vn(p * .016 + o * .3) - .5;
    vec2 w = vec2(s1 + s2 * .6 + s3 * .8, vn(p * .06 + 40. - o) - .5 + (vn(p * .15 + o) - .5) * .6);
    vec3 n = normalize(vec3(w.x * .09, 1., w.y * .09));
    vec3 r = reflect(V, n);
    r.y = max(r.y, .01);
    vec2 at = gl_FragCoord.xy / uView + vec2(w.x * .010, w.y * .055) * clamp(1600. / far, .12, 1.);
    vec4 mirrored = texture2D(uMirror, clamp(at, 0., 1.));
    vec3 s = mix(sky(normalize(r)), mirrored.rgb, mirrored.a);
    float part = .035 + .965 * pow(1. - max(dot(-V, n), 0.), 5.);
    vec3 deep = uSeaDeep * (.9 + .25 * s3) * (uSkyPower * .8 + uSunLight * .15);
    gl_FragColor = vec4(haze(mix(deep, s, clamp(part * 1.15, 0., 1.)), vP), 1.);
  }
`;

const material = (uniforms, vertexShader, fragmentShader, more) =>
  new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide, ...more });

function scene(...objects) {
  const all = new THREE.Scene();
  for (const object of objects) {
    object.frustumCulled = false;
    all.add(object);
  }
  return all;
}

/** Points of light: at least 1.6 pixels wide, and fainter instead of smaller beyond that. */
function streetLamps(uniforms, lamps, pixelsPerMetre) {
  const place = lamps.filter((_, i) => i % 4 !== 3);
  const power = lamps.filter((_, i) => i % 4 === 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute("power", new THREE.Float32BufferAttribute(power, 1));
  return new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uPixels: { value: pixelsPerMetre } },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      vertexShader: /* glsl */ `
        attribute float power;
        varying float vPower;
        varying vec3 vP;
        uniform float uPixels, uFlip;
        void main() {
          vec4 v = viewMatrix * vec4(position.x, uFlip > .5 ? -position.y : position.y, position.z, 1.);
          gl_Position = projectionMatrix * v;
          float size = uPixels * 7. / -v.z;
          gl_PointSize = max(size, 1.6);
          vPower = power * min(1., size * size / 2.56);
          vP = position;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying float vPower;
        varying vec3 vP;
        uniform vec3 uWarm, uEye;
        uniform float uLamp, uHaze;
        void main() {
          vec2 c = gl_PointCoord * 2. - 1.;
          float glow = exp(-dot(c, c) * 3.) * vPower * uLamp * 2.2;
          gl_FragColor = vec4(uWarm * glow * exp(-distance(vP, uEye) * uHaze * .6), 0.);
        }
      `,
    }),
  );
}

/** The sky fills the picture behind everything. `uInverse` turns a pixel back into a direction. */
function skySheet(uniforms, inverse) {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uInverse: { value: inverse } },
      depthTest: false,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 v;
        void main() {
          v = position.xy;
          gl_Position = vec4(position.xy, 1., 1.);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 v;
        uniform mat4 uInverse;
        ${LIGHT}
        void main() {
          vec4 a = uInverse * vec4(v, 1., 1.);
          vec3 d = normalize(a.xyz / a.w - uEye);
          d.y = max(d.y, .002);
          gl_FragColor = vec4(sky(d), 1.);
        }
      `,
    }),
  );
}

/** The scenes of one picture, in the order they are drawn, and `shapes`: what throws a shadow. */
export function createScenes(city, uniforms, inverse, pixelsPerMetre) {
  const solid = material(uniforms, SHAPES, CITY);
  const depth = ["void main() {}", { colorWrite: false }];
  return {
    shapes: scene(
      new THREE.Mesh(city.buildings, material(uniforms, SHAPES, ...depth)),
      new THREE.Mesh(city.low, material(uniforms, BOXES, ...depth)),
    ),
    sky: scene(skySheet(uniforms, inverse)),
    city: scene(
      new THREE.Mesh(city.land, solid),
      new THREE.Mesh(city.ground, solid),
      new THREE.Mesh(city.buildings, solid),
      new THREE.Mesh(city.low, material(uniforms, BOXES, CITY)),
    ),
    water: scene(new THREE.Mesh(city.water, material(uniforms, SHAPES, SEA))),
    lamps: scene(streetLamps(uniforms, city.lamps, pixelsPerMetre)),
  };
}
