import { useId } from "react";

/*
 * Drawn in place of a camera picture: an enclosed printer box, or an open bed-slinger frame.
 * Strokes use the current text colour; faces use the placeholder colours of the theme.
 */
const STROKE = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinejoin: "round", strokeLinecap: "round", vectorEffect: "non-scaling-stroke" } as const;

export function EnclosedPrinter() {
  const clip = useId();
  const outline = "M43.5 104 Q40 104 40 100.5 L40 39.5 Q40 36 42.97 34.15 L53.03 27.85 Q56 26 59.5 26 L112.5 26 Q116 26 116 29.5 L116 90.5 Q116 94 113.03 95.85 L102.97 102.15 Q100 104 96.5 104 Z";
  return (
    <svg viewBox="0 0 160 120" width="100%" height="100%" aria-hidden="true">
      <clipPath id={clip}>
        <path d={outline} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <path d="M40 36 H100 V104 H40 Z" className="fill-placeholder-face" />
        <path d="M40 36 L56 26 H116 L100 36 Z" className="fill-placeholder-face" />
        <path d="M100 36 L116 26 V94 L100 104 Z" className="fill-placeholder-side" />
        <path d="M40 36 H100 L116 26 M100 36 V104" {...STROKE} />
      </g>
      <path d={outline} {...STROKE} />
      <rect x="45" y="41" width="50" height="53" rx="2.5" {...STROKE} className="fill-placeholder-glass" />
      <path d="M48 52 H92" {...STROKE} />
      <rect x="63" y="45" width="13" height="15" rx="2" {...STROKE} className="fill-placeholder-face" />
    </svg>
  );
}

export function OpenPrinter() {
  return (
    <svg viewBox="0 0 160 120" width="100%" height="100%" aria-hidden="true">
      <path
        d="M50.5 94 Q48 94 48 91.5 L48 34.5 Q48 32 50.5 32 L55.5 32 Q58 32 58 34.5 L58 38.5 Q58 41 60.5 41 L107.5 41 Q110 41 110 43.5 L110 44.5 Q110 47 107.5 47 L60.5 47 Q58 47 58 49.5 L58 91.5 Q58 94 55.5 94 Z"
        {...STROKE}
        className="fill-placeholder-face"
      />
      <rect x="64" y="85" width="48" height="5" rx="1.5" {...STROKE} className="fill-placeholder-glass" />
      <rect x="40" y="90" width="80" height="11" rx="3" {...STROKE} className="fill-placeholder-face" />
      <rect x="76" y="36" width="16" height="20" rx="2.5" {...STROKE} className="fill-placeholder-face" />
    </svg>
  );
}
