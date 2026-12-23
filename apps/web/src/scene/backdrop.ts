import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  LinearFilter,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  type Texture,
} from 'three';
import type { Place, Weather } from './places.ts';

const WEATHER: Readonly<Record<Weather, number>> = {
  none: 0,
  snow: 1,
  rain: 2,
  embers: 3,
  fireflies: 4,
  dust: 5,
  petals: 6,
};

/** Things at the edges of these pictures are near and the middle is far, so that is where they are pushed. */
const VERTEX = /* glsl */ `
uniform vec3 shapeA, shapeB; uniform float mixer; varying vec2 vUv;
float near(vec2 uv, vec3 s) { vec2 d = uv - s.xy; float r = max(abs(d.x) * 1.05, abs(d.y)); return pow(clamp(r * 1.7, 0., 1.), 1.5); }
void main() {
  vUv = uv; vec3 p = position; p.z += mix(near(uv, shapeA), near(uv, shapeB), mixer) * 1.5;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`;
const FRAGMENT = /* glsl */ `
uniform sampler2D a, b; uniform float mixer, time, dim, shade; uniform vec2 size; uniform vec3 shapeA, shapeB; varying vec2 vUv;
vec3 look(sampler2D t, vec3 s) {
  vec2 uv = vUv; float w = smoothstep(s.z, s.z - .14, uv.y) * step(.01, s.z);
  uv.x += w * sin(uv.y * 140. - time * 1.6) * .0016; uv.y += w * sin(uv.x * 60. + time * 1.1) * .0009;
  vec3 c = texture2D(t, uv).rgb; float lum = max(c.r, max(c.g, c.b));
  float lamp = smoothstep(.72, 1., lum) * smoothstep(0., .3, c.r - c.b);
  return c * (1. + lamp * .09 * sin(time * 2.3 + vUv.x * 19. + vUv.y * 11.));
}
void main() {
  float edge = smoothstep(mixer * 1.5 - .5, mixer * 1.5, distance(vUv, vec2(.6, .45)) + .02 * sin(vUv.y * 40.));
  vec3 c = mixer <= 0. ? look(a, shapeA) : mixer >= 1. ? look(b, shapeB) : mix(look(b, shapeB), look(a, shapeA), edge);
  // A plain shade at the left and the foot, so white text reads on any place.
  vec2 at = gl_FragCoord.xy / size; float wide = step(size.y, size.x);
  float left = mix(.62, .8 * smoothstep(.64, 0., at.x), wide), foot = .8 * smoothstep(.42, .04, at.y);
  gl_FragColor = vec4(c * dim * (1. - shade * (1. - (1. - left) * (1. - foot))), 1.);
  #include <colorspace_fragment>
}`;
const FLAKES = /* glsl */ `
uniform float time, kind, tall; attribute vec3 seed; varying float vA; varying float vKind; varying float vTurn;
void main() {
  vec3 p = position; float t = time; float size = .006; vA = .7; vKind = kind; vTurn = t * (.6 + seed.x) + seed.y * 9.;
  if (kind < 1.5) { p.y = fract(p.y - t * (.03 + .05 * seed.x)); p.x += sin(t * .5 + seed.y * 9.) * .02; size = .004 + .012 * seed.z * seed.z; vA = .35 + .6 * seed.z; }
  else if (kind < 2.5) { p.y = fract(p.y - t * (1.1 + .5 * seed.x)); size = .05; vA = .16 + .2 * seed.z; }
  else if (kind < 3.5) { p.y = fract(p.y + t * (.02 + .05 * seed.x)); p.x += sin(t * .8 + seed.y * 20.) * .02; size = .003 + .007 * seed.z * seed.z; vA = (.4 + .6 * sin(t * 4. + seed.x * 30.)) * (1. - p.y) * step(seed.y, .5); }
  else if (kind < 4.5) { p.x += sin(t * .3 + seed.x * 20.) * .05; p.y = .1 + .6 * p.y + sin(t * .4 + seed.y * 20.) * .04; size = .004 + .013 * seed.z; vA = max(0., sin(t * (.6 + seed.x) + seed.y * 30.)) * step(.6, seed.z); }
  else if (kind < 5.5) { p.x += sin(t * .06 + seed.x * 9.) * .06; p.y = fract(p.y + t * .006 * (seed.x - .3)); size = .002 + .004 * seed.z; vA = .25 * seed.y + .1 * sin(t + seed.x * 20.); }
  else { p.y = fract(p.y - t * (.025 + .03 * seed.x)); p.x += sin(t * .7 + seed.y * 9.) * .05; size = .008 + .01 * seed.z; vA = .8 * step(seed.y, .22); }
  vec4 v = viewMatrix * vec4((p.x - .5) * 13., (p.y - .5) * 8.6, 1. + p.z * 4., 1.);
  gl_Position = projectionMatrix * v; gl_PointSize = size * tall * 4.5 / max(.6, -v.z);
}`;
const FLAKE = /* glsl */ `
uniform float alpha; varying float vA; varying float vKind; varying float vTurn;
void main() {
  vec2 d = gl_PointCoord - .5; float a = smoothstep(.5, .05, length(d)); vec3 c = vec3(.86, .92, 1.);
  if (vKind > 1.5 && vKind < 2.5) a = smoothstep(.02, 0., abs(d.x + d.y * .08)) * smoothstep(.5, .1, abs(d.y));
  else if (vKind > 5.5) { mat2 r = mat2(cos(vTurn), sin(vTurn), -sin(vTurn), cos(vTurn)); vec2 q = r * d; a = smoothstep(.42, .36, length(q * vec2(1., 2.2 + sin(vTurn * 1.7)))); c = vec3(1., .72, .8); }
  else if (vKind > 4.5) c = vec3(1., .9, .75);
  else if (vKind > 3.5) c = vec3(.85, 1., .55);
  else if (vKind > 2.5) c = vec3(1., .45, .22);
  gl_FragColor = vec4(c, a * vA * alpha);
}`;
const FLAKE_COUNT = 420;
const loader = new TextureLoader();

/** One of the game's painted places, with depth, weather and flickering lamps. */
export class Backdrop {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(50, 1, 0.1, 50);
  private readonly view;
  private readonly air;
  private readonly known = new Map<string, Promise<Texture>>();
  private showing = '';
  private dimGoal = 1;
  private readonly aim = { x: 0, y: 0, nowX: 0, nowY: 0 };

  constructor() {
    const night = new DataTexture(new Uint8Array([9, 10, 13, 255]), 1, 1);
    night.needsUpdate = true;
    this.view = {
      a: { value: night as Texture },
      b: { value: night as Texture },
      mixer: { value: 0 },
      time: { value: 0 },
      dim: { value: 0 },
      shade: { value: 0 },
      size: { value: new Vector2(1, 1) },
      shapeA: { value: new Vector3(0.5, 0.5, 0) },
      shapeB: { value: new Vector3(0.5, 0.5, 0) },
    };
    this.scene.add(
      new Mesh(
        new PlaneGeometry(10, 10, 80, 80),
        new ShaderMaterial({ uniforms: this.view, vertexShader: VERTEX, fragmentShader: FRAGMENT }),
      ),
    );
    this.air = { time: this.view.time, kind: { value: 0 }, alpha: { value: 0 }, tall: { value: 900 } };
    const flakes = new BufferGeometry();
    for (const name of ['position', 'seed']) {
      flakes.setAttribute(name, new BufferAttribute(Float32Array.from({ length: FLAKE_COUNT * 3 }, Math.random), 3));
    }
    const points = new Points(
      flakes,
      new ShaderMaterial({
        uniforms: this.air,
        vertexShader: FLAKES,
        fragmentShader: FLAKE,
        transparent: true,
        depthTest: false,
        blending: AdditiveBlending,
      }),
    );
    points.frustumCulled = false;
    this.scene.add(points);
  }

  private load(url: string): Promise<Texture> {
    const found =
      this.known.get(url) ??
      loader.loadAsync(url).then((t) => {
        t.colorSpace = SRGBColorSpace;
        t.generateMipmaps = false;
        t.minFilter = LinearFilter;
        return t;
      });
    this.known.set(url, found);
    return found;
  }

  /** Goes to a place. `now` skips the journey. */
  async go(place: Place, url: string, now: boolean): Promise<void> {
    if (this.showing === url) return;
    this.showing = url;
    const texture = await this.load(url).catch(() => null);
    if (texture === null || this.showing !== url) return;
    const { a, b, mixer, shapeA, shapeB } = this.view;
    if (mixer.value > 0.5) {
      a.value = b.value;
      shapeA.value.copy(shapeB.value);
    }
    b.value = texture;
    shapeB.value.set(place.far[0], 1 - place.far[1], place.water);
    mixer.value = now ? 1 : 0.0001;
    this.air.alpha.value = 0;
    this.air.kind.value = WEATHER[place.weather];
  }
  /** Darkens the parts of the page where text stands. */
  setShade(shade: number): void {
    this.view.shade.value = shade;
  }
  setDim(dim: number): void {
    this.dimGoal = dim;
  }
  /** The pointer, from -1 to 1. */
  point(x: number, y: number): void {
    this.aim.x = x;
    this.aim.y = y;
  }

  update(step: number, still: boolean, tall: number): void {
    const { mixer, time, dim, size } = this.view;
    size.value.set(tall * this.camera.aspect, tall);
    if (!still) time.value += step;
    if (mixer.value > 0 && mixer.value < 1) mixer.value = still ? 1 : Math.min(1, mixer.value + step * 1.1);
    dim.value += (this.dimGoal - dim.value) * (still ? 1 : Math.min(1, step * 4));
    const air = mixer.value >= 1 && this.air.kind.value > 0 && !still ? 1 : 0;
    this.air.alpha.value += (air - this.air.alpha.value) * Math.min(1, step * 1.5);
    this.air.tall.value = tall;
    const { aim } = this;
    const share = 1 - Math.exp(-3 * step);
    aim.nowX += ((still ? 0 : aim.x) - aim.nowX) * share;
    aim.nowY += ((still ? 0 : aim.y) - aim.nowY) * share;
    // The square picture always covers the screen, with a little left over to look around.
    const { aspect } = this.camera;
    const wide = Math.max(0, aspect - 1);
    this.camera.position.set(aim.nowX * 0.42, -aim.nowY * 0.2 - 0.25 * wide, 9.6 / Math.max(aspect, 1));
    this.camera.lookAt(aim.nowX * 0.12, -0.25 * wide, 0);
  }

  dispose(): void {
    for (const t of this.known.values())
      void t.then(
        (x) => {
          x.dispose();
        },
        () => undefined,
      );
  }
}
