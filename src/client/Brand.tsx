import { cls } from './styles.js'

/** The bundled Ai4 mark from assets/icon.svg, embedded for offline rendering. */
export function Ai4ScholarLogo({ size = 24, className, variant = 'badge' }: {
  size?: number
  className?: string
  variant?: 'badge' | 'mark'
}) {
  const isMark = variant === 'mark'
  return (
    <svg className={className} width={isMark ? size * 1.375 : size} height={size}
      viewBox={isMark ? '60 50 660 276' : '0 0 100 100'}
      // Keep the host's icon slot and label alignment while enlarging the wide mark.
      style={isMark ? { display: 'block', flexShrink: 0, marginInline: size * -0.1875 } : undefined}
      aria-hidden="true" focusable="false">
      {!isMark && <rect width="100" height="100" rx="22" fill="#0a0a0a"/>}
      {/* Hairline in the surrounding text color: barely visible on light
          surfaces, it keeps the dark tile's edge visible on dark ones. */}
      {!isMark && <rect x="1.5" y="1.5" width="97" height="97" rx="20.5" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3"/>}
      <g transform={isMark ? undefined : 'translate(3.2 27.4) scale(0.12)'}>
        <path fill={isMark ? 'currentColor' : '#f5f5f5'} d="M 284.75 265.70   C 292.69 265.66 297.13 260.92 293.16 253.38   Q 279.34 227.09 275.94 220.35   C 273.82 216.15 272.02 213.26 270.07 209.54   Q 256.78 184.08 240.07 153.18   Q 235.36 144.49 234.90 143.98   C 230.28 138.97 223.50 138.39 217.32 141.84   Q 214.70 143.31 212.04 148.37   Q 211.14 150.07 205.85 158.46   Q 204.17 161.11 199.74 168.60   C 185.86 192.03 172.56 213.51 159.10 236.13   Q 151.06 249.64 145.34 259.01   Q 133.08 279.07 120.76 299.10   Q 115.66 307.40 112.81 309.66   C 104.75 316.04 93.76 318.07 84.08 313.90   Q 68.68 307.26 67.72 290.24   C 67.30 282.65 70.30 277.83 75.04 270.01   Q 78.45 264.37 81.97 258.73   C 126.61 187.22 151.99 146.16 186.10 90.61   Q 191.25 82.22 201.13 75.40   C 221.42 61.38 247.32 66.33 263.06 84.83   Q 266.63 89.02 272.51 100.26   C 301.20 155.07 325.60 200.30 357.73 260.52   Q 365.83 275.69 360.77 290.99   C 356.49 303.96 346.23 313.37 333.06 316.55   Q 328.29 317.70 317.38 317.70   Q 249.29 317.74 200.51 317.68   C 186.99 317.67 176.31 305.18 176.24 292.17   C 176.18 280.19 183.10 271.03 194.04 266.98   Q 197.45 265.72 204.64 265.74   Q 251.07 265.84 284.75 265.70   Z"/>
        <circle fill={isMark ? 'currentColor' : '#f5f5f5'} cx="428.25" cy="90.26" r="32.09"/>
        <rect fill={isMark ? 'currentColor' : '#f5f5f5'} x="-27.15" y="-83.99" transform="translate(428.34,232.10) rotate(-0.1)" width="54.30" height="167.98" rx="26.25"/>
        <path fill={isMark ? 'currentColor' : '#9BE22C'} style={isMark ? { fill: 'light-dark(#527d10, #9be22c)' } : undefined} d="M 580.73 223.91   A 1.27 1.25 -9.3 0 0 581.79 224.66   Q 584.63 224.86 589.49 224.86   Q 640.73 224.89 686.64 224.76   Q 697.35 224.73 701.18 226.23   C 712.28 230.57 713.83 240.04 713.76 252.01   Q 713.54 290.95 713.59 294.00   Q 713.67 298.36 713.34 301.13   C 712.45 308.66 707.55 314.57 700.39 316.93   Q 697.18 317.98 689.01 317.87   Q 678.29 317.73 677.51 317.70   C 666.21 317.35 658.22 308.74 658.38 297.57   Q 658.60 282.73 658.38 279.35   Q 658.21 276.75 656.10 275.86   Q 655.57 275.63 651.64 275.63   Q 553.94 275.55 524.47 275.67   Q 513.00 275.71 504.32 268.68   C 489.96 257.05 490.73 239.32 502.91 226.41   Q 524.18 203.85 573.43 152.93   Q 599.98 125.48 626.93 97.61   Q 632.19 92.16 635.47 90.44   C 648.16 83.78 663.19 84.21 674.13 94.01   C 680.63 99.83 682.29 109.34 678.51 117.18   Q 677.14 120.00 672.36 124.89   Q 646.80 151.02 640.13 158.14   Q 634.80 163.83 623.94 174.94   Q 613.40 185.72 585.31 215.06   C 582.97 217.50 579.22 220.45 580.73 223.91   Z"/>
      </g>
    </svg>
  )
}

export function Ai4ScholarBrand() {
  return <span className={cls.cmdBrand}>
    <Ai4ScholarLogo className={cls.cmdLogo} />
    <span>Ai4Scholar</span>
  </span>
}
