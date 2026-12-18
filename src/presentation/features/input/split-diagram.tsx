export function SplitDiagram({ parts }: { parts: number }) {
  const sizes = ['150 KB', '149 KB', '148 KB'];
  return (
    <svg className="hero-diagram" viewBox="0 0 300 104" fill="none" aria-hidden="true">
      <text x="1" y="8" fill="var(--hero-ink-2)" fontSize="7.5" letterSpacing="1.1">1 TARBALL</text>
      <text x="299" y="8" textAnchor="end" fill="var(--hero-ink-2)" fontSize="7.5" letterSpacing="1.1">{parts} PARTS</text>
      <rect x="1" y="18" width="92" height="76" rx="5" stroke="var(--hero-line)" fill="var(--hero-fill)" />
      <text x="47" y="52" textAnchor="middle" fill="var(--hero-ink)" fontSize="10" fontWeight="500">12.4 MB</text>
      <text x="47" y="68" textAnchor="middle" fill="var(--hero-ink-2)" fontSize="7.5">single request</text>
      <path d="M100 56h22" stroke="var(--hero-line)" />
      <path d="M118 52.5 123.5 56l-5.5 3.5" stroke="var(--hero-ink-2)" strokeLinecap="round" strokeLinejoin="round" />
      {sizes.map((size, index) => (
        <g key={size} opacity={index === 2 ? 0.6 : 1}>
          <rect x="132" y={18 + index * 27} width="168" height="22" rx="4" stroke="var(--hero-line)" fill="var(--hero-fill)" />
          <text x="142" y={32.5 + index * 27} fill={index === 2 ? 'var(--hero-ink-2)' : 'var(--hero-ink)'} fontSize="8">part_00{index + 1}.txt</text>
          <text x="292" y={32.5 + index * 27} textAnchor="end" fill="var(--hero-ink-2)" fontSize="8">{size}</text>
        </g>
      ))}
    </svg>
  );
}
