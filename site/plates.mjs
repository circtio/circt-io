// Original, static journal illustrations. Simulation and state belong to
// the interactive figures inside the articles.
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const ink = '#182337', ceramic = '#fbf9ed', cobalt = '#1748d9', pad = '#ffcf72';
const block = (x, y, w, h, r, fill, stroke = 'none', line = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${line}"/>`;
const dot = (x,y,r,fill, stroke = 'none') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}"/>`;
const label = (x,y,text,size = 10,fill = ink) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}">${text}</text>`;
const path = (d,stroke = ink, width = 1.5, fill = 'none') =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;

// The same half-adder state as the Ruby example and the profile banner.
function gates() {
  const xor = 'M178 31Q207 62 178 93Q231 95 257 62Q231 29 178 31Z';
  const and = 'M181 111H220A31 31 0 0 1 220 173H181Z';
  const pin = (x,y,n) => dot(x,y,15,n ? cobalt : ceramic,n ? cobalt : ink) + label(x,y+5,n,15,n ? ceramic : ink);
  return path('M75 49H192 M75 155H182 M122 49V120Q122 129 131 129H184',cobalt,3) +
    path('M149 122V137','#e4ebff',10) + path('M149 155V84Q149 75 158 75H192',cobalt,3) +
    path('M257 62H325',ink,3) + path('M250 142H325',cobalt,3) +
    dot(122,49,4,cobalt) + dot(149,155,4,cobalt) +
    `<g transform="translate(4 5)">${path(xor,cobalt,1,'#98aeed')}${path(and,cobalt,1,'#98aeed')}</g>` +
    path(xor,ink,3,ceramic) + path('M167 31Q196 62 167 93',ink,3) + path(and,cobalt,3,cobalt) +
    label(218,67,'XOR',14) + label(215,147,'AND',14,ceramic) +
    pin(75,49,1) + pin(75,155,1) + pin(325,62,0) + pin(325,142,1) +
    label(75,82,'a',12) + label(75,126,'b',12) + label(325,96,'sum',12) + label(325,116,'carry',12);
}

function qfp(x, y, size, name, sub) {
  // Square chip, four banks of contacts and a pin 1 index dot.
  return `<g transform="translate(${x} ${y}) scale(${size/100})">
    ${repeat(4, side => `<g transform="rotate(${90*side})">${repeat(14, i =>
      block(-40.8 + i*6, -59, 3.6, 12, .7, pad, '#6c5626', .6) +
      block(-40.8 + i*6, -56, 3.6, 2, 0, '#fff5c7'))}</g>`)}
    ${block(-50,-47,100,100,7,'#081226',ink,2)}
    ${block(-50,-50,100,100,7,'#2e3b52','#101d32',1.4)}
    ${block(-45,-45,90,90,5,ink,'#627189',.7)}
    ${dot(-36,-36,3,'#091329','#7a8798')}
    ${label(0,-1,name,22,ceramic)}${label(0,15,sub,8,'#b5c7df')}
    ${path('M-26 29h52','#57637b',1)}
  </g>`;
}

function cpu() {
  const bank = repeat(8,i => {
    const delta = (i-3.5)*6, end = delta*2.4;
    return path(`M-50 ${delta}H-78L-${78+Math.abs(end-delta)} ${end}H-146`, '#9ebcff', 1.3) +
      dot(-146,end,2.7,ink,pad);
  });
  return `<g transform="translate(200 100) rotate(-10)">
    ${bank}<g transform="rotate(180)">${bank}</g>
    ${repeat(5,i=>path(`M${(i-2)*12} -50V-130 M${(i-2)*12} 50V130`,'#91b5ff',1.1))}
    ${qfp(0,0,100,'CPU8','CIRCT · U1')}
    <g color="${ink}">
      ${block(-151,-80,72,20,3,'#e8edff')}${label(-115,-66,'ACC[7:0]',12)}
      ${block(86,60,58,20,3,'#e8edff')}${label(115,74,'D[7:0]',12)}
    </g>
  </g>`;
}

function mos6502() {
  const pins = repeat(20, i => {
    const x = 86 + 11.7*i;
    return block(x,45,5.6,110,1,'#a2b4c8',ink,.8) +
      block(x+1,46,2,107,0,ceramic);
  });
  return `<g transform="rotate(-8 200 100)">${pins}
    ${block(72,68,256,72,6,'#101829',ink)}
    ${block(72,62,256,72,6,'#344055',ink,1.6)}
    ${block(77,67,246,62,4,ink,'#71829a',.6)}
    ${path('M73 87a11 11 0 0 1 0 22','#56657b',2,'#090f20')}
    ${dot(91,118,4,'#0a1220','#55617c')}
    ${label(200,99,'MOS 6502',23,ceramic)}${label(200,116,'NMOS  /  8 BIT',9,'#acbfd6')}
    ${label(88,169,'01',9)}${label(312,169,'20',9)}${label(88,37,'40',9)}${label(312,37,'21',9)}
  </g>`;
}

function apple2() {
  const keys = repeat(4, row => repeat(13, key =>
    block(131+key*10.8, row*10,9.5,8,1.6,'#423e39',ink,.7) +
    path(`M${133+key*10.8} ${row*10+1.7}h5`,'#9a9789',.8)));
  return `<g stroke-linejoin="round">
    ${block(115,18,170,116,10,'#bfb69c',ink,1.5)}
    ${block(115,24,170,113,9,'#eee5cb',ink,1.5)}
    ${block(125,32,150,90,6,'#817c71',ink,1.4)}
    ${block(131,36,138,82,10,'#102e2d',ink,1.5)}
    ${block(134,39,132,76,10,'#153b36','#30574c')}
    ${label(198,62,'APPLE  II',11,'#bcffc0')}
    ${label(171,89,']CIRCT',14,'#bcffc0')}${block(199,79,7,11,.5,'#adffb4')}
    ${repeat(18,i=>path(`M135 ${42+4*i}h130`,'#183a36',.45))}
    ${dot(260,129,2,'#63b778',ink)}${path('M134 129h22','#918266',2)}
    ${block(110,136,180,14,2,'#b6aa86',ink,1.4)}
    ${path('M110 140H290L317 170V179H83V170Z',ink,1.5,'#b8ac8f')}
    ${path('M110 140H290L317 170H83Z',ink,1.5,'#f3ebd5')}
    <g transform="translate(0,142) scale(1,.55)">${keys}${block(160,40,80,7,2,'#51483b',ink)}</g>
    ${repeat(4,i=>path(`M${280+i*4} 145l6 10`,'#81785f',1.6))}
  </g>`;
}

function gameboy() {
  const outline = 'M6 0H93Q99 0 99 6V130Q99 156 75 156H6Q0 156 0 150V6Q0 0 6 0Z';
  const chassis = color => `<g transform="translate(4 3)">${path(outline,ink,1.2,'#8792aa')}</g>${path(outline,ink,1.2,color)}`;
  const ram = x => block(x,94,24,33,2,ink) + label(x+12,113,'RAM',7,ceramic);
  return `<g transform="translate(91 22) skewX(-9)">
    <g transform="translate(123 -11)">${chassis('#adb9c9')}
      ${block(7,10,86,60,4,'#46536a',ink)}
      ${block(19,17,62,38,1,'#18283e',ink)}
      ${repeat(18,i=>block(12+i*4.1,61,3,10,.6,pad,ink,.45))}
      ${block(9,90,80,49,3,'#94a2ba',ink)}
      ${repeat(8,i=>path(`M13 ${93+i*5}h70`,'#637188',1.6))}
    </g>
    <g transform="translate(62 0)">${path(outline,ink,1.3,cobalt)}
      ${repeat(18,i=>block(6+i*5,3,3.7,12,.6,pad,ink,.45) +
        path(`M${8+i*5} 15V25L${22+i*3.4} 40V85L${8+i*5} 98v36`,'#a7c0ff',.7))}
      ${qfp(53,56,43,'SM83','CIRCT')}${ram(31)}${ram(63)}
      ${dot(77,139,4,pad)}${dot(65,143,4,pad)}
    </g>
    <g transform="translate(0 10)">${chassis('#f6f5ec')}
      ${block(7,10,85,68,6,'#49566d',ink)}${block(17,15,65,58,1,'#a3b96d',ink)}
      ${repeat(10,i=>block(19+i*6.2,17,3.1,54,0,'#455c42'))}
      ${dot(12,42,1.6,'#ff6758')}
      ${label(22,88,'CIRCT',7,cobalt)}
      ${path('M17 95h10v10h10v10H27v10H17v-10H7v-10h10Z',ink,1,'#303b53')}
      ${dot(68,111,7,cobalt,ink)}${dot(83,103,7,cobalt,ink)}
      ${path('M34 136l9-4M49 136l9-4','#58667e',3.5)}
      ${repeat(5,i=>path(`M${66+i*5} ${136-i*2}l4 10`,'#58667e',2))}
    </g>
  </g>`;
}

function riscv() {
  const keys = repeat(15, i => block(60+8*i,48,5,5,1,ink,pad));
  return `<g>
    ${block(50,46,146,116,6,'#652c25',ink)}
    ${block(50,41,146,116,6,'#ba5031',ink,1.5)}
    ${keys}<g transform="translate(0 99)">${keys}</g>
    ${repeat(7,i=>path(`M59 ${75+7*i}H149L163 ${61+7*i}H185`,'#f9c48a',1))}
    ${qfp(114,100,65,'RV32','CIRCT')}
    ${block(167,67,18,30,2,ink)}${block(169,108,15,20,2,'#d1cbc2',ink)}
    ${path('M184 114h23v19h28 M184 121h17v18h35',ink,2)}
    ${block(221,62,134,90,8,'#b79371',ink,1.5)}
    ${block(221,57,134,90,8,ink,ink)}
    ${repeat(3,i=>dot(233+i*8,67,2.3,'#ffb270'))}
    ${path('M222 76h131','#837468',.7)}
    ${label(254,95,'xv6',13,ceramic)}
    ${label(265,114,'$ echo Y',12,ceramic)}${label(241,133,'Y',12,'#ffd595')}
    ${label(287,168,'UART',10)}
  </g>`;
}

const drawings = { gates, cpu, mos6502, apple2, gameboy, riscv };
export function cover(id) {
  return `<div class="art art-${id}"><svg aria-hidden="true" viewBox="0 0 400 200" text-anchor="middle"
    font-family="Geist Mono, monospace" font-weight="550" stroke-linecap="round" stroke-linejoin="round">
    <path d="M16 20h8m-4-4v8m356-4h8m-4-4v8M16 180h8m-4-4v8m356-4h8m-4-4v8"
      stroke="currentColor" opacity=".52" fill="none"/>${drawings[id]()}</svg></div>`;
}
