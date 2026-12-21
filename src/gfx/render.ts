// Render-Pipeline im „HD-2D"-Stil: Pixel-Sprites in einer hochaufgelösten, echt beleuchteten
// 3D-Welt. Sonnenlicht mit weichen Echtzeit-Schatten, Himmelsverlauf, Bloom,
// Tiefenunschärfe (Tilt-Shift), Vignette und Farbstimmung je Gebiet.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { TexturePass } from 'three/examples/jsm/postprocessing/TexturePass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/** Gemeinsame Uniforms für Wind (Gras, Bäume). */
export const windUniforms = { uTime: { value: 0 } };

export type Quality = 'high' | 'low';

interface Mood {
  sun: string;
  sunI: number;
  top: string;
  horizon: string;
  hemiSky: string;
  hemiGround: string;
  hemiI: number;
}

const MOODS: Record<string, Mood> = {
  town: { sun: '#fff6e8', sunI: 2.79, top: '#4a8fd6', horizon: '#c4e2f2', hemiSky: '#dcecff', hemiGround: '#948a66', hemiI: 1.40 },
  field: { sun: '#fff6e8', sunI: 2.79, top: '#4a8fd6', horizon: '#c4e2f2', hemiSky: '#dcecff', hemiGround: '#948a66', hemiI: 1.40 },
  forest: { sun: '#f2ffd0', sunI: 2.62, top: '#3a8478', horizon: '#a4cdb0', hemiSky: '#cdeccf', hemiGround: '#56703f', hemiI: 1.20 },
  ridge: { sun: '#ffcf9e', sunI: 3.19, top: '#a85a3a', horizon: '#ecb690', hemiSky: '#ffdcc4', hemiGround: '#70443a', hemiI: 1.16 },
  frost: { sun: '#eef6ff', sunI: 1.75, top: '#5e9cd8', horizon: '#deeefa', hemiSky: '#e8f3ff', hemiGround: '#aebcd4', hemiI: 1.15 },
  ruin: { sun: '#e0d0ff', sunI: 1.9, top: '#34296e', horizon: '#ac9cdc', hemiSky: '#dcd0ff', hemiGround: '#5c5284', hemiI: 1.1 },
};

const FinalShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.Texture | null },
    uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uDof: { value: 1 },
    uFocus: { value: 0.5 },
    uNear: { value: 0.1 },
    uFar: { value: 140 },
    uFocusDist: { value: 14 },
    uRange: { value: 5 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform vec2 uTexel;
    uniform float uDof;
    uniform float uFocus;
    uniform float uNear;
    uniform float uFar;
    uniform float uFocusDist;
    uniform float uRange;
    varying vec2 vUv;
    // Abstand zur Kamera aus dem Tiefenpuffer
    float viewDist(vec2 uv) {
      float n = texture2D(tDepth, uv).x * 2.0 - 1.0;
      return 2.0 * uNear * uFar / (uFar + uNear - n * (uFar - uNear));
    }
    // Unschärfekreis: wächst mit dem Abstand zur Schärfeebene (Tilt-Shift),
    // unterstützt vom klassischen Bildstreifen oben/unten
    float coc(vec2 uv) {
      float c = smoothstep(0.3, 1.0, abs(viewDist(uv) - uFocusDist) / uRange);
      float band = smoothstep(0.24, 0.54, abs(uv.y - uFocus));
      return clamp(max(c, band * 0.7), 0.0, 1.0) * uDof;
    }
    void main() {
      float c0 = coc(vUv);
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      if (c0 > 0.02) {
        float tot = 1.0;
        for (int i = 0; i < 18; i++) {
          float a = float(i) * 2.399963;
          float r = sqrt((float(i) + 0.5) / 18.0);
          vec2 uv = vUv + vec2(cos(a), sin(a)) * r * c0 * uTexel * 11.0;
          // scharfe Flächen sollen nicht in unscharfe hineinbluten
          float w = 0.2 + coc(uv);
          col += texture2D(tDiffuse, uv).rgb * w;
          tot += w;
        }
        col /= tot;
      }
      // Miniatur-Look: etwas kräftigere Farben und Kontraste, kühle Schatten, warme Lichter
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, 1.12);
      vec3 c = clamp(col, 0.0, 1.0);
      col = mix(c, c * c * (3.0 - 2.0 * c), 0.2);
      col *= mix(vec3(0.90, 0.95, 1.10), vec3(1.08, 1.02, 0.90), smoothstep(0.12, 0.8, l));
      vec2 q = vUv - 0.5;
      col *= 1.0 - dot(q, q) * 0.95;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class RenderPipeline {
  readonly sun = new THREE.DirectionalLight(0xfff0d2, 2.9);
  readonly hemi = new THREE.HemisphereLight(0xdcecff, 0x948a66, 1.4);
  readonly fog = new THREE.Fog(0xc4e2f2, 23, 60);
  quality: Quality = 'high';
  /** Tatsächliche Renderhöhe (für pixelgenaue Effekte). */
  height = 720;
  private composer: EffectComposer;
  private sceneRT: THREE.WebGLRenderTarget;
  private bloom: UnrealBloomPass;
  private final: ShaderPass;
  private skyCanvas = document.createElement('canvas');
  private skyTex: THREE.CanvasTexture;
  private cur: Mood = { ...MOODS.field };
  private target: Mood = MOODS.field;
  private cTop = new THREE.Color(MOODS.field.top);
  private cHor = new THREE.Color(MOODS.field.horizon);
  private tmp = new THREE.Color();
  private skyKey = '';
  private sunDir = new THREE.Vector3(-0.5, 1.0, 0.42).normalize();

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera) {
    try {
      const q = new URLSearchParams(location.search).get('q') ?? window.localStorage.getItem('runlinge-quality');
      if (q === 'low') this.quality = 'low';
    } catch {
      /* Standard: hoch */
    }
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -26;
    sc.right = 26;
    sc.top = 26;
    sc.bottom = -26;
    sc.near = 1;
    sc.far = 90;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    scene.add(this.sun, this.sun.target, this.hemi);
    scene.fog = this.fog;
    this.skyCanvas.width = 4;
    this.skyCanvas.height = 128;
    this.skyTex = new THREE.CanvasTexture(this.skyCanvas);
    this.skyTex.colorSpace = THREE.SRGBColorSpace;
    scene.background = this.skyTex;

    // Szene mit Tiefenpuffer rendern – die Tiefe steuert die Schärfeebene
    this.sceneRT = new THREE.WebGLRenderTarget(1280, 720, { type: THREE.HalfFloatType, samples: 4 });
    this.sceneRT.depthTexture = new THREE.DepthTexture(1280, 720);
    const rt = new THREE.WebGLRenderTarget(1280, 720, { type: THREE.HalfFloatType });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.addPass(new TexturePass(this.sceneRT.texture));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(640, 360), 0.4, 0.8, 0.97);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.final = new ShaderPass(FinalShader);
    this.final.uniforms.tDepth.value = this.sceneRT.depthTexture;
    this.composer.addPass(this.final);
    this.applyQuality();
  }

  setQuality(q: Quality): void {
    this.quality = q;
    try {
      window.localStorage.setItem('runlinge-quality', q);
    } catch {
      /* egal */
    }
    this.applyQuality();
  }

  private applyQuality(): void {
    this.sun.castShadow = this.quality === 'high';
  }

  /** Passt die Renderauflösung an die Anzeigegröße an (16:9). */
  resize(cssW: number, cssH: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = this.quality === 'high' ? 1 : 0.5;
    let w = Math.round(cssW * dpr * scale);
    let h = Math.round(cssH * dpr * scale);
    const maxW = this.quality === 'high' ? 1920 : 960;
    if (w > maxW) {
      h = Math.round((h * maxW) / w);
      w = maxW;
    }
    w = Math.max(480, w);
    h = Math.max(270, h);
    this.height = h;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.sceneRT.setSize(w, h);
    this.final.uniforms.uTexel.value.set(1 / w, 1 / h);
  }

  setMood(key: string): void {
    this.target = MOODS[key] ?? MOODS.field;
  }

  update(dt: number, focus: THREE.Vector3): void {
    windUniforms.uTime.value += dt;
    const k = 1 - Math.exp(-dt * 1.8);
    const t = this.target;
    this.sun.color.lerp(this.tmp.set(t.sun), k);
    this.sun.intensity += (t.sunI - this.sun.intensity) * k;
    this.hemi.color.lerp(this.tmp.set(t.hemiSky), k);
    this.hemi.groundColor.lerp(this.tmp.set(t.hemiGround), k);
    this.hemi.intensity += (t.hemiI - this.hemi.intensity) * k;
    this.cTop.lerp(this.tmp.set(t.top), k);
    this.cHor.lerp(this.tmp.set(t.horizon), k);
    this.fog.color.copy(this.cHor);
    // Himmel nur neu zeichnen, wenn sich die Farben merklich ändern
    const key = this.cTop.getHexString() + this.cHor.getHexString();
    if (key !== this.skyKey) {
      this.skyKey = key;
      const ctx = this.skyCanvas.getContext('2d')!;
      const g = ctx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, '#' + this.cTop.getHexString());
      g.addColorStop(0.55, '#' + this.cHor.getHexString());
      g.addColorStop(1, '#' + this.cHor.getHexString());
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 4, 128);
      this.skyTex.needsUpdate = true;
    }
    // Sonne folgt dem Blickpunkt (Schattenkarte bleibt um die Szene zentriert)
    const snap = 52 / 2048;
    const fx = Math.round(focus.x / snap) * snap;
    const fz = Math.round(focus.z / snap) * snap;
    this.sun.target.position.set(fx, focus.y, fz);
    this.sun.position.set(fx + this.sunDir.x * 45, focus.y + this.sunDir.y * 45, fz + this.sunDir.z * 45);
    this.sun.target.updateMatrixWorld();
  }

  /** dof: Stärke der Tiefenunschärfe (0..1). */
  render(dof: number, focusDist = 14, range = 5): void {
    if (this.quality === 'low') {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    const u = this.final.uniforms;
    u.uDof.value += (dof - u.uDof.value) * 0.08;
    u.uFocusDist.value += (focusDist - u.uFocusDist.value) * 0.18;
    u.uRange.value += (range - u.uRange.value) * 0.08;
    u.uNear.value = this.camera.near;
    u.uFar.value = this.camera.far;
    this.renderer.setRenderTarget(this.sceneRT);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.composer.render();
  }
}

/** Material für gekreuzte Sprite-Flächen und Billboards: beleuchtet, wirft Schatten in Sprite-Form. */
export function depthMaterialFor(map: THREE.Texture): THREE.MeshDepthMaterial {
  return new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5 });
}

/** Fügt einem Material Windbewegung hinzu (Scheitel wandern mit der Höhe stärker). */
export function addWind(mat: THREE.Material, amount: number): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uSway = { value: amount };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uSway;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float swayPhase = instanceMatrix[3][0] * 0.61 + instanceMatrix[3][2] * 0.87;
        #else
          float swayPhase = 0.0;
        #endif
        float swayK = position.y * position.y * uSway;
        transformed.x += (sin(uTime * 1.6 + swayPhase) + 0.5 * sin(uTime * 3.7 + swayPhase * 1.7)) * swayK;
        transformed.z += cos(uTime * 1.3 + swayPhase * 1.3) * swayK * 0.6;`,
      );
  };
  mat.customProgramCacheKey = () => 'wind' + amount;
}

/** Normal-Map aus Rauschen für glitzerndes Wasser. */
export function makeWaterNormalMap(): THREE.CanvasTexture {
  const n = 128;
  const cv = document.createElement('canvas');
  cv.width = n;
  cv.height = n;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(n, n);
  const h = (x: number, y: number) => {
    const u = (x / n) * Math.PI * 2;
    const v = (y / n) * Math.PI * 2;
    return Math.sin(u * 3 + Math.cos(v * 2) * 1.5) * 0.5 + Math.sin(v * 5 + Math.sin(u * 4)) * 0.3 + Math.sin((u + v) * 7) * 0.2;
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = h(x + 1, y) - h(x - 1, y);
      const dy = h(x, y + 1) - h(x, y - 1);
      const i = (y * n + x) * 4;
      img.data[i] = 128 + dx * 420;
      img.data[i + 1] = 128 + dy * 420;
      img.data[i + 2] = 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}
