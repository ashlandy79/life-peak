import type {
  OpticalMaskType,
  RimColorType,
  StructureLightMode,
  TcgCardAssets,
  TcgCardHandle,
  TcgHoloParameters,
  TcgInspectionMode,
} from './types';
import { DEFAULT_TCG_PARAMETERS } from './parameters';
import './tcgHolo.css';

const vertexShaderSource = `attribute vec2 position;
varying vec2 uv;
void main() {
  uv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const fragmentShaderSource = `precision highp float;
varying vec2 uv;
uniform sampler2D art, bg, uiTex, bloomNear, bloomWide, structureTex, midTex;
uniform float extracted, cardAspect, hasMidground, midgroundDepth;
uniform vec2 view;
uniform float depth, contourBrightness, power, glowPass, pixelWidth;
uniform float starIntensity, bloomIntensity, glareIntensity, bgZoom, rimStrength;
uniform float maskIntensity, frostedBlur;
uniform int maskType;
uniform int rimColorType;
uniform int structureLightType;
uniform int inspectMode;
uniform float isSealed;
uniform float unsealProgress;
uniform float opticsProgress;
uniform vec3 customRimColor;
uniform vec3 customBeamColor;
uniform float useCustomColors;
uniform float beamAngle;
uniform float beamWidth;
uniform float beamIntensity;
uniform float dissolveProgress;

#define GOLDEN_ANGLE 2.39996323

vec4 encodeHDR(vec3 c) {
  float m = clamp(ceil(max(max(c.r, c.g), c.b) / 64.0 * 255.0) / 255.0, 1.0 / 255.0, 1.0);
  return vec4(c / (64.0 * m), m);
}

vec3 decodeHDR(vec4 c) {
  return c.rgb * c.a * 64.0;
}

vec3 hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 0.00001)), d / (q.x + 0.00001), q.x);
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float ink(vec2 p) {
  vec4 c = texture2D(art, p);
  vec3 h = hsv(pow(c.rgb, vec3(2.2)));
  return smoothstep(0.035, 0.065, h.x) * (1.0 - smoothstep(0.17, 0.21, h.x)) *
         smoothstep(0.4, 0.67, h.y) * smoothstep(0.065, 0.25, h.z) * c.a;
}

float structure(vec2 p) {
  if (extracted > 0.5) return texture2D(structureTex, p).a;
  float a = ink(p);
  float b = min(
    min(ink(p + vec2(0.0025, 0.0)), ink(p - vec2(0.0025, 0.0))),
    min(ink(p + vec2(0.0, 0.0018)), ink(p - vec2(0.0, 0.0018)))
  );
  return smoothstep(0.025, 0.22, max(0.0, a - b));
}

vec3 rainbow(float t) {
  return 0.52 + 0.48 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
}

float band(vec2 p) {
  float ang = 0.55 + beamAngle * 0.01745329;
  vec2 dir = vec2(cos(ang), sin(ang));
  float coord = dot(p, dir) + view.x * 1.9 + view.y * 0.85;
  float widthFactor = max(0.2, beamWidth);
  float dist = abs(fract(coord + 0.16) - 0.5) * 2.0;
  return pow(max(0.0, 1.0 - dist / widthFactor), 3.0) * max(0.0, beamIntensity);
}

// 黄金角螺旋磨砂采样（8-tap 柔滑霜白磨砂玻璃，固着于卡牌表面空间）
vec4 sampleFrostedOrPrism(sampler2D tex, vec2 coord, float blurAmt, float dispersionAmt) {
  if (blurAmt <= 0.001 && dispersionAmt <= 0.001) {
    return texture2D(tex, coord);
  }
  float radius = 0.0115 * blurAmt;
  vec3 accum = vec3(0.0);
  float alphaAccum = 0.0;
  float theta = 0.0;

  for (int i = 0; i < 8; i++) {
    float r = sqrt(float(i) + 0.5) / sqrt(8.0);
    theta += GOLDEN_ANGLE;
    vec2 offset = r * vec2(cos(theta), sin(theta)) * radius;
    vec2 disp = offset * 0.28 * dispersionAmt;

    float sr = texture2D(tex, clamp(coord + offset + disp, 0.0, 1.0)).r;
    vec4 sg = texture2D(tex, clamp(coord + offset, 0.0, 1.0));
    float sb = texture2D(tex, clamp(coord + offset - disp, 0.0, 1.0)).b;

    accum += vec3(sr, sg.g, sb);
    alphaAccum += sg.a;
  }
  return vec4(accum / 8.0, alphaAccum / 8.0);
}

// 5 种可选内嵌流光框配色计算
vec3 computeRimColor(int rimType, vec3 spectrum, float phase) {
  if (rimType == 0) {
    // 0: 珍珠蓝 (Pearl Blue - 图 1 主打)
    vec3 pearlBase = mix(vec3(0.32, 0.78, 0.98), vec3(0.58, 0.42, 0.96), 0.5 + 0.5 * sin(phase * 3.0));
    return mix(pearlBase, spectrum * 0.65 + vec3(0.35), 0.38);
  } else if (rimType == 1) {
    // 1: 彩色 (Rainbow)
    return spectrum * 0.82 + vec3(0.18);
  } else if (rimType == 2) {
    // 2: 金色 (Royal Gold)
    vec3 goldBase = mix(vec3(0.92, 0.74, 0.26), vec3(1.0, 0.93, 0.65), 0.5 + 0.5 * cos(phase * 2.5));
    return mix(goldBase, spectrum, 0.16);
  } else if (rimType == 3) {
    // 3: 紫色 (Mystic Purple)
    vec3 purpleBase = mix(vec3(0.58, 0.24, 0.94), vec3(0.92, 0.32, 0.78), 0.5 + 0.5 * sin(phase * 2.8));
    return mix(purpleBase, spectrum, 0.25);
  } else {
    // 4: 银灰色 (Titanium Silver)
    vec3 silverBase = mix(vec3(0.76, 0.80, 0.86), vec3(0.95, 0.97, 1.0), 0.5 + 0.5 * cos(phase * 4.0));
    return mix(silverBase, spectrum, 0.12);
  }
}

void main() {
  // 160% 超宽透明画布映射回卡牌 0..1 坐标系
  vec2 p = (uv - 0.5) * 1.6 + 0.5;
  vec2 u = p;

  vec2 edge = abs((p - 0.5) * vec2(1.0, cardAspect)) - (vec2(0.5, cardAspect * 0.5) - vec2(0.045));
  float edgeDistance = length(max(edge, 0.0)) + min(max(edge.x, edge.y), 0.0) - 0.045;
  float cardMask = 1.0 - smoothstep(-pixelWidth, pixelWidth, edgeDistance);

  // 方案 A：晨雾消散与微风吹拂 (Morning Mist & Breeze Transition)
  // 风向从左下角 (0, 0) 朝向右上角 (1, 1) 拂过
  float mistWeight = 1.0;
  float mistFringe = 0.0;

  if (isSealed > 0.5) {
    if (unsealProgress > 0.0001 && unsealProgress < 0.9999) {
      // 沿对角微风方向计算距离
      float windDist = p.x * 0.55 + p.y * 0.65;
      // 微风自然起伏扰动
      float breeze = (valueNoise(p * 5.5) - 0.5) * 0.12 + sin(p.y * 11.0 + p.x * 7.0) * 0.035;
      float frontDist = unsealProgress * 1.55 - 0.15;
      
      // 柔和羽化消散边缘
      float diff = (windDist + breeze) - frontDist;
      mistWeight = smoothstep(-0.16, 0.14, diff);
      // 晨曦穿透薄雾的柔和光晕
      mistFringe = sin(mistWeight * 3.14159265) * (1.0 - unsealProgress * 0.6);
    } else if (unsealProgress >= 0.9999) {
      mistWeight = 0.0;
    }
  } else {
    mistWeight = 0.0;
  }

  float effDepth = isSealed > 0.5 ? mix(depth, 0.0, mistWeight) : depth;
  float foregroundMask = effDepth > 0.0 ? 1.0 : cardMask;
  float cropScale = isSealed > 0.5 ? mix(1.0 / max(1.0, bgZoom), 1.0, mistWeight) : (1.0 / max(1.0, bgZoom));
  float midGap = hasMidground > 0.5 ? clamp(midgroundDepth, 0.0, 2.0) * (1.0 - (isSealed > 0.5 ? mistWeight : 0.0)) : 0.0;

  // 三层独立空间平面（L0 远景背景 <-> L1 中景悬浮层 <-> L2 核心前景主体）
  // 1) L2 主体略向前探出（视差更敏捷 + 微透视放大），与中景拉开明显距离
  vec2 aScale = (p - 0.5) * (1.0 - 0.014 * midGap) + 0.5;
  vec2 a = aScale - view * (effDepth < 0.0 ? 0.065 : (0.088 + 0.028 * midGap)) * effDepth;

  // 2) L1 中景悬浮层位于主体与背景之间的独立夹层（微透视后缩 + 反向相对视差，晃动时明显产生浮空分离）
  vec2 mScale = (p - 0.5) * (1.0 + 0.036 * midGap) + 0.5;
  vec2 mCoord = mScale - view * (effDepth < 0.0 ? 0.02 : (0.022 - 0.068 * midGap)) * effDepth;

  // 3) UI 边框层 & L0 背景层
  u = p - view * 0.14 * max(effDepth, 0.0);
  vec2 b = (p - 0.5) * cropScale + 0.5 - view * (isSealed > 0.5 ? mix(0.25, 0.03, mistWeight) : 0.25);

  // 偏冷霜白磨砂封印态：0.58 中度柔焦雾面，保留画面轮廓辨识度同时明确区分待解锁态
  float effectiveFrosted = isSealed > 0.5 ? mix(0.0, 0.58, mistWeight) : frostedBlur;
  float activeBlur = (glowPass < 0.5) ? effectiveFrosted : 0.0;
  float activeDisp = (glowPass < 0.5 && maskType == 3) ? maskIntensity * (isSealed > 0.5 ? 0.15 : 1.0) : (activeBlur * 0.12);

  vec4 ch = sampleFrostedOrPrism(art, a, activeBlur, activeDisp);
  ch.a *= step(0.0, a.x) * step(a.x, 1.0) * step(0.0, a.y) * step(a.y, 1.0);
  ch.a *= foregroundMask;

  // 中景轻微浅景深空气感，强化与锐利主体的纵深层级差
  float midDofBlur = activeBlur * 0.92 + (glowPass < 0.5 ? 0.085 * midGap : 0.0);
  vec4 midSample = hasMidground > 0.5 ? sampleFrostedOrPrism(midTex, mCoord, midDofBlur, activeDisp * 0.72) : vec4(0.0);
  midSample.a *= step(0.0, mCoord.x) * step(mCoord.x, 1.0) * step(0.0, mCoord.y) * step(mCoord.y, 1.0);
  midSample.a *= cardMask;

  vec4 background = sampleFrostedOrPrism(bg, b, activeBlur * 0.85, activeDisp * 0.5);
  background.a *= cardMask;
  background.a *= step(0.0, b.x) * step(b.x, 1.0) * step(0.0, b.y) * step(b.y, 1.0);

  vec4 uiSample = texture2D(uiTex, u);
  float um = uiSample.a * step(0.0, u.x) * step(u.x, 1.0) * step(0.0, u.y) * step(u.y, 1.0);
  vec2 uiEdge = abs((u - 0.5) * vec2(1.0, cardAspect)) - (vec2(0.5, cardAspect * 0.5) - vec2(0.045));
  float uiDistance = length(max(uiEdge, 0.0)) + min(max(uiEdge.x, uiEdge.y), 0.0) - 0.045;
  float uiMask = 1.0 - smoothstep(-pixelWidth, pixelWidth, uiDistance);
  um *= uiMask * foregroundMask;

  if (glowPass < 0.5) {
    if (inspectMode == 3) {
      float sLine = structure(a) * ch.a;
      gl_FragColor = vec4(vec3(sLine), max(cardMask, ch.a));
      return;
    }
    if (inspectMode == 4) {
      gl_FragColor = vec4(background.rgb * cardMask, cardMask);
      return;
    }
    if (inspectMode == 5) {
      gl_FragColor = vec4(ch.rgb * ch.a, ch.a);
      return;
    }
    if (inspectMode == 6) {
      gl_FragColor = vec4(uiSample.rgb * um, um);
      return;
    }
  }

  float baseAlpha = cardMask + (1.0 - cardMask) * ch.a;
  vec3 bgLayer = background.rgb * cardMask;

  // 物理悬空投射阴影（视角联动偏移 + 4-tap 柔边）：
  // 1) L1 中景悬浮层投射到 L0 背景上的柔和悬空影
  if (hasMidground > 0.5 && midGap > 0.01 && glowPass < 0.5) {
    vec2 midShOff = vec2(0.010, -0.014) * midGap + view * (0.028 * midGap);
    float midSh = 0.25 * (
      texture2D(midTex, clamp(mCoord + midShOff + vec2(0.005, 0.005), 0.0, 1.0)).a +
      texture2D(midTex, clamp(mCoord + midShOff + vec2(-0.005, 0.005), 0.0, 1.0)).a +
      texture2D(midTex, clamp(mCoord + midShOff + vec2(0.005, -0.005), 0.0, 1.0)).a +
      texture2D(midTex, clamp(mCoord + midShOff + vec2(-0.005, -0.005), 0.0, 1.0)).a
    ) * cardMask;
    bgLayer *= (1.0 - midSh * clamp(0.28 * midGap, 0.0, 0.42));
  }

  // 轻微空气透视微调让中景退后半步，衬托核心前景主体更立体通透
  vec3 midRgb = midSample.rgb * mix(1.0, 0.94, clamp(midGap * 0.45, 0.0, 0.6));
  vec3 bgWithMid = mix(bgLayer, midRgb, midSample.a);

  // 2) L2 核心主体投射到 L1 中景与 L0 背景上的柔和悬空影（拉开主体与中景之间的悬浮距离感）
  if (midGap > 0.01 && glowPass < 0.5) {
    vec2 subShOff = vec2(0.014, -0.018) * midGap + view * (0.042 * midGap);
    float subSh = 0.25 * (
      texture2D(art, clamp(a + subShOff + vec2(0.006, 0.006), 0.0, 1.0)).a +
      texture2D(art, clamp(a + subShOff + vec2(-0.006, 0.006), 0.0, 1.0)).a +
      texture2D(art, clamp(a + subShOff + vec2(0.006, -0.006), 0.0, 1.0)).a +
      texture2D(art, clamp(a + subShOff + vec2(-0.006, -0.006), 0.0, 1.0)).a
    ) * cardMask;
    bgWithMid *= (1.0 - subSh * clamp(0.34 * midGap, 0.0, 0.48));
  }

  vec3 base = mix(bgWithMid, ch.rgb, ch.a);
  float finalAlpha = clamp(baseAlpha + (1.0 - baseAlpha) * um, 0.0, 1.0);

  if (finalAlpha <= 0.0) {
    gl_FragColor = glowPass > 0.5 ? encodeHDR(vec3(0.0)) : vec4(0.0);
    return;
  }

  // ============================================================================
  // 偏冷霜白哑光封印态：待解锁时大幅克制高光与结构发光，解封瞬间 100% 全功率爆发
  // ============================================================================
  float opticsAwake = (inspectMode == 1) ? 0.0 : ((isSealed > 0.5) ? mix(0.16, 1.0, opticsProgress) : 1.0);

  float effectivePower = power * opticsAwake;
  float effectiveContour = contourBrightness * ((isSealed > 0.5) ? mix(0.0, 1.0, opticsProgress) : opticsAwake);
  float effectiveMaskIntensity = maskIntensity * ((isSealed > 0.5) ? mix(0.10, 1.0, opticsProgress) : opticsAwake);
  float effectiveStar = starIntensity * ((isSealed > 0.5) ? mix(0.12, 1.0, opticsProgress) : opticsAwake);

  float phase = p.x * 0.62 + p.y * 0.36 + view.x * 1.9 + view.y * 0.8;
  vec3 spectrum = rainbow(phase * 2.2);
  float light = band(p) * opticsAwake;
  float micro = pow(hash(floor(p * vec2(620.0, 868.0))), 28.0);

  // 需求 6：普通默认微弱阳光，高级默认暖金丁达尔，稀有默认全息虹彩；旋转卡片时打在卡片上的光束对应改变
  vec3 beamColor;
  if (useCustomColors > 0.5) {
    beamColor = customBeamColor;
  } else if (structureLightType == 0) {
    beamColor = vec3(1.0, 0.97, 0.91); // 普通卡片：微弱白暖日光束
  } else if (structureLightType == 1) {
    beamColor = mix(vec3(1.0, 0.84, 0.35), vec3(1.0, 0.97, 0.72), light); // 高级卡片：暖金丁达尔光束
  } else {
    beamColor = spectrum; // 稀有卡片（图1标志款）：全息全光谱彩虹
  }

  // 基础全息扫光混色 (封印态压低反光保持哑光，解封后全功率增强)
  base = mix(base, base * (0.66 + beamColor * 0.68) + beamColor * 0.06 * baseAlpha, light * 0.44 * effectivePower);

  // ============================================================================
  // 偏冷霜白磨砂哑光层 (Cold Frost-White Matte Coating)
  // ============================================================================
  float frostWeight = isSealed > 0.5 ? mistWeight : clamp(frostedBlur * 0.65, 0.0, 1.0);
  if (frostWeight > 0.01) {
    // 1. 轻度冷调去饱和 + 压暗对比，制造哑光阻隔感
    float luma = dot(base, vec3(0.299, 0.587, 0.114));
    vec3 coolMuted = mix(base, vec3(luma) * vec3(0.86, 0.93, 1.02), 0.38 * frostWeight);
    coolMuted *= mix(1.0, 0.86, frostWeight);

    // 2. 偏冷霜白磨砂雾面（边缘略厚，中心微透以便隐约感知原画）
    float edgeDistFromCenter = length((p - vec2(0.5, 0.42)) * vec2(1.0, 0.85));
    float radialFrost = smoothstep(0.08, 0.82, edgeDistFromCenter);
    vec3 frostTint = mix(vec3(0.82, 0.90, 0.97), vec3(0.90, 0.95, 1.0), radialFrost * 0.65);
    float veilAlpha = clamp((0.22 + 0.16 * radialFrost) * frostWeight, 0.0, 0.42) * cardMask;
    base = mix(coolMuted, frostTint, veilAlpha);

    // 3. 细密双频磨砂硫酸纸/冰霜微粒噪点（消除塑料高光，强化哑光触感）
    float grainFine = hash(floor(p * vec2(640.0, 860.0)));
    float grainCoarse = valueNoise(p * vec2(110.0, 148.0));
    float matteGrain = ((grainFine - 0.5) * 0.075 + (grainCoarse - 0.5) * 0.045) * frostWeight;
    base += vec3(matteGrain) * cardMask;

    // 4. 克制的冰霜漫反射扫光（转动时像冷霜磨砂亚克力，而非亮面闪卡）
    float frostSheen = band(p) * 0.14 * frostWeight;
    vec3 icyGlint = vec3(0.78, 0.91, 1.0) * frostSheen * (0.65 + 0.35 * grainFine);
    base += icyGlint * cardMask;
  }

  // ============================================================================
  // 光学蒙版效果叠加 (解封状态下按选定蒙版生效；由 effectiveMaskIntensity * effectivePower 平滑驱动)
  // ============================================================================
  if (effectivePower > 0.001 && effectiveMaskIntensity > 0.001) {
    float mGain = effectiveMaskIntensity * effectivePower;

    if (maskType == 1) {
      // [1] 全息虹彩蒙版 (Holo Rainbow - 需求 2 指定默认蒙版): 经典全光谱干涉扫光
      base = mix(base, base * (0.75 + spectrum * 0.55) + spectrum * 0.14 * baseAlpha, light * 0.55 * mGain);
    } else if (maskType == 2) {
      // [2] 丁达尔阳光蒙版 (Volumetric Sunbeams / God Rays)
      vec2 sunOrigin = vec2(0.18 + view.x * 0.38, -0.08 + view.y * 0.28);
      vec2 dir = p - sunOrigin;
      float angle = atan(dir.y, dir.x);
      float dist = length(dir);
      float rays =
        pow(0.5 + 0.5 * sin(angle * 11.0 + view.x * 4.5), 4.0) * 0.6 +
        pow(0.5 + 0.5 * cos(angle * 23.0 - view.y * 5.5), 6.0) * 0.4;
      float attenuation = exp(-dist * 1.15) * smoothstep(0.0, 0.35, dist);
      vec3 sunColor = mix(vec3(1.0, 0.92, 0.72), spectrum * 0.4 + vec3(0.7, 0.65, 0.5), 0.28);
      float dust = pow(hash(floor((p + view * 0.08) * vec2(180.0, 240.0))), 22.0) * rays;
      base += (sunColor * rays * attenuation * 0.52 + vec3(1.0, 0.95, 0.8) * dust * 0.45) * mGain * baseAlpha;
    } else if (maskType == 3) {
      // [3] 棱镜色散蒙版 (Prism Crystal Facets)
      vec2 uvFacet = (p - 0.5) * vec2(7.0, 9.5) + view * 1.2;
      vec2 gv = abs(fract(uvFacet) - 0.5);
      float diamond = smoothstep(0.48, 0.05, gv.x + gv.y);
      float facetEdge = smoothstep(0.06, 0.0, abs(gv.x + gv.y - 0.42));
      vec3 facetCol = rainbow(floor(uvFacet.x) * 0.17 + floor(uvFacet.y) * 0.23 + phase);
      base += (facetCol * diamond * 0.16 + facetCol * facetEdge * 0.38) * mGain * light * baseAlpha;
    } else if (maskType == 4) {
      // [4] 星云流沙蒙版 (Cosmic Stardust & Flowing Quicksand)
      float neb1 = valueNoise(p * 6.5 + view * 1.6);
      float neb2 = valueNoise(p * 13.0 - view * 2.2);
      float nebula = smoothstep(0.32, 0.82, neb1 * 0.6 + neb2 * 0.4);
      float sandSeed = hash(floor((p + view * 0.06) * vec2(380.0, 510.0)));
      float quicksand = step(0.955, sandSeed) * pow(0.5 + 0.5 * sin(sandSeed * 40.0 + phase * 8.0), 4.0);
      vec3 cosmicTint = mix(vec3(0.28, 0.68, 0.98), vec3(0.88, 0.42, 0.96), neb2);
      base += (cosmicTint * nebula * 0.24 + mix(vec3(1.0, 0.88, 0.55), spectrum, 0.5) * quicksand * 0.75) * mGain * baseAlpha;
    } else if (maskType == 5) {
      // [5] 金属蚀刻蒙版 (Anisotropic Etched Foil)
      vec2 center = vec2(0.5 + view.x * 0.25, 0.45 + view.y * 0.25);
      vec2 rel = (p - center) * vec2(1.0, cardAspect);
      float rad = length(rel);
      float ang = atan(rel.y, rel.x);
      float etch = sin(rad * 160.0 - ang * 8.0 + phase * 6.0) * 0.5 + 0.5;
      float etchSpec = pow(etch, 6.0) * light;
      base += (spectrum * 0.75 + vec3(0.25)) * etchSpec * 0.42 * mGain * baseAlpha;
    }
  }

  // ============================================================================
  // 需求 2：结构线贴图专属光效 (普通: 微弱阳光 / 高级: 暖金丁达尔 / 稀有: 全息虹彩)
  // 由 effectivePower 与 effectiveContour 物理连续驱动，彻底杜绝闪现跳跃
  // ============================================================================
  float line = structure(a) * ch.a;
  float envelope = smoothstep(0.025, 0.42, light);
  vec3 emission = vec3(0.0);
  if (effectivePower > 0.001 && effectiveContour > 0.001) {
    if (structureLightType == 0) {
      // 0: 普通级 · 微弱白暖阳光 (Subtle Soft Sunlight) - 低调柔和、不晃眼的素雅线条
      vec3 sunWhite = vec3(1.0, 0.98, 0.92);
      emission = sunWhite * line * envelope * effectivePower * 16.0 * effectiveContour;
    } else if (structureLightType == 1) {
      // 1: 高级 · 暖金丁达尔圣光 (Warm Golden Tyndall Beam) - 饱满大气的斜向金光束轮廓
      vec3 tyndallGold = mix(vec3(1.0, 0.82, 0.32), vec3(1.0, 0.96, 0.72), light);
      float ray = pow(max(0.0, 0.5 + 0.5 * sin((p.x * 0.75 - p.y * 1.1 + view.x * 2.2) * 18.0)), 2.6);
      emission = (tyndallGold * 1.15 + vec3(ray * 0.42)) * line * envelope * effectivePower * 36.0 * effectiveContour;
    } else {
      // 2: 稀有级 · 全息虹彩全光谱 (Full Holo Rainbow HDR) - 图 1 标志性七彩超频辉光
      emission = (spectrum * 0.85 + vec3(0.15)) * line * envelope * effectivePower * 42.0 * effectiveContour;
    }
  }

  // 十字四角星芒与微晶闪点
  vec2 cell = fract(p * vec2(24.0, 32.0)) - 0.5;
  float seed = hash(floor(p * vec2(24.0, 32.0)));
  float star =
    pow(max(0.0, 1.0 - abs(cell.x) * 18.0), 14.0) * pow(max(0.0, 1.0 - abs(cell.y) * 2.0), 6.0) +
    pow(max(0.0, 1.0 - abs(cell.y) * 18.0), 14.0) * pow(max(0.0, 1.0 - abs(cell.x) * 2.0), 6.0);

  base += beamColor * (star * step(0.962, seed) * light * 0.68 + micro * light * 0.14) *
          effectivePower * starIntensity * (1.0 - um * 0.6) * cardMask;

  // 叠加图 1 风格清晰 UI 文字、徽章、胶囊与扇形按钮层
  // 对 UI 中的边框与扇形按钮区域施加额外的流光全息高光
  vec3 uiHolo = uiSample.rgb + beamColor * light * 0.22 * effectivePower * step(0.65, max(uiSample.r, uiSample.b));
  base = mix(base, clamp(uiHolo, 0.0, 1.0), um);

  float glare = pow(max(0.0, 1.0 - length((p - vec2(0.5 + view.x, 0.55 + view.y)) * vec2(1.0, 0.75))), 5.0);
  base += vec3(glare * 0.13 * effectivePower * glareIntensity) * finalAlpha;
  base /= max(finalAlpha, 0.0001);

  // ============================================================================
  // 内嵌流光边框 (支持 5 种预设稀有度颜色或色盘自定义配置)
  // ============================================================================
  vec2 corner = abs((p - 0.5) * vec2(1.0, cardAspect)) - (vec2(0.482, cardAspect * 0.5 - 0.018) - vec2(0.032));
  float distanceToInner = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - 0.032;
  float inside = 1.0 - smoothstep(-pixelWidth * 1.5, pixelWidth * 1.5, distanceToInner);
  float rim = (1.0 - inside) * cardMask * rimStrength;

  vec3 chosenRimColor;
  if (useCustomColors > 0.5) {
    chosenRimColor = customRimColor;
  } else {
    chosenRimColor = computeRimColor(rimColorType, spectrum, phase);
  }
  float rimSparkle = (star * step(0.92, seed) * 0.55 + micro * 0.25) * starIntensity;
  vec3 rimFinal = chosenRimColor + vec3(glare * 0.24 + light * 0.22 * effectivePower + rimSparkle);
  base = mix(base, clamp(rimFinal, 0.0, 1.0), rim * 0.85);

  emission *= (1.0 - um) * foregroundMask;

  if (glowPass > 0.5) {
    gl_FragColor = encodeHDR(max(emission - vec3(1.0), vec3(0.0)));
    return;
  }

  vec3 bloom = (decodeHDR(texture2D(bloomNear, uv)) * 0.55 + decodeHDR(texture2D(bloomWide, uv)) * 0.8) * bloomIntensity;
  bloom *= foregroundMask * (1.0 - um) * line;

  if (inspectMode == 2) {
    vec3 glowOnly = 1.0 - exp(-(emission * 0.38 + bloom * 0.85));
    gl_FragColor = vec4(pow(clamp(glowOnly, 0.0, 1.0), vec3(1.0 / 2.2)), max(cardMask, ch.a));
    return;
  }

  if (mistFringe > 0.005) {
    vec3 mistGlowColor = mix(vec3(0.65, 0.92, 1.0), vec3(1.0, 0.96, 0.78), p.x * 0.5 + 0.5);
    base += mistGlowColor * mistFringe * 0.38;
  }

  vec3 linear = pow(clamp(base, 0.0, 1.0), vec3(2.2));
  vec3 combined = 1.0 - (1.0 - linear) * exp(-(emission * 0.38 + bloom * 0.85));
  vec3 finalSrgb = pow(clamp(combined, 0.0, 1.0), vec3(1.0 / 2.2));

  // 像素块全息溶解通道（用于 2.5D 卡面 ↔ 3D 手办盲盒无缝过渡）
  if (dissolveProgress > 0.001) {
    vec2 cell = floor(uv * vec2(36.0, 48.0));
    float cellNoise = hash(cell) * 0.72 + (1.0 - uv.y) * 0.28;
    float threshold = dissolveProgress * 1.16;
    if (cellNoise < threshold - 0.14) {
      discard;
    }
    if (cellNoise < threshold) {
      float edgeT = clamp((threshold - cellNoise) / 0.14, 0.0, 1.0);
      vec3 sparkCol = mix(vec3(0.55, 0.94, 1.0), vec3(1.0, 1.0, 1.0), edgeT);
      finalSrgb = mix(finalSrgb, sparkCol, 0.85);
      finalAlpha *= (1.0 - edgeT * 0.35);
    }
  }

  gl_FragColor = vec4(finalSrgb * finalAlpha, finalAlpha);
}`;

const blurFragmentSource = `precision highp float;
varying vec2 uv;
uniform sampler2D source;
uniform vec2 stepSize;

vec3 decodeHDR(vec4 c) {
  return c.rgb * c.a * 64.0;
}

vec4 encodeHDR(vec3 c) {
  float m = clamp(ceil(max(max(c.r, c.g), c.b) / 64.0 * 255.0) / 255.0, 1.0 / 255.0, 1.0);
  return vec4(c / (64.0 * m), m);
}

void main() {
  vec3 c = vec3(0.0);
  float total = 0.0;
  for (int i = -4; i <= 4; i++) {
    float f = float(i);
    float w = exp(-f * f / 8.0);
    c += decodeHDR(texture2D(source, uv + stepSize * f)) * w;
    total += w;
  }
  gl_FragColor = encodeHDR(c / total);
}`;

const INSPECT_MODE_MAP: Record<TcgInspectionMode, number> = {
  composite: 0,
  'no-glow': 1,
  'bloom-only': 2,
  'structure-mask': 3,
  'background-only': 4,
  'character-only': 5,
  'ui-only': 6,
};

const MASK_TYPE_MAP: Record<OpticalMaskType, number> = {
  'frosted-seal': 0,
  'holo-rainbow': 1,
  sunbeam: 2,
  'prism-dispersion': 3,
  'cosmic-stardust': 4,
  'etched-foil': 5,
};

const RIM_COLOR_MAP: Record<RimColorType, number> = {
  'pearl-blue': 0,
  rainbow: 1,
  gold: 2,
  purple: 3,
  silver: 4,
};

const STRUCTURE_LIGHT_MAP: Record<StructureLightMode, number> = {
  'subtle-sun': 0,
  'tyndall-gold': 1,
  'holo-rainbow': 2,
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return [r, g, b];
  }
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return [1, 1, 1];
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function loadAlignedImage(src: string, width: number, height: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      if (img.naturalWidth === width && img.naturalHeight === height) {
        resolve(img);
      } else {
        const off = document.createElement('canvas');
        off.width = width;
        off.height = height;
        const ctx = off.getContext('2d');
        if (!ctx) {
          resolve(img);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const scaled = new Image();
        scaled.onload = () => resolve(scaled);
        scaled.onerror = () => reject(new Error('图层尺寸缩放失败'));
        scaled.src = off.toDataURL('image/png');
      }
    };
    img.onerror = () => reject(new Error('资源加载失败: ' + src.slice(0, 64)));
    img.src = src;
  });
}

export interface ExtendedTcgCardHandle extends TcgCardHandle {
  updateLayerTexture(
    kind: 'character' | 'background' | 'midground' | 'ui' | 'structure' | 'back',
    src: string
  ): Promise<void>;
  triggerUnsealTransition(callback?: () => void): void;
  setDissolveProgress(progress: number): void;
  animatePixelDissolve(from: number, to: number, durationMs?: number): Promise<void>;
}

export async function mountTcgHoloCard(
  host: HTMLElement,
  assets: TcgCardAssets,
  initialParams: Partial<TcgHoloParameters> = {},
  onError?: (err: Error) => void,
  onFlipChange?: (flipped: boolean) => void,
  onUnseal?: () => void,
  onUnsealComplete?: () => void
): Promise<ExtendedTcgCardHandle> {
  let params: TcgHoloParameters = { ...DEFAULT_TCG_PARAMETERS, ...initialParams };
  let inspectMode: TcgInspectionMode = 'composite';
  let freeDrag = true;

  const stage = document.createElement('div');
  stage.className = 'tcg-stage';

  const card = document.createElement('div');
  card.className = 'tcg-card';
  card.tabIndex = 0;
  const aspect = assets.height / assets.width;
  card.style.setProperty('--card-aspect', String(aspect));
  card.style.aspectRatio = `${assets.width} / ${assets.height}`;

  const front = document.createElement('div');
  front.className = 'tcg-face tcg-front';
  const canvas = document.createElement('canvas');
  front.append(canvas);

  // 构造左下角扇形封印长按交互层 (方案一：空间独立热区 + 阻止冒泡防误触)
  // 基准坐标系 1080x1440 与 Canvas 绘制完全一致 (sx=1, sy=1, s=1)
  const sectorLayer = document.createElement('div');
  sectorLayer.className = `tcg-sector-layer ${params.isSealed ? 'is-sealed' : ''}`;

  const hintEl = document.createElement('div');
  hintEl.className = 'tcg-sector-hint';
  hintEl.innerHTML = '<span>✦</span><span>长按以解除封印</span>';
  sectorLayer.append(hintEl);

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 1080 1440');
  svg.setAttribute('preserveAspectRatio', 'none');

  const clipId = `tcgSectorClip_${Math.random().toString(36).slice(2, 8)}`;
  const gradId = `tcgFillGrad_${Math.random().toString(36).slice(2, 8)}`;

  // 精准 1:1 坐标（严格匹配 lifeSealUiRenderer.ts 的扇形参数）：
  // sectorOriginX = 22, sectorOriginY = 1418, sectorR = 370
  // 起点：(22, 1099.8)
  // 控制点：(325.4, 1129.4), 终点：(373.5, 1418)
  // 直线：(58, 1418), 控制点：(22, 1418), 终点：(22, 1382)
  const sectorShapePath = 'M 22 1099.8 Q 325.4 1129.4 373.5 1418 L 58 1418 Q 22 1418 22 1382 Z';
  const mainArcPath = 'M 22 1099.8 Q 325.4 1129.4 373.5 1418';
  const outerArcPath = 'M 30 1077.6 Q 347.6 1107.2 399.4 1412';

  const defs = document.createElementNS(svgNS, 'defs');
  defs.innerHTML = `
    <clipPath id="${clipId}">
      <path d="${sectorShapePath}" />
    </clipPath>
    <linearGradient id="${gradId}" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.88" />
      <stop offset="45%" stop-color="#818cf8" stop-opacity="0.92" />
      <stop offset="85%" stop-color="#facc15" stop-opacity="0.96" />
      <stop offset="100%" stop-color="#ffffff" stop-opacity="1" />
    </linearGradient>
    <linearGradient id="tcgRedeemedGrad_${clipId}" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0%" stop-color="rgba(52, 211, 153, 0.95)" />
      <stop offset="55%" stop-color="rgba(6, 182, 212, 0.9)" />
      <stop offset="100%" stop-color="rgba(59, 130, 246, 0.95)" />
    </linearGradient>
  `;
  svg.append(defs);

  const group = document.createElementNS(svgNS, 'g');
  group.setAttribute('clip-path', `url(#${clipId})`);

  // 充能进度矩形：在 1080x1440 坐标系下自下而上注入
  const progressRect = document.createElementNS(svgNS, 'rect');
  progressRect.setAttribute('class', 'tcg-sector-progress');
  progressRect.setAttribute('x', '0');
  progressRect.setAttribute('y', '1420');
  progressRect.setAttribute('width', '450');
  progressRect.setAttribute('height', '360');
  progressRect.setAttribute('fill', `url(#${gradId})`);
  group.append(progressRect);

  // 同心能量扩散波纹 (圆心精准落在 22, 1418)
  const waveCircle = document.createElementNS(svgNS, 'circle');
  waveCircle.setAttribute('cx', '22');
  waveCircle.setAttribute('cy', '1418');
  waveCircle.setAttribute('r', '0');
  waveCircle.setAttribute('fill', 'none');
  waveCircle.setAttribute('stroke', 'rgba(255, 255, 255, 0.95)');
  waveCircle.setAttribute('stroke-width', '4');
  waveCircle.style.opacity = '0';
  group.append(waveCircle);

  svg.append(group);

  // 已兑现态即刻平滑蜕变图层 (0ms 激活平滑淡入，使文字和背景色立刻同时自然蜕变)
  const redeemedGroup = document.createElementNS(svgNS, 'g');
  redeemedGroup.setAttribute('class', 'tcg-sector-redeemed-view');
  redeemedGroup.setAttribute('clip-path', `url(#${clipId})`);

  const redeemedBg = document.createElementNS(svgNS, 'rect');
  redeemedBg.setAttribute('x', '0');
  redeemedBg.setAttribute('y', '1080');
  redeemedBg.setAttribute('width', '450');
  redeemedBg.setAttribute('height', '360');
  redeemedBg.setAttribute('fill', `url(#tcgRedeemedGrad_${clipId})`);
  redeemedGroup.append(redeemedBg);

  const starIcon = document.createElementNS(svgNS, 'path');
  starIcon.setAttribute(
    'd',
    'M 155.2 1244.9 Q 155.2 1266.2 176.5 1266.2 Q 155.2 1266.2 155.2 1287.5 Q 155.2 1266.2 133.9 1266.2 Q 155.2 1266.2 155.2 1244.9 Z'
  );
  starIcon.setAttribute('fill', '#ffffff');
  redeemedGroup.append(starIcon);

  const redeemedText = document.createElementNS(svgNS, 'text');
  redeemedText.setAttribute('x', '155.2');
  redeemedText.setAttribute('y', '1344');
  redeemedText.setAttribute('fill', '#ffffff');
  redeemedText.setAttribute('font-size', '42');
  redeemedText.setAttribute('font-weight', '700');
  redeemedText.setAttribute('text-anchor', 'middle');
  redeemedText.setAttribute(
    'font-family',
    '"Plus Jakarta Sans", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif'
  );
  redeemedText.textContent = '已兑现';
  redeemedGroup.append(redeemedText);

  svg.append(redeemedGroup);

  // 主边框弧线：平时保持透明，与底层边框 100% 重合；长按时爆发出高能青蓝流光
  const arcEl = document.createElementNS(svgNS, 'path');
  arcEl.setAttribute('class', 'tcg-sector-arc');
  arcEl.setAttribute('d', mainArcPath);
  arcEl.setAttribute('fill', 'none');
  arcEl.setAttribute('stroke', '#67e8f9');
  arcEl.setAttribute('stroke-width', '8');
  svg.append(arcEl);

  // 外侧平行细流光轨道线：长按时点亮
  const outerArcEl = document.createElementNS(svgNS, 'path');
  outerArcEl.setAttribute('class', 'tcg-sector-outer-arc');
  outerArcEl.setAttribute('d', outerArcPath);
  outerArcEl.setAttribute('fill', 'none');
  outerArcEl.setAttribute('stroke', '#bae6fd');
  outerArcEl.setAttribute('stroke-width', '2.5');
  svg.append(outerArcEl);

  // 响应点击的透明精确热区 (只在扇形及外缘区域捕获指针)
  const hitPath = document.createElementNS(svgNS, 'path');
  hitPath.setAttribute('class', 'tcg-sector-hit');
  hitPath.setAttribute('d', sectorShapePath);
  hitPath.setAttribute('fill', 'transparent');
  svg.append(hitPath);

  sectorLayer.append(svg);
  front.append(sectorLayer);

  const back = document.createElement('div');
  back.className = 'tcg-face tcg-back';
  const backImg = document.createElement('img');
  backImg.alt = 'Card Back';
  backImg.src = assets.back || '/back.png';
  back.append(backImg);

  card.append(front, back);
  stage.append(card);
  host.replaceChildren(stage);

  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });

  if (!gl) {
    const err = new Error('当前浏览器环境不支持 WebGL');
    onError?.(err);
    throw err;
  }

  const shaders: WebGLShader[] = [];
  const programs: WebGLProgram[] = [];
  const textures: WebGLTexture[] = [];
  const frames: WebGLFramebuffer[] = [];

  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  function compile(type: number, source: string): WebGLShader {
    const shader = gl!.createShader(type)!;
    gl!.shaderSource(shader, source);
    gl!.compileShader(shader);
    if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) {
      throw new Error(gl!.getShaderInfoLog(shader) || 'Shader 编译错误');
    }
    shaders.push(shader);
    return shader;
  }

  function createProgram(fragSource: string): WebGLProgram {
    const p = gl!.createProgram()!;
    gl!.attachShader(p, compile(gl!.VERTEX_SHADER, vertexShaderSource));
    gl!.attachShader(p, compile(gl!.FRAGMENT_SHADER, fragSource));
    gl!.linkProgram(p);
    if (!gl!.getProgramParameter(p, gl!.LINK_STATUS)) {
      throw new Error(gl!.getProgramInfoLog(p) || 'Shader 链接错误');
    }
    programs.push(p);
    return p;
  }

  const sceneProg = createProgram(fragmentShaderSource);
  const blurProg = createProgram(blurFragmentSource);

  function useProgram(p: WebGLProgram) {
    gl!.useProgram(p);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer);
    const a = gl!.getAttribLocation(p, 'position');
    gl!.enableVertexAttribArray(a);
    gl!.vertexAttribPointer(a, 2, gl!.FLOAT, false, 0, 0);
  }

  function createTex(filter: number): WebGLTexture {
    const t = gl!.createTexture()!;
    textures.push(t);
    gl!.bindTexture(gl!.TEXTURE_2D, t);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, filter);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, filter);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    return t;
  }

  let hasMidgroundLayer = Boolean(assets.midground);

  const loadOptionalLayer = (url?: string | null) =>
    url && url.trim()
      ? loadAlignedImage(url, assets.width, assets.height).catch((err) => {
          console.warn('[tcgHoloRenderer] 可选图层加载失败，降级为透明占位:', url, err);
          return null;
        })
      : Promise.resolve(null);

  const loadedImages = await Promise.all([
    loadOptionalLayer(assets.character),
    loadOptionalLayer(assets.background),
    loadOptionalLayer(assets.ui),
    loadOptionalLayer(assets.structure),
    loadOptionalLayer(assets.midground),
  ]);
  hasMidgroundLayer = Boolean(loadedImages[4]);

  const artTextures = loadedImages.map((image) => {
    const t = createTex(gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    if (image) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    } else {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([0, 0, 0, 0])
      );
    }
    return t;
  });

  canvas.width = window.innerWidth < 640 ? 1036 : 1280;
  canvas.height = Math.round(canvas.width * aspect);

  interface RenderTarget {
    t: WebGLTexture;
    f: WebGLFramebuffer;
    w: number;
    h: number;
  }

  function createTarget(scale: number): RenderTarget {
    const w = Math.round(canvas.width * scale);
    const h = Math.round(canvas.height * scale);
    const t = createTex(gl!.LINEAR);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, w, h, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
    const f = gl!.createFramebuffer()!;
    frames.push(f);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, f);
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, t, 0);
    if (gl!.checkFramebufferStatus(gl!.FRAMEBUFFER) !== gl!.FRAMEBUFFER_COMPLETE) {
      throw new Error('HDR Bloom 离屏帧缓冲初始化失败');
    }
    return { t, f, w, h };
  }

  const emissionTarget = createTarget(0.5);
  const tempTarget = createTarget(0.5);
  const nearTarget = createTarget(0.5);
  const wideTempTarget = createTarget(0.25);
  const wideTarget = createTarget(0.25);

  const sceneU = {
    view: gl.getUniformLocation(sceneProg, 'view'),
    power: gl.getUniformLocation(sceneProg, 'power'),
    depth: gl.getUniformLocation(sceneProg, 'depth'),
    contourBrightness: gl.getUniformLocation(sceneProg, 'contourBrightness'),
    pass: gl.getUniformLocation(sceneProg, 'glowPass'),
    extracted: gl.getUniformLocation(sceneProg, 'extracted'),
    starIntensity: gl.getUniformLocation(sceneProg, 'starIntensity'),
    bloomIntensity: gl.getUniformLocation(sceneProg, 'bloomIntensity'),
    glareIntensity: gl.getUniformLocation(sceneProg, 'glareIntensity'),
    bgZoom: gl.getUniformLocation(sceneProg, 'bgZoom'),
    rimStrength: gl.getUniformLocation(sceneProg, 'rimStrength'),
    maskIntensity: gl.getUniformLocation(sceneProg, 'maskIntensity'),
    frostedBlur: gl.getUniformLocation(sceneProg, 'frostedBlur'),
    maskType: gl.getUniformLocation(sceneProg, 'maskType'),
    rimColorType: gl.getUniformLocation(sceneProg, 'rimColorType'),
    structureLightType: gl.getUniformLocation(sceneProg, 'structureLightType'),
    inspectMode: gl.getUniformLocation(sceneProg, 'inspectMode'),
    isSealed: gl.getUniformLocation(sceneProg, 'isSealed'),
    unsealProgress: gl.getUniformLocation(sceneProg, 'unsealProgress'),
    opticsProgress: gl.getUniformLocation(sceneProg, 'opticsProgress'),
    customRimColor: gl.getUniformLocation(sceneProg, 'customRimColor'),
    customBeamColor: gl.getUniformLocation(sceneProg, 'customBeamColor'),
    useCustomColors: gl.getUniformLocation(sceneProg, 'useCustomColors'),
    beamAngle: gl.getUniformLocation(sceneProg, 'beamAngle'),
    beamWidth: gl.getUniformLocation(sceneProg, 'beamWidth'),
    beamIntensity: gl.getUniformLocation(sceneProg, 'beamIntensity'),
    dissolveProgress: gl.getUniformLocation(sceneProg, 'dissolveProgress'),
    hasMidground: gl.getUniformLocation(sceneProg, 'hasMidground'),
    midgroundDepth: gl.getUniformLocation(sceneProg, 'midgroundDepth'),
  };
  let currentDissolveProgress = 0.0;

  useProgram(sceneProg);
  gl.uniform1f(gl.getUniformLocation(sceneProg, 'cardAspect'), aspect);
  gl.uniform1i(gl.getUniformLocation(sceneProg, 'structureTex'), 5);
  gl.uniform1i(gl.getUniformLocation(sceneProg, 'midTex'), 6);
  gl.uniform1f(gl.getUniformLocation(sceneProg, 'pixelWidth'), 1 / canvas.width);
  ['art', 'bg', 'uiTex', 'bloomNear', 'bloomWide'].forEach((name, i) =>
    gl.uniform1i(gl.getUniformLocation(sceneProg, name), i)
  );

  useProgram(blurProg);
  gl.uniform1i(gl.getUniformLocation(blurProg, 'source'), 0);
  const blurStepLoc = gl.getUniformLocation(blurProg, 'stepSize');

  function bindTex(t: WebGLTexture, unit = 0) {
    gl!.activeTexture(gl!.TEXTURE0 + unit);
    gl!.bindTexture(gl!.TEXTURE_2D, t);
  }

  function blurPass(src: RenderTarget, dst: RenderTarget, x: number, y: number) {
    useProgram(blurProg);
    bindTex(src.t, 0);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, dst.f);
    gl!.viewport(0, 0, dst.w, dst.h);
    gl!.uniform2f(blurStepLoc, x / src.w, y / src.h);
    gl!.drawArrays(gl!.TRIANGLES, 0, 6);
  }

  function bindArtTextures() {
    bindTex(artTextures[0], 0);
    bindTex(artTextures[1], 1);
    bindTex(artTextures[2], 2);
    bindTex(artTextures[3], 5);
    bindTex(artTextures[4], 6);
  }

  function drawShader(degX: number, degY: number) {
    useProgram(sceneProg);
    bindArtTextures();
    bindTex(nearTarget.t, 3);
    bindTex(wideTarget.t, 4);

    gl!.uniform2f(
      sceneU.view,
      Math.sin((degY * Math.PI) / 180) * 0.65,
      Math.sin((degX * Math.PI) / 180) * 0.65
    );
    gl!.uniform1f(sceneU.power, params.power);
    gl!.uniform1f(sceneU.depth, params.depth);
    gl!.uniform1f(sceneU.contourBrightness, params.contourBrightness);
    gl!.uniform1f(sceneU.extracted, params.useExtractedStructure ? 1.0 : 0.0);
    gl!.uniform1f(sceneU.starIntensity, params.starIntensity);
    gl!.uniform1f(sceneU.bloomIntensity, params.bloomIntensity);
    gl!.uniform1f(sceneU.glareIntensity, params.glareIntensity);
    gl!.uniform1f(sceneU.bgZoom, params.bgZoom);
    gl!.uniform1f(sceneU.rimStrength, params.rimStrength);
    gl!.uniform1f(sceneU.maskIntensity, params.maskIntensity);
    gl!.uniform1f(sceneU.frostedBlur, params.frostedBlur);
    gl!.uniform1i(sceneU.maskType, MASK_TYPE_MAP[params.opticalMask] ?? 0);
    gl!.uniform1i(sceneU.rimColorType, RIM_COLOR_MAP[params.rimColor] ?? 0);
    gl!.uniform1i(
      sceneU.structureLightType,
      STRUCTURE_LIGHT_MAP[params.structureLightMode] ?? 2
    );
    gl!.uniform1i(sceneU.inspectMode, INSPECT_MODE_MAP[inspectMode] ?? 0);
    gl!.uniform1f(sceneU.isSealed, (params.isSealed || unsealing) ? 1.0 : 0.0);
    gl!.uniform1f(
      sceneU.unsealProgress,
      unsealing ? currentUnsealProgress : (params.isSealed ? 0.0 : 1.0)
    );
    gl!.uniform1f(
      sceneU.opticsProgress,
      unsealing ? currentOpticsProgress : (params.isSealed ? 0.0 : 1.0)
    );
    const rimRgb = hexToRgb(params.customRimColor || '#67e8f9');
    gl!.uniform3f(sceneU.customRimColor, rimRgb[0], rimRgb[1], rimRgb[2]);
    const beamRgb = hexToRgb(params.customBeamColor || '#ffffff');
    gl!.uniform3f(sceneU.customBeamColor, beamRgb[0], beamRgb[1], beamRgb[2]);
    gl!.uniform1f(sceneU.useCustomColors, params.useCustomColors ? 1.0 : 0.0);
    gl!.uniform1f(sceneU.beamAngle, params.beamAngle ?? 0);
    gl!.uniform1f(sceneU.beamWidth, params.beamWidth ?? 1.0);
    gl!.uniform1f(sceneU.beamIntensity, params.beamIntensity ?? 0.65);
    gl!.uniform1f(sceneU.dissolveProgress, currentDissolveProgress);
    gl!.uniform1f(sceneU.hasMidground, hasMidgroundLayer ? 1.0 : 0.0);
    gl!.uniform1f(sceneU.midgroundDepth, params.midgroundDepth ?? 1.0);

    // Pass 1: 渲染 RGBM 自发光到 1/2 分辨率 FBO
    gl!.uniform1f(sceneU.pass, 1);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, emissionTarget.f);
    gl!.viewport(0, 0, emissionTarget.w, emissionTarget.h);
    gl!.drawArrays(gl!.TRIANGLES, 0, 6);

    // Pass 2~5: 双尺度 4 次高斯模糊
    blurPass(emissionTarget, tempTarget, 1.2, 0);
    blurPass(tempTarget, nearTarget, 0, 1.2);
    blurPass(nearTarget, wideTempTarget, 5, 0);
    blurPass(wideTempTarget, wideTarget, 0, 2.5);

    // Pass 6: 最终主屏合成
    useProgram(sceneProg);
    bindArtTextures();
    bindTex(nearTarget.t, 3);
    bindTex(wideTarget.t, 4);
    gl!.uniform1f(sceneU.pass, 0);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.drawArrays(gl!.TRIANGLES, 0, 6);
  }

  const m = {
    x: -4,
    y: -10,
    tx: -4,
    ty: -10,
    base: 0,
    down: false,
    px: 0,
    py: 0,
    moved: false,
    pointer: null as number | null,
    startX: 0,
    startY: 0,
  };

  let dirty = true;
  let disposed = false;
  let raf = 0;
  let lastX = 999;
  let lastY = 999;

  let motionEnabled = false;
  let origin: { beta: number; gamma: number } | null = null;
  let sensorX = 0;
  let sensorY = 0;
  let orientationSeen = false;

  const wrap = (v: number) => (((v + 180) % 360) + 360) % 360 - 180;
  const clampAngle = (v: number) => Math.max(-28, Math.min(28, v));

  function calibrate() {
    origin = null;
    sensorX = 0;
    sensorY = 0;
    m.tx = 0;
    m.ty = m.base;
    dirty = true;
  }

  function onOrientation(e: DeviceOrientationEvent) {
    if (!motionEnabled || document.hidden || e.beta === null || e.gamma === null) return;
    if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return;
    orientationSeen = true;
    if (!origin) origin = { beta: e.beta, gamma: e.gamma };
    const b = wrap(e.beta - origin.beta);
    const g = wrap(e.gamma - origin.gamma);
    const a = ((window.screen?.orientation?.angle ?? 0) * Math.PI) / 180;
    sensorX = clampAngle(-(b * Math.cos(a) + g * Math.sin(a)) * 0.85);
    sensorY = clampAngle((g * Math.cos(a) - b * Math.sin(a)) * 0.85);
  }

  function onMotion(e: DeviceMotionEvent) {
    if (orientationSeen || !motionEnabled || document.hidden) return;
    const g = e.accelerationIncludingGravity;
    if (!g || g.x === null || g.y === null || g.z === null) return;
    if (Math.hypot(g.x, g.y, g.z) < 1) return;
    onOrientation({
      beta: (Math.atan2(-g.y, Math.hypot(g.x, g.z)) * 180) / Math.PI,
      gamma: (Math.atan2(g.x, -g.z) * 180) / Math.PI,
    } as DeviceOrientationEvent);
    orientationSeen = false;
  }

  const flip = () => {
    m.base += 180;
    m.tx = 0;
    m.ty = m.base;
    dirty = true;
    const isNowBack = Math.abs(Math.round(m.base / 180) % 2) === 1;
    onFlipChange?.(isNowBack);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      flip();
    } else if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      if (e.key === 'ArrowLeft') m.ty -= 8;
      if (e.key === 'ArrowRight') m.ty += 8;
      if (e.key === 'ArrowUp') m.tx = Math.min(45, m.tx + 8);
      if (e.key === 'ArrowDown') m.tx = Math.max(-45, m.tx - 8);
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    if (m.pointer !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    m.pointer = e.pointerId;
    m.startX = e.clientX;
    m.startY = e.clientY;
    m.down = true;
    m.px = e.clientX;
    m.py = e.clientY;
    m.moved = false;
    card.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (m.down && m.pointer === e.pointerId && freeDrag) {
      const dx = e.clientX - m.px;
      const dy = e.clientY - m.py;
      if (Math.hypot(e.clientX - m.startX, e.clientY - m.startY) > 5) m.moved = true;
      if (params.isSealed || unsealing) {
        // 轻契约态允许轻盈流畅晃动欣赏全息流光，仅略微收敛过度翻折
        m.ty += dx * 0.25;
        m.tx = Math.max(-14, Math.min(14, m.tx - dy * 0.18));
      } else {
        m.ty += dx * 0.62;
        m.tx = Math.max(-50, Math.min(50, m.tx - dy * 0.3));
      }
      m.px = e.clientX;
      m.py = e.clientY;
    } else if (!m.down && !motionEnabled) {
      const rect = stage.getBoundingClientRect();
      const relX = (e.clientX - (rect.left + rect.width / 2)) / Math.max(1, rect.width);
      const relY = (e.clientY - (rect.top + rect.height / 2)) / Math.max(1, rect.height);
      if (params.isSealed || unsealing) {
        // 轻契约态悬停倾斜（±14度/±18度），保证开出卡牌瞬间即有爽快的全息流光反馈
        m.tx = Math.max(-14, Math.min(14, -relY * 16));
        m.ty = m.base + Math.max(-18, Math.min(18, relX * 20));
      } else {
        m.tx = Math.max(-30, Math.min(30, -relY * 36));
        m.ty = m.base + Math.max(-35, Math.min(35, relX * 44));
      }
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (m.pointer !== e.pointerId) return;
    m.pointer = null;
    m.down = false;
    if (card.hasPointerCapture(e.pointerId)) {
      card.releasePointerCapture(e.pointerId);
    }
    if (!m.moved) {
      if (!unsealing) {
        flip();
      }
    } else {
      if (params.isSealed || unsealing) {
        m.base = 0;
      } else {
        m.base = Math.round(m.ty / 180) * 180;
      }
      const isNowBack = Math.abs(Math.round(m.base / 180) % 2) === 1;
      onFlipChange?.(isNowBack);
    }
  };

  const cancelDrag = () => {
    m.pointer = null;
    m.down = false;
    m.base = Math.round(m.ty / 180) * 180;
  };

  const onPointerLeave = () => {
    if (!m.down && !motionEnabled) {
      m.tx = 0;
      m.ty = m.base;
    }
  };

  // ============================================================================
  // 扇形长按交互状态机与解封过渡动画 (方案一：空间独立热区 + 阻止冒泡防误触)
  // ============================================================================
  let isPressing = false;
  let pressStartTime = 0;
  let pressAnimId = 0;
  let hintTimeoutId = 0;
  let unsealing = false;

  const LONG_PRESS_DURATION = 1200; // 长按蓄满耗时 1.2 秒

  function showHint() {
    clearTimeout(hintTimeoutId);
    hintEl.classList.add('show');
    sectorLayer.classList.remove('shake');
    void sectorLayer.offsetWidth; // 触发 reflow 重启动画
    sectorLayer.classList.add('shake');
    hintTimeoutId = window.setTimeout(() => {
      hintEl.classList.remove('show');
    }, 1800);
  }

  function setProgressVisual(p: number) {
    // 进度 p 在 0 ~ 1 之间
    // 在 1080x1440 坐标系下，progressRect 自下而上充能，y: 1420 -> 1060 (360px 高度)
    const yVal = 1420 - p * 360;
    progressRect.setAttribute('y', String(yVal));
    if (p > 0.05) {
      waveCircle.setAttribute('r', String(p * 370));
      waveCircle.style.opacity = String((1 - p * 0.25).toFixed(2));
    } else {
      waveCircle.style.opacity = '0';
    }
  }

  function cancelPress(triggerShake = false) {
    if (!isPressing) return;
    isPressing = false;
    sectorLayer.classList.remove('is-pressing');
    cancelAnimationFrame(pressAnimId);

    const currentY = parseFloat(progressRect.getAttribute('y') || '1420');
    const currentP = Math.max(0, (1420 - currentY) / 360);
    if (currentP > 0) {
      const rollbackStart = performance.now();
      const rollbackFrom = currentP;
      const rollbackLoop = (now: number) => {
        const elapsed = now - rollbackStart;
        const t = Math.min(1, elapsed / 220);
        const p = rollbackFrom * (1 - t);
        setProgressVisual(p);
        if (t < 1) {
          requestAnimationFrame(rollbackLoop);
        } else {
          setProgressVisual(0);
        }
      };
      requestAnimationFrame(rollbackLoop);
    }

    if (triggerShake) {
      showHint();
    }
  }

  let currentUnsealProgress = 0.0;
  let currentOpticsProgress = 0.0;

  function spawnMistFireflies() {
    const fireflyContainer = document.createElement('div');
    fireflyContainer.className = 'tcg-mist-fireflies';

    const count = 7;
    for (let i = 0; i < count; i++) {
      const fly = document.createElement('div');
      fly.className = 'tcg-firefly';

      const size = 5 + Math.random() * 4;
      fly.style.width = `${size}px`;
      fly.style.height = `${size}px`;

      const startX = 8 + Math.random() * 26;
      const startY = 65 + Math.random() * 24;
      fly.style.left = `${startX}%`;
      fly.style.top = `${startY}%`;

      const dx = 45 + Math.random() * 85;
      const dy = -(70 + Math.random() * 115);
      fly.style.setProperty('--dx', `${dx}px`);
      fly.style.setProperty('--dy', `${dy}px`);

      const delay = i * 0.05 + Math.random() * 0.08;
      fly.style.animationDelay = `${delay}s`;

      fireflyContainer.append(fly);
    }

    front.append(fireflyContainer);
    window.setTimeout(() => {
      fireflyContainer.remove();
    }, 1500);
  }

  function triggerUnsealSequence(callback?: () => void) {
    if (unsealing || !params.isSealed) {
      callback?.();
      return;
    }
    unsealing = true;

    // 1. [0ms 瞬间即刻同步] 扇形按钮内部文字与背景色在 0ms 瞬间启动平滑蜕变 (0.35s 贝塞尔淡入)
    sectorLayer.classList.add('is-redeemed-anim');
    sectorLayer.classList.add('tcg-sector-burst');

    // 2. [0ms 瞬间即刻通知外部] 触发 onUnseal 回调，外层 React 状态（底栏「已兑现」按钮、属性面板）与中央法阵同步蜕变
    onUnseal?.();

    // 3. 释放灵动晨雾光灵萤火虫
    spawnMistFireflies();

    // 4. 治愈系微风轻拂觉醒（卡片轻盈柔和上扬微动，呼吸感）
    m.tx += -1.0;
    m.ty += 1.2;

    // 5. 自然舒缓的物理滑块苏醒时间线：
    // - 总时长 1350ms
    // - 0ms ~ 750ms：微风拂动，薄雾轻柔翻涌并向斜上方消散 (currentUnsealProgress 0.0 -> 1.0)
    // - 450ms ~ 1250ms：光学微结构与干涉物理滑块平滑推升 (currentOpticsProgress 0.0 -> 1.0)
    //   卡片原本的斜向全息干涉扫光束、光学微结构蒙版、结构线发光从无到有、自然充盈亮起
    // - 1250ms ~ 1350ms：物理滑块平稳到达 100% 预设值，完全无缝进入常态
    const totalDuration = 1350;
    const startTime = performance.now();
    const targetDepth = params.depth === 0 ? 0.85 : params.depth;

    const unsealLoop = (now: number) => {
      if (disposed) return;
      const elapsed = now - startTime;

      // 阶段 1：晨风拂动与薄雾柔和消散 (0ms ~ 750ms)
      const mistT = Math.min(1, elapsed / 750);
      currentUnsealProgress = mistT * mistT * (3 - 2 * mistT);

      // 阶段 2：光学微结构与干涉物理滑块平滑苏醒 (450ms ~ 1250ms)
      // 随着薄雾散去大半，全息微结构、干涉扫光束、光学蒙版从 0.0 渐进滑升至 100% 预设目标值
      if (elapsed > 450) {
        const opticsT = Math.min(1, (elapsed - 450) / 800);
        currentOpticsProgress = opticsT * opticsT * (3 - 2 * opticsT);
      } else {
        currentOpticsProgress = 0.0;
      }

      dirty = true;

      if (elapsed < totalDuration) {
        requestAnimationFrame(unsealLoop);
      } else {
        unsealing = false;
        currentUnsealProgress = 1.0;
        currentOpticsProgress = 1.0;
        params.isSealed = false;
        params.frostedBlur = 0.0;
        params.depth = targetDepth;
        sectorLayer.classList.remove('is-sealed');
        sectorLayer.classList.remove('tcg-sector-burst');
        sectorLayer.classList.remove('is-redeemed-anim');
        setProgressVisual(0);
        dirty = true;
        onUnsealComplete?.();
        callback?.();
      }
    };
    requestAnimationFrame(unsealLoop);
  }

  function startPress(e: PointerEvent) {
    if (!params.isSealed || unsealing) return;
    e.stopPropagation();
    e.preventDefault();
    isPressing = true;
    pressStartTime = performance.now();
    sectorLayer.classList.add('is-pressing');
    clearTimeout(hintTimeoutId);
    hintEl.classList.remove('show');

    const loop = (now: number) => {
      if (!isPressing) return;
      const elapsed = now - pressStartTime;
      const p = Math.min(1, elapsed / LONG_PRESS_DURATION);
      setProgressVisual(p);

      if (p >= 1) {
        // 蓄力 100% 达成！
        isPressing = false;
        sectorLayer.classList.remove('is-pressing');
        triggerUnsealSequence();
      } else {
        pressAnimId = requestAnimationFrame(loop);
      }
    };
    pressAnimId = requestAnimationFrame(loop);
  }

  // 绑定事件到扇形热区：拦截一切事件，阻止冒泡到 card
  hitPath.addEventListener('pointerdown', (e) => {
    if (params.isSealed && !unsealing) {
      startPress(e);
      try {
        hitPath.setPointerCapture(e.pointerId);
      } catch {}
    }
  });

  hitPath.addEventListener('pointerup', (e) => {
    e.stopPropagation();
    try {
      if (hitPath.hasPointerCapture(e.pointerId)) {
        hitPath.releasePointerCapture(e.pointerId);
      }
    } catch {}
    if (isPressing) {
      const elapsed = performance.now() - pressStartTime;
      cancelPress(elapsed < LONG_PRESS_DURATION);
    }
  });

  hitPath.addEventListener('pointercancel', (e) => {
    e.stopPropagation();
    cancelPress(false);
  });

  hitPath.addEventListener('pointerleave', (e) => {
    if (isPressing) {
      e.stopPropagation();
      cancelPress(true);
    }
  });

  hitPath.addEventListener('click', (e) => {
    e.stopPropagation();
    e.preventDefault();
  });

  card.addEventListener('keydown', onKeyDown);
  card.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointermove', onPointerMove);
  card.addEventListener('pointerup', onPointerUp);
  card.addEventListener('pointercancel', cancelDrag);
  stage.addEventListener('pointerleave', onPointerLeave);

  function frameLoop() {
    if (disposed) return;
    if (motionEnabled && !m.down) {
      if (params.isSealed) {
        m.tx = Math.max(-14, Math.min(14, sensorX * 0.45));
        m.ty = m.base + Math.max(-18, Math.min(18, sensorY * 0.45));
      } else {
        m.tx = sensorX;
        m.ty = m.base + sensorY;
      }
    }
    // 轻契约态保留丝滑阻尼追随，不再过分死板锁住
    const ease = params.isSealed ? 0.085 : 0.115;
    m.x += (m.tx - m.x) * ease;
    m.y += (m.ty - m.y) * ease;
    card.style.transform = `rotateX(${m.x}deg) rotateY(${m.y}deg)`;

    const visible =
      Math.cos((m.y * Math.PI) / 180) * Math.cos((m.x * Math.PI) / 180) > 0.001;
    front.style.visibility = visible ? 'visible' : 'hidden';
    back.style.visibility = visible ? 'hidden' : 'visible';

    if (
      !document.hidden &&
      visible &&
      (dirty || Math.abs(m.x - lastX) > 0.015 || Math.abs(m.y - lastY) > 0.015)
    ) {
      drawShader(m.x, m.y);
      dirty = false;
      lastX = m.x;
      lastY = m.y;
    }

    raf = requestAnimationFrame(frameLoop);
  }

  raf = requestAnimationFrame(frameLoop);

  return {
    async updateLayerTexture(kind, src) {
      if (disposed) return;
      if (kind === 'back') {
        backImg.src = src || '/back.png';
        return;
      }
      if (kind === 'midground' && !src) {
        hasMidgroundLayer = false;
        gl.bindTexture(gl.TEXTURE_2D, artTextures[4]);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          1,
          1,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          new Uint8Array([0, 0, 0, 0])
        );
        dirty = true;
        return;
      }
      const idxMap: Record<'character' | 'background' | 'ui' | 'structure' | 'midground', number> = {
        character: 0,
        background: 1,
        ui: 2,
        structure: 3,
        midground: 4,
      };
      const idx = idxMap[kind];
      if (!src || !src.trim()) {
        gl.bindTexture(gl.TEXTURE_2D, artTextures[idx]);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          1,
          1,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          new Uint8Array([0, 0, 0, 0])
        );
        if (kind === 'midground') hasMidgroundLayer = false;
        dirty = true;
        return;
      }
      let img: HTMLImageElement | HTMLCanvasElement;
      try {
        img = await loadAlignedImage(src, assets.width, assets.height);
      } catch (err) {
        console.warn('[tcgHoloRenderer] 热更新图层失败，保留原纹理:', kind, err);
        return;
      }
      if (disposed) return;
      gl.bindTexture(gl.TEXTURE_2D, artTextures[idx]);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      if (kind === 'midground') {
        hasMidgroundLayer = true;
      }
      if (kind === 'ui' && !params.isSealed && !unsealing) {
        // 当 UI 排版层纹理更新完成且卡片处于解锁状态时，DOM 浮层必须彻底退出，完全交由排版层接管
        sectorLayer.classList.remove('is-redeemed-anim');
        sectorLayer.classList.remove('is-sealed');
      }
      dirty = true;
    },
    setParameters(value: Partial<TcgHoloParameters>) {
      params = { ...params, ...value };
      if (params.isSealed) {
        sectorLayer.classList.add('is-sealed');
        sectorLayer.classList.remove('is-redeemed-anim');
        currentUnsealProgress = 0.0;
        currentOpticsProgress = 0.0;
      } else {
        if (!unsealing) {
          sectorLayer.classList.remove('is-sealed');
          sectorLayer.classList.remove('is-redeemed-anim');
        }
        setProgressVisual(0);
      }
      dirty = true;
    },
    triggerUnsealTransition(callback?: () => void) {
      triggerUnsealSequence(callback);
    },
    setDissolveProgress(progress: number) {
      currentDissolveProgress = Math.max(0, Math.min(1, progress));
      dirty = true;
    },
    animatePixelDissolve(from: number, to: number, durationMs = 460): Promise<void> {
      return new Promise((resolve) => {
        if (disposed) {
          resolve();
          return;
        }
        const start = performance.now();
        currentDissolveProgress = Math.max(0, Math.min(1, from));
        dirty = true;
        const step = (now: number) => {
          if (disposed) {
            resolve();
            return;
          }
          const t = Math.min(1, (now - start) / Math.max(60, durationMs));
          const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          currentDissolveProgress = from + (to - from) * eased;
          dirty = true;
          if (t < 1) {
            requestAnimationFrame(step);
          } else {
            currentDissolveProgress = to;
            dirty = true;
            resolve();
          }
        };
        requestAnimationFrame(step);
      });
    },
    getParameters() {
      return { ...params };
    },
    setInspection(mode: TcgInspectionMode) {
      inspectMode = mode;
      dirty = true;
    },
    flipCard() {
      flip();
    },
    setFlipped(flipped: boolean) {
      const currentBack = Math.abs(Math.round(m.base / 180) % 2) === 1;
      if (currentBack !== flipped) {
        flip();
      }
    },
    isFlipped() {
      return Math.abs(Math.round(m.base / 180) % 2) === 1;
    },
    recenter() {
      calibrate();
    },
    setFreeDrag(enabled: boolean) {
      freeDrag = enabled;
    },
    async enableGyroscope(): Promise<boolean> {
      if (motionEnabled) return true;
      try {
        const DOEvent = globalThis.DeviceOrientationEvent as unknown as {
          requestPermission?: () => Promise<string>;
        };
        const DMEvent = globalThis.DeviceMotionEvent as unknown as {
          requestPermission?: () => Promise<string>;
        };
        const reqs = [DOEvent, DMEvent]
          .filter(Boolean)
          .map((api) =>
            typeof api.requestPermission === 'function'
              ? api.requestPermission()
              : Promise.resolve('granted')
          );
        const results = await Promise.allSettled(reqs);
        if (!results.some((r) => r.status === 'fulfilled' && r.value === 'granted')) {
          return false;
        }
        orientationSeen = false;
        calibrate();
        motionEnabled = true;
        window.addEventListener('deviceorientation', onOrientation);
        window.addEventListener('devicemotion', onMotion);
        return true;
      } catch {
        return false;
      }
    },
    disableGyroscope() {
      motionEnabled = false;
      window.removeEventListener('deviceorientation', onOrientation);
      window.removeEventListener('devicemotion', onMotion);
    },
    isGyroscopeEnabled() {
      return motionEnabled;
    },
    async exportPng(): Promise<Blob> {
      drawShader(m.x, m.y);
      return new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('闪卡 PNG 导出失败'));
        }, 'image/png');
      });
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(pressAnimId);
      clearTimeout(hintTimeoutId);
      window.removeEventListener('deviceorientation', onOrientation);
      window.removeEventListener('devicemotion', onMotion);
      card.removeEventListener('keydown', onKeyDown);
      card.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('pointermove', onPointerMove);
      card.removeEventListener('pointerup', onPointerUp);
      card.removeEventListener('pointercancel', cancelDrag);
      stage.removeEventListener('pointerleave', onPointerLeave);
      frames.forEach((f) => gl.deleteFramebuffer(f));
      textures.forEach((t) => gl.deleteTexture(t));
      shaders.forEach((s) => gl.deleteShader(s));
      programs.forEach((p) => gl.deleteProgram(p));
      gl.deleteBuffer(buffer);
      host.replaceChildren();
    },
  };
}
