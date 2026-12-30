import type { PetKind } from '../petState';
import { COAT_STYLES, STEM } from './bodies';
import { dress } from './hat';
import { finAlong, frontBody, frontRig, type Arm } from './rig';
import { ball, eyesOf, fist, groundShadow, hand, roundMouth } from './shapes';

const CONFETTI = [[-19, -9], [-13, -17], [-4, -21], [5, -20], [14, -16], [19, -8], [-9, -11], [10, -10]] as const;
const PUFFS = [[0, -3, 13], [-14, 0, 10], [14, 1, 9], [-8, -14, 9], [9, -13, 8], [-2, 9, 8]] as const;
const MOTES = [[34, 0], [46, -1.7], [58, -3.1], [65, -4.2]] as const;
const BALL = 3.3;
const CONFETTI_COLORS = ['--success', '--warning', '--info'] as const;

export const drawFront = (kind: PetKind, hasHat: boolean): string => {
  const body = frontBody(kind);
  const rig = frontRig(kind);
  const dressed = dress(kind, hasHat);
  const eyes = body.eyeX ?? [14, 26];
  const y = body.eyeY;
  const cheekY = body.cheekY ?? y + 4.6;
  const [leftCheek, rightCheek] = body.cheekX ?? [9.8, 30.2];
  const still = (dressed.tail + dress(kind, false).outline).replace(/class="(top|tail|foot|gill|flick)"/g, '');
  const hasHands = rig.arms === 'hands';
  const handOf = ({ hand: at, turn, mirrored }: Arm, cast = false) => {
    if (rig.arms === 'balls') return (cast ? ball(BALL, [at[0] - 0.8, at[1] + 0.8], 'cast') : '') + ball(BALL, at);
    return hasHands ? hand(`translate(${at[0]} ${at[1]}) rotate(${turn.toFixed(1)})${mirrored ? ' scale(-1 1)' : ''}`, { cast }) : '';
  };
  const [gripX, gripY] = rig.sign.grip;
  const limbOf = ({ d }: Arm) => (hasHands ? `<path class="limb" d="${d}"/>` : '');
  const fin = rig.arms === 'fins' ? `<path class="fin" d="${finAlong(rig.raisedFin)}"/>` : '';
  const limb = limbOf(rig.raised) + handOf(rig.raised) + fin;
  const holding = hasHands ? `${limbOf(rig.raised)}<g class="open">${handOf(rig.raised)}</g><g class="grip">${fist(`translate(${gripX} ${gripY})`)}</g>` : limb;
  const hanging = limbOf(rig.hanging) + handOf(rig.hanging);
  const cheek = (x: number) => `<ellipse class="ck" cx="${x}" cy="${cheekY}" rx="2.3" ry="1.5"/>`;
  const helper = (name: string, x: number) => `<g class="${name}" transform="translate(${x} 24.5) scale(.43)">${PUFFS.map(([dx, dy, size]) => `<circle class="puff" cx="20" cy="26" r="${size}" style="--x:${dx}px;--y:${dy}px"/>`).join('')}<g class="kidin"><g class="kid"><g class="halo">${still}</g>${still}<g class="look">${eyes.map((x) => `<ellipse class="sp" cx="${x}" cy="${y}" rx="3" ry="4"/>`).join('')}</g></g></g></g>`;
  const beam = (name: string) => `<span class="beam ${name}">${MOTES.map(([x, wait]) => `<i style="--x:${x}%;--w:${wait}s"></i>`).join('')}</span>`;
  return `${beam('ask')}${beam('won')}
<svg viewBox="0 0 40 44" aria-hidden="true" style="--ey:${y}px;--ty:${body.topY ?? 12}px;--shoulder:${rig.shoulder[0]}px ${rig.shoulder[1]}px;--glance:${body.glance ?? 3.6}px${body.armColor ? `;--arm:${body.armColor}` : ''}${body.calmEyes ? ';--wide:1.02;--roam:.35' : ''}"><defs><clipPath id="stem"><path d="${STEM}"/></clipPath>${body.defs ?? ''}</defs>
${groundShadow(body)}<g class="lift"><g class="lean"><g class="jump">
<g class="under">${dressed.tail}</g><g class="body">${dressed.tail}</g>
<g class="wave"><g class="sign"><g transform="translate(${rig.sign.shift[0]} ${rig.sign.shift[1]})"><path class="pole" d="M38 22.6V4"/><path class="plate" d="M34.7-10h6.6l4.7 4.7v6.6L41.3 6h-6.6L30 1.3v-6.6z"/><path class="stripe" d="M34-2h8"/></g></g></g>
<g class="paw"><g class="wave">${holding}</g></g>
<g transform="matrix(-1 0 0 1 40 0)"><g class="pl"><g class="paw">${limb}</g></g><g class="rest">${hanging}</g></g>
<g class="temple">${limbOf(rig.temple)}</g>
${dressed.behind}<g class="under">${dressed.outline}</g><g class="body">${dressed.outline}</g><g class="marks">${dressed.marks}</g>${cheek(leftCheek)}${cheek(rightCheek)}<g class="face"><g class="marks">${dressed.faceMarks}</g>
<path class="fx happy" d="${eyes.map((x) => `M${x - 2.7} ${y + 1}q2.7-4 5.4 0`).join('')}"/><path class="fx shut" d="${eyes.map((x) => `M${x - 2.7} ${y}q2.7 2.6 5.4 0`).join('')}"/>
<g class="eyes"><g class="lid">${eyesOf(body)}</g></g>
${body.nose ?? ''}${body.mouthY ? `<path class="ln mn" d="M17.6 ${body.mouthY}q1.2 1.5 2.4 0q1.2 1.5 2.4 0"/>` : ''}<g class="mo">${body.openMouth ?? roundMouth(body.mouthY + 0.8)}</g></g>
<g class="under">${dressed.poking}</g><g class="body">${dressed.poking}</g><g class="marks">${dressed.pokingMarks}</g>${dressed.hat}
<g class="temple">${handOf(rig.temple, true)}</g>
</g></g></g>
<g class="lift"><g class="think"><rect class="cloud" x="13.5" y="-15.5" width="19" height="11" rx="5.5"/><circle class="cloud" cx="19.6" cy="-1.6" r="1.5"/><circle class="cloud" cx="19.2" cy="1.6" r="1"/>${[19, 23, 27].map((x, index) => `<circle class="dot" cx="${x}" cy="-10" r="1.4" style="animation-delay:${index * 0.18}s"/>`).join('')}</g>
<path class="zz" d="M37 6h4.5l-4.5 5h4.5M42.5-.5h3l-3 3.5h3"/></g>
${CONFETTI.map(([x, dy], index) => `<g transform="translate(20 12)"><rect class="bit" x="-1.5" y="-1" width="3" height="${index % 2 ? 3 : 2}" rx=".8" style="fill:var(${CONFETTI_COLORS[index % 3]});--x:${x}px;--y:${dy}px;--w:${index % 3 * 0.03}s"/></g>`).join('')}
${helper('k1', -7)}${helper('k2', 30)}</svg>`;
};

const FINISHED = ':is([data-state=done],[data-state=stay],[data-state=leave])';
const OPEN_MOUTHED = '.v:is(.up,[data-state=needs]):not(.watching)';
const SURPRISED = '.v.up:not(.watching)';

export const FRONT_STYLES = `${COAT_STYLES}
.v{--b:var(--n1)}
.p{fill:var(--b);transition:fill .35s}.p.c2{fill:var(--n2)}.tl{fill:none;stroke:var(--b);stroke-width:3.4;stroke-linecap:round;transition:stroke .35s}.slim{stroke-width:2.6}
.ln,.fx{fill:none;stroke:var(--e);stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}.fx{stroke-width:2}
.shade{fill:none;stroke:var(--e);stroke-width:3;opacity:.3}.ck{fill:#e0526a;opacity:.32}.bkS,.under{display:none}
.mo,.fx,.bit,.pl,.think,.zz,.beam{opacity:0}
.jump,.lean{transform-origin:20px 41px}.top{transform-origin:20px var(--ty)}.tail{transform-origin:12px 32px}.lid{transform-origin:20px var(--ey)}
.jump{animation:breathe 2.4s ease-in-out var(--d) infinite}.fl .jump{animation-name:float}.top{animation:sway 3.2s ease-in-out var(--d) infinite}.tail{animation:swish 2.8s ease-in-out var(--d) infinite}.lid{animation:blink 5.2s linear var(--d) infinite}
.eyes{transform-origin:20px var(--ey);transition:transform .2s cubic-bezier(.23,1,.32,1),opacity .14s}.mo,.fx,.mn,.bkF{transition:opacity .14s}
.paw{transform-origin:var(--shoulder);transform:rotate(115deg);opacity:0;transition:transform .3s cubic-bezier(.23,1,.32,1),opacity .12s}.limb{fill:none;stroke:var(--b);stroke-width:5;stroke-linecap:round}.wave{transform-origin:var(--shoulder)}
[data-state=queued]{--e:color-mix(in srgb,var(--r1) 75%,var(--background))}[data-state=queued] .body :is(.p,.c2){fill:var(--background)}[data-state=queued] .body .tl{fill:none;stroke:var(--background)}[data-state=queued] :is(.mk,.shade,.marks,.ck,.gl,.bill){display:none}[data-state=queued] .beak{fill:var(--e)}
[data-state=queued] .under{display:block}.under .p{fill:var(--n1);stroke:var(--n1);stroke-width:3;stroke-linejoin:round}.under .p.c2{fill:var(--n2);stroke:var(--n2)}.under .tl{stroke-width:6.2}.under .slim{stroke-width:5.4}[data-state=queued] :is(.jump,.top,.tail,.lid){animation:none}
.lean,.face{transition:transform .35s cubic-bezier(.23,1,.32,1)}[data-state=queued] .lean{transform:translateY(1px) scale(1.07,.84)}
.v{--ahead:1}.v:dir(rtl){--ahead:-1}:host([data-toward=before]) .face{transform:translateX(calc(var(--glance)*var(--ahead)*-1))}:host([data-toward=after]) .face{transform:translateX(calc(var(--glance)*var(--ahead)))}
:host([data-free][data-toward=before]) .face{transform:translateY(-1.8px)}:host([data-free][data-toward=after]) .face{transform:translateY(1.8px)}
:is([data-state=aim],[data-state=catch]) .paw{transform:none;opacity:1}:is([data-state=throw],.woke[data-state=think]) .jump{animation:leap .66s linear,breathe 2.4s ease-in-out .66s infinite}[data-state=catch] .eyes{opacity:0}[data-state=catch] .happy{opacity:1}
[data-state=idle]{--n1:color-mix(in srgb,var(--r1) 45%,#85868c);--n2:color-mix(in srgb,var(--r2) 45%,#75767c);--n3:color-mix(in srgb,var(--r3) 50%,#999aa0);--n4:color-mix(in srgb,var(--r4) 45%,#65666c);--n5:color-mix(in srgb,var(--r5) 45%,#65666c)}[data-state=idle] .eyes{opacity:0}[data-state=idle] .shut{opacity:1}[data-state=idle] .jump{animation:breathe2 4.4s ease-in-out infinite}[data-state=idle] :is(.top,.tail){animation:none}
[data-state=idle] .zz{opacity:1;animation:drift 4.4s ease-in-out infinite}.zz{fill:none;stroke:var(--muted-foreground);stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
[data-state=think] .think{opacity:1}.think{transition:opacity .2s}[data-state=think] .lean{animation:ponder 5s ease-in-out var(--d) infinite}[data-state=think] .eyes{animation:gaze 5s ease-in-out var(--d) infinite}
.temple{opacity:0;transform-origin:var(--shoulder);transform:rotate(40deg);transition:transform .35s cubic-bezier(.23,1,.32,1),opacity .15s}.hand path{fill:var(--b)}.hand .fingers{fill:none;stroke:color-mix(in srgb,var(--e) 40%,var(--b));stroke-width:.55;stroke-linecap:round}.cast{fill:color-mix(in srgb,var(--e) 40%,var(--b))}
.paw,.rest,.temple{--b:var(--arm)}.ball{fill:var(--b)}.fin{fill:var(--b);stroke:var(--b);stroke-width:1.2;stroke-linejoin:round}
.grip,[data-state=blocked] .open{display:none}[data-state=blocked] .grip{display:block}
.rest{opacity:0;transform-origin:var(--shoulder);transform:rotate(-30deg);transition:transform .3s cubic-bezier(.23,1,.32,1),opacity .12s}:is([data-state=needs],[data-state=aim],[data-state=catch],[data-state=blocked],[data-state=think]) .rest{opacity:1;transform:none}
[data-state=think] .temple{opacity:1;transform:none;animation:tap 3.4s ease-in-out .4s infinite}.cloud{fill:color-mix(in srgb,var(--foreground) 88%,var(--background))}.dot{fill:var(--background);animation:dots 1.5s ease-in-out infinite}
.under .p.c3{fill:var(--n3);stroke:var(--n3)}.under .p.c4{fill:var(--n4);stroke:var(--n4)}.under .p.c5{fill:var(--n5);stroke:var(--n5)}.under .slit{mask:none}
.gill{transform-origin:20px 22px}[data-state=think] .gill{animation:flutter .7s ease-in-out infinite}[data-state=idle] .flick{animation:none}
.wing,.shadow{transition:opacity .2s}:is([data-state=needs],[data-state=aim],[data-state=catch],[data-state=blocked]) .wing.r,${FINISHED} .wing,[data-state=leave] .shadow{opacity:0}
.halo .p{fill:var(--background);stroke:var(--background);stroke-width:7;stroke-linejoin:round}.halo .tl{stroke:var(--background);stroke-width:10}.halo :is(.mk,.shade){display:none}
.kid,.kidin{transform-origin:20px 41px}.kidin{opacity:0}.puff{fill:color-mix(in srgb,var(--n1) 45%,#fff);opacity:0;transform-origin:20px 26px}
.here .kid{animation:skip 1.9s ease-in-out infinite}.here.k2 .kid{animation-delay:-.85s}.here .kidin{opacity:1;animation:born .45s linear both}.here.k2 .kidin{animation-delay:.12s}
.gone .kidin{animation:vanish .42s linear both}.gone .puff{animation:poof .62s linear .26s both}.gone.k2 .kidin{animation-delay:.17s}.gone.k2 .puff{animation-delay:.43s}
[data-state=kids] .eyes{animation:mind 4.6s cubic-bezier(.77,0,.175,1) infinite}.look{transition:transform .2s}.up .look{transform:translateY(-3px)}
[data-state=needs] .paw{transform:none;opacity:1;transition-delay:.2s}[data-state=needs] .wave{animation:wave 7s ease-in-out .5s infinite}[data-state=needs] .jump{animation:leap .66s linear,breathe 2.4s ease-in-out .66s infinite}[data-state=needs] .top{animation:whip .86s linear,sway 3.2s ease-in-out .86s infinite}[data-state=needs] .eyes{transform:translateY(-1px) scale(var(--wide,1.14))}
.beam{--light:color-mix(in srgb,var(--warning) 60%,#fff);--l1:color-mix(in srgb,var(--light) 24%,transparent);--l2:color-mix(in srgb,var(--light) 19%,transparent);--l3:color-mix(in srgb,var(--light) 11%,transparent);--l4:color-mix(in srgb,var(--light) 4%,transparent);position:absolute;pointer-events:none;left:50%;bottom:0;width:calc(var(--size)*2.8);height:calc(var(--size)*3);margin-left:calc(var(--size)*-1.4);transition:opacity .6s}.beam.won{--light:color-mix(in srgb,var(--success) 75%,#fff)}:is([data-state=needs] .ask,[data-state=done] .won,[data-state=stay] .won){opacity:1;transition-delay:.25s}[data-state=leave] .won{transition-duration:.16s}
.beam::before{content:"";position:absolute;inset:0;background:conic-gradient(from 180deg at 50% -110%,var(--l1),var(--l2) 2deg,var(--l3) 3.7deg,var(--l4) 5.4deg,transparent 7.5deg 352.5deg,var(--l4) 354.6deg,var(--l3) 356.3deg,var(--l2) 358deg,var(--l1));mask-image:linear-gradient(transparent,#0003 25%,#0009 55%,#000 85%)}[data-state=needs] .ask::before{animation:glow 4.5s ease-in-out infinite}
.beam::after{content:"";position:absolute;inset:auto 0 0;height:calc(var(--size)*1.5);background:radial-gradient(24% 12% at 50% 100%,var(--l1),transparent),radial-gradient(35% 50% at 50% 50%,var(--l3),transparent)}
:host([data-free]) .beam{bottom:calc(var(--size)*-.3)}:host([data-free]) .beam::before{mask-image:linear-gradient(transparent,#0003 25%,#0009 55%,#000 72%,transparent 95%)}:host([data-free]) .beam::after{background:radial-gradient(26% 12% at 50% 80%,var(--l1),transparent),radial-gradient(35% 50% at 50% 50%,var(--l3),transparent)}
.beam i{position:absolute;bottom:12%;left:var(--x);width:2px;height:2px;border-radius:2px;background:var(--light);opacity:0}[data-state=needs] .ask i{animation:mote 5s linear var(--w) infinite}[data-state=done] .won i{animation:mote 3s linear var(--w) infinite}
${FINISHED} :is(.paw,.pl,.happy){transform:none;opacity:1}[data-state=done] .paw{transition-delay:.14s}${FINISHED} .eyes{opacity:0}.pl{transform:none!important}
[data-state=done] .jump{animation:cheer 1.35s linear,glad 1.6s ease-in-out 1.35s infinite}[data-state=done] .top{animation:whip 1.1s linear .05s,sway 3.2s ease-in-out 1.15s infinite}[data-state=done] .bit{animation:burst 1.15s linear calc(.34s + var(--w)) both}[data-state=stay] .jump{animation:glad 1.6s ease-in-out infinite}[data-state=leave] .jump{animation:duck .5s linear both}
.sign{transform-origin:38px -2px;transform:translate(-18px,26px) scale(.5);visibility:hidden;transition:transform .35s cubic-bezier(.5,0,.8,.5),visibility 0s .35s}
[data-state=blocked] :is(.paw,.sign){transform:none;opacity:1;visibility:visible;transition:none}[data-state=blocked] .paw{animation:reach .5s linear backwards}[data-state=blocked] .sign{animation:draw .7s linear backwards}[data-state=blocked] .wave{animation:signal 4s ease-in-out .9s infinite}
@keyframes reach{0%,25%{opacity:0;transform:rotate(115deg);animation-timing-function:cubic-bezier(.3,0,.3,1)}45%{opacity:1}100%{opacity:1;transform:none}}@keyframes draw{0%,18%{transform:translate(-18px,26px) scale(.5);animation-timing-function:cubic-bezier(.3,0,.3,1)}72%{transform:translate(0,-3px) scale(1.06);animation-timing-function:ease-in-out}100%{transform:none}}@keyframes signal{0%,60%,100%{transform:none}8%,28%,48%{transform:rotate(15deg)}18%,38%{transform:rotate(-13deg)}}.plate{fill:#c8463c;stroke:#fff;stroke-width:1.1}.stripe{stroke:#fff;stroke-width:2.6;stroke-linecap:round}
.pole{stroke:#8f8a80;stroke-width:1.5;stroke-linecap:round}
${OPEN_MOUTHED} .mo{opacity:1}${OPEN_MOUTHED} :is(.mn,.bkF){opacity:0}${SURPRISED} .eyes{opacity:1;animation:none;transform:translateY(-1px) scale(var(--wide,1.16))}${SURPRISED} .fx{opacity:0}.watching .eyes{animation:none;transform:translateY(calc(-1.8px*var(--roam,1)))}
@keyframes breathe{50%{transform:scale(1.015,.972)}}@keyframes breathe2{50%{transform:scale(1.03,.94)}}@keyframes float{50%{transform:translateY(-2px)}}@keyframes blink{0%,94%,100%{transform:none}97%{transform:scaleY(.1)}}@keyframes sway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}@keyframes swish{0%,100%{transform:none}50%{transform:rotate(var(--swing,-14deg))}}@keyframes flutter{0%,100%{transform:none}50%{transform:scale(1.02,.78)}}
@keyframes drift{0%,100%{transform:none}50%{transform:translate(1px,-2px)}}@keyframes ponder{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(-1.5deg)}}@keyframes gaze{0%,40%,100%{transform:translate(1.4px,calc(-1.8px*var(--roam,1)))}50%,90%{transform:translate(-.6px,calc(-2.2px*var(--roam,1)))}}@keyframes tap{0%,60%,100%{transform:none}70%,90%{transform:translate(.4px,-.6px)}80%{transform:none}}@keyframes dots{0%,60%,100%{transform:none;opacity:.45}25%{transform:translateY(-1.4px);opacity:1}}
@keyframes mind{0%,42%,100%{transform:translate(calc(-2px*var(--roam,1)),calc(1.3px*var(--roam,1)))}50%,92%{transform:translate(calc(2px*var(--roam,1)),calc(1.3px*var(--roam,1)))}}@keyframes skip{0%,30%,100%{transform:none}8%{transform:scale(1.1,.86)}18%{transform:translateY(-9px) scale(.95,1.06)}26%{transform:scale(1.08,.9)}}@keyframes born{0%{opacity:0;transform:scale(.3)}25%{opacity:1}60%{transform:scale(.94,1.14)}80%{transform:scale(1.06,.94)}100%{opacity:1;transform:none}}
@keyframes vanish{0%{opacity:1;transform:none;animation-timing-function:ease-out}35%{opacity:1;transform:scale(1.2,.76);animation-timing-function:ease-in}70%{opacity:1;transform:translateY(-9px) scale(.75,1.2)}100%{opacity:0;transform:translateY(-14px) scale(.15)}}@keyframes poof{0%{opacity:0;transform:scale(.3)}1%{opacity:1;transform:scale(.3);animation-timing-function:cubic-bezier(.1,.7,.3,1)}38%{opacity:1;transform:translate(var(--x),var(--y)) scale(1);animation-timing-function:cubic-bezier(.5,0,.8,.6)}99%{opacity:1}100%{opacity:0;transform:translate(calc(var(--x)*1.9),calc(var(--y)*1.7 - 9px)) scale(0)}}
@keyframes leap{0%{transform:none;animation-timing-function:ease-out}18%{transform:scale(1.12,.84);animation-timing-function:cubic-bezier(.2,.7,.4,1)}46%{transform:translateY(-12px) scale(.94,1.07);animation-timing-function:cubic-bezier(.6,0,.8,.4)}70%{transform:scale(1.1,.88);animation-timing-function:ease-out}86%{transform:scale(.98,1.03)}100%{transform:none}}@keyframes whip{0%,12%{transform:none}30%{transform:scale(1.06,.82)}48%{transform:scale(.95,1.18)}66%{transform:scale(1.05,.84) rotate(-5deg)}82%{transform:scale(.98,1.06) rotate(3deg)}100%{transform:none}}@keyframes wave{0%,16%,100%{transform:none}3%,9%{transform:rotate(17deg)}6%,12%{transform:rotate(-15deg)}}
@keyframes glow{50%{opacity:.72}}@keyframes mote{0%{opacity:0;transform:none}25%{opacity:.7}100%{opacity:0;transform:translate(4px,calc(var(--size)*-1.7))}}@keyframes glad{50%{transform:scale(1.03,.95)}}
@keyframes cheer{0%{transform:none;animation-timing-function:ease-out}11%{transform:scale(1.14,.8);animation-timing-function:cubic-bezier(.15,.75,.4,1)}30%{transform:translateY(-13px) scale(.94,1.08);animation-timing-function:cubic-bezier(.6,0,.85,.4)}46%{transform:scale(1.13,.83);animation-timing-function:cubic-bezier(.2,.7,.4,1)}62%{transform:translateY(-5px) scale(.97,1.04);animation-timing-function:cubic-bezier(.6,0,.85,.4)}76%{transform:scale(1.06,.92);animation-timing-function:ease-out}89%{transform:scale(.99,1.02)}100%{transform:none}}
@keyframes burst{0%{opacity:0;transform:scale(.3);animation-timing-function:cubic-bezier(.1,.8,.3,1)}8%{opacity:1}45%{opacity:1;transform:translate(var(--x),var(--y)) rotate(160deg);animation-timing-function:ease-in}100%{opacity:0;transform:translate(calc(var(--x)*1.15),calc(var(--y) + 15px)) rotate(330deg)}}@keyframes duck{0%{transform:none;animation-timing-function:ease-out}25%{transform:scale(1.08,.88);animation-timing-function:ease-out}50%{transform:translateY(-7px) scale(.96,1.05);animation-timing-function:cubic-bezier(.5,0,.9,.5)}100%{transform:translateY(66px)}}
:host([data-still]) *,:host([data-still]) *::before{animation:none!important}
@media(prefers-reduced-motion:reduce){*,*::before{animation:none!important;transition:none!important}[data-state=leave]{opacity:0}}`;
