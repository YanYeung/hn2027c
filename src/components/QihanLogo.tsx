import { useId } from 'react';

interface QihanLogoProps {
  className?: string;
}

/**
 * 启涵科教 (QH · QI HAN SCIENCE&EDUCATION) 透明底品牌矢量标识
 * 默认采用 currentColor（配合页面工坊青绿 #006d5b 主题色），并使用 SVG mask 实现真实透明镂空。
 */
export function QihanLogo({
  className = 'h-10 w-auto text-workshop',
}: QihanLogoProps) {
  const uid = useId().replace(/:/g, '');
  const qMaskId = `qihan-q-mask-${uid}`;
  const textMaskId = `qihan-text-mask-${uid}`;

  return (
    <svg
      viewBox="0 0 760 212"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="启涵科教 QI HAN SCIENCE&EDUCATION"
      className={className}
    >
      <defs>
        {/* True alpha-cutout mask for Q negative space (black = transparent, white = visible) */}
        <mask id={qMaskId} maskUnits="userSpaceOnUse">
          <rect x="14" y="16" width="146" height="180" fill="#FFFFFF" />
          {/* Transparent O ring cutout */}
          <ellipse cx="86" cy="104" rx="79" ry="86" fill="#000000" />
          {/* Restore inner solid oval counter */}
          <ellipse cx="87" cy="103" rx="28" ry="45" fill="#FFFFFF" />
          {/* Transparent bottom-right Q tail notch */}
          <path
            d="M114 148 L166 176 L166 202 L120 202 L102 172 Z"
            fill="#000000"
          />
        </mask>

        {/* True alpha-cutout mask for geometric stencil diagonal cuts on 启涵科教 */}
        <mask id={textMaskId} maskUnits="userSpaceOnUse">
          <rect x="276" y="16" width="484" height="140" fill="#FFFFFF" />
          <g stroke="#000000" strokeWidth="2.6" strokeLinecap="square">
            <line x1="292" y1="44" x2="310" y2="62" />
            <line x1="398" y1="36" x2="418" y2="54" />
            <line x1="518" y1="42" x2="536" y2="58" />
            <line x1="636" y1="36" x2="656" y2="52" />
          </g>
        </mask>
      </defs>

      {/* Left QH Monogram Mark (100% transparent cutouts, theme-harmonized fill) */}
      <g fill="currentColor">
        <rect
          x="14"
          y="16"
          width="146"
          height="180"
          mask={`url(#${qMaskId})`}
        />
        {/* Connected H horizontal crossbar & right vertical pillar */}
        <rect x="158" y="92" width="66" height="36" />
        <rect x="222" y="16" width="48" height="180" />
      </g>

      {/* Chinese Wordmark: 启涵科教 with transparent stencil accents */}
      <g mask={`url(#${textMaskId})`}>
        <text
          x="286"
          y="128"
          fill="currentColor"
          fontSize="106"
          fontWeight="900"
          letterSpacing="6"
          fontFamily='"Noto Sans SC", "PingFang SC", "Microsoft YaHei", "Heiti SC", sans-serif'
        >
          启涵科教
        </text>
      </g>

      {/* English Wordmark: QI HAN SCIENCE&EDUCATION */}
      <text
        x="288"
        y="194"
        fill="currentColor"
        fillOpacity="0.82"
        fontSize="28.5"
        fontWeight="800"
        letterSpacing="1.4"
        textLength="446"
        lengthAdjust="spacingAndGlyphs"
        fontFamily='"Plus Jakarta Sans", "Arial Black", "Helvetica Neue", sans-serif'
      >
        QI HAN SCIENCE&amp;EDUCATION
      </text>
    </svg>
  );
}
