// 全部图标为内联 SVG，无外部字体或 CDN 依赖。
const P = {
  cat: '<path d="M4.3 10.2 3.1 3.6c-.2-1 1-1.6 1.8-1l4.6 3a11 11 0 0 1 5 0l4.6-3c.8-.6 2 0 1.8 1l-1.2 6.6c1.4 1.8 2.1 3.9 1.8 6.1-.5 3.3-4.7 5.7-9.5 5.7s-9-2.4-9.5-5.7c-.3-2.2.4-4.3 1.8-6.1Z"/><circle cx="8.6" cy="12.6" r="1.05" fill="currentColor" stroke="none"/><circle cx="15.4" cy="12.6" r="1.05" fill="currentColor" stroke="none"/><path d="M10.6 15.2c.8.7 2 .7 2.8 0M5.6 14.1l2.4.3M18.4 14.1l-2.4.3"/>',
  paw: '<circle cx="5.2" cy="10.2" r="1.9"/><circle cx="9.2" cy="5.7" r="2"/><circle cx="14.8" cy="5.7" r="2"/><circle cx="18.8" cy="10.2" r="1.9"/><path d="M12 11.2c-2.1 0-3.2 1.1-4.4 2.5-1.4 1.6-2.4 3.2-1.7 4.8.6 1.4 2.4 1.3 3.7 1 .9-.2 1.6-.5 2.4-.5s1.5.3 2.4.5c1.3.3 3.1.4 3.7-1 .7-1.6-.3-3.2-1.7-4.8-1.2-1.4-2.3-2.5-4.4-2.5Z"/>',
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-8.6 8.3 9.5 9.5 0 0 1-2.9-.5L4.5 21l1.4-4.1A8 8 0 0 1 4 11.5 8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5Z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/>',
  workflow: '<rect x="3" y="3" width="6.5" height="6.5" rx="1.8"/><rect x="14.5" y="3" width="6.5" height="6.5" rx="1.8"/><rect x="14.5" y="14.5" width="6.5" height="6.5" rx="1.8"/><rect x="3" y="14.5" width="6.5" height="6.5" rx="1.8"/><path d="M9.5 6.2h5M17.8 9.5v5M14.5 17.8h-5M6.2 14.5v-5"/>',
  book: '<path d="M4 19.2A2.2 2.2 0 0 1 6.2 17H20"/><path d="M6.2 2H20v20H6.2A2.2 2.2 0 0 1 4 19.8V4.2A2.2 2.2 0 0 1 6.2 2Z"/><path d="M8.5 6.5h7M8.5 10.5h5"/>',
  sparkles: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/><path d="M5 3l.7 1.8L7.5 5.5l-1.8.7L5 8l-.7-1.8L2.5 5.5l1.8-.7L5 3Z"/>',
  sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  shield: '<path d="M12 22s8-3.6 8-10.2V5.2L12 2 4 5.2v6.6C4 18.4 12 22 12 22Z"/><path d="m9 12 2.2 2.2L15.2 10"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowUpRight: '<path d="M7 17 17 7M8 7h9v9"/>',
  send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4L22 2Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  alert: '<path d="M10.3 3.7 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.7a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.2 2.4 2.4 4.8-5.2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m5.7 5.7 12.6 12.6"/>',
  hospital: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 21v-4h6v4M12 7v6M9 10h6"/><path d="M2 21h20"/>',
  pulse: '<path d="M3 12h4l2.2-6.5 4.2 13L16 9l1.4 3H21"/>',
  bowl: '<path d="M3 12h18a9 9 0 0 1-18 0Z"/><path d="M7 8.5c0-1.5 1.5-1.8 1.5-3M12 8.5c0-1.5 1.5-1.8 1.5-3M17 8.5c0-1.5 1-1.8 1-2.5"/>',
  stethoscope: '<path d="M5 3v6a5 5 0 0 0 10 0V3"/><path d="M3.5 3H6M14 3h2.5"/><path d="M10 14v2.5a4 4 0 0 0 8 0V13"/><circle cx="18" cy="11" r="2"/>',
  brain: '<path d="M9.5 3A3.5 3.5 0 0 0 6 6.4 3.3 3.3 0 0 0 3.2 10a3.4 3.4 0 0 0 2 3.6A3.4 3.4 0 0 0 9 20.5c1.5 0 3-1 3-2.5V5.5A2.5 2.5 0 0 0 9.5 3Z"/><path d="M14.5 3A3.5 3.5 0 0 1 18 6.4 3.3 3.3 0 0 1 20.8 10a3.4 3.4 0 0 1-2 3.6 3.4 3.4 0 0 1-3.8 6.9c-1.5 0-3-1-3-2.5V5.5A2.5 2.5 0 0 1 14.5 3Z"/>',
  route: '<circle cx="6" cy="19" r="2.2"/><circle cx="18" cy="5" r="2.2"/><path d="M8.2 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.8"/>',
  layers: '<path d="m12 2 9.5 5-9.5 5L2.5 7 12 2Z"/><path d="m2.5 12 9.5 5 9.5-5"/><path d="m2.5 17 9.5 5 9.5-5"/>',
  hand: '<path d="M7 11V5.5a1.8 1.8 0 0 1 3.6 0V10"/><path d="M10.6 10V4.3a1.8 1.8 0 0 1 3.6 0V10"/><path d="M14.2 10V5.8a1.8 1.8 0 0 1 3.6 0v7.4c0 4.2-2.5 7.8-6.7 7.8-2.5 0-3.8-1.2-5-3L3.6 13a1.9 1.9 0 0 1 3.1-2.2L7 11"/>',
  copy: '<rect x="8" y="8" width="12.5" height="12.5" rx="2.2"/><path d="M16 8V5.5A2.5 2.5 0 0 0 13.5 3h-8A2.5 2.5 0 0 0 3 5.5v8A2.5 2.5 0 0 0 5.5 16H8"/>',
  refresh: '<path d="M20 7v5h-5"/><path d="M4 17v-5h5"/><path d="M6.1 8.3A7.5 7.5 0 0 1 19.8 12M4.2 12a7.5 7.5 0 0 0 13.7 3.7"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4L16.5 3.5Z"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/>',
  shieldHeart: '<path d="M12 22s8-3.6 8-10.2V5.2L12 2 4 5.2v6.6C4 18.4 12 22 12 22Z"/><path d="M12 16s3.2-1.8 3.2-4.3a1.8 1.8 0 0 0-3.2-1.1 1.8 1.8 0 0 0-3.2 1.1C8.8 14.2 12 16 12 16Z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
  terminal: '<path d="m4 17 6-6-6-6M12 19h8"/>',
  bot: '<rect x="4" y="7" width="16" height="13" rx="3"/><path d="M12 3v4M8 12h.01M16 12h.01M8.5 16h7"/><circle cx="12" cy="2.5" r="1"/>',
  leaf: '<path d="M20 4c-9 0-15 4.5-15 11 0 2.4 1 4.2 2.7 5.5C10 18 14.5 13 17 8.5 14 13 10.5 16.5 6 19"/><path d="M4 21c0-3 .5-5.5 1.5-7.5"/>',
  quote: '<path d="M9 11H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v5c0 2.5-1.4 4.3-4 5M20 11h-4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v5c0 2.5-1.4 4.3-4 5"/>',
  feather: '<path d="M20.2 3.8a5.5 5.5 0 0 0-7.8 0L5 11.2V19h7.8l7.4-7.4a5.5 5.5 0 0 0 0-7.8Z"/><path d="M16 8 2.5 21.5M17.5 15H9"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  syringe: '<path d="m18 2 4 4M17 7l3-3M19 9l-8.5 8.5-2 4.5-4.5 2 2-4.5L14.5 10Z"/><path d="m9 7 8 8M6 13l-3 3"/>',
  activity: '<path d="M22 12h-4l-3 8L9 4l-3 8H2"/>',
  circleDot: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none"/>',
  external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'
};

export function icon(name, size = 18, cls = "", strokeWidth = 1.8) {
  const inner = P[name] || P.circleDot;
  return `<svg class="icon ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}

export function logoMark(size = 44) {
  return `<span class="logo-mark" style="width:${size}px;height:${size}px">${icon("cat", Math.round(size * 0.62), "logo-cat", 1.9)}</span>`;
}

export function heroIllustration() {
  return `
  <svg class="hero-svg" viewBox="0 0 330 250" role="img" aria-label="猫医生与小鱼、毛线球的温暖插画">
    <defs>
      <linearGradient id="blobG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fce0de"/><stop offset="1" stop-color="#f5c7d0"/></linearGradient>
      <linearGradient id="catG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f9cb86"/><stop offset=".55" stop-color="#f2ad6c"/><stop offset="1" stop-color="#e7955e"/></linearGradient>
      <linearGradient id="berryG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bd5a87"/><stop offset="1" stop-color="#913b62"/></linearGradient>
    </defs>
    <path d="M50 145C38 86 92 31 170 28c76-2 124 47 113 108-10 59-45 94-115 97-67 2-108-31-118-88Z" fill="url(#blobG)"/>
    <circle cx="264" cy="56" r="25" fill="#ffe6b8" opacity=".95"/>
    <circle cx="71" cy="65" r="4" fill="#e7a15f" opacity=".75"/><circle cx="82" cy="79" r="2.5" fill="#e7a15f" opacity=".55"/>
    <!-- 毛线球 -->
    <g opacity=".95">
      <circle cx="73" cy="182" r="22" fill="#c7668d"/>
      <path d="M57 168c13 6 23 22 28 33M54 182c11-4 26-2 37 5M62 164c4 14 3 30-3 40M75 161c-9 10-14 26-11 42M91 172c-11 5-25 12-32 25" stroke="#f7c9d8" stroke-width="2.1" fill="none" stroke-linecap="round" opacity=".9"/>
      <path d="M92 189c17 5 29 13 32 25 2 9-6 13-13 10-7-4-7-13-2-18" stroke="#c7668d" stroke-width="3" fill="none" stroke-linecap="round"/>
    </g>
    <!-- 小鱼饼干 -->
    <g transform="translate(76 88) rotate(-16)">
      <path d="M0 9C7 -1 20 -2 29 9 20 20 7 19 0 9Z" fill="#f5c178" stroke="#d79955" stroke-width="1.8"/>
      <path d="M28 9c6-4 12-7 17-6-2 5-2 8 0 13-5 1-11-2-17-5Z" fill="#f5c178" stroke="#d79955" stroke-width="1.6" stroke-linejoin="round"/>
      <circle cx="9" cy="8" r="1.8" fill="#8b5538"/>
    </g>
    <!-- 小猫身体与尾巴 -->
    <path d="M101 219c-24 0-37-15-38-35-1-12 8-18 16-13 8 5 5 17 9 25 5 10 14 15 27 12" fill="none" stroke="#e9a05f" stroke-width="14" stroke-linecap="round"/>
    <path d="M98 223c-6-40 11-69 42-82h58c32 13 49 42 43 82Z" fill="url(#catG)"/>
    <path d="M143 170c8-10 23-13 35-5 14-8 30 0 32 13-1 25-17 43-34 43-19 0-35-20-33-51Z" fill="#fff4e2" opacity=".95"/>
    <!-- 白大褂翻领 -->
    <path d="M134 154c5 17 17 28 31 31l-12 35-26-47Z" fill="#fffaf1" opacity=".96"/><path d="M204 153c-6 17-19 28-34 32l13 34 28-46Z" fill="#fffaf1" opacity=".96"/>
    <circle cx="165" cy="198" r="2.6" fill="#d88d58"/><circle cx="165" cy="213" r="2.6" fill="#d88d58"/>
    <!-- 听诊器 -->
    <path d="M135 167c-12 22-7 43 13 51 15 6 35-3 42-24" fill="none" stroke="url(#berryG)" stroke-width="5" stroke-linecap="round"/>
    <circle cx="190" cy="190" r="8.5" fill="#ffe4b5" stroke="#943b63" stroke-width="3"/>
    <circle cx="190" cy="190" r="2.5" fill="#943b63"/>
    <!-- 猫猫头部 -->
    <g transform="translate(-17 -19) scale(1.13)">
      <path d="M109 103 102 58c-1-8 5-12 12-8l31 22c11-4 24-4 35 0l30-22c7-4 13 0 12 8l-7 45c7 12 8 28 3 41-8 21-28 36-56 36-29 0-49-15-57-36-5-13-4-29 4-41Z" fill="url(#catG)"/>
      <path d="m109 70 2 23 16-13Z" fill="#f8a8a3"/><path d="m207 70-2 23-16-13Z" fill="#f8a8a3"/>
      <!-- 橘猫额纹 -->
      <path d="M150 68c0 8 4 13 8 15M160 65v15M170 68c0 7-4 12-8 14" stroke="#d9854e" stroke-width="3.2" fill="none" stroke-linecap="round" opacity=".85"/>
      <ellipse cx="129" cy="121" rx="7.3" ry="9" fill="#fffaf0"/><ellipse cx="190" cy="121" rx="7.3" ry="9" fill="#fffaf0"/>
      <ellipse cx="130" cy="122" rx="3.2" ry="6" fill="#462b24"/><ellipse cx="189" cy="122" rx="3.2" ry="6" fill="#462b24"/>
      <circle cx="131.3" cy="119.4" r="1.25" fill="#fff"/><circle cx="187.7" cy="119.4" r="1.25" fill="#fff"/>
      <!-- 奶油色口鼻区 -->
      <path d="M139 132c6-6 15-7 21-1 6-6 15-5 21 1 1 16-5 28-21 29-16-1-22-13-21-29Z" fill="#fff0d9" opacity=".95"/>
      <path d="M154 134c2-3 8-3 10 0-1 5-4 7-5 7s-4-2-5-7Z" fill="#e78083"/>
      <path d="M159 142c0 5-5 7-9 5M159 142c0 5 5 7 9 5" stroke="#814932" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M119 137 95 132M120 143 95 146M199 137l24-5M198 143l25 3" stroke="#fff8ea" stroke-width="2.4" stroke-linecap="round" opacity=".95"/>
      <!-- 腮红 -->
      <ellipse cx="111" cy="137" rx="7" ry="4" fill="#f3918d" opacity=".38"/><ellipse cx="209" cy="137" rx="7" ry="4" fill="#f3918d" opacity=".38"/>
    </g>
    <!-- 小爱心与猫爪 -->
    <path d="M253 114c-6-8-19-3-15 7 2 6 15 13 15 13s13-7 15-13c4-10-9-15-15-7Z" fill="#d97196"/>
    <path d="M225 72c3-4 9-2 8 3-1 4-8 8-8 8s-7-4-8-8c-1-5 5-7 8-3Z" fill="#f2a4b6" opacity=".9" transform="rotate(14 229 77)"/>
    <g fill="#e6a95f" opacity=".7"><ellipse cx="278" cy="147" rx="5" ry="6"/><circle cx="268" cy="139" r="3.2"/><circle cx="276" cy="135" r="3.2"/><circle cx="284" cy="137" r="3.1"/><circle cx="290" cy="144" r="2.8"/></g>
    <path d="M105 222c25-6 50-6 75-2M72 219c14 2 23 1 35-3" stroke="#d88fa8" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".5"/>
  </svg>`;
}
