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
    large: 350
  };

  return (
    <ResponsiveContainer width="100%" height={sizeMap[size]}>
      <RadarChart data={data}>
        <PolarGrid key="polar-grid" />
        <PolarAngleAxis key="polar-angle" dataKey="taste" />
        <PolarRadiusAxis key="polar-radius" angle={90} domain={[0, 5]} />
        <Radar
          key="radar-data"
          name="味覚プロファイル"
          dataKey="value"
          stroke="#3b82f6"
          fill="#3b82f6"
          fillOpacity={0.6}
        />
      </RadarChart>
    </ResponsiveContainer>
  );
}
