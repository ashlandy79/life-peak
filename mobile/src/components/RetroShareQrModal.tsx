import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  TouchableOpacity,
  Modal,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import Svg, { Rect, Path } from 'react-native-svg';
import QRCode from 'qrcode';

const LING_AVATAR = require('../../assets/spirit/ling_spirit.jpg');

interface RetroShareQrModalProps {
  visible: boolean;
  handle: string;
  subtitleLines: [string, string];
  qrPayload: string;
  statsFooter: string;
  onClose: () => void;
}

/** 使用 qrcode 核心库同步生成矢量矩阵（Web / iOS / Android 均高清无锯齿） */
function buildQrModules(payload: string): { size: number; cells: { x: number; y: number }[] } {
  try {
    const qr = QRCode.create(payload || 'https://lifepack.app/@life.pack', {
      errorCorrectionLevel: 'M',
    });
    const size = qr.modules.size;
    const cells: { x: number; y: number }[] = [];
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (qr.modules.get(row, col)) {
          cells.push({ x: col, y: row });
        }
      }
    }
    return { size, cells };
  } catch {
    return { size: 21, cells: [] };
  }
}

/**
 * 1:1 复刻素材库 Retro 3D Perspective Share Profile QR Card 浮层：
 * - Web 端完整移植原版 Spring 3D 物理引擎（俯仰展开 / 侧翻入场交替、悬停 3D 倾斜、高光扫动、360° 拖拽翻看哑光黑卡背、甩动/点背景旋出关闭）
 * - Native 端保留同样白卡/黑背双面切换与轻盈触控反馈
 */
export function RetroShareQrModal({
  visible,
  handle,
  subtitleLines,
  qrPayload,
  statsFooter,
  onClose,
}: RetroShareQrModalProps) {
  const { width: winW } = useWindowDimensions();
  const cardWidth = Math.min(Math.round(Math.max(320, winW) * 0.78), 312);
  const cardHeight = Math.round(cardWidth * (676 / 505));

  const qrMatrix = useMemo(() => buildQrModules(qrPayload), [qrPayload]);
  const openVariantRef = useRef(0);
  const [nativeFlipped, setNativeFlipped] = useState(false);

  // Web 端真实 CSS 3D Spring 物理引擎（1:1 复刻 Retro/script.js）
  const [renderMounted, setRenderMounted] = useState(visible);
  const cardDivRef = useRef<any>(null);
  const sheenDivRef = useRef<any>(null);
  const backdropDivRef = useRef<any>(null);
  const isClosingRef = useRef(false);

  const physRef = useRef({
    rx: 56,
    targetRx: 0,
    vRx: 0,
    ry: 0,
    targetRy: 0,
    vRy: 0,
    ty: 50,
    targetTy: 0,
    vTy: 0,
    sc: 0.78,
    targetSc: 1,
    vSc: 0,
    op: 0,
    targetOp: 0,
    dragging: false,
    startX: 0,
    startY: 0,
    dragRx: 0,
    dragRy: 0,
    velX: 0,
    lastX: 0,
    raf: 0 as number,
  });

  useEffect(() => {
    if (visible) {
      setRenderMounted(true);
      isClosingRef.current = false;
      setNativeFlipped(false);
    } else if (Platform.OS !== 'web') {
      setRenderMounted(false);
    }
  }, [visible]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !renderMounted) return;
    const phys = physRef.current;

    const applyDom = () => {
      const cardEl = cardDivRef.current as HTMLElement | null;
      const sheenEl = sheenDivRef.current as HTMLElement | null;
      if (cardEl) {
        cardEl.style.opacity = String(Math.max(0, Math.min(1, phys.op)));
        cardEl.style.transform = `translate3d(0, ${phys.ty.toFixed(2)}px, 0) scale(${phys.sc.toFixed(
          4
        )}) rotateX(${phys.rx.toFixed(2)}deg) rotateY(${phys.ry.toFixed(2)}deg)`;
      }
      if (sheenEl) {
        const sheenX = 50 - phys.ry * 1.6;
        const sheenY = 50 + phys.rx * 1.6;
        sheenEl.style.background = `radial-gradient(circle at ${sheenX}% ${sheenY}%, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 64%)`;
        sheenEl.style.opacity = String(
          Math.min(0.85, (Math.abs(phys.rx) + Math.abs(phys.ry)) * 0.02)
        );
      }
    };

    const stepSpring = () => {
      const k = 0.14;
      const damp = 0.72;

      if (!phys.dragging) {
        phys.vRx = (phys.vRx + (phys.targetRx - phys.rx) * k) * damp;
        phys.vRy = (phys.vRy + (phys.targetRy - phys.ry) * k) * damp;
        phys.vTy = (phys.vTy + (phys.targetTy - phys.ty) * k) * damp;
        phys.vSc = (phys.vSc + (phys.targetSc - phys.sc) * k) * damp;

        phys.rx += phys.vRx;
        phys.ry += phys.vRy;
        phys.ty += phys.vTy;
        phys.sc += phys.vSc;
      }

      phys.op += (phys.targetOp - phys.op) * 0.24;
      applyDom();

      const moving =
        phys.dragging ||
        Math.abs(phys.targetRx - phys.rx) > 0.06 ||
        Math.abs(phys.targetRy - phys.ry) > 0.06 ||
        Math.abs(phys.targetTy - phys.ty) > 0.06 ||
        Math.abs(phys.targetSc - phys.sc) > 0.001 ||
        Math.abs(phys.targetOp - phys.op) > 0.005 ||
        Math.abs(phys.vRx) > 0.05 ||
        Math.abs(phys.vRy) > 0.05;

      if (moving) {
        phys.raf = requestAnimationFrame(stepSpring);
      } else {
        phys.raf = 0;
        if (isClosingRef.current && phys.targetOp === 0) {
          setRenderMounted(false);
        }
      }
    };

    const kickLoop = () => {
      if (!phys.raf) phys.raf = requestAnimationFrame(stepSpring);
    };

    if (visible) {
      if (openVariantRef.current % 2 === 0) {
        phys.rx = 58;
        phys.ry = 0;
        phys.ty = 26;
        phys.sc = 0.8;
        phys.vRx = -3.8;
        phys.vRy = 0;
        phys.vTy = -2;
        phys.vSc = 0.03;
      } else {
        phys.rx = 26;
        phys.ry = -84;
        phys.ty = 18;
        phys.sc = 0.82;
        phys.vRx = -1.5;
        phys.vRy = 6.5;
        phys.vTy = -1.5;
        phys.vSc = 0.025;
      }
      openVariantRef.current += 1;
      phys.op = 0;
      phys.targetRx = 0;
      phys.targetRy = 0;
      phys.targetTy = 0;
      phys.targetSc = 1;
      phys.targetOp = 1;
      kickLoop();
    } else {
      isClosingRef.current = true;
      phys.targetRx = 22;
      phys.targetRy = 88;
      phys.targetTy = -28;
      phys.targetSc = 0.72;
      phys.targetOp = 0;
      kickLoop();
    }

    const triggerSpinClose = (dir = 1) => {
      if (isClosingRef.current) return;
      isClosingRef.current = true;
      phys.targetRx = 22;
      phys.targetRy = dir * 88;
      phys.targetTy = -28;
      phys.targetSc = 0.72;
      phys.targetOp = 0;
      kickLoop();
      onClose();
    };

    const cardEl = cardDivRef.current as HTMLElement | null;
    if (!cardEl) return;

    const onPointerDown = (e: PointerEvent) => {
      if (!visible) return;
      e.stopPropagation();
      phys.dragging = true;
      phys.startX = e.clientX;
      phys.startY = e.clientY;
      phys.lastX = e.clientX;
      phys.velX = 0;
      phys.dragRx = phys.rx;
      phys.dragRy = phys.ry;
      try {
        cardEl.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      kickLoop();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!visible) return;
      if (phys.dragging) {
        const dx = e.clientX - phys.startX;
        const dy = e.clientY - phys.startY;
        phys.velX = e.clientX - phys.lastX;
        phys.lastX = e.clientX;
        phys.ry = phys.dragRy + dx * 0.65;
        phys.rx = Math.max(-48, Math.min(48, phys.dragRx - dy * 0.42));
        phys.ty = dy * 0.14;
        kickLoop();
        return;
      }
      const rect = cardEl.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      phys.targetRy = nx * 13;
      phys.targetRx = -ny * 11;
      kickLoop();
    };

    const onPointerLeave = () => {
      if (!visible || phys.dragging) return;
      phys.targetRx = 0;
      phys.targetRy = 0;
      kickLoop();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!phys.dragging) return;
      phys.dragging = false;
      try {
        cardEl.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      const dy = e.clientY - phys.startY;
      if (Math.abs(phys.velX) > 16 || Math.abs(dy) > 120) {
        triggerSpinClose(phys.velX >= 0 ? 1 : -1);
        return;
      }
      const nearestHalf = Math.round(phys.ry / 180) * 180;
      phys.targetRy = nearestHalf;
      phys.targetRx = 0;
      phys.targetTy = 0;
      kickLoop();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && visible) {
        triggerSpinClose(1);
      }
    };

    cardEl.addEventListener('pointerdown', onPointerDown);
    cardEl.addEventListener('pointermove', onPointerMove);
    cardEl.addEventListener('pointerleave', onPointerLeave);
    cardEl.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      if (phys.raf) {
        cancelAnimationFrame(phys.raf);
        phys.raf = 0;
      }
      cardEl.removeEventListener('pointerdown', onPointerDown);
      cardEl.removeEventListener('pointermove', onPointerMove);
      cardEl.removeEventListener('pointerleave', onPointerLeave);
      cardEl.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [renderMounted, visible, onClose]);

  if (!renderMounted) return null;

  const qrSvg = (
    <Svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${qrMatrix.size} ${qrMatrix.size}`}
    >
      <Rect x="0" y="0" width={qrMatrix.size} height={qrMatrix.size} fill="#FFFFFF" />
      {qrMatrix.cells.map((cell, idx) => (
        <Rect
          key={idx}
          x={cell.x}
          y={cell.y}
          width={1.02}
          height={1.02}
          rx={0.18}
          fill="#111113"
        />
      ))}
    </Svg>
  );

  // Web 端使用原生 3D DOM 舞台确保 preserve-3d 与 backface-visibility 100% 精准
  if (Platform.OS === 'web') {
    const WebDiv = 'div' as any;
    return (
      <Modal
        visible={renderMounted}
        transparent
        animationType="none"
        onRequestClose={onClose}
      >
        <WebDiv
          ref={backdropDivRef}
          onClick={(e: any) => {
            if (e.target === backdropDivRef.current) onClose();
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '20px',
            background: visible ? 'rgba(14, 14, 18, 0.56)' : 'rgba(14, 14, 18, 0)',
            backdropFilter: visible ? 'blur(16px)' : 'blur(0px)',
            WebkitBackdropFilter: visible ? 'blur(16px)' : 'blur(0px)',
            transition: 'background 300ms ease, backdrop-filter 300ms ease',
            userSelect: 'none',
            touchAction: 'none',
          }}
        >
          <WebDiv
            style={{
              width: `${cardWidth}px`,
              height: `${cardHeight}px`,
              perspective: '920px',
              perspectiveOrigin: '50% 48%',
            }}
          >
            <WebDiv
              ref={cardDivRef}
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                transformStyle: 'preserve-3d',
                cursor: 'grab',
                willChange: 'transform, opacity',
              }}
            >
              {/* FRONT FACE: Crisp White Retro QR Share Pass */}
              <WebDiv
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '32px',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  overflow: 'hidden',
                  background: '#FFFFFF',
                  color: '#0E0E10',
                  padding: '26px 24px 24px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  boxShadow:
                    '0 28px 68px rgba(0, 0, 0, 0.48), 0 8px 20px rgba(0, 0, 0, 0.28)',
                  boxSizing: 'border-box',
                }}
              >
                <View style={styles.qrHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.qrHandle}>{handle.toUpperCase()}</Text>
                    <Text style={styles.qrSub}>
                      {subtitleLines[0]}
                      {'\n'}
                      {subtitleLines[1]}
                    </Text>
                  </View>
                  <View style={styles.qrAvatarWrap}>
                    <Image
                      source={LING_AVATAR}
                      style={styles.qrAvatar}
                      contentFit="cover"
                    />
                    <View style={styles.qrCornerBadge}>
                      <Svg width={15} height={15} viewBox="0 0 16 16">
                        <Path
                          d="M8 1.5L9.7 6.3L14.5 8L9.7 9.7L8 14.5L6.3 9.7L1.5 8L6.3 6.3L8 1.5Z"
                          fill="#141416"
                        />
                      </Svg>
                    </View>
                  </View>
                </View>

                <View style={styles.qrMatrixBox}>{qrSvg}</View>

                <WebDiv
                  ref={sheenDivRef}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    pointerEvents: 'none',
                    mixBlendMode: 'soft-light',
                    opacity: 0,
                  }}
                />
              </WebDiv>

              {/* BACK FACE: Matte Black Retro Collector Pass */}
              <WebDiv
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '32px',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  overflow: 'hidden',
                  background: 'linear-gradient(155deg, #1A1A1D 0%, #0B0B0D 100%)',
                  transform: 'rotateY(180deg)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '12px',
                  boxShadow:
                    '0 28px 68px rgba(0, 0, 0, 0.54), inset 0 0 0 1.5px rgba(255, 255, 255, 0.14)',
                }}
              >
                <Text style={styles.backMark}>life pack</Text>
                <Text style={styles.backMeta}>{`${handle.toUpperCase()} · ${statsFooter}`}</Text>
              </WebDiv>
            </WebDiv>
          </WebDiv>

          <TouchableOpacity
            style={styles.closePill}
            activeOpacity={0.82}
            onPress={onClose}
          >
            <Text style={styles.closePillText}>左右拖拽可 360° 翻转 · 点击关闭</Text>
          </TouchableOpacity>
        </WebDiv>
      </Modal>
    );
  }

  // Native fallback
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity
        style={styles.nativeBackdrop}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity
          activeOpacity={0.95}
          onPress={() => setNativeFlipped((prev) => !prev)}
          style={[
            styles.nativeCard,
            {
              width: cardWidth,
              height: cardHeight,
              backgroundColor: nativeFlipped ? '#121215' : '#FFFFFF',
            },
          ]}
        >
          {!nativeFlipped ? (
            <>
              <View style={styles.qrHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.qrHandle}>{handle.toUpperCase()}</Text>
                  <Text style={styles.qrSub}>
                    {subtitleLines[0]}
                    {'\n'}
                    {subtitleLines[1]}
                  </Text>
                </View>
                <View style={styles.qrAvatarWrap}>
                  <Image source={LING_AVATAR} style={styles.qrAvatar} contentFit="cover" />
                  <View style={styles.qrCornerBadge}>
                    <Svg width={15} height={15} viewBox="0 0 16 16">
                      <Path
                        d="M8 1.5L9.7 6.3L14.5 8L9.7 9.7L8 14.5L6.3 9.7L1.5 8L6.3 6.3L8 1.5Z"
                        fill="#141416"
                      />
                    </Svg>
                  </View>
                </View>
              </View>
              <View style={styles.qrMatrixBox}>{qrSvg}</View>
            </>
          ) : (
            <View style={styles.nativeBackWrap}>
              <Text style={styles.backMark}>life pack</Text>
              <Text style={styles.backMeta}>{`${handle.toUpperCase()} · ${statsFooter}`}</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.closePill} onPress={onClose}>
          <Text style={styles.closePillText}>点击卡片翻转正反面 · 点击空白关闭</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  nativeBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12,12,16,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  nativeCard: {
    borderRadius: 32,
    padding: 24,
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 22 },
    shadowOpacity: 0.45,
    shadowRadius: 34,
    elevation: 18,
  },
  nativeBackWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  qrHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  qrHandle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: '#111113',
    marginBottom: 4,
  },
  qrSub: {
    fontSize: 10.5,
    fontWeight: '600',
    lineHeight: 14.5,
    letterSpacing: 0.3,
    color: '#3A3A40',
  },
  qrAvatarWrap: {
    width: 58,
    height: 58,
    position: 'relative',
  },
  qrAvatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  qrCornerBadge: {
    position: 'absolute',
    right: -3,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 5,
    elevation: 4,
  },
  qrMatrixBox: {
    width: '100%',
    aspectRatio: 1,
    padding: 6,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
  },
  backMark: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 42,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1,
  },
  backMeta: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.8,
    color: 'rgba(255,255,255,0.52)',
  },
  closePill: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  closePillText: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 12,
    fontWeight: '600',
  },
});
