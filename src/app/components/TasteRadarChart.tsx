import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from 'recharts';
import { TasteProfile } from '../types';
import { Language, t } from '../i18n/translations';
import { TASTE_KEYS, normalizeTaste } from '../utils/taste';

interface TasteRadarChartProps {
  tasteProfile: TasteProfile;
  size?: 'small' | 'medium' | 'large';
  language?: Language;
}

export function TasteRadarChart({ tasteProfile, size = 'medium', language = 'ja' }: TasteRadarChartProps) {
  // 値は 1〜5 にそろえる（0 や欠けた項目でグラフが中心につぶれないように）
  const tp = normalizeTaste(tasteProfile);
  const data = TASTE_KEYS.map(key => ({ id: key, taste: t(language, key), value: Math.round(tp[key] * 10) / 10 }));

  const sizeMap = {
    small: 150,
    medium: 250,
    large: 400
  };

  const fontSize = { small: 11, medium: 14, large: 17 }[size];

  // 項目名は、線と重ならないよう少し外側に置く
  const renderLabel = ({ x, y, cx, cy, payload }: any) => {
    const d = Math.hypot(x - cx, y - cy) || 1;
    const nx = (x - cx) / d, ny = (y - cy) / d;
    return (
      <text x={x + nx * 4} y={y + ny * 8} fontSize={fontSize} fontWeight={600} fill="#000" dominantBaseline="central"
        textAnchor={nx > 0.3 ? 'start' : nx < -0.3 ? 'end' : 'middle'}>{payload.value}</text>
    );
  };

  return (
    <ResponsiveContainer width="100%" height={sizeMap[size]}>
      <RadarChart data={data} outerRadius="72%" margin={{ top: 8, right: 24, bottom: 8, left: 24 }}>
        {/* 目盛りの線は真ん中と外側の2本だけにして、線画のように見せる */}
        <PolarGrid key="polar-grid" stroke="#000" strokeWidth={0.8} />
        <PolarAngleAxis key="polar-angle" dataKey="taste" tick={renderLabel} />
        <PolarRadiusAxis key="polar-radius" angle={90} domain={[0, 5]} ticks={[2.5, 5] as never} tick={false} axisLine={false} />
        <Radar
          key="radar-data"
          name="味覚プロファイル"
          dataKey="value"
          stroke="none"
          fill="#808080"
          fillOpacity={0.8}
          isAnimationActive={false}
        />
      </RadarChart>
    </ResponsiveContainer>
  );
}
