import * as THREE from 'three';

export interface ThreePackConfig {
  // 光影与材质 (Lighting & Shaders)
  holoPower: number;          // 全息彩虹微光强度 (0.0 ~ 1.0)
  specularPower: number;      // 高光聚光度/锐利度 (10 ~ 100)
  specularIntensity: number;  // 高光反光亮度 (0.0 ~ 1.0)
  ambientLight: number;       // 环境光基调 (0.2 ~ 2.0)
  directionalLight: number;   // 主定向光 (0.2 ~ 2.5)
  exposure: number;           // 色调映射曝光 (0.5 ~ 1.8)
  pointLightStrength: number; // 边缘彩色轮廓光 (0.0 ~ 2.0)
  metalLip: number;           // 撕裂断口银白铝箔金属拉丝光 (0.0 ~ 1.0)

  // 物理与形变 (Physics & Morphing)
  waistPinch: number;         // 气压释放收腰幅度 (0.0 ~ 0.15)
  lipCurl: number;            // 袋口顶唇翻卷度 (0.0 ~ 0.35)
  bendZ: number;              // 撕条剥离拱起高度 (0.5 ~ 3.0)
  liftY: number;              // 撕条上翘抬升量 (0.2 ~ 2.0)
  twistZ: number;             // 撕条微扭曲度 (0.0 ~ 0.3)
  tearSnag: number;           // 撕裂边缘微锯齿毛茬感 (0.0 ~ 1.0)
  sparkEnabled: boolean;      // 金属撕裂火花 (true/false)
  pullDepth: number;          // 鱼嘴开腔深度 (0.1 ~ 0.6)
  pullStretchY: number;       // 前膜向下翻卷拉伸幅度 (0.2 ~ 1.0)

  // 视差与图层定位微调 (Parallax & Layer Positioning)
  tiltSensitivity: number;    // 3D 偏转灵敏度 (0.00 ~ 0.12, 默认 0.045 消除大角度黑线)
  stripOffsetY: number;       // 撕条垂直偏移 (-0.10 ~ 0.10)
  stripOffsetX: number;       // 撕条水平偏移 (-0.10 ~ 0.10)
  stripOverlap: number;       // 撕条咬合重叠量 (0.00 ~ 0.04, 消除仰视黑线)
  bodyOffsetY: number;        // 袋身垂直偏移 (-0.10 ~ 0.10)
  bodyOffsetX: number;        // 袋身水平偏移 (-0.10 ~ 0.10)
  layerGapZ: number;          // 撕条与袋身前后的初始 Z 间距 (0.000 ~ 0.020)
}

export const DEFAULT_THREE_PACK_CONFIG: ThreePackConfig = {
  holoPower: 0.28,
  specularPower: 48,
  specularIntensity: 0.20,
  ambientLight: 0.85,
  directionalLight: 1.00,
  exposure: 1.00,
  pointLightStrength: 0.60,
  metalLip: 0.65,
  waistPinch: 0.038,
  lipCurl: 0.15,
  bendZ: 1.55,
  liftY: 0.95,
  twistZ: 0.12,
  tearSnag: 0.35,
  sparkEnabled: true,
  pullDepth: 0.32,
  pullStretchY: 0.65,
  tiltSensitivity: 0.045,
  stripOffsetY: 0.000,
  stripOffsetX: 0.000,
  stripOverlap: 0.022,
  bodyOffsetY: 0.000,
  bodyOffsetX: 0.000,
  layerGapZ: 0.000,
};

export const PACK_CONFIG_PRESETS: Record<
  string,
  { label: string; desc: string; icon: string; config: ThreePackConfig }
> = {
  naturalShimmer: {
    label: '✨ 自然微光 (推荐)',
    desc: '柔和金属微反光，微幅 3D 悬浮，撕条无缝咬合，适合高质感铝箔包装',
    icon: 'Sparkles',
    config: {
      ...DEFAULT_THREE_PACK_CONFIG,
    },
  },
  matteFoil: {
    label: '🛡️ 哑光厚铝箔',
    desc: '弱高光与极低虹彩，表现加厚磨砂袋与低应力释放微形变',
    icon: 'Shield',
    config: {
      ...DEFAULT_THREE_PACK_CONFIG,
      holoPower: 0.06,
      specularPower: 22,
      specularIntensity: 0.12,
      ambientLight: 0.95,
      directionalLight: 0.85,
      exposure: 0.95,
      pointLightStrength: 0.25,
      metalLip: 0.40,
      waistPinch: 0.022,
      lipCurl: 0.10,
      bendZ: 1.30,
      liftY: 0.80,
      twistZ: 0.08,
      tearSnag: 0.50,
      sparkEnabled: false,
      pullDepth: 0.25,
      pullStretchY: 0.55,
      tiltSensitivity: 0.035,
    },
  },
  prismRainbow: {
    label: '🌈 电镀极光镭射',
    desc: '强烈的衍射光栅色彩干涉与亮眼点光源，适合炫彩特装卡包',
    icon: 'Flame',
    config: {
      ...DEFAULT_THREE_PACK_CONFIG,
      holoPower: 0.68,
      specularPower: 34,
      specularIntensity: 0.45,
      ambientLight: 1.10,
      directionalLight: 1.35,
      exposure: 1.08,
      pointLightStrength: 1.20,
      metalLip: 0.85,
      waistPinch: 0.055,
      lipCurl: 0.20,
      bendZ: 1.80,
      liftY: 1.10,
      twistZ: 0.16,
      tearSnag: 0.30,
      sparkEnabled: true,
      pullDepth: 0.38,
      pullStretchY: 0.75,
      tiltSensitivity: 0.055,
    },
  },
  rigidMinimal: {
    label: '📐 挺拔硬质卡套',
    desc: '零收腰凹折，笔直挺括，适合硬卡套纸盒或加硬封包',
    icon: 'Maximize2',
    config: {
      ...DEFAULT_THREE_PACK_CONFIG,
      holoPower: 0.22,
      specularPower: 56,
      specularIntensity: 0.18,
      ambientLight: 0.90,
      directionalLight: 1.00,
      exposure: 1.00,
      pointLightStrength: 0.40,
      metalLip: 0.30,
      waistPinch: 0.000,
      lipCurl: 0.06,
      bendZ: 1.25,
      liftY: 0.70,
      twistZ: 0.05,
      tearSnag: 0.15,
      sparkEnabled: true,
      pullDepth: 0.18,
      pullStretchY: 0.40,
      tiltSensitivity: 0.025,
    },
  },
};

export interface ThreePackInstance {
  setProgress: (p: number) => void;
  getProgress: () => number;
  setSteer: (steer: number) => void;
  setPullProgress: (pp: number) => void;
  getPullProgress: () => number;
  setMouse: (normX: number, normY: number) => void;
  setCardProgress: (cp: number) => void;
  updateCardTexture: (url: string) => void;
  updateConfig: (cfg: Partial<ThreePackConfig>) => void;
  getConfig: () => ThreePackConfig;
  recenter: () => void;
  dispose: () => void;
}

export interface MountThreePackOptions {
  sealedTextureUrl?: string;
  openedTextureUrl?: string;
  stripTextureUrl?: string;
  liningTextureUrl?: string;
  cardFrontUrl?: string;
  cardBackUrl?: string;
  initialConfig?: Partial<ThreePackConfig>;
  onTearProgress?: (progress: number) => void;
}

/**
 * Three.js 真实参数化薄膜撕袋引擎
 * - 物理细分网格连续贝塞尔剥离弯曲
 * - 袋身向下拉落退出，卡片居中放大展示 (Center Stage Drop Out)
 * - 接缝咬合重叠与微幅视差偏转 (消除仰角黑线)
 * - 撕条与袋身图层坐标可自定义微调
 */
export function mountThreePack(
  container: HTMLElement,
  options: MountThreePackOptions = {}
): ThreePackInstance {
  const width = container.clientWidth || 360;
  const height = container.clientHeight || 560;

  // 当前运行时配置
  const currentConfig: ThreePackConfig = {
    ...DEFAULT_THREE_PACK_CONFIG,
    ...options.initialConfig,
  };

  // 1. Three.js 场景基础配置
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  camera.position.set(0, 0, 4.4);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = currentConfig.exposure;
  container.appendChild(renderer.domElement);

  // 2. 灯光系统
  const ambientLight = new THREE.AmbientLight(0xffffff, currentConfig.ambientLight);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, currentConfig.directionalLight);
  dirLight.position.set(2, 3, 4);
  scene.add(dirLight);

  const blueLight = new THREE.PointLight(0x67e8f9, currentConfig.pointLightStrength, 8);
  blueLight.position.set(-2, 1.5, 2.5);
  scene.add(blueLight);

  const goldLight = new THREE.PointLight(0xf59e0b, currentConfig.pointLightStrength * 0.8, 8);
  goldLight.position.set(2, -1, 2.5);
  scene.add(goldLight);

  // 3. 根旋转组与分层组
  // rootGroup: 响应鼠标轻微偏转
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  // packGroup: 包含包装袋前膜、撕条、背壳内衬；撕开完成后向下整体滑落退出视口
  const packGroup = new THREE.Group();
  rootGroup.add(packGroup);

  // 4. 材质与贴图加载
  const textureLoader = new THREE.TextureLoader();

  const stripTex = textureLoader.load(
    options.stripTextureUrl || '/packs/pack_strip_norm.png'
  );
  stripTex.colorSpace = THREE.SRGBColorSpace;

  const openedTex = textureLoader.load(
    options.openedTextureUrl || '/packs/pack_opened_norm.png'
  );
  openedTex.colorSpace = THREE.SRGBColorSpace;

  const sealedTex = textureLoader.load(
    options.sealedTextureUrl || '/packs/pack_sealed_norm.png'
  );
  sealedTex.colorSpace = THREE.SRGBColorSpace;

  // 内衬深绿花纹贴图
  const liningCanvas = document.createElement('canvas');
  liningCanvas.width = 512;
  liningCanvas.height = 512;
  const lctx = liningCanvas.getContext('2d')!;
  const lgrad = lctx.createLinearGradient(0, 0, 512, 512);
  lgrad.addColorStop(0, '#11291b');
  lgrad.addColorStop(0.5, '#173c26');
  lgrad.addColorStop(1, '#0b1d13');
  lctx.fillStyle = lgrad;
  lctx.fillRect(0, 0, 512, 512);
  // 绘制暗金色微星芒防伪底纹
  lctx.fillStyle = 'rgba(234, 179, 8, 0.22)';
  for (let i = 0; i < 40; i++) {
    const rx = (i * 73) % 480 + 16;
    const ry = (i * 97) % 480 + 16;
    lctx.beginPath();
    lctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
    lctx.fill();
  }
  const liningTex = new THREE.CanvasTexture(liningCanvas);
  liningTex.colorSpace = THREE.SRGBColorSpace;

  // 全息着色器 Uniforms
  const uniforms = {
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uHoloPower: { value: currentConfig.holoPower },
    uSpecularPower: { value: currentConfig.specularPower },
    uSpecularIntensity: { value: currentConfig.specularIntensity },
    uOpacity: { value: 1.0 },
    uTearP: { value: 0.0 },
    uMetalLip: { value: currentConfig.metalLip },
  };

  const createHoloMaterial = (tex: THREE.Texture, transparent = true) => {
    return new THREE.ShaderMaterial({
      uniforms: {
        ...uniforms,
        map: { value: tex },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vWorldPosition;
        void main() {
          vUv = uv;
          vNormal = normalize(normalMatrix * normal);
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D map;
        uniform float uTime;
        uniform vec2 uMouse;
        uniform float uHoloPower;
        uniform float uSpecularPower;
        uniform float uSpecularIntensity;
        uniform float uOpacity;
        uniform float uTearP;
        uniform float uMetalLip;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vWorldPosition;

        vec3 rainbow(float t) {
          return 0.52 + 0.48 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
        }

        void main() {
          vec4 texColor = texture2D(map, vUv);
          if (texColor.a < 0.05) discard;

          vec3 viewDir = normalize(cameraPosition - vWorldPosition);

          // 物理全息彩色干涉相角
          float phase = vUv.x * 1.6 + vUv.y * 0.9 + uMouse.x * 1.3 + uMouse.y * 0.7;
          vec3 holo = rainbow(phase);

          // 动感聚光高光
          vec3 lightDir = normalize(vec3(uMouse.x * 2.5, uMouse.y * 2.5 + 1.2, 2.5));
          vec3 halfDir = normalize(lightDir + viewDir);
          float spec = pow(max(dot(vNormal, halfDir), 0.0), uSpecularPower);

          vec3 rgb = texColor.rgb;
          rgb = mix(rgb, rgb * (0.85 + holo * 0.35) + holo * 0.08, uHoloPower);
          rgb += vec3(spec * uSpecularIntensity);

          // holo.yashb.xyz 精髓：撕裂断口边缘银白金属截面拉丝光 (Torn Metal Lip Highlight)
          if (uTearP > 0.005 && uTearP < 0.995 && uMetalLip > 0.01) {
            float distToCrest = abs(vUv.x - uTearP);
            if (distToCrest < 0.038) {
              float lipIntensity = (1.0 - smoothstep(0.0, 0.038, distToCrest));
              // 金属截面微拉丝反光噪波
              float microGlitter = 0.85 + 0.35 * cos(vUv.y * 80.0 + uTime * 6.0);
              vec3 metalSilver = vec3(0.96, 0.98, 1.0) * 1.85 * microGlitter;
              rgb += metalSilver * lipIntensity * uMetalLip;
            }
          }

          gl_FragColor = vec4(rgb, texColor.a * uOpacity);
        }
      `,
      transparent,
      side: THREE.DoubleSide,
      depthWrite: true,
    });
  };

  // 5. 尺寸与网格定义
  // 裁切素材尺寸: 565 × 924 (宽高比 0.6115)
  // 撕条实际高度: 58px / 924px ≈ 0.0628 (占总高 6.28%)
  const packW = 1.84;
  const packH = 3.01;
  const stripH = packH * (58 / 924); // ~0.189
  const stripBaseY = packH * 0.5 - stripH * 0.5;

  // ============================================================================
  // 5.1 后背板与袋内深绿内衬 (Back Shell)
  // ============================================================================
  const backGeo = new THREE.PlaneGeometry(packW, packH, 24, 48);
  const backMat = new THREE.MeshStandardMaterial({
    map: liningTex,
    roughness: 0.45,
    metalness: 0.5,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const backMesh = new THREE.Mesh(backGeo, backMat);
  backMesh.position.set(0, 0, -0.06);
  packGroup.add(backMesh);
  const backBasePositions = backGeo.attributes.position.array.slice();

  // ============================================================================
  // 5.2 实体卡片 (Card inside pocket) - 坚硬挺拔，随卡包下拉逐步褪壳显露
  // 贴图精致呈现同心星轨、行星与璀璨八芒星全息质感 (趋近参考视频)
  // ============================================================================
  const cardW = 1.34;
  const cardH = 1.88;
  const cardGeo = new THREE.PlaneGeometry(cardW, cardH);

  const cardCanvas = document.createElement('canvas');
  cardCanvas.width = 600;
  cardCanvas.height = 840;
  const cctx = cardCanvas.getContext('2d')!;

  // 1. 底色渐变 (深邃神秘星空微光)
  const bgGrad = cctx.createRadialGradient(300, 380, 40, 300, 420, 450);
  bgGrad.addColorStop(0, '#fef08a');
  bgGrad.addColorStop(0.2, '#c084fc');
  bgGrad.addColorStop(0.5, '#60a5fa');
  bgGrad.addColorStop(0.8, '#312e81');
  bgGrad.addColorStop(1, '#0f172a');
  cctx.fillStyle = bgGrad;
  cctx.fillRect(0, 0, 600, 840);

  // 2. 绘制星轨同心圆弧 (Refined Celestial Orbits)
  cctx.save();
  cctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  cctx.lineWidth = 3.5;
  for (let r = 90; r < 580; r += 55) {
    cctx.beginPath();
    cctx.arc(300, 340, r, 0, Math.PI * 2);
    cctx.stroke();
  }
  // 放射线
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
    cctx.beginPath();
    cctx.moveTo(300, 340);
    cctx.lineTo(300 + Math.cos(a) * 450, 340 + Math.sin(a) * 450);
    cctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    cctx.lineWidth = 2;
    cctx.stroke();
  }
  cctx.restore();

  // 3. 绘制中央行星与星芒
  cctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  cctx.beginPath();
  cctx.arc(220, 400, 24, 0, Math.PI * 2);
  cctx.fill();
  cctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  cctx.lineWidth = 4;
  cctx.beginPath();
  cctx.ellipse(220, 400, 46, 12, -0.35, 0, Math.PI * 2);
  cctx.stroke();

  // 4. 精美银白金属外边框 (Metallic Silver Border)
  cctx.strokeStyle = '#e2e8f0';
  cctx.lineWidth = 20;
  cctx.strokeRect(10, 10, 580, 820);
  cctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  cctx.lineWidth = 4;
  cctx.strokeRect(22, 22, 556, 796);

  // 5. 标识文字
  cctx.fillStyle = '#ffffff';
  cctx.font = 'bold 32px sans-serif';
  cctx.fillText('LIFE PACK', 48, 70);
  cctx.fillStyle = '#38bdf8';
  cctx.font = 'bold 20px monospace';
  cctx.fillText('LP-0007 · SECRET RARE', 48, 105);

  const cardTex = new THREE.CanvasTexture(cardCanvas);
  cardTex.colorSpace = THREE.SRGBColorSpace;

  const cardMat = new THREE.MeshStandardMaterial({
    map: cardTex,
    roughness: 0.25,
    metalness: 0.55,
    side: THREE.FrontSide,
  });
  const cardMesh = new THREE.Mesh(cardGeo, cardMat);
  const cardBaseY = -0.42;
  cardMesh.position.set(0, cardBaseY, -0.04);
  rootGroup.add(cardMesh);

  // ============================================================================
  // 5.25 接缝防漏光全息补强底衬 (Seam Underlay Patch - 100% 杜绝黑线透出)
  // 放置在撕条与袋口开口后方 0.001 处，采样原版密封铝箔全息纹理
  // 即使在微距、倾角下，也绝不透出背景深色内衬
  // ============================================================================
  const seamPatchH = 0.08;
  const seamGeo = new THREE.PlaneGeometry(packW, seamPatchH, 24, 2);
  const seamUvAttr = seamGeo.attributes.uv;
  for (let i = 0; i < seamUvAttr.count; i++) {
    const vInPatch = seamUvAttr.getY(i); // 0 (底) .. 1 (顶)
    // 对应原版密封卡包中切口交界处的归一化 V 坐标 (撕条切口在顶部约 93.7% 高度)
    const baseV = 0.938;
    const vTotal = baseV + (vInPatch - 0.5) * (seamPatchH / packH);
    seamUvAttr.setY(i, Math.max(0.0, Math.min(1.0, vTotal)));
  }
  seamUvAttr.needsUpdate = true;
  const seamMat = createHoloMaterial(sealedTex, true);
  const seamMesh = new THREE.Mesh(seamGeo, seamMat);
  seamMesh.position.set(
    currentConfig.bodyOffsetX,
    stripBaseY - currentConfig.stripOverlap * 0.5,
    0.038
  );
  packGroup.add(seamMesh);

  // ============================================================================
  // 5.3 袋身前膜 (Front Pouch Body) - 开口袋身主体 (细分网格支持鱼嘴开腔与金属折痕)
  // ============================================================================
  const frontGeo = new THREE.PlaneGeometry(packW, packH, 36, 64);
  const frontMat = createHoloMaterial(openedTex, true);
  const frontMesh = new THREE.Mesh(frontGeo, frontMat);
  frontMesh.position.set(currentConfig.bodyOffsetX, currentConfig.bodyOffsetY, 0.04);
  packGroup.add(frontMesh);

  const frontBasePositions = frontGeo.attributes.position.array.slice();

  // ============================================================================
  // 5.4 参数化连续撕裂剥离带 (Continuous Bending Tear Strip Mesh)
  // 包含 stripOverlap 咬合量，稍微向下延展覆盖切口上沿，彻底杜绝仰视夹缝黑线
  // ============================================================================
  const stripSegmentsX = 48;
  const stripSegmentsY = 6;
  const stripEffectiveH = stripH + currentConfig.stripOverlap;
  const stripGeo = new THREE.PlaneGeometry(
    packW,
    stripEffectiveH,
    stripSegmentsX,
    stripSegmentsY
  );
  const stripMat = createHoloMaterial(stripTex, true);
  const stripMesh = new THREE.Mesh(stripGeo, stripMat);

  // 初始严丝合缝对齐在袋子顶部，并微量向下盖住袋身
  const calcStripPos = () => ({
    x: currentConfig.stripOffsetX,
    y: stripBaseY + currentConfig.stripOffsetY - currentConfig.stripOverlap * 0.5,
    z: 0.04 + currentConfig.layerGapZ,
  });

  const initStripP = calcStripPos();
  stripMesh.position.set(initStripP.x, initStripP.y, initStripP.z);
  packGroup.add(stripMesh);

  const stripBasePositions = stripGeo.attributes.position.array.slice();

  // 撕裂金属火花光点
  const sparkGeo = new THREE.SphereGeometry(0.035, 12, 12);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
  });
  const sparkMesh = new THREE.Mesh(sparkGeo, sparkMat);
  sparkMesh.position.set(-packW * 0.5, stripBaseY, 0.1);
  packGroup.add(sparkMesh);

  // ============================================================================
  // 6. 核心物理形变更新循环
  // ============================================================================
  let currentProgress = 0;
  let targetProgress = 0;
  let currentPullProgress = 0;
  let targetPullProgress = 0;
  let currentCardProgress = 0;
  let targetCardProgress = 0;
  let currentSteer = 0;
  let targetSteer = 0;
  let mouse = new THREE.Vector2(0, 0);

  function updateMeshes() {
    // 平滑进度缓动
    currentProgress += (targetProgress - currentProgress) * 0.16;
    currentPullProgress += (targetPullProgress - currentPullProgress) * 0.15;
    currentCardProgress += (targetCardProgress - currentCardProgress) * 0.12;
    currentSteer += (targetSteer - currentSteer) * 0.18;

    const p = Math.min(1.0, Math.max(0.0, currentProgress));
    const pp = Math.min(1.0, Math.max(0.0, currentPullProgress));
    const cp = Math.min(1.0, Math.max(0.0, currentCardProgress));

    uniforms.uTearP.value = p;
    uniforms.uMetalLip.value = currentConfig.metalLip;

    const sPos = calcStripPos();

    // ------------------------------------------------------------------------
    // 6.1 撕条顶点连续弯折 (细分网格贝塞尔受力曲线 + 动态舵向 Steering + 微锯齿断口 Snag)
    // ------------------------------------------------------------------------
    const stripPos = stripGeo.attributes.position.array as Float32Array;
    const tearX = -packW * 0.5 + p * packW;

    for (let i = 0; i < stripPos.length; i += 3) {
      const bx = stripBasePositions[i];
      const by = stripBasePositions[i + 1];
      const bz = stripBasePositions[i + 2];

      const u = (bx + packW * 0.5) / packW; // 0..1 从左到右

      if (u >= p) {
        // 未撕开部分：严格锁死共面，接缝为 0！
        stripPos[i] = bx;
        stripPos[i + 1] = by;
        stripPos[i + 2] = bz;
      } else {
        // 已撕开部分：以当前的撕裂点 tearX 为弯曲起点向左拱起
        const dist = p - u;
        const t = Math.min(1.0, dist / Math.max(0.001, p));

        const bendZ = dist * currentConfig.bendZ * (1.0 + 0.5 * Math.sin(t * Math.PI));
        // holo.yashb.xyz 精髓：动态舵向 (Dynamic Steering) - 手指斜向拖拽拉动已剥离薄膜上下偏转
        const steerInfluence = currentSteer * dist * 0.42;
        const liftY = dist * currentConfig.liftY * (1.0 + 0.3 * t) + steerInfluence;
        const shiftX = dist * 0.14;
        const twistZ = (by / stripH) * currentConfig.twistZ * Math.sin(t * Math.PI);

        // 撕裂断口微锯齿毛茬感 (Micro-sawtooth Jagged Crest Wander)
        let snagOffsetY = 0;
        let snagOffsetX = 0;
        if (currentConfig.tearSnag > 0.01) {
          const snagDist = Math.abs(u - p);
          if (snagDist < 0.08) {
            const snagWeight = 1.0 - snagDist / 0.08;
            const snagWave = Math.sin(bx * 75.0 + by * 35.0);
            snagOffsetY = snagWave * 0.0065 * currentConfig.tearSnag * snagWeight;
            snagOffsetX = Math.cos(bx * 60.0) * 0.0035 * currentConfig.tearSnag * snagWeight;
          }
        }

        stripPos[i] = bx + shiftX + snagOffsetX;
        stripPos[i + 1] = by + liftY + snagOffsetY;
        stripPos[i + 2] = bz + bendZ + twistZ;
      }
    }
    stripGeo.attributes.position.needsUpdate = true;
    stripGeo.computeVertexNormals();

    // 当完全撕开时，撕条自然向后弯卷立在卡顶后方 (趋近参考视频，不生硬飞离)
    if (p > 0.94) {
      const settleP = (p - 0.94) / 0.06;
      // 撕条向后上方弯折拱起，随向下拉扯 pp 逐渐伏倒在卡片后方
      stripMesh.position.x = sPos.x + settleP * 0.25;
      stripMesh.position.y = sPos.y + settleP * 0.15 - pp * 0.8;
      stripMesh.position.z = sPos.z - settleP * 0.08 - pp * 0.15;
      stripMesh.rotation.z = settleP * 0.18;
      stripMesh.rotation.x = -settleP * 0.5 - pp * 0.6;
      stripMat.opacity = Math.max(0.0, (1.0 - pp * 0.9) * uniforms.uOpacity.value);
    } else {
      stripMesh.position.set(sPos.x, sPos.y, sPos.z);
      stripMesh.rotation.set(0, 0, 0);
      stripMat.opacity = uniforms.uOpacity.value;
    }

    // 接缝防漏光全息补强底衬：撕开完成后随着撕裂点同步淡出，未撕开处 100% 遮蔽缝隙
    if (p > 0.92) {
      const seamFade = Math.max(0.0, (1.0 - (p - 0.92) / 0.08) * (1.0 - pp));
      seamMat.opacity = seamFade * uniforms.uOpacity.value;
    } else {
      seamMat.opacity = (1.0 - pp * 0.8) * uniforms.uOpacity.value;
    }

    // 撕裂金属火花光点 (跟随撕裂锋面与舵向倾角)
    if (currentConfig.sparkEnabled && p > 0.02 && p < 0.96) {
      sparkMesh.position.set(tearX + sPos.x, sPos.y + currentSteer * 0.08, 0.12);
      sparkMat.opacity = 0.95 * uniforms.uOpacity.value;
      sparkMesh.scale.setScalar(1.0 + Math.sin(uniforms.uTime.value * 22.0) * 0.35);
    } else {
      sparkMat.opacity = 0;
    }

    // ------------------------------------------------------------------------
    // 6.2 袋身前膜与后背板物理形变：
    // 严格按照真实视频模拟：铝箔在坚硬卡片支撑下，被向下强烈挤压、手风琴折叠堆叠
    // (Foil Accordion Compression & Origami Diamond Buckling Crumple)
    // ------------------------------------------------------------------------
    const frontPos = frontGeo.attributes.position.array as Float32Array;
    const backPos = backGeo.attributes.position.array as Float32Array;
    const topY = packH * 0.5;

    // 前膜高真实度物理压缩与折痕
    for (let i = 0; i < frontPos.length; i += 3) {
      const bx = frontBasePositions[i];
      const by = frontBasePositions[i + 1];
      const bz = frontBasePositions[i + 2];

      const v = (by + topY) / packH; // 0 (底) .. 1 (顶)
      const normX = bx / (packW * 0.5); // -1 .. +1

      // 1. 撕裂阶段基础微弹性：气压释放侧腰微凹折与自然微膨
      const pinchFactor = Math.sin(v * Math.PI) * currentConfig.waistPinch * p;
      const puffZ = Math.sin(v * Math.PI) * 0.038;

      // 撕裂后、未下拉时顶唇的自然微松弛外翻
      const isTopLip = Math.max(0.0, (v - 0.82) / 0.18);
      const naturalCurlZ = Math.pow(isTopLip, 2.0) * currentConfig.lipCurl * p * (1.0 - pp);
      const naturalCurlY = -Math.pow(isTopLip, 2.0) * (currentConfig.lipCurl * 0.35) * p * (1.0 - pp);

      // 2. 纵向手风琴压缩堆叠 (Accordion Vertical Compression)
      // 随着手指向下拉扯 pp 增加，顶部被压低至原高约 30%，薄膜向下堆叠折聚
      const compressRate = pp * 0.74; // 压缩至约 26% 高度
      const compY = -topY + (by + topY) * (1.0 - compressRate);

      // 3. 袋口非对称 V 领深度下塌 (Asymmetrical V-Sag)
      // 对应视频中撕口处深陷、中央大幅下折露出卡片的折领形态
      const sagWeight = Math.pow(v, 1.6);
      const asymmetricalV = 1.0 - 0.28 * normX - 0.32 * normX * normX;
      const vSagY = -pp * 0.45 * sagWeight * Math.max(0.0, asymmetricalV);

      // 4. 铝箔多面体金属折痕 (Origami Diamond Buckling & Pleat Waves)
      // 真实金属铝箔在纵向挤压时自发产生的斜向菱形抗折力波浪与横向多层堆叠褶皱
      const waveFreq = 16.0 + pp * 14.0;
      const accordionPleat = Math.sin(v * waveFreq) * 0.085;
      const diagCrease1 = Math.sin((bx * 5.2 + v * 15.0) * 1.15) * 0.075;
      const diagCrease2 = Math.cos((bx * 5.8 - v * 13.5) * 1.10) * 0.065;
      const crumpleWave = (accordionPleat + diagCrease1 + diagCrease2) * Math.sin(v * Math.PI);
      const crumpleZ = pp * crumpleWave * currentConfig.pullStretchY;

      // 5. 前拱厚度与卡片防护空间 (Forward Pocket Bulge)
      // 卡片位于袋内，前膜挤压时只能向前翻卷拱出，形成极具厚度感的折叠团
      const forwardBulge = pp * currentConfig.pullDepth * 0.85 * Math.sin(v * 0.9 * Math.PI) * Math.max(0.0, Math.cos(normX * 1.2));

      // 6. 两侧边缘折纸锯齿起伏 (Lateral Origami Flare)
      const edgeFlare = pp * 0.09 * Math.sin(v * 18.0) * Math.sign(bx);

      const nx = bx * (1.0 - pinchFactor) + edgeFlare;
      const ny = by * (1.0 - pp) + (compY + vSagY) * pp + naturalCurlY;
      const nz = bz + puffZ + naturalCurlZ + (crumpleZ + forwardBulge);

      frontPos[i] = nx;
      frontPos[i + 1] = ny;
      frontPos[i + 2] = nz;
    }
    frontGeo.attributes.position.needsUpdate = true;
    frontGeo.computeVertexNormals();

    // 后背板同步向后下方压缩堆叠，露出卡片上半身
    for (let i = 0; i < backPos.length; i += 3) {
      const by = backBasePositions[i + 1];
      const v = (by + topY) / packH;
      const compY = -topY + (by + topY) * (1.0 - pp * 0.72);
      backPos[i + 1] = by * (1.0 - pp) + compY * pp;
      // 底部微拱
      backPos[i + 2] = backBasePositions[i + 2] - pp * 0.04 * Math.sin(v * Math.PI);
    }
    backGeo.attributes.position.needsUpdate = true;
    backGeo.computeVertexNormals();

    // ------------------------------------------------------------------------
    // 6.3 卡片破袋升起并居中 (随着卡包褪下，卡片稳稳展露并高光悬浮)
    // ------------------------------------------------------------------------
    if (cp <= 0.001) {
      // 下拉阶段：卡包在中央压缩堆叠，卡片在袋内稳健挺立并随着褪壳自然露出
      packGroup.position.set(0, 0, 0);
      packGroup.scale.set(1, 1, 1);
      uniforms.uOpacity.value = 1.0;
      backMat.opacity = 1.0;

      // 随卡包向下褪去，卡片适度微幅向上舒展 (0.15 单位) 呈现脱壳而出的立卡仪式感
      const revealCardY = cardBaseY + pp * 0.16;
      cardMesh.position.set(0, revealCardY, -0.02);
      cardMesh.scale.set(1.0, 1.0, 1.0);
      cardMesh.rotation.set(0, 0, 0);
    } else {
      // 卡片完全破袋升起并居中放大，卡包已压瘪成为底部闪光底托并随重力下沉淡出
      const dropT = Math.min(1.0, Math.max(0.0, cp));
      const dropY = -Math.pow(dropT, 1.5) * 3.8;
      packGroup.position.y = dropY;
      packGroup.position.z = -dropT * 0.25;

      const fadeOpacity = Math.max(0.0, 1.0 - Math.pow(dropT, 1.8));
      uniforms.uOpacity.value = fadeOpacity;
      backMat.opacity = fadeOpacity;

      // 卡片顺势平滑移动至屏幕正中央
      let targetCardY = cardBaseY + 0.16;
      let targetCardZ = -0.02;
      let targetScale = 1.0;

      if (cp <= 0.45) {
        const t1 = cp / 0.45;
        targetCardY = THREE.MathUtils.lerp(cardBaseY + 0.16, 0.32, t1);
        targetCardZ = THREE.MathUtils.lerp(-0.02, 0.18, Math.pow(t1, 1.2));
        targetScale = 1.0;
      } else {
        const t2 = (cp - 0.45) / 0.55;
        targetCardY = THREE.MathUtils.lerp(0.32, 0.0, t2);
        targetCardZ = THREE.MathUtils.lerp(0.18, 0.45, t2);
        targetScale = THREE.MathUtils.lerp(1.0, 1.25, t2);
      }

      cardMesh.scale.set(targetScale, targetScale, 1.0);

      // 完全居中后微幅精致悬浮浮动
      if (cp >= 0.98) {
        const floatY = Math.sin(uniforms.uTime.value * 2.2) * 0.035;
        const floatRot = Math.sin(uniforms.uTime.value * 1.6) * 0.025;
        cardMesh.position.set(0, targetCardY + floatY, targetCardZ);
        cardMesh.rotation.set(0, floatRot, 0);
      } else {
        cardMesh.position.set(0, targetCardY, targetCardZ);
        cardMesh.rotation.set(0, 0, (1.0 - cp) * -0.04);
      }
    }

    // ------------------------------------------------------------------------
    // 6.4 视角 3D 偏转联动 (使用 tiltSensitivity，默认 0.045 极微幅动感，消除仰角黑线)
    // ------------------------------------------------------------------------
    const tilt = currentConfig.tiltSensitivity;
    rootGroup.rotation.y = THREE.MathUtils.lerp(
      rootGroup.rotation.y,
      mouse.x * tilt,
      0.1
    );
    rootGroup.rotation.x = THREE.MathUtils.lerp(
      rootGroup.rotation.x,
      -mouse.y * tilt,
      0.1
    );
  }

  // 7. 渲染时钟循环
  let reqId = 0;
  let lastTime = performance.now();

  function animate(now: number) {
    reqId = requestAnimationFrame(animate);
    const delta = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    uniforms.uTime.value += delta;
    updateMeshes();
    renderer.render(scene, camera);
  }
  reqId = requestAnimationFrame(animate);

  // 8. 窗口尺寸自适应
  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const cr = entry.contentRect;
      if (cr.width > 0 && cr.height > 0) {
        camera.aspect = cr.width / cr.height;
        camera.updateProjectionMatrix();
        renderer.setSize(cr.width, cr.height);
      }
    }
  });
  resizeObserver.observe(container);

  return {
    setProgress: (p: number) => {
      targetProgress = Math.min(1.0, Math.max(0.0, p));
      options.onTearProgress?.(targetProgress);
    },
    getProgress: () => currentProgress,
    setSteer: (steer: number) => {
      targetSteer = Math.max(-0.55, Math.min(0.55, steer));
    },
    setPullProgress: (pp: number) => {
      targetPullProgress = Math.min(1.0, Math.max(0.0, pp));
    },
    getPullProgress: () => currentPullProgress,
    setMouse: (normX: number, normY: number) => {
      mouse.set(normX, normY);
      uniforms.uMouse.value.set(normX, normY);
    },
    setCardProgress: (cp: number) => {
      targetCardProgress = Math.min(1.0, Math.max(0.0, cp));
    },
    updateCardTexture: (url: string) => {
      textureLoader.load(url, (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        cardMat.map = t;
        cardMat.needsUpdate = true;
      });
    },
    updateConfig: (newCfg: Partial<ThreePackConfig>) => {
      Object.assign(currentConfig, newCfg);
      if (newCfg.holoPower !== undefined) {
        uniforms.uHoloPower.value = newCfg.holoPower;
      }
      if (newCfg.specularPower !== undefined) {
        uniforms.uSpecularPower.value = newCfg.specularPower;
      }
      if (newCfg.specularIntensity !== undefined) {
        uniforms.uSpecularIntensity.value = newCfg.specularIntensity;
      }
      if (newCfg.metalLip !== undefined) {
        uniforms.uMetalLip.value = newCfg.metalLip;
      }
      if (newCfg.ambientLight !== undefined) {
        ambientLight.intensity = newCfg.ambientLight;
      }
      if (newCfg.directionalLight !== undefined) {
        dirLight.intensity = newCfg.directionalLight;
      }
      if (newCfg.pointLightStrength !== undefined) {
        blueLight.intensity = newCfg.pointLightStrength;
        goldLight.intensity = newCfg.pointLightStrength * 0.8;
      }
      if (newCfg.exposure !== undefined) {
        renderer.toneMappingExposure = newCfg.exposure;
      }
      if (newCfg.bodyOffsetX !== undefined || newCfg.bodyOffsetY !== undefined) {
        frontMesh.position.set(currentConfig.bodyOffsetX, currentConfig.bodyOffsetY, 0.04);
        seamMesh.position.set(
          currentConfig.bodyOffsetX,
          stripBaseY - currentConfig.stripOverlap * 0.5,
          0.038
        );
      }
      if (
        newCfg.stripOffsetX !== undefined ||
        newCfg.stripOffsetY !== undefined ||
        newCfg.layerGapZ !== undefined ||
        newCfg.stripOverlap !== undefined
      ) {
        const sp = calcStripPos();
        stripMesh.position.set(sp.x, sp.y, sp.z);
        seamMesh.position.set(
          currentConfig.bodyOffsetX,
          stripBaseY - currentConfig.stripOverlap * 0.5,
          0.038
        );
      }
    },
    getConfig: () => ({ ...currentConfig }),
    recenter: () => {
      mouse.set(0, 0);
      uniforms.uMouse.value.set(0, 0);
      uniforms.uTearP.value = 0;
      targetSteer = 0;
      currentSteer = 0;
      rootGroup.rotation.set(0, 0, 0);
      packGroup.position.set(0, 0, 0);
      packGroup.scale.set(1, 1, 1);
      targetPullProgress = 0;
      currentPullProgress = 0;
      uniforms.uOpacity.value = 1.0;
      backMat.opacity = 1.0;
      cardMesh.position.set(0, cardBaseY, -0.04);
      cardMesh.scale.set(1.0, 1.0, 1.0);
      cardMesh.rotation.set(0, 0, 0);
    },
    dispose: () => {
      cancelAnimationFrame(reqId);
      resizeObserver.disconnect();
      renderer.dispose();
      backGeo.dispose();
      frontGeo.dispose();
      stripGeo.dispose();
      seamGeo.dispose();
      cardGeo.dispose();
      sparkGeo.dispose();
      frontMat.dispose();
      stripMat.dispose();
      seamMat.dispose();
      backMat.dispose();
      cardMat.dispose();
      sparkMat.dispose();
      if (renderer.domElement.parentElement) {
        renderer.domElement.parentElement.removeChild(renderer.domElement);
      }
    },
  };
}
