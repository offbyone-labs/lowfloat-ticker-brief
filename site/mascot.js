// "Scoop": Lowfloat Labs' newshound reporter. Original character, drawn as inline SVG.
// Poses are CSS classes on the wrapper: is-idle, is-loading, is-error, is-tired.
(function () {
  const NAVY = "#0E1530", PAPER = "#F4F1EA", YELLOW = "#F5E663";

  function scoopSVG(opts) {
    const title = (opts && opts.title) || "Scoop, the Lowfloat Wire newshound";
    return `
<svg class="scoop" viewBox="0 0 260 260" role="img" aria-label="${title}" xmlns="http://www.w3.org/2000/svg">
  <title>${title}</title>
  <!-- spotlight disc -->
  <circle cx="130" cy="138" r="118" fill="${YELLOW}"/>
  <circle cx="130" cy="138" r="118" fill="none" stroke="${NAVY}" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round" opacity=".55"/>

  <!-- trench coat -->
  <g class="scoop-coat">
    <path d="M46 262 C52 222 74 204 104 198 L156 198 C186 204 208 222 214 262 Z" fill="${NAVY}" stroke="${PAPER}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M104 198 L122 236 L130 214 L138 236 L156 198" fill="none" stroke="${PAPER}" stroke-width="4" stroke-linejoin="round"/>
    <circle cx="130" cy="246" r="3.5" fill="${PAPER}"/>
  </g>

  <!-- floppy ear (left) -->
  <path class="scoop-ear-l" d="M84 92 C60 96 48 128 56 160 C60 174 74 172 80 160 C88 142 96 120 98 104 Z" fill="${NAVY}" stroke="${NAVY}" stroke-width="4" stroke-linejoin="round"/>

  <!-- perky ear (right), with a notch -->
  <g class="scoop-ear-r">
    <path d="M168 100 L212 44 L218 60 L212 64 L222 78 L192 120 Z" fill="${NAVY}" stroke="${NAVY}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M178 102 L208 60 L204 94 Z" fill="${PAPER}" opacity=".9"/>
  </g>

  <!-- pencil behind the ear -->
  <g class="scoop-pencil">
    <path d="M186 112 L236 88 L240 96 L190 120 Z" fill="${YELLOW}" stroke="${NAVY}" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M236 88 L250 86 L240 96 Z" fill="${PAPER}" stroke="${NAVY}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M246 87 L250 86 L248 90 Z" fill="${NAVY}"/>
  </g>

  <!-- scruffy head -->
  <path class="scoop-head" d="M88 92 C96 74 116 68 132 68 C152 68 170 76 178 94
    L184 92 L182 104 L190 106 L184 116 C190 132 188 150 180 164
    L188 170 L176 174 C166 188 150 196 130 196 C110 196 94 188 84 174
    L72 172 L80 164 C72 150 70 132 76 116 L68 108 L78 104 L76 92 Z"
    fill="${PAPER}" stroke="${NAVY}" stroke-width="5" stroke-linejoin="round"/>

  <!-- eye patch -->
  <path d="M140 108 C150 100 170 102 174 114 C178 128 168 140 154 140 C140 140 132 122 140 108 Z" fill="${NAVY}"/>

  <!-- brows -->
  <path class="scoop-brow-l" d="M92 108 L118 102" stroke="${NAVY}" stroke-width="6" stroke-linecap="round"/>
  <path class="scoop-brow-r" d="M142 100 L170 104" stroke="${NAVY}" stroke-width="6" stroke-linecap="round"/>

  <!-- eyes -->
  <g class="scoop-eyes">
    <circle cx="106" cy="122" r="10" fill="#fff" stroke="${NAVY}" stroke-width="3.5"/>
    <circle class="scoop-pupil" cx="108" cy="123" r="5" fill="${NAVY}"/>
    <circle cx="110" cy="120" r="1.7" fill="#fff"/>
    <circle cx="156" cy="121" r="9" fill="${PAPER}"/>
    <circle class="scoop-pupil" cx="158" cy="122" r="4.6" fill="${NAVY}"/>
    <circle cx="160" cy="119.5" r="1.6" fill="#fff"/>
  </g>

  <!-- snout + nose -->
  <ellipse cx="130" cy="158" rx="32" ry="21" fill="${PAPER}" stroke="${NAVY}" stroke-width="4.5"/>
  <path class="scoop-nose" d="M118 144 C118 138 142 138 142 144 C142 152 134 157 130 157 C126 157 118 152 118 144 Z" fill="${NAVY}"/>
  <ellipse cx="124" cy="143.5" rx="4" ry="2" fill="${PAPER}" opacity=".85"/>

  <!-- crooked grin + snaggle tooth -->
  <path class="scoop-mouth" d="M108 164 C118 176 136 176 154 160" fill="none" stroke="${NAVY}" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M138 171 L140 179 L145 168" fill="#fff" stroke="${NAVY}" stroke-width="2.5" stroke-linejoin="round"/>
  <path class="scoop-tongue" d="M120 172 C120 186 136 188 138 174" fill="${YELLOW}" stroke="${NAVY}" stroke-width="3.5"/>

  <!-- whisker dots -->
  <g fill="${NAVY}"><circle cx="110" cy="156" r="1.8"/><circle cx="104" cy="161" r="1.8"/><circle cx="150" cy="156" r="1.8"/><circle cx="156" cy="161" r="1.8"/></g>

  <!-- fedora, tilted, with PRESS card -->
  <g class="scoop-hat" transform="rotate(-9 128 78)">
    <path d="M86 78 C86 50 96 34 128 34 C160 34 170 50 170 78 Z" fill="${NAVY}"/>
    <path d="M110 40 C122 48 134 48 146 40" fill="none" stroke="${PAPER}" stroke-width="2.5" opacity=".35"/>
    <rect x="86" y="62" width="84" height="12" fill="${YELLOW}"/>
    <ellipse cx="128" cy="79" rx="70" ry="10" fill="${NAVY}"/>
    <g transform="rotate(12 150 58)">
      <rect x="134" y="46" width="34" height="22" rx="2" fill="${PAPER}" stroke="${NAVY}" stroke-width="2.5"/>
      <text x="151" y="61" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="9.5" fill="${NAVY}" letter-spacing=".5">PRESS</text>
    </g>
  </g>

  <!-- notepad + paw -->
  <g class="scoop-pad" transform="rotate(8 196 222)">
    <rect x="168" y="190" width="56" height="66" rx="3" fill="${PAPER}" stroke="${NAVY}" stroke-width="4"/>
    <g fill="${NAVY}"><circle cx="180" cy="190" r="3"/><circle cx="192" cy="190" r="3"/><circle cx="204" cy="190" r="3"/><circle cx="216" cy="190" r="3"/></g>
    <g class="scoop-lines" stroke="${NAVY}" stroke-width="3" stroke-linecap="round" fill="none">
      <path class="l1" d="M176 206 C186 202 196 210 214 204"/>
      <path class="l2" d="M176 218 C190 214 200 222 216 216"/>
      <path class="l3" d="M176 230 C186 226 198 234 208 228"/>
    </g>
  </g>
  <ellipse class="scoop-paw" cx="166" cy="232" rx="13" ry="11" fill="${PAPER}" stroke="${NAVY}" stroke-width="4"/>

  <!-- sniff lines (loading) -->
  <g class="scoop-sniff" stroke="${NAVY}" stroke-width="3.5" stroke-linecap="round" fill="none">
    <path d="M90 140 C84 144 84 150 90 154"/><path d="M80 134 C70 142 70 152 80 160"/>
  </g>
  <!-- sweat drops (tired) -->
  <g class="scoop-sweat" fill="#fff" stroke="${NAVY}" stroke-width="2.5">
    <path d="M70 84 C66 92 66 98 70 98 C74 98 74 92 70 84 Z"/>
    <path d="M190 132 C186 140 186 146 190 146 C194 146 194 140 190 132 Z"/>
  </g>
</svg>`;
  }

  function logoMark() {
    return `
<svg class="logo-mark" viewBox="0 0 48 48" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
  <rect x="2" y="2" width="44" height="44" rx="10" fill="${YELLOW}"/>
  <path d="M14 22 C10 24 8 32 11 36 C13 38 16 36 16 32 Z" fill="${NAVY}"/>
  <path d="M15 22 C16 16 22 14 25 14 C30 14 34 17 35 22 L36 30 C35 36 30 39 25 39 C19 39 15 36 14 31 Z" fill="${PAPER}" stroke="${NAVY}" stroke-width="2.6"/>
  <ellipse cx="25" cy="31.5" rx="6.5" ry="4.5" fill="${PAPER}" stroke="${NAVY}" stroke-width="2.2"/>
  <path d="M22 29 C22 27.5 28 27.5 28 29 C28 31 26 32 25 32 C24 32 22 31 22 29 Z" fill="${NAVY}"/>
  <path d="M28 22 C30 20 34 21 34 24 C34 27 31 28 29 27 Z" fill="${NAVY}"/>
  <circle cx="20.5" cy="24" r="1.9" fill="${NAVY}"/>
  <g transform="rotate(-9 25 15)">
    <path d="M15 16 C15 9 18 6 25 6 C32 6 35 9 35 16 Z" fill="${NAVY}"/>
    <rect x="15" y="12.5" width="20" height="3" fill="${YELLOW}"/>
    <ellipse cx="25" cy="16.5" rx="15" ry="2.6" fill="${NAVY}"/>
  </g>
</svg>`;
  }

  window.Scoop = { svg: scoopSVG, logo: logoMark };
})();
