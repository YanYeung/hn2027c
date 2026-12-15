import { PRECISION_PARTS, polygonToSvgPath } from '../kits/precisionGridData';

/**
 * Isometric blueprint SVG preview for HomePage cards
 */
export function KitBlueprintPreview({ kitId }: { kitId: string }) {
  if (kitId === 'precision-grid') {
    return (
      <svg
        viewBox="0 0 360 220"
        className="h-full w-full select-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="woodTop" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f2cfa1" />
            <stop offset="100%" stopColor="#e2b477" />
          </linearGradient>
          <linearGradient id="woodWallLeft" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d9a566" />
            <stop offset="100%" stopColor="#bf8849" />
          </linearGradient>
          <linearGradient id="woodWallRight" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e7bb82" />
            <stop offset="100%" stopColor="#cf9a5a" />
          </linearGradient>
        </defs>

        {/* Dimension callout baseline */}
        <g stroke="#006d5b" strokeWidth="0.9" strokeOpacity="0.45" fill="none">
          <line x1="60" y1="145" x2="180" y2="200" strokeDasharray="3 3" />
          <line x1="180" y1="200" x2="300" y2="145" strokeDasharray="3 3" />
          <circle cx="60" cy="145" r="2" fill="#006d5b" />
          <circle cx="180" cy="200" r="2" fill="#006d5b" />
          <circle cx="300" cy="145" r="2" fill="#006d5b" />
        </g>

        {/* Ground shadow */}
        <polygon
          points="180,192 66,138 180,86 294,138"
          fill="#1c2825"
          fillOpacity="0.07"
        />

        {/* Base plate */}
        <polygon
          points="180,184 72,134 180,84 288,134"
          fill="url(#woodTop)"
          stroke="#7e4a20"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Back-left outer wall (B1) */}
        <polygon
          points="72,134 180,84 180,58 72,108"
          fill="url(#woodWallLeft)"
          stroke="#7e4a20"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Back-right outer wall (A2) */}
        <polygon
          points="180,84 288,134 288,108 180,58"
          fill="url(#woodWallRight)"
          stroke="#7e4a20"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Internal 3x3 grid dividers (C1, C2, D1, D2) */}
        <g stroke="#7e4a20" strokeWidth="1.15" strokeLinejoin="round">
          <polygon
            points="108,150.7 216,100.7 216,74.7 108,124.7"
            fill="#e8be86"
            fillOpacity="0.92"
          />
          <polygon
            points="144,167.3 252,117.3 252,91.3 144,141.3"
            fill="#e4b77b"
            fillOpacity="0.92"
          />
          <polygon
            points="144,100.7 252,150.7 252,124.7 144,74.7"
            fill="#d9a667"
            fillOpacity="0.92"
          />
          <polygon
            points="108,117.3 216,167.3 216,141.3 108,91.3"
            fill="#d29d5e"
            fillOpacity="0.92"
          />
        </g>

        {/* Front-left outer wall (A1) */}
        <polygon
          points="72,134 180,184 180,158 72,108"
          fill="url(#woodWallRight)"
          fillOpacity="0.94"
          stroke="#7e4a20"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Front-right outer wall (B2) */}
        <polygon
          points="180,184 288,134 288,108 180,158"
          fill="url(#woodWallLeft)"
          fillOpacity="0.94"
          stroke="#7e4a20"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Teal highlight accent on top interlock slots */}
        <g stroke="#006d5b" strokeWidth="1.8" strokeLinecap="round">
          <line x1="142" y1="108" x2="146" y2="110" />
          <line x1="178" y1="125" x2="182" y2="127" />
          <line x1="214" y1="108" x2="218" y2="110" />
          <line x1="178" y1="91" x2="182" y2="93" />
        </g>

        <g
          fontFamily="Noto Sans SC, PingFang SC, sans-serif"
          fontSize="10"
          fill="#006d5b"
          fontWeight="600"
        >
          <text x="16" y="26">
            尺寸 300 × 300 × 42 mm
          </text>
          <text x="272" y="26" fill="#586661" fontWeight="500">
            3×3 九宫格
          </text>
          <text x="256" y="198" fill="#586661" fontWeight="500">
            共 9 件板材
          </text>
        </g>
      </svg>
    );
  }

  if (kitId === 'target-search') {
    return (
      <svg
        viewBox="0 0 360 220"
        className="h-full w-full select-none"
        aria-hidden="true"
      >
        {/* 80cm crossbar span callout dashed line */}
        <g stroke="#006d5b" strokeWidth="0.9" strokeOpacity="0.52" fill="none">
          <line x1="68" y1="88" x2="294" y2="30" strokeDasharray="3 3" />
          <circle cx="68" cy="88" r="2" fill="#006d5b" />
          <circle cx="294" cy="30" r="2" fill="#006d5b" />
        </g>

        {/* Black dashed floor crosshair (底座中心与交叉点重合，横杆垂直投影于黑色虚线上) */}
        <g stroke="#1c2825" strokeWidth="1.2" strokeOpacity="0.65" strokeDasharray="5 4" fill="none">
          <line x1="88" y1="204" x2="272" y2="156" />
          <line x1="138" y1="166" x2="224" y2="196" />
        </g>

        {/* Ground contact shadow beneath tripod */}
        <ellipse cx="180" cy="182" rx="50" ry="11" fill="#1c2825" fillOpacity="0.08" />

        {/* Floor telescoping tripod (3 splayed dark legs + spreader + center column) */}
        <g strokeLinecap="round" strokeLinejoin="round">
          {/* Rear leg */}
          <line x1="180" y1="126" x2="178" y2="172" stroke="#334155" strokeWidth="3.2" />
          {/* Left & Right splayed legs */}
          <line x1="180" y1="126" x2="132" y2="188" stroke="#1e252a" strokeWidth="4" />
          <line x1="180" y1="126" x2="228" y2="188" stroke="#1e252a" strokeWidth="4" />
          {/* Spreader struts */}
          <line x1="180" y1="154" x2="154" y2="158" stroke="#475569" strokeWidth="2" />
          <line x1="180" y1="154" x2="206" y2="158" stroke="#475569" strokeWidth="2" />
          {/* Vertical center column */}
          <line x1="180" y1="154" x2="180" y2="70" stroke="#1e252a" strokeWidth="4.4" />
          {/* Spider hub & locking knob */}
          <rect x="172" y="118" width="16" height="12" rx="2" fill="#0f172a" />
          <circle cx="192" cy="124" r="3" fill="#334155" />
          {/* Top 1/4" tripod platform */}
          <ellipse cx="180" cy="70" rx="10" ry="3.6" fill="#0f172a" />
          {/* Brass 1/4" interface accent */}
          <rect x="176" y="64" width="8" height="6" rx="1" fill="#d4a441" stroke="#854d0e" strokeWidth="0.7" />
        </g>

        {/* 80cm White 20x20mm Square Tube + Pre-installed White 1/4" Adapter Block */}
        <g strokeLinejoin="round">
          {/* Pre-installed white rectangular adapter block */}
          <polygon
            points="166,64 196,56 202,60 172,68"
            fill="#eef2ee"
            stroke="#64748b"
            strokeWidth="1"
          />
          {/* White 80cm square tube */}
          <polygon
            points="68,94 290,36 296,40 74,98"
            fill="#ffffff"
            stroke="#64748b"
            strokeWidth="1.1"
          />
          <polygon
            points="74,98 296,40 296,47 74,105"
            fill="#e5ebe7"
            stroke="#64748b"
            strokeWidth="1.1"
          />
        </g>

        {/* Left Combined Target Slider Module M1 (White dovetail sleeve + Vertical 10x10cm "R" board) */}
        <g strokeLinejoin="round">
          {/* White 4-sided dovetail sleeve */}
          <polygon
            points="120,76 138,71 144,75 126,80"
            fill="#f1f5f2"
            stroke="#64748b"
            strokeWidth="1"
          />
          {/* Vertical 10x10cm target plate (R) */}
          <polygon
            points="116,74 150,65 150,103 116,112"
            fill="#ffffff"
            stroke="#7c5330"
            strokeWidth="1.35"
          />
          <text
            x="133"
            y="95"
            textAnchor="middle"
            fill="#141918"
            fontSize="21"
            fontWeight="800"
            fontFamily="SimHei, Heiti SC, PingFang SC, sans-serif"
            transform="skewY(-14) translate(0, 34)"
          >
            R
          </text>
        </g>

        {/* Right Combined Target Slider Module M2 (White dovetail sleeve + Horizontal 10x10cm "2" board) */}
        <g strokeLinejoin="round">
          {/* White 4-sided dovetail sleeve */}
          <polygon
            points="214,52 232,47 238,51 220,56"
            fill="#f1f5f2"
            stroke="#64748b"
            strokeWidth="1"
          />
          {/* Horizontal flat 10x10cm target plate (2) on top dovetail slot */}
          <polygon
            points="196,44 232,34 260,48 224,58"
            fill="#ffffff"
            stroke="#7c5330"
            strokeWidth="1.35"
          />
          <text
            x="228"
            y="50"
            textAnchor="middle"
            fill="#141918"
            fontSize="15"
            fontWeight="800"
            fontFamily="SimHei, Heiti SC, PingFang SC, sans-serif"
          >
            2
          </text>
        </g>

        {/* Spare interchangeable plywood boards on floor right (C / 1 / 3) */}
        <g stroke="#7c5330" strokeWidth="1" strokeLinejoin="round">
          <rect x="272" y="156" width="22" height="22" rx="1.5" fill="#fafbf9" />
          <text x="283" y="172" textAnchor="middle" fill="#141918" fontSize="11" fontWeight="800" fontFamily="SimHei, Heiti SC, sans-serif">
            C
          </text>
          <rect x="298" y="160" width="22" height="22" rx="1.5" fill="#e5d4b3" />
          <rect x="305" y="167" width="8" height="8" rx="1" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.8" />
        </g>

        {/* Technical blueprint annotations */}
        <g
          fontFamily="Noto Sans SC, PingFang SC, sans-serif"
          fontSize="10"
          fill="#006d5b"
          fontWeight="600"
        >
          <text x="16" y="26">
            80cm 20×20mm方管 · 离地 600–900 mm
          </text>
          <text x="16" y="206" fill="#586661" fontWeight="500">
            R/C 与 1-2-3 黑体标靶
          </text>
          <text x="248" y="206" fill="#586661" fontWeight="500">
            4 步架设与姿态演示
          </text>
        </g>
      </svg>
    );
  }

  // 1-meter belt-driven 2040 linear stage + Arduino UNO / CNC Shield V3 wiring preview
  return (
    <svg
      viewBox="0 0 360 220"
      className="h-full w-full select-none"
      aria-hidden="true"
    >
      {/* 1m stroke dimension guide */}
      <g stroke="#006d5b" strokeWidth="0.9" strokeOpacity="0.55" fill="none">
        <line x1="40" y1="122" x2="286" y2="48" strokeDasharray="3 3" />
        <circle cx="40" cy="122" r="2" fill="#006d5b" />
        <circle cx="286" cy="48" r="2" fill="#006d5b" />
      </g>

      {/* Long black 2040 belt-driven aluminum rail (1m stroke) */}
      <g stroke="#0f172a" strokeWidth="1.1" strokeLinejoin="round">
        {/* Top face of 2040 extrusion */}
        <polygon points="34,132 292,54 306,60 48,138" fill="#29323a" />
        {/* Front face of 2040 extrusion */}
        <polygon points="34,132 48,138 48,147 34,141" fill="#141a1f" />
        <polygon points="48,138 306,60 306,69 48,147" fill="#1b2329" />
        {/* GT2 Timing belt highlight along rail */}
        <line x1="42" y1="133" x2="294" y2="57" stroke="#64748b" strokeWidth="1.4" strokeDasharray="2 2" />
      </g>

      {/* Left-end 2040B Belt Tensioner + thumb knob */}
      <g stroke="#0f172a" strokeWidth="1">
        <polygon points="24,130 42,124 52,130 34,136" fill="#1e293b" />
        <polygon points="24,130 34,136 34,148 24,142" fill="#0f172a" />
        <circle cx="21" cy="138" r="4.5" fill="#334155" />
      </g>

      {/* Center Gantry Carriage + 30x30cm Wooden Drone Landing Platform Board */}
      <g stroke="#5c4936" strokeWidth="1" strokeLinejoin="round">
        {/* Top wooden platform deck */}
        <polygon points="108,82 178,60 228,80 158,102" fill="#c8b295" />
        {/* Front-left & front-right board edges */}
        <polygon points="108,82 158,102 158,107 108,87" fill="#a89072" />
        <polygon points="158,102 228,80 228,85 158,107" fill="#9a8264" />
        {/* Concentric dark landing target squares */}
        <polygon points="128,82 175,67 208,80 161,95" fill="none" stroke="#33363a" strokeWidth="1.2" />
        <polygon points="145,82 171,74 189,81 163,89" fill="none" stroke="#33363a" strokeWidth="1.1" />
      </g>

      {/* Right-end 42 Stepper Motor + silver GT2 pulley */}
      <g stroke="#0f172a" strokeWidth="1.1" strokeLinejoin="round">
        <polygon points="282,42 308,34 326,41 300,49" fill="#2d3740" />
        <polygon points="282,42 300,49 300,72 282,65" fill="#161d23" />
        <polygon points="300,49 326,41 326,64 300,72" fill="#1e272e" />
        {/* Silver pulley */}
        <circle cx="294" cy="63" r="5" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
      </g>

      {/* Right-end Micro-switch Limit Switch */}
      <g>
        <rect x="256" y="75" width="14" height="10" rx="1.5" fill="#1e293b" stroke="#0f172a" strokeWidth="0.9" />
        <rect x="264" y="77" width="4" height="5" fill="#ffffff" />
      </g>

      {/* White 3D-Printed Controller Box + Red CNC Shield V3 */}
      <g strokeLinejoin="round">
        {/* White case */}
        <polygon points="132,148 228,120 278,140 182,168" fill="#f1f4ef" stroke="#9aa8a0" strokeWidth="1.2" />
        <polygon points="132,148 182,168 182,184 132,164" fill="#dce2da" stroke="#9aa8a0" strokeWidth="1.2" />
        <polygon points="182,168 278,140 278,156 182,184" fill="#cfd7cf" stroke="#9aa8a0" strokeWidth="1.2" />
        {/* Red CNC Shield V3 PCB */}
        <polygon points="142,147 224,123 266,140 184,164" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1" />
        {/* Silver A4988 heatsink */}
        <polygon points="170,141 190,135 202,140 182,146" fill="#cbd5e1" stroke="#475569" strokeWidth="0.9" />
        {/* Blue 12V terminal */}
        <polygon points="154,151 166,147 174,151 162,155" fill="#0284c7" stroke="#0369a1" strokeWidth="0.9" />
        {/* White + Black END STOPS header */}
        <line x1="226" y1="130" x2="250" y2="140" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="230" y1="128" x2="254" y2="138" stroke="#1e293b" strokeWidth="2.8" strokeLinecap="round" />
      </g>

      {/* Colored 4Pin Stepper Motor Harness (Red/Blue/Green/Black) */}
      <g fill="none" strokeLinecap="round" strokeWidth="1.8">
        <path d="M 320 56 C 344 76, 330 116, 204 136" stroke="#dc2626" />
        <path d="M 322 59 C 347 80, 333 120, 207 138" stroke="#2563eb" />
        <path d="M 324 62 C 350 84, 336 124, 210 140" stroke="#16a34a" />
        <path d="M 326 65 C 353 88, 339 128, 213 142" stroke="#1e293b" />
      </g>

      {/* Red/Black 2Pin X- Limit Switch Harness */}
      <g fill="none" strokeLinecap="round" strokeWidth="1.6">
        <path d="M 266 85 C 282 104, 274 126, 246 140" stroke="#dc2626" />
        <path d="M 269 85 C 286 105, 279 128, 250 140" stroke="#0f172a" />
      </g>

      {/* Technical blueprint annotations */}
      <g
        fontFamily="Noto Sans SC, PingFang SC, sans-serif"
        fontSize="10"
        fill="#006d5b"
        fontWeight="600"
      >
        <text x="16" y="26">
          有效行程 1 米 · 同步带传动
        </text>
        <text x="16" y="202" fill="#586661" fontWeight="500">
          接线、贴板与通电运行
        </text>
        <text x="246" y="202" fill="#586661" fontWeight="500">
          5 步组装与接线
        </text>
      </g>
    </svg>
  );
}

/**
 * Small crisp 2D thumbnail for part catalog rows in the workbench sidebar
 */
export function PartGroupThumbnail({
  kitId,
  groupIndex,
}: {
  kitId: string;
  groupIndex: number;
}) {
  if (kitId === 'precision-grid') {
    const samplePartMap = [0, 1, 3, 5, 7];
    const part = PRECISION_PARTS[samplePartMap[groupIndex] ?? 0];
    if (!part) return null;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    part.loops.forEach((loop) =>
      loop.forEach(([x, y]) => {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      })
    );

    const w = maxX - minX;
    const h = maxY - minY;
    const pad = Math.max(w, h) * 0.1;
    const isBase = part.id === 'BASE';
    const d = part.loops.map((loop) => polygonToSvgPath(loop)).join(' ');

    return (
      <svg
        viewBox={`${minX - pad} ${minY - pad} ${w + pad * 2} ${h + pad * 2}`}
        className="h-full w-full"
        aria-hidden="true"
      >
        <path
          d={d}
          fill="#edc28b"
          fillRule="evenodd"
          stroke="#7e4a20"
          strokeWidth={isBase ? 5 : 3.5}
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (kitId === 'target-search') {
    return (
      <svg viewBox="0 0 64 42" className="h-full w-full" aria-hidden="true">
        {groupIndex === 0 && (
          <g strokeLinecap="round" strokeLinejoin="round">
            <line x1="32" y1="6" x2="32" y2="27" stroke="#1e252a" strokeWidth="2.8" />
            <line x1="32" y1="22" x2="18" y2="38" stroke="#1e252a" strokeWidth="2.4" />
            <line x1="32" y1="22" x2="46" y2="38" stroke="#1e252a" strokeWidth="2.4" />
            <line x1="32" y1="22" x2="32" y2="36" stroke="#475569" strokeWidth="1.8" />
            <rect x="28" y="20" width="8" height="4" rx="1" fill="#0f172a" />
            <rect x="30" y="3" width="4" height="3.5" rx="0.8" fill="#cbd5e1" stroke="#475569" strokeWidth="0.6" />
          </g>
        )}
        {groupIndex === 1 && (
          <g>
            <rect x="5" y="14" width="54" height="7" rx="1.2" fill="#ffffff" stroke="#64748b" strokeWidth="1.3" />
            <rect x="22" y="21" width="20" height="7" rx="1.2" fill="#f1f5f2" stroke="#64748b" strokeWidth="1.2" />
            <circle cx="32" cy="24.5" r="2.2" fill="#d4a441" stroke="#854d0e" strokeWidth="0.7" />
            <circle cx="26" cy="24.5" r="1.2" fill="#1e252a" />
            <circle cx="38" cy="24.5" r="1.2" fill="#1e252a" />
          </g>
        )}
        {groupIndex === 2 && (
          <g>
            <rect x="8" y="8" width="20" height="24" rx="1.5" fill="#ffffff" stroke="#7c5330" strokeWidth="1.3" />
            <text x="18" y="24" textAnchor="middle" fill="#141918" fontSize="12" fontWeight="800">
              R
            </text>
            <rect x="34" y="10" width="22" height="22" rx="1.5" fill="#e5d4b3" stroke="#7c5330" strokeWidth="1.3" />
            <rect x="41" y="16" width="8" height="10" rx="1" fill="#ffffff" stroke="#64748b" strokeWidth="1" />
          </g>
        )}
      </svg>
    );
  }

  // 4 Kit-item thumbnails for 移动平台道具 (1m belt stage, CNC Shield box, 12V power, USB cable)
  return (
    <svg viewBox="0 0 64 42" className="h-full w-full" aria-hidden="true">
      {groupIndex === 0 && (
        <g>
          <rect x="6" y="20" width="42" height="7" rx="1.5" fill="#1e252a" />
          <rect x="20" y="13" width="14" height="16" rx="2" fill="#0f172a" stroke="#006d5b" strokeWidth="1.5" />
          <rect x="46" y="12" width="11" height="16" rx="1.5" fill="#1e252a" />
          <circle cx="9" cy="23.5" r="2.5" fill="#cbd5e1" />
          <path d="M51 28 V35 H60" fill="none" stroke="#dc2626" strokeWidth="1.6" />
          <path d="M48 28 V37 H60" fill="none" stroke="#2563eb" strokeWidth="1.6" />
        </g>
      )}
      {groupIndex === 1 && (
        <g>
          <rect x="9" y="6" width="46" height="30" rx="4" fill="#f1f4ef" stroke="#9aa8a0" strokeWidth="1.5" />
          <rect x="13" y="10" width="38" height="22" rx="2" fill="#b91c1c" />
          <rect x="17" y="13" width="11" height="10" rx="1" fill="#cbd5e1" />
          <rect x="42" y="12" width="3.5" height="18" fill="#ffffff" />
          <rect x="46" y="12" width="3.5" height="18" fill="#1e293b" />
          <rect x="16" y="25" width="7" height="5" fill="#0284c7" />
        </g>
      )}
      {groupIndex === 2 && (
        <g>
          <rect x="10" y="11" width="26" height="20" rx="3" fill="#1e252a" />
          <line x1="36" y1="21" x2="46" y2="21" stroke="#334155" strokeWidth="3" />
          <rect x="46" y="18" width="9" height="6" rx="1" fill="#94a3b8" />
          <text x="23" y="24" textAnchor="middle" fill="#e7f4ee" fontSize="7.2" fontFamily="JetBrains Mono, monospace" fontWeight="700">
            8.4V
          </text>
        </g>
      )}
      {groupIndex === 3 && (
        <g>
          <rect x="15" y="5" width="34" height="32" rx="2" fill="#c8b295" stroke="#8c7457" strokeWidth="1.5" />
          <rect x="21" y="10.5" width="22" height="21" fill="none" stroke="#33363a" strokeWidth="1.3" />
          <rect x="26.5" y="15.5" width="11" height="11" fill="none" stroke="#33363a" strokeWidth="1.2" />
        </g>
      )}
    </svg>
  );
}
