// 評価の「星」。デザインに合わせて、星の代わりに「＊」（5本の線）で表す。
// 色は文字色（text-…）で決まる。lucide の Star と同じ使い方ができる。
export function Asterisk({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={`flex-shrink-0 ${className}`} aria-hidden="true">
      {[0, 72, 144, 216, 288].map(deg => (
        <path key={deg} d="M11.2 12.6 L10.4 1 H13.6 L12.8 12.6 Z" fill="currentColor" transform={`rotate(${deg} 12 12.6)`} />
      ))}
    </svg>
  );
}

/** 5段階評価（例：＊＊＊ と薄い ＊＊） */
export function Rating({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-[2px]" role="img" aria-label={`${value.toFixed(1)} / 5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Asterisk key={i} size={size} className={i < Math.round(value) ? 'text-black' : 'text-[#cccccc]'} />
      ))}
    </span>
  );
}
