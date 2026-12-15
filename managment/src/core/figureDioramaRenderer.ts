import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// ============================================================================
// 全局 GLB 内存缓存与后台预加载器（大幅降低 50MB+ 实模重复加载顿挫）
// ============================================================================
const glbBufferCache = new Map<string, Promise<ArrayBuffer>>();

function isCacheableModelUrl(url: string): boolean {
  return Boolean(url && !url.startsWith('blob:') && !url.startsWith('data:'));
}

export function prefetchGlb(url?: string | null): void {
  if (!url || !isCacheableModelUrl(url)) return;
  if (glbBufferCache.has(url)) return;
  const p = fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .catch((err) => {
      glbBufferCache.delete(url);
      throw err;
    });
  glbBufferCache.set(url, p);
  void p.catch(() => {});
}

async function loadGltfCached(loader: GLTFLoader, url: string): Promise<GLTF> {
  if (!isCacheableModelUrl(url)) {
    return loader.loadAsync(url);
  }
  let bufPromise = glbBufferCache.get(url);
  if (!bufPromise) {
    bufPromise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`加载模型失败 HTTP ${res.status}: ${url}`);
        return res.arrayBuffer();
      })
      .catch((err) => {
        glbBufferCache.delete(url);
        throw err;
      });
    glbBufferCache.set(url, bufPromise);
  }
  const arrayBuffer = await bufPromise;
  // GLTFLoader.parse 不会修改原 ArrayBuffer，支持跨实例复用
  return new Promise<GLTF>((resolve, reject) => {
    loader.parse(arrayBuffer, '', resolve, reject);
  });
}

function disposeMaterialDeep(mat: THREE.Material | null | undefined) {
  if (!mat) return;
  const std = mat as THREE.MeshStandardMaterial;
  const texFields: (keyof THREE.MeshStandardMaterial)[] = [
    'map',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'emissiveMap',
    'aoMap',
    'alphaMap',
    'bumpMap',
    'lightMap',
  ];
  for (const field of texFields) {
    const tex = std[field] as THREE.Texture | null | undefined;
    if (tex && typeof tex.dispose === 'function') {
      tex.dispose();
    }
  }
  mat.dispose();
}

export type DioramaPreset =
  | 'blueberry_terrace'
  | 'acrylic_holo'
  | 'voxel_ruins'
  | 'custom_glb';
export type BackdropPreset =
  | 'card_atmosphere'
  | 'vortex_blue'
  | 'nebula_violet'
  | 'studio_clean';
export type ClayMaterialPreset =
  | 'auto'
  | 'blueberry_vinyl'
  | 'porcelain_white'
  | 'peach_clay'
  | 'wireframe';

export interface FigureStudioParams {
  dioramaPreset: DioramaPreset;
  dioramaBaseUrl?: string | null;
  backdropPreset: BackdropPreset;
  backdropImageUrl?: string | null;
  clayPreset: ClayMaterialPreset;
  keyIntensity: number;
  rimIntensity: number;
  rimColor: string;
  fillIntensity: number;
  envIntensity: number;
  matteRoughness: number;
  autoGround: boolean;
  yOffset: number;
  autoRotate: boolean;
  idleFloat: boolean;
}

export const DEFAULT_DIORAMA_BASE_URL = '/models/diorama-desk.glb';
export const DEFAULT_INITIAL_ZOOM = 60;

export const DEFAULT_FIGURE_STUDIO_PARAMS: FigureStudioParams = {
  dioramaPreset: 'custom_glb',
  dioramaBaseUrl: DEFAULT_DIORAMA_BASE_URL,
  backdropPreset: 'card_atmosphere',
  backdropImageUrl: '/cards/lp-0288/background.png',
  clayPreset: 'auto',
  keyIntensity: 1.65,
  rimIntensity: 2.6,
  rimColor: '#93c5fd',
  fillIntensity: 0.68,
  envIntensity: 0.72,
  matteRoughness: 0.68,
  autoGround: true,
  yOffset: 0,
  autoRotate: true,
  idleFloat: false,
};

export interface FigureModelStats {
  fileName: string;
  vertexCount: number;
  triangleCount: number;
  meshCount: number;
  hasEmbeddedTextures: boolean;
  computedNormals: boolean;
  rawSize: [number, number, number];
  normalizedScale: number;
  groundShiftY: number;
}

export interface FigureDioramaHandle {
  loadModel(url: string, fileName?: string, playMaterialize?: boolean): Promise<FigureModelStats>;
  loadDioramaBase(url: string): Promise<void>;
  updateParams(partial: Partial<FigureStudioParams>): void;
  setZoomPercent(percent: number): void;
  resetCamera(): void;
  playMaterializeEntrance(): Promise<void>;
  playDissolveOut(durationMs?: number): Promise<void>;
  captureSnapshot(): string;
  dispose(): void;
}

// ============================================================================
// 全屏液态漩涡背景 Shader（致敬 盒子.mp4 深蓝域扭曲 FBM 漩涡）
// ============================================================================
const backdropVertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}
`;

const backdropFragmentShader = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform vec2 uResolution;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uColorC;
uniform float uSwirlStrength;
uniform sampler2D uBgTex;
uniform float uHasBgTex;
uniform vec2 uBgTexSize;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += amp * noise(p);
    p = rot * p * 2.02;
    amp *= 0.5;
  }
  return v;
}

vec3 sampleBlurredBg(vec2 uv) {
  // Cover-fit aspect ratio calculation
  float viewAspect = uResolution.x / max(1.0, uResolution.y);
  float texAspect = uBgTexSize.x / max(1.0, uBgTexSize.y);
  vec2 st = uv;
  if (viewAspect > texAspect) {
    float scale = texAspect / viewAspect;
    st.y = (uv.y - 0.5) * scale + 0.5;
  } else {
    float scale = viewAspect / texAspect;
    st.x = (uv.x - 0.5) * scale + 0.5;
  }
  st = (st - 0.5) * 0.94 + 0.5;

  // Soft 9-tap studio bokeh blur
  vec3 acc = vec3(0.0);
  float r = 0.012;
  acc += texture2D(uBgTex, clamp(st, 0.0, 1.0)).rgb * 0.24;
  acc += texture2D(uBgTex, clamp(st + vec2(r, 0.0), 0.0, 1.0)).rgb * 0.11;
  acc += texture2D(uBgTex, clamp(st - vec2(r, 0.0), 0.0, 1.0)).rgb * 0.11;
  acc += texture2D(uBgTex, clamp(st + vec2(0.0, r), 0.0, 1.0)).rgb * 0.11;
  acc += texture2D(uBgTex, clamp(st - vec2(0.0, r), 0.0, 1.0)).rgb * 0.11;
  acc += texture2D(uBgTex, clamp(st + vec2(r, r) * 0.75, 0.0, 1.0)).rgb * 0.08;
  acc += texture2D(uBgTex, clamp(st + vec2(-r, r) * 0.75, 0.0, 1.0)).rgb * 0.08;
  acc += texture2D(uBgTex, clamp(st + vec2(r, -r) * 0.75, 0.0, 1.0)).rgb * 0.08;
  acc += texture2D(uBgTex, clamp(st + vec2(-r, -r) * 0.75, 0.0, 1.0)).rgb * 0.08;
  return acc;
}

void main() {
  vec2 aspect = vec2(uResolution.x / max(1.0, uResolution.y), 1.0);
  vec2 p = (vUv - 0.5) * aspect * 2.0;
  float r = length(p);

  if (uHasBgTex > 0.5) {
    vec3 imgCol = sampleBlurredBg(vUv);
    float vignette = smoothstep(1.85, 0.18, r);
    // Slightly dim and warm-cool grade so the 3D figure pops sharply in front
    vec3 graded = imgCol * (0.38 + 0.42 * vignette);
    float dust = pow(noise(vUv * 18.0 + vec2(0.0, -uTime * 0.06)), 8.0) * 0.16;
    graded += vec3(0.95, 0.85, 0.65) * dust * vignette;
    gl_FragColor = vec4(graded, 1.0);
    return;
  }

  float angle = atan(p.y, p.x);
  float swirl = angle + (1.35 / (r + 0.45)) * uSwirlStrength - uTime * 0.14;
  vec2 sp = vec2(cos(swirl), sin(swirl)) * r;

  vec2 q = vec2(
    fbm(sp * 1.45 + vec2(0.0, uTime * 0.08)),
    fbm(sp * 1.45 + vec2(5.2, 1.3 - uTime * 0.06))
  );

  float f = fbm(sp * 1.75 + 1.85 * q + vec2(uTime * 0.04, -uTime * 0.05));
  vec3 col = mix(uColorA, uColorB, smoothstep(0.18, 0.82, f));
  col = mix(col, uColorC, smoothstep(0.55, 0.96, length(q)) * 0.55);

  // 柔光暗角与微弱扫描胶片感
  float vignette = smoothstep(1.65, 0.25, r);
  col *= (0.48 + 0.52 * vignette);
  float scan = sin(vUv.y * uResolution.y * 0.85) * 0.012;
  col += vec3(scan);

  gl_FragColor = vec4(col, 1.0);
}
`;

const BACKDROP_PALETTES: Record<
  BackdropPreset,
  { a: string; b: string; c: string; swirl: number }
> = {
  card_atmosphere: { a: '#0f172a', b: '#1e293b', c: '#fbbf24', swirl: 0.35 },
  vortex_blue: { a: '#091529', b: '#1d4c9c', c: '#5cc8ff', swirl: 1.05 },
  nebula_violet: { a: '#0d0c1d', b: '#3b2478', c: '#c084fc', swirl: 0.92 },
  studio_clean: { a: '#101218', b: '#202633', c: '#52607a', swirl: 0.25 },
};

// ============================================================================
// 像素溶解 Material 注入器（用于 3D 手办带青白发光像素边自下而上实体化）
// ============================================================================
interface DissolveUniforms {
  uDissolve: { value: number };
  uMinY: { value: number };
  uMaxY: { value: number };
  uEdgeColor: { value: THREE.Color };
}

function injectPixelDissolve(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  sharedUniforms: DissolveUniforms
) {
  mat.customProgramCacheKey = () => 'lifepack-figure-pixel-dissolve-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDissolve = sharedUniforms.uDissolve;
    shader.uniforms.uMinY = sharedUniforms.uMinY;
    shader.uniforms.uMaxY = sharedUniforms.uMaxY;
    shader.uniforms.uEdgeColor = sharedUniforms.uEdgeColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vDissolveWorldPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vec4 dissolveWp = modelMatrix * vec4(transformed, 1.0);
vDissolveWorldPos = dissolveWp.xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uDissolve;
uniform float uMinY;
uniform float uMaxY;
uniform vec3 uEdgeColor;
varying vec3 vDissolveWorldPos;

float lpHash3(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}`
      )
      .replace(
        '#include <dithering_fragment>',
        `if (uDissolve > 0.001) {
  vec3 vox = floor(vDissolveWorldPos * 26.0);
  float h = lpHash3(vox);
  float normY = clamp((vDissolveWorldPos.y - uMinY) / max(0.001, uMaxY - uMinY), 0.0, 1.0);
  float field = h * 0.58 + (1.0 - normY) * 0.42;
  float cut = uDissolve * 1.18;
  if (field < cut - 0.14) {
    discard;
  }
  if (field < cut) {
    float band = clamp((cut - field) / 0.14, 0.0, 1.0);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uEdgeColor * 1.85 + vec3(0.45), band * 0.92);
  }
}
#include <dithering_fragment>`
      );
  };
  mat.needsUpdate = true;
}

// ============================================================================
// 主渲染引擎工厂
// ============================================================================
export function mountFigureDioramaStage(
  host: HTMLElement,
  initialParams: Partial<FigureStudioParams> = {},
  callbacks?: {
    onZoomChange?: (percent: number) => void;
    onError?: (err: Error) => void;
  }
): FigureDioramaHandle {
  const params: FigureStudioParams = { ...DEFAULT_FIGURE_STUDIO_PARAMS, ...initialParams };

  const width = Math.max(320, host.clientWidth || 720);
  const height = Math.max(320, host.clientHeight || 620);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  host.innerHTML = '';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  // PMREM 虚拟柔光摄影棚环境贴图（无需下载外部 HDR）
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = params.envIntensity;

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
  // 初始镜头默认缩放至 60%（距离约 7.42u，4.45 / 7.42 ≈ 60%），让微缩台面与手办整体完整入画
  const DEFAULT_CAM_POS = new THREE.Vector3(0.59, 2.03, 7.3);
  const DEFAULT_TARGET = new THREE.Vector3(0, 0.84, 0);
  camera.position.copy(DEFAULT_CAM_POS);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(DEFAULT_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.minDistance = 2.2;
  controls.maxDistance = 12.5;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI * 0.49; // 防止看穿地台底面
  controls.autoRotate = params.autoRotate;
  controls.autoRotateSpeed = 1.15;
  controls.update();

  // 全屏液态漩涡背景 Quad（独立背景场景先渲染，再渲染 3D 场景）
  const bgScene = new THREE.Scene();
  const bgCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const initPalette = BACKDROP_PALETTES[params.backdropPreset] || BACKDROP_PALETTES.vortex_blue;
  const dummyBgTex = new THREE.DataTexture(new Uint8Array([15, 23, 42, 255]), 1, 1);
  dummyBgTex.needsUpdate = true;
  let loadedBgTex: THREE.Texture | null = null;
  let loadedBgUrl: string | null = null;

  const bgUniforms = {
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(width, height) },
    uColorA: { value: new THREE.Color(initPalette.a) },
    uColorB: { value: new THREE.Color(initPalette.b) },
    uColorC: { value: new THREE.Color(initPalette.c) },
    uSwirlStrength: { value: initPalette.swirl },
    uBgTex: { value: dummyBgTex as THREE.Texture },
    uHasBgTex: { value: 0.0 },
    uBgTexSize: { value: new THREE.Vector2(1200, 1600) },
  };
  const texLoader = new THREE.TextureLoader();

  function syncBackdropTexture() {
    if (params.backdropPreset !== 'card_atmosphere' || !params.backdropImageUrl) {
      bgUniforms.uHasBgTex.value = 0.0;
      return;
    }
    if (loadedBgUrl === params.backdropImageUrl && loadedBgTex) {
      bgUniforms.uBgTex.value = loadedBgTex;
      bgUniforms.uHasBgTex.value = 1.0;
      return;
    }
    const targetUrl = params.backdropImageUrl;
    texLoader.load(
      targetUrl,
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        if (loadedBgTex) loadedBgTex.dispose();
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        loadedBgTex = tex;
        loadedBgUrl = targetUrl;
        const img = tex.image as HTMLImageElement | undefined;
        if (img?.width && img?.height) {
          bgUniforms.uBgTexSize.value.set(img.width, img.height);
        }
        bgUniforms.uBgTex.value = tex;
        bgUniforms.uHasBgTex.value = params.backdropPreset === 'card_atmosphere' ? 1.0 : 0.0;
      },
      undefined,
      () => {
        bgUniforms.uHasBgTex.value = 0.0;
      }
    );
  }
  syncBackdropTexture();
  const bgMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      vertexShader: backdropVertexShader,
      fragmentShader: backdropFragmentShader,
      uniforms: bgUniforms,
      depthTest: false,
      depthWrite: false,
    })
  );
  bgScene.add(bgMesh);

  // ============================================================================
  // 三点影棚布光系统 (Key + Rim + Fill + 底座微光)
  // ============================================================================
  const keyLight = new THREE.DirectionalLight('#fff6eb', params.keyIntensity);
  keyLight.position.set(3.2, 5.4, 3.6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.camera.left = -2.6;
  keyLight.shadow.camera.right = 2.6;
  keyLight.shadow.camera.top = 3.2;
  keyLight.shadow.camera.bottom = -1.6;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.radius = 4;
  scene.add(keyLight);

  // 高饱和冷青轮廓逆光（勾勒帽子、头发、肩部高级手办边缘光）
  const rimLight = new THREE.SpotLight(params.rimColor, params.rimIntensity, 14, Math.PI * 0.34, 0.72, 1.4);
  rimLight.position.set(-2.6, 3.3, -2.9);
  rimLight.target.position.set(0, 0.95, 0);
  scene.add(rimLight);
  scene.add(rimLight.target);

  // 柔和上下半球补光（消除死黑阴影）
  const fillLight = new THREE.HemisphereLight('#d4e9ff', '#2c2540', params.fillIntensity);
  scene.add(fillLight);

  // 地台边缘氛围点光源
  const baseAccentLight = new THREE.PointLight('#67e8f9', 1.4, 5.5, 2.0);
  baseAccentLight.position.set(0.9, 0.45, 1.3);
  scene.add(baseAccentLight);

  // ============================================================================
  // 根舞台组（底座 + 主角手办容器）
  // ============================================================================
  const dioramaRoot = new THREE.Group();
  scene.add(dioramaRoot);

  const baseGroup = new THREE.Group();
  dioramaRoot.add(baseGroup);

  const figureContainer = new THREE.Group();
  dioramaRoot.add(figureContainer);

  // 共享像素溶解 Uniforms
  const dissolveUniforms: DissolveUniforms = {
    uDissolve: { value: 0.0 },
    uMinY: { value: 0.0 },
    uMaxY: { value: 1.75 },
    uEdgeColor: { value: new THREE.Color('#7ce8ff') },
  };

  let baseTopY = 0.18;
  let orbitOrbs: THREE.Object3D[] = [];
  let voxelBlocksRef: {
    mesh: THREE.InstancedMesh;
    matrices: THREE.Matrix4[];
    delays: number[];
    animProgress: number;
  } | null = null;

  function clearGroup(group: THREE.Group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => disposeMaterialDeep(mat));
          } else {
            disposeMaterialDeep(m.material);
          }
        }
      });
    }
  }

  // 生成程序化微缩盲盒地台
  function rebuildDioramaBase(preset: DioramaPreset) {
    clearGroup(baseGroup);
    orbitOrbs = [];
    voxelBlocksRef = null;

    if (preset === 'voxel_ruins') {
      // 致敬 盒子.mp4 的体素废墟石阶平台 + 断墙 + 垂挂体素铁链（InstancedMesh 单次 DrawCall）
      baseTopY = 0.22;
      const boxGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
      const stoneMat = new THREE.MeshStandardMaterial({
        color: '#b8c3d4',
        roughness: 0.86,
        metalness: 0.05,
      });

      const entries: { pos: [number, number, number]; scale: [number, number, number]; color: string; delay: number }[] = [];

      // 1) 主平台石板（7×5 高低略错落）
      for (let gx = -4; gx <= 4; gx++) {
        for (let gz = -3; gz <= 2; gz++) {
          const dist = Math.hypot(gx * 0.85, gz);
          if (dist > 4.25) continue;
          const jitterH = ((Math.abs(gx * 7 + gz * 13) % 5) - 2) * 0.012;
          const isCenter = Math.abs(gx) <= 1 && Math.abs(gz) <= 1;
          const topOffset = isCenter ? 0 : jitterH;
          const shade = isCenter ? '#cfd8e6' : (gx + gz) % 2 === 0 ? '#9aa6ba' : '#8996ac';
          entries.push({
            pos: [gx * 0.23, 0.09 + topOffset, gz * 0.23],
            scale: [1.0, 1.0, 1.0],
            color: shade,
            delay: dist * 0.08,
          });
        }
      }

      // 2) 左侧微缩石阶
      for (let step = 0; step < 3; step++) {
        for (let z = -1; z <= 1; z++) {
          entries.push({
            pos: [-1.18 - step * 0.21, 0.06 - step * 0.045, z * 0.23 + 0.1],
            scale: [0.95, 0.65, 0.95],
            color: '#7c889e',
            delay: 0.28 + step * 0.06,
          });
        }
      }

      // 3) 右后方体素断墙（环抱手办主体，构成框景纵深）
      const wallCols: [number, number, number][] = [
        [0.69, -0.69, 4],
        [0.92, -0.69, 6],
        [1.15, -0.46, 5],
        [1.15, -0.23, 3],
        [0.46, -0.69, 2],
        [-0.69, -0.69, 3],
        [-0.92, -0.69, 2],
      ];
      wallCols.forEach(([wx, wz, hCount], idx) => {
        for (let y = 1; y <= hCount; y++) {
          entries.push({
            pos: [wx, 0.1 + y * 0.225, wz],
            scale: [0.98, 0.98, 0.98],
            color: y === hCount ? '#d8e2f0' : y % 2 === 0 ? '#aeb9cb' : '#96a3b8',
            delay: 0.18 + idx * 0.04 + y * 0.045,
          });
        }
      });

      // 4) 断墙前悬垂的体素链条细节
      for (let c = 0; c < 8; c++) {
        const swayX = Math.sin(c * 0.5) * 0.04;
        entries.push({
          pos: [0.84 + swayX, 1.38 - c * 0.15, -0.38],
          scale: [0.24, 0.56, 0.24],
          color: '#64748b',
          delay: 0.45 + c * 0.03,
        });
      }

      const instMesh = new THREE.InstancedMesh(boxGeo, stoneMat, entries.length);
      instMesh.castShadow = true;
      instMesh.receiveShadow = true;

      const dummy = new THREE.Object3D();
      const colorObj = new THREE.Color();
      const matrices: THREE.Matrix4[] = [];
      const delays: number[] = [];

      entries.forEach((e, i) => {
        dummy.position.set(e.pos[0], e.pos[1], e.pos[2]);
        dummy.scale.set(e.scale[0], e.scale[1], e.scale[2]);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());
        delays.push(e.delay);
        instMesh.setMatrixAt(i, dummy.matrix);
        colorObj.set(e.color);
        instMesh.setColorAt(i, colorObj);
      });
      instMesh.instanceMatrix.needsUpdate = true;
      if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;
      baseGroup.add(instMesh);

      voxelBlocksRef = {
        mesh: instMesh,
        matrices,
        delays,
        animProgress: 1.0,
      };
    } else if (preset === 'acrylic_holo') {
      // 潮玩磨砂亚克力盲盒圆台 + LED 导光环 + 悬浮水晶球
      baseTopY = 0.24;

      const lowerPedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(1.18, 1.28, 0.16, 64),
        new THREE.MeshStandardMaterial({
          color: '#131926',
          roughness: 0.35,
          metalness: 0.55,
        })
      );
      lowerPedestal.position.y = 0.08;
      lowerPedestal.receiveShadow = true;
      lowerPedestal.castShadow = true;
      baseGroup.add(lowerPedestal);

      const frostedTop = new THREE.Mesh(
        new THREE.CylinderGeometry(1.06, 1.1, 0.08, 64),
        new THREE.MeshPhysicalMaterial({
          color: '#dbeafe',
          roughness: 0.22,
          metalness: 0.05,
          transmission: 0.45,
          thickness: 0.3,
          transparent: true,
          opacity: 0.88,
        })
      );
      frostedTop.position.y = 0.2;
      frostedTop.receiveShadow = true;
      baseGroup.add(frostedTop);

      const neonRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.13, 0.018, 16, 80),
        new THREE.MeshStandardMaterial({
          color: '#7ce8ff',
          emissive: '#38bdf8',
          emissiveIntensity: 2.2,
          roughness: 0.2,
        })
      );
      neonRing.rotation.x = Math.PI / 2;
      neonRing.position.y = 0.165;
      baseGroup.add(neonRing);

      // 6 颗环绕漂浮的半透明果冻星珠
      const orbColors = ['#7ce8ff', '#c084fc', '#fde68a', '#93c5fd', '#f0abfc', '#67e8f9'];
      for (let i = 0; i < 6; i++) {
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.055 + (i % 2) * 0.02, 24, 24),
          new THREE.MeshPhysicalMaterial({
            color: orbColors[i],
            roughness: 0.12,
            metalness: 0.05,
            transmission: 0.55,
            emissive: orbColors[i],
            emissiveIntensity: 0.35,
          })
        );
        orb.userData = {
          angle: (i / 6) * Math.PI * 2,
          radius: 1.05 + (i % 2) * 0.18,
          baseY: 0.48 + (i % 3) * 0.34,
          speed: 0.32 + (i % 3) * 0.08,
        };
        baseGroup.add(orb);
        orbitOrbs.push(orb);
      }
    } else {
      // blueberry_terrace：专为 蓝莓.glb 定制的雾蓝双层石膏圆台 + 微缩果冻蓝莓装饰
      baseTopY = 0.26;

      const tier1 = new THREE.Mesh(
        new THREE.CylinderGeometry(1.22, 1.28, 0.14, 64),
        new THREE.MeshStandardMaterial({
          color: '#2c3d63',
          roughness: 0.72,
          metalness: 0.08,
        })
      );
      tier1.position.y = 0.07;
      tier1.receiveShadow = true;
      tier1.castShadow = true;
      baseGroup.add(tier1);

      const tier2 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.96, 1.02, 0.12, 64),
        new THREE.MeshStandardMaterial({
          color: '#cad8f2',
          roughness: 0.68,
          metalness: 0.04,
        })
      );
      tier2.position.y = 0.2;
      tier2.receiveShadow = true;
      tier2.castShadow = true;
      baseGroup.add(tier2);

      const brassRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.98, 0.012, 12, 72),
        new THREE.MeshStandardMaterial({
          color: '#f6d38b',
          roughness: 0.28,
          metalness: 0.85,
        })
      );
      brassRim.rotation.x = Math.PI / 2;
      brassRim.position.y = 0.26;
      baseGroup.add(brassRim);

      // 3 颗微缩果冻蓝莓装饰球
      const berryOffsets: [number, number, number, number][] = [
        [0.64, 0.33, 0.42, 0.095],
        [0.78, 0.31, 0.28, 0.072],
        [-0.68, 0.32, 0.36, 0.082],
      ];
      berryOffsets.forEach(([bx, by, bz, br]) => {
        const berry = new THREE.Mesh(
          new THREE.SphereGeometry(br, 24, 24),
          new THREE.MeshPhysicalMaterial({
            color: '#4f70c8',
            roughness: 0.22,
            metalness: 0.05,
            clearcoat: 0.7,
            clearcoatRoughness: 0.18,
          })
        );
        berry.position.set(bx, by, bz);
        berry.castShadow = true;
        berry.receiveShadow = true;
        baseGroup.add(berry);
      });
    }

    // 底部柔和接触投影承接面（用于增强盲盒悬浮落地感）
    const shadowCatcher = new THREE.Mesh(
      new THREE.CircleGeometry(2.2, 48),
      new THREE.ShadowMaterial({ opacity: 0.32 })
    );
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.position.y = 0.002;
    shadowCatcher.receiveShadow = true;
    baseGroup.add(shadowCatcher);
  }

  // 初始化地台：若默认是 custom_glb 且带 dioramaBaseUrl，在加载器初始化后自动异步装载
  if (params.dioramaPreset !== 'custom_glb' || !params.dioramaBaseUrl) {
    rebuildDioramaBase(params.dioramaPreset === 'custom_glb' ? 'blueberry_terrace' : params.dioramaPreset);
  }

  // ============================================================================
  // GLB 加载 + 自动落底居中 + 哑光搪胶材质适配
  // ============================================================================
  const gltfLoader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  gltfLoader.setDRACOLoader(dracoLoader);

  let currentModelRoot: THREE.Object3D | null = null;
  let currentHasEmbeddedTextures = false;
  let currentNormalizedBottomOffset = 0;
  const originalMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();

  function applyFigureMaterialStyle() {
    if (!currentModelRoot) return;
    const preset = params.clayPreset;

    currentModelRoot.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const useClayOverride =
        preset !== 'auto' || !currentHasEmbeddedTextures;

      if (!useClayOverride) {
        const orig = originalMaterials.get(mesh);
        if (orig) {
          const cloned = Array.isArray(orig) ? orig.map((m) => m.clone()) : orig.clone();
          const list = Array.isArray(cloned) ? cloned : [cloned];
          list.forEach((m) => {
            if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
              const sm = m as THREE.MeshStandardMaterial;
              // 保留混元 3D 原生粗糙度贴图细节（亮面帽檐 vs 哑光针织），同时开启双面修补微小拓扑破洞
              sm.side = THREE.DoubleSide;
              if (!sm.roughnessMap) {
                sm.roughness = Math.max(0.35, Math.min(0.92, params.matteRoughness));
              }
              sm.envMapIntensity = params.envIntensity;
              injectPixelDissolve(sm, dissolveUniforms);
            }
          });
          mesh.material = cloned;
        }
        return;
      }

      if (preset === 'wireframe') {
        const wireMat = new THREE.MeshStandardMaterial({
          color: '#7ce8ff',
          emissive: '#0ea5e9',
          emissiveIntensity: 0.45,
          roughness: 0.4,
          metalness: 0.2,
          wireframe: true,
        });
        injectPixelDissolve(wireMat, dissolveUniforms);
        mesh.material = wireMat;
        return;
      }

      const colorMap: Record<Exclude<ClayMaterialPreset, 'auto' | 'wireframe'>, string> = {
        blueberry_vinyl: '#8ea8df',
        porcelain_white: '#efeae2',
        peach_clay: '#ebbfb8',
      };
      const chosenKey: Exclude<ClayMaterialPreset, 'auto' | 'wireframe'> =
        preset === 'auto' ? 'blueberry_vinyl' : preset;

      const clayMat = new THREE.MeshPhysicalMaterial({
        color: colorMap[chosenKey],
        roughness: params.matteRoughness,
        metalness: 0.04,
        sheen: 0.35,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color('#dce9ff'),
        clearcoat: chosenKey === 'porcelain_white' ? 0.18 : 0.06,
        clearcoatRoughness: 0.55,
      });
      injectPixelDissolve(clayMat, dissolveUniforms);
      mesh.material = clayMat;
    });
  }

  function seatModelOnDiorama() {
    if (!currentModelRoot) return;
    const groundedY = params.autoGround
      ? baseTopY + currentNormalizedBottomOffset + params.yOffset
      : params.yOffset;
    figureContainer.position.set(0, groundedY, 0);

    // 更新像素溶解世界坐标高度范围
    const box = new THREE.Box3().setFromObject(figureContainer);
    dissolveUniforms.uMinY.value = box.min.y;
    dissolveUniforms.uMaxY.value = Math.max(box.min.y + 0.5, box.max.y);
  }

  async function loadModel(
    url: string,
    fileName = 'blueberry.glb',
    playMaterialize = true
  ): Promise<FigureModelStats> {
    clearGroup(figureContainer);
    originalMaterials.clear();
    currentModelRoot = null;

    const gltf = await loadGltfCached(gltfLoader, url);
    const root = gltf.scene;

    let vertexCount = 0;
    let triangleCount = 0;
    let meshCount = 0;
    let hasEmbeddedTextures = false;
    let computedNormals = false;

    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      meshCount += 1;

      const geom = mesh.geometry;
      if (geom) {
        if (!geom.attributes.normal) {
          geom.computeVertexNormals();
          computedNormals = true;
        }
        const posAttr = geom.attributes.position;
        if (posAttr) vertexCount += posAttr.count;
        if (geom.index) {
          triangleCount += Math.floor(geom.index.count / 3);
        } else if (posAttr) {
          triangleCount += Math.floor(posAttr.count / 3);
        }
      }

      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        originalMaterials.set(
          mesh,
          Array.isArray(mesh.material) ? mats.map((m) => m.clone()) : mesh.material.clone()
        );
        mats.forEach((m) => {
          const sm = m as THREE.MeshStandardMaterial;
          if (sm.map || sm.normalMap || sm.roughnessMap || sm.emissiveMap) {
            hasEmbeddedTextures = true;
          }
        });
      }
    });

    // 1. 计算原始包围盒
    root.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(root);
    const rawSizeVec = new THREE.Vector3();
    rawBox.getSize(rawSizeVec);
    const rawCenter = new THREE.Vector3();
    rawBox.getCenter(rawCenter);

    // 2. 自动等比归一化高度（1.64 单位高，黄金盲盒展台占比）+ X/Z 居中 + Y 轴精确落底
    const maxDim = Math.max(rawSizeVec.y, rawSizeVec.x * 0.85, rawSizeVec.z * 0.85, 0.001);
    const targetHeight = 1.64;
    const normScale = targetHeight / maxDim;

    root.scale.setScalar(normScale);
    root.position.set(-rawCenter.x * normScale, -rawBox.min.y * normScale, -rawCenter.z * normScale);

    currentModelRoot = root;
    currentHasEmbeddedTextures = hasEmbeddedTextures;
    currentNormalizedBottomOffset = 0;

    figureContainer.add(root);
    applyFigureMaterialStyle();
    seatModelOnDiorama();

    if (playMaterialize) {
      void playMaterializeEntrance();
    } else {
      dissolveUniforms.uDissolve.value = 1.0;
      baseGroup.scale.setScalar(0.72);
    }

    return {
      fileName,
      vertexCount,
      triangleCount,
      meshCount,
      hasEmbeddedTextures,
      computedNormals,
      rawSize: [
        Number(rawSizeVec.x.toFixed(3)),
        Number(rawSizeVec.y.toFixed(3)),
        Number(rawSizeVec.z.toFixed(3)),
      ],
      normalizedScale: Number(normScale.toFixed(3)),
      groundShiftY: Number((baseTopY + params.yOffset).toFixed(3)),
    };
  }

  // ============================================================================
  // 两拍盲盒入场（地台弹起 + 主角 3D 像素溶解实体化）& 离场溶解
  // ============================================================================
  let entranceRaf = 0;

  function playMaterializeEntrance(): Promise<void> {
    cancelAnimationFrame(entranceRaf);
    return new Promise((resolve) => {
      const start = performance.now();
      const baseDur = 460;
      const figureDelay = 120;
      const figureDur = 680;

      baseGroup.scale.setScalar(0.72);
      dissolveUniforms.uDissolve.value = 1.0;
      if (voxelBlocksRef) {
        voxelBlocksRef.animProgress = 0;
      }

      const tick = (now: number) => {
        if (disposed) {
          resolve();
          return;
        }
        const elapsed = now - start;

        // 第 1 拍：地台弹性升起 + 体素块逐块落位
        const bt = Math.min(1, elapsed / baseDur);
        const backOut = 1 + 1.35 * Math.pow(bt - 1, 3) + 0.35 * Math.pow(bt - 1, 2);
        baseGroup.scale.setScalar(0.72 + 0.28 * backOut);
        if (voxelBlocksRef) {
          voxelBlocksRef.animProgress = Math.min(1, elapsed / 680);
        }

        // 第 2 拍：主角手办带发光像素边自下而上实体化
        if (elapsed >= figureDelay) {
          const ft = Math.min(1, (elapsed - figureDelay) / figureDur);
          const easeOut = 1 - Math.pow(1 - ft, 3);
          dissolveUniforms.uDissolve.value = 1 - easeOut;
        }

        if (elapsed < Math.max(baseDur, figureDelay + figureDur, 760)) {
          entranceRaf = requestAnimationFrame(tick);
        } else {
          baseGroup.scale.setScalar(1);
          if (voxelBlocksRef) voxelBlocksRef.animProgress = 1;
          dissolveUniforms.uDissolve.value = 0;
          resolve();
        }
      };
      entranceRaf = requestAnimationFrame(tick);
    });
  }

  function playDissolveOut(durationMs = 380): Promise<void> {
    cancelAnimationFrame(entranceRaf);
    return new Promise((resolve) => {
      const start = performance.now();
      const tick = (now: number) => {
        if (disposed) {
          resolve();
          return;
        }
        const t = Math.min(1, (now - start) / Math.max(80, durationMs));
        const eased = t * t;
        dissolveUniforms.uDissolve.value = eased;
        baseGroup.scale.setScalar(1 - eased * 0.16);
        if (t < 1) {
          entranceRaf = requestAnimationFrame(tick);
        } else {
          dissolveUniforms.uDissolve.value = 1;
          resolve();
        }
      };
      entranceRaf = requestAnimationFrame(tick);
    });
  }

  // ============================================================================
  // 缩放百分比双向同步（基准距离 4.45 = 100%，初始距离 7.42 = 60%）
  // ============================================================================
  const BASE_ZOOM_DIST = 4.45;
  let lastReportedZoom = DEFAULT_INITIAL_ZOOM;

  function setZoomPercent(percent: number) {
    const clamped = Math.max(40, Math.min(180, percent));
    const targetDist = BASE_ZOOM_DIST / (clamped / 100);
    const dir = camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(dir, targetDist);
    controls.update();
  }

  function resetCamera() {
    camera.position.copy(DEFAULT_CAM_POS);
    controls.target.copy(DEFAULT_TARGET);
    controls.update();
  }

  let customBaseUrl: string | null = params.dioramaBaseUrl || null;
  let dioramaBaseLoadSeq = 0;

  async function loadDioramaBase(url: string, playEntrance = true): Promise<void> {
    const seq = ++dioramaBaseLoadSeq;
    customBaseUrl = url;
    params.dioramaPreset = 'custom_glb';
    params.dioramaBaseUrl = url;

    const gltf = await loadGltfCached(gltfLoader, url);
    if (disposed || seq !== dioramaBaseLoadSeq) return;

    clearGroup(baseGroup);
    orbitOrbs = [];
    voxelBlocksRef = null;

    const root = gltf.scene;
    let baseTriCount = 0;
    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const geom = mesh.geometry;
      if (geom) {
        baseTriCount += geom.index
          ? Math.floor(geom.index.count / 3)
          : Math.floor((geom.attributes.position?.count || 0) / 3);
      }
    });
    const isHeavyBase = baseTriCount > 150000;

    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      // 高面数台面（如 150 万面实模）关闭自身投射阴影、保留接收主角阴影，可显著提升帧率
      mesh.castShadow = !isHeavyBase;
      mesh.receiveShadow = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const sm = m as THREE.MeshStandardMaterial;
          sm.side = THREE.DoubleSide;
          sm.envMapIntensity = params.envIntensity;
        }
      });
    });

    root.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    rawBox.getSize(size);
    rawBox.getCenter(center);

    // 归一化微缩地台宽度约 2.6u，贴底置于 y=0
    const horizMax = Math.max(size.x, size.z, 0.001);
    const baseScale = 2.6 / horizMax;
    root.scale.setScalar(baseScale);
    root.position.set(-center.x * baseScale, -rawBox.min.y * baseScale, -center.z * baseScale);
    baseGroup.add(root);
    root.updateMatrixWorld(true);

    // 高性能中心站位面采样（直接对顶点缓冲区抽样，百万面台面耗时 < 5ms，避免 Raycaster 主线程卡顿）
    const scaledHeight = size.y * baseScale;
    const sampleYs: number[] = [];
    const worldV = new THREE.Vector3();
    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const pos = mesh.geometry?.attributes?.position;
      if (!pos) return;
      const stride = Math.max(1, Math.floor(pos.count / 24000));
      for (let i = 0; i < pos.count; i += stride) {
        worldV.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
        if (Math.abs(worldV.x) <= 0.32 && Math.abs(worldV.z) <= 0.32) {
          sampleYs.push(worldV.y);
        }
      }
    });
    if (sampleYs.length > 0) {
      sampleYs.sort((a, b) => a - b);
      // 取中心区 70% 分位高度作为桌面/台面站立基准面，避开桌底与后方高物件
      const surfaceY = sampleYs[Math.floor((sampleYs.length - 1) * 0.7)];
      baseTopY = Math.max(0.04, Math.min(scaledHeight * 0.85, surfaceY));
    } else {
      baseTopY = Math.min(0.65, Math.max(0.18, scaledHeight * 0.32));
    }

    const shadowCatcher = new THREE.Mesh(
      new THREE.CircleGeometry(2.4, 48),
      new THREE.ShadowMaterial({ opacity: 0.34 })
    );
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.position.y = 0.002;
    shadowCatcher.receiveShadow = true;
    baseGroup.add(shadowCatcher);

    seatModelOnDiorama();
    if (playEntrance) {
      void playMaterializeEntrance();
    } else {
      baseGroup.scale.setScalar(0.72);
    }
  }

  // 若初始参数指定了 custom_glb + dioramaBaseUrl，立即异步加载自定义台面（不自动播入场，交给 loadModel 控制）
  let initialBaseReadyPromise: Promise<void> = Promise.resolve();
  if (params.dioramaPreset === 'custom_glb' && params.dioramaBaseUrl) {
    initialBaseReadyPromise = loadDioramaBase(params.dioramaBaseUrl, false).catch((err) => {
      if (!disposed) {
        console.warn('[figureDioramaRenderer] 加载默认台面失败，回退至蓝莓展台:', err);
        rebuildDioramaBase('blueberry_terrace');
        seatModelOnDiorama();
      }
    });
  }

  function updateParams(partial: Partial<FigureStudioParams>) {
    const prevDiorama = params.dioramaPreset;
    const prevBaseUrl = params.dioramaBaseUrl;
    const prevClay = params.clayPreset;
    const prevRough = params.matteRoughness;
    const prevBackdrop = params.backdropPreset;
    const prevBackdropImg = params.backdropImageUrl;
    Object.assign(params, partial);

    // 更新三点影棚布光
    keyLight.intensity = params.keyIntensity;
    rimLight.intensity = params.rimIntensity;
    rimLight.color.set(params.rimColor);
    fillLight.intensity = params.fillIntensity;
    scene.environmentIntensity = params.envIntensity;
    dissolveUniforms.uEdgeColor.value.set(params.rimColor);

    // 更新背景漩涡配色 / 原卡背景氛围
    const pal = BACKDROP_PALETTES[params.backdropPreset] || BACKDROP_PALETTES.vortex_blue;
    bgUniforms.uColorA.value.set(pal.a);
    bgUniforms.uColorB.value.set(pal.b);
    bgUniforms.uColorC.value.set(pal.c);
    bgUniforms.uSwirlStrength.value = pal.swirl;
    if (
      partial.backdropPreset !== undefined ||
      partial.backdropImageUrl !== undefined ||
      prevBackdrop !== params.backdropPreset ||
      prevBackdropImg !== params.backdropImageUrl
    ) {
      syncBackdropTexture();
    }

    // 切换微缩地台预设或自定义地台 URL
    const baseUrlChanged =
      partial.dioramaBaseUrl !== undefined && partial.dioramaBaseUrl !== prevBaseUrl;
    if (partial.dioramaPreset && partial.dioramaPreset !== prevDiorama) {
      if (params.dioramaPreset === 'custom_glb') {
        const nextBase = params.dioramaBaseUrl || customBaseUrl || DEFAULT_DIORAMA_BASE_URL;
        void loadDioramaBase(nextBase);
      } else {
        dioramaBaseLoadSeq++;
        rebuildDioramaBase(params.dioramaPreset);
        seatModelOnDiorama();
        void playMaterializeEntrance();
      }
    } else if (baseUrlChanged && params.dioramaPreset === 'custom_glb' && params.dioramaBaseUrl) {
      void loadDioramaBase(params.dioramaBaseUrl);
    } else if (partial.autoGround !== undefined || partial.yOffset !== undefined) {
      seatModelOnDiorama();
    }

    if (partial.clayPreset !== undefined && partial.clayPreset !== prevClay) {
      applyFigureMaterialStyle();
    } else if (partial.matteRoughness !== undefined && Math.abs(partial.matteRoughness - prevRough) > 0.001) {
      applyFigureMaterialStyle();
    }

    controls.autoRotate = params.autoRotate;
  }

  // ============================================================================
  // 主渲染循环 + ResizeObserver 自适应
  // ============================================================================
  let disposed = false;
  let rafId = 0;
  const clock = new THREE.Clock();
  const tempMat = new THREE.Matrix4();
  const tempPos = new THREE.Vector3();
  const tempQuat = new THREE.Quaternion();
  const tempScale = new THREE.Vector3();

  const animate = () => {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);

    const elapsed = clock.getElapsedTime();
    bgUniforms.uTime.value = elapsed;

    // 体素地台逐块升起动画
    if (voxelBlocksRef && voxelBlocksRef.animProgress < 1) {
      const { mesh, matrices, delays, animProgress } = voxelBlocksRef;
      for (let i = 0; i < matrices.length; i++) {
        const localT = Math.max(0, Math.min(1, (animProgress * 1.45 - delays[i]) / 0.45));
        const ease = 1 - Math.pow(1 - localT, 3);
        matrices[i].decompose(tempPos, tempQuat, tempScale);
        tempPos.y -= (1 - ease) * 0.42;
        tempScale.multiplyScalar(0.35 + 0.65 * ease);
        tempMat.compose(tempPos, tempQuat, tempScale);
        mesh.setMatrixAt(i, tempMat);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    // 亚克力展台水晶球公转
    if (orbitOrbs.length > 0) {
      orbitOrbs.forEach((orb) => {
        const { angle, radius, baseY, speed } = orb.userData;
        const a = angle + elapsed * speed;
        orb.position.set(
          Math.cos(a) * radius,
          baseY + Math.sin(elapsed * 1.8 + angle) * 0.06,
          Math.sin(a) * radius
        );
      });
    }

    // 可选微悬浮呼吸感
    if (currentModelRoot && params.idleFloat) {
      const basePosY = params.autoGround ? baseTopY + params.yOffset : params.yOffset;
      figureContainer.position.y = basePosY + Math.sin(elapsed * 2.1) * 0.035;
    }

    controls.update();

    // 同步当前缩放比例给底部 HUD（节流 2%）
    const dist = camera.position.distanceTo(controls.target);
    const zoomPct = Math.round((BASE_ZOOM_DIST / Math.max(0.5, dist)) * 100);
    if (Math.abs(zoomPct - lastReportedZoom) >= 2) {
      lastReportedZoom = zoomPct;
      callbacks?.onZoomChange?.(zoomPct);
    }

    renderer.autoClear = false;
    renderer.clear();
    renderer.render(bgScene, bgCamera);
    renderer.clearDepth();
    renderer.render(scene, camera);
  };

  animate();

  const resizeObserver = new ResizeObserver(() => {
    if (disposed) return;
    const nw = Math.max(200, host.clientWidth);
    const nh = Math.max(200, host.clientHeight);
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
    bgUniforms.uResolution.value.set(nw, nh);
  });
  resizeObserver.observe(host);

  return {
    loadModel: async (url: string, fileName?: string, playMaterialize = true) => {
      const [stats] = await Promise.all([
        loadModel(url, fileName, false),
        initialBaseReadyPromise,
      ]);
      // 确保台面与主角全部就位后重新校准一次落底高度
      seatModelOnDiorama();
      if (playMaterialize) {
        void playMaterializeEntrance();
      } else {
        baseGroup.scale.setScalar(0.72);
        dissolveUniforms.uDissolve.value = 1.0;
      }
      return stats;
    },
    loadDioramaBase,
    updateParams,
    setZoomPercent,
    resetCamera,
    playMaterializeEntrance,
    playDissolveOut,
    captureSnapshot() {
      renderer.autoClear = false;
      renderer.clear();
      renderer.render(bgScene, bgCamera);
      renderer.clearDepth();
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/png');
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(entranceRaf);
      resizeObserver.disconnect();
      controls.dispose();
      clearGroup(baseGroup);
      clearGroup(figureContainer);
      envRT.dispose();
      pmrem.dispose();
      dracoLoader.dispose();
      dummyBgTex.dispose();
      loadedBgTex?.dispose();
      bgMesh.geometry.dispose();
      (bgMesh.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
