import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import QRCode from 'qrcode';

interface QrCodeMatrixSvgProps {
  value: string;
  size?: number;
  color?: string;
  backgroundColor?: string;
}

export const QrCodeMatrixSvg: React.FC<QrCodeMatrixSvgProps> = ({
  value,
  size = 84,
  color = '#091224',
  backgroundColor = '#FFFFFF',
}) => {
  const { viewBoxSize, pathData } = useMemo(() => {
    const qr = QRCode.create(value || 'https://lifepack.app', {
      errorCorrectionLevel: 'M',
    });
    const modules = qr.modules;
    const count = modules.size;
    const margin = 2;
    const total = count + margin * 2;

    let d = '';
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (modules.get(row, col)) {
          const x = col + margin;
          const y = row + margin;
          d += `M${x},${y}h1v1h-1z`;
        }
      }
    }
    return { viewBoxSize: total, pathData: d };
  }, [value]);

  return (
    <View style={[styles.wrap, { width: size, height: size, backgroundColor }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}>
        <Rect x={0} y={0} width={viewBoxSize} height={viewBoxSize} fill={backgroundColor} />
        <Path d={pathData} fill={color} />
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
