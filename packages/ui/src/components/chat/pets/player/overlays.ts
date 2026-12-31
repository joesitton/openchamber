const MOTES = [[34, 0], [46, -1.7], [58, -3.1], [65, -4.2]] as const;
const DOTS = [-5, 0, 5] as const;

export const STAGE_MARKUP = `<div class="v">
<span class="beam">${MOTES.map(([x, wait]) => `<i style="--x:${x}%;--w:${wait}s"></i>`).join('')}</span>
<canvas class="shade"></canvas>
<div class="lift"><canvas></canvas>
<svg class="think" viewBox="0 0 24 20" aria-hidden="true"><rect class="cloud" x="1" y="1" width="22" height="12" rx="6"/><circle class="cloud" cx="8" cy="15.8" r="1.6"/><circle class="cloud" cx="6.6" cy="18.9" r="1"/>${DOTS.map((x, index) => `<circle class="dot" cx="${12 + x}" cy="7" r="1.5" style="animation-delay:${index * 0.18}s"/>`).join('')}</svg>
<svg class="zz" viewBox="0 0 12 14" aria-hidden="true"><path d="M1.5 7.5H6l-4.500 5H6M7 1h3l-3 3.500h3"/></svg></div></div>`;

export const STAGE_STYLES = `
:host{display:block;width:var(--size);flex:none;transition:opacity .3s}
:host([data-leaving]){clip-path:inset(-200% -200% var(--oc-ledge-back,0px));animation:behind .5s step-end}
:host([data-fading]){opacity:0}
:host([data-paused]) *,:host([data-paused]) *::before{animation-play-state:paused!important}
.v{--u:calc(var(--size)/40);position:relative;width:var(--size);height:calc(var(--size)*1.1);margin-bottom:-1px}
.lift{position:absolute;inset:0}
canvas{position:absolute;pointer-events:none}
.shade{bottom:calc(var(--u)*-1.6);height:calc(var(--u)*4.4);transform:translateY(calc(-1*var(--off-y,0px)));filter:blur(calc(var(--u)*.7)) opacity(calc(var(--oc-pet-shade,0)*var(--near-ground,1)))}
:host([data-leaving]) .shade{visibility:hidden}
:host([data-leaving]) .lift{animation:duck .5s linear both}
[data-state=needs] .lift canvas,[data-state=throw] .lift canvas{animation:leap .66s linear}
[data-state=needs] .shade,[data-state=throw] .shade{animation:unshade .66s}
:host([data-toward=before]:dir(ltr)) [data-state=queued] canvas,:host([data-toward=after]:dir(rtl)) [data-state=queued] canvas,:host(:dir(rtl)) :is([data-state=toss],[data-state=kick]) canvas{scale:-1 1}
.think,.zz{position:absolute;opacity:0;pointer-events:none;overflow:visible;transition:opacity .2s}
.think{left:calc(50% - 2*var(--u));bottom:calc((var(--head) + 18.400)*var(--u));width:calc(24*var(--u))}
.zz{left:calc(50% + 15*var(--u));bottom:calc((min(var(--head),17) + 11)*var(--u));width:calc(12*var(--u));fill:none;stroke:var(--muted-foreground);stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.cloud{fill:color-mix(in srgb,var(--foreground) 88%,var(--background))}.dot{fill:var(--background)}
[data-state=think] .think{opacity:1}[data-state=think] .dot{animation:dots 1.5s ease-in-out infinite}
[data-state=idle] .zz{opacity:1;animation:drift 4.4s ease-in-out infinite}
.lifted .think,.lifted .zz{opacity:0}
.beam{--light:color-mix(in srgb,var(--status-warning) 60%,#fff);--l1:color-mix(in srgb,var(--light) 24%,transparent);--l2:color-mix(in srgb,var(--light) 19%,transparent);--l3:color-mix(in srgb,var(--light) 11%,transparent);--l4:color-mix(in srgb,var(--light) 4%,transparent);position:absolute;pointer-events:none;opacity:0;left:50%;bottom:0;width:calc(var(--size)*2.8);height:calc(var(--size)*3);margin-left:calc(var(--size)*-1.4);transition:opacity .6s}
[data-state=needs] .beam{opacity:1;transition-delay:.25s}
.beam::before{content:"";position:absolute;inset:0;background:conic-gradient(from 180deg at 50% -110%,var(--l1),var(--l2) 2deg,var(--l3) 3.7deg,var(--l4) 5.4deg,transparent 7.5deg 352.5deg,var(--l4) 354.6deg,var(--l3) 356.3deg,var(--l2) 358deg,var(--l1));mask-image:linear-gradient(transparent,#0003 25%,#0009 55%,#000 85%)}
[data-state=needs] .beam::before{animation:glow 4.5s ease-in-out infinite}
.beam::after{content:"";position:absolute;inset:auto 0 0;height:calc(var(--size)*1.5);background:radial-gradient(24% 12% at 50% 100%,var(--l1),transparent),radial-gradient(35% 50% at 50% 50%,var(--l3),transparent)}
:host([data-free]) .beam{bottom:calc(var(--size)*-.3)}:host([data-free]) .beam::before{mask-image:linear-gradient(transparent,#0003 25%,#0009 55%,#000 72%,transparent 95%)}:host([data-free]) .beam::after{background:radial-gradient(26% 12% at 50% 80%,var(--l1),transparent),radial-gradient(35% 50% at 50% 50%,var(--l3),transparent)}
.beam i{position:absolute;bottom:12%;left:var(--x);width:2px;height:2px;border-radius:2px;background:var(--light);opacity:0}[data-state=needs] .beam i{animation:mote 5s linear var(--w) infinite}
@keyframes dots{0%,60%,100%{transform:none;opacity:.45}25%{transform:translateY(-1.4px);opacity:1}}
@keyframes drift{0%,100%{transform:none}50%{transform:translate(1px,-2px)}}
@keyframes glow{50%{opacity:.72}}
@keyframes mote{0%{opacity:0;transform:none}25%{opacity:.7}100%{opacity:0;transform:translate(4px,calc(var(--size)*-1.7))}}
@keyframes leap{0%{transform:none;animation-timing-function:ease-out}18%{transform:scale(1.12,.84);animation-timing-function:cubic-bezier(.2,.7,.4,1)}46%{transform:translateY(calc(var(--u)*-12)) scale(.94,1.07);animation-timing-function:cubic-bezier(.6,0,.8,.4)}70%{transform:scale(1.1,.88);animation-timing-function:ease-out}86%{transform:scale(.98,1.03)}100%{transform:none}}
@keyframes unshade{18%,70%{opacity:1}46%{opacity:.3}}
@keyframes behind{from{clip-path:inset(-200% -200% 0)}50%{clip-path:inset(-200% -200% var(--oc-ledge-back,0px))}}
@keyframes duck{0%{transform:none;animation-timing-function:ease-out}50%{transform:translateY(calc(var(--u)*-7));animation-timing-function:cubic-bezier(.5,0,.9,.5)}100%{transform:translateY(calc(var(--u)*66))}}
:host([data-still]) *,:host([data-still]) *::before{animation:none!important}
@media(prefers-reduced-motion:reduce){*,*::before{animation:none!important;transition:none!important}:host([data-leaving]){opacity:0}}`;
