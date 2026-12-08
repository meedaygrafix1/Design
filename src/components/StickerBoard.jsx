import { useRef, useState } from 'react';
import { motion as Motion, useInView, useSpring } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import useReducedMotionPreference from '../hooks/useReducedMotionPreference';
import './StickerBoard.css';

/* ---------------------------------------------------------------------------
   Sticker wall: die-cut vinyl stickers with a paper grain, a cut edge and a
   glare that follows the pointer. Each one can be peeled off and moved.
   Every sticker is drawn in SVG from two parts:
     shape: the die-cut silhouette (reused for the white border and the glare mask)
     art:   the printed design on top
--------------------------------------------------------------------------- */

const CREAM = '#f6efe2';
const INK = '#141414';

// Wavy seal edge for the round badge
function scallop(cx, cy, r, bumps, depth) {
    const step = (Math.PI * 2) / bumps;
    const pt = (a, rad) => `${(cx + Math.cos(a) * rad).toFixed(2)},${(cy + Math.sin(a) * rad).toFixed(2)}`;
    let d = `M${pt(0, r - depth)}`;
    for (let i = 0; i < bumps; i++) {
        const a = i * step;
        d += ` Q${pt(a + step / 2, r + depth)} ${pt(a + step, r - depth)}`;
    }
    return `${d}Z`;
}

const SEAL = scallop(130, 130, 112, 22, 6);
const STAR = 'M110,8 C118,80 140,102 212,110 C140,118 118,140 110,212 C102,140 80,118 8,110 C80,102 102,80 110,8Z';
const CURSOR = 'M22,14 L22,116 L48,92 L66,132 L86,123 L68,84 L104,84Z';
const SHIELD = 'M22,42 Q22,20 44,20 H156 Q178,20 178,42 V150 Q178,212 100,226 Q22,212 22,150Z';
const SHIELD_BAND = 'M22,136 H178 V150 Q178,212 100,226 Q22,212 22,150Z';

const HEART_ROWS = [
    '.XX...XX.',
    'XXXX.XXXX',
    'XXXXXXXXX',
    'XXXXXXXXX',
    '.XXXXXXX.',
    '..XXXXX..',
    '...XXX...',
    '....X....',
];
const HEART_CELLS = HEART_ROWS.flatMap((row, y) =>
    [...row].map((c, x) => (c === 'X' ? { x, y } : null)).filter(Boolean)
);
const heartRects = (props, size = 18, ox = 19, oy = 18) =>
    HEART_CELLS.map(({ x, y }) => (
        <rect key={`${x}-${y}`} x={ox + x * size} y={oy + y * size} width={size} height={size} {...props} />
    ));
const heartFill = ({ x, y }) => {
    if ((x === 1 && y === 1) || (x === 1 && y === 2) || (x === 2 && y === 1)) return '#ffd3da';
    if (y >= 5 || (x >= 7 && y >= 2) || (x === 8 && y === 1)) return '#d61f3f';
    return '#ff3d5a';
};

const scriptText = (props) => (
    <text x="170" y="104" textAnchor="middle" fontSize="78" fontWeight="800" fontStyle="italic" letterSpacing="-2"
        textLength="250" lengthAdjust="spacingAndGlyphs" {...props}>
        Meeday!
    </text>
);

const STICKERS = [
    {
        id: 'name',
        label: 'Sticker: Meeday! in bubble script',
        w: 340, h: 150, cut: 46,
        pos: { x: 25, y: 58, w: 30, rot: -7 }, mob: { x: 34, y: 47, w: 56, rot: -7 },
        shape: scriptText(),
        art: (
            <>
                {scriptText({ fill: '#2f7bff', stroke: '#2f7bff', strokeWidth: 30, strokeLinejoin: 'round' })}
                {scriptText({ fill: INK, stroke: INK, strokeWidth: 13, strokeLinejoin: 'round' })}
                {scriptText({ fill: CREAM, stroke: CREAM, strokeWidth: 2.5 })}
            </>
        ),
    },
    {
        id: 'ship',
        label: 'Sticker: Ship it!',
        w: 300, h: 120,
        pos: { x: 58, y: 18, w: 24, rot: 5 }, mob: { x: 66, y: 9, w: 46, rot: 5 },
        shape: <rect x="14" y="14" width="272" height="92" rx="8" />,
        art: (
            <>
                <rect x="14" y="14" width="272" height="92" rx="8" fill="#22b24c" />
                <rect x="23" y="23" width="254" height="74" rx="4" fill="none" stroke={INK} strokeWidth="3" />
                <g stroke={INK} strokeWidth="4" strokeLinecap="round">
                    <line x1="36" y1="48" x2="54" y2="48" />
                    <line x1="32" y1="60" x2="54" y2="60" />
                    <line x1="36" y1="72" x2="54" y2="72" />
                </g>
                <text x="178" y="77" textAnchor="middle" fontSize="44" fontWeight="800" fill={INK} letterSpacing="-1" transform="skewX(-10)">
                    SHIP IT!
                </text>
            </>
        ),
    },
    {
        id: 'seal',
        label: 'Sticker: smiling sun badge, designed with care since always',
        w: 260, h: 260,
        pos: { x: 54, y: 55, w: 22, rot: -5 }, mob: { x: 70, y: 33, w: 40, rot: -5 },
        shape: <path d={SEAL} />,
        art: (
            <>
                <path d={SEAL} fill="#ffc61a" />
                <circle cx="130" cy="130" r="96" fill="none" stroke={INK} strokeWidth="2.5" />
                <circle cx="130" cy="130" r="61" fill="none" stroke={INK} strokeWidth="3" />
                <defs>
                    <path id="seal-ring" d="M130,130 m-78.5,0 a78.5,78.5 0 1,1 157,0 a78.5,78.5 0 1,1 -157,0" />
                </defs>
                <text fontSize="16.5" fontWeight="800" fill={INK} dominantBaseline="central">
                    <textPath href="#seal-ring" textLength="486" lengthAdjust="spacing">
                        DESIGNED WITH CARE ✦ SINCE ALWAYS ✦
                    </textPath>
                </text>
                <g stroke={INK} strokeWidth="3" strokeLinecap="round">
                    {Array.from({ length: 18 }, (_, i) => {
                        const a = (i / 18) * Math.PI * 2;
                        return (
                            <line key={i} x1={130 + Math.cos(a) * 42} y1={130 + Math.sin(a) * 42}
                                x2={130 + Math.cos(a) * 52} y2={130 + Math.sin(a) * 52} />
                        );
                    })}
                </g>
                <circle cx="130" cy="130" r="33" fill="#ffd94d" stroke={INK} strokeWidth="3" />
                <circle cx="118" cy="124" r="4.5" fill={INK} />
                <circle className="wink-open" cx="142" cy="124" r="4.5" fill={INK} />
                <path className="wink-shut" d="M136,125 q6,-6 12,0" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
                <circle cx="111" cy="136" r="4.5" fill="#ff7aa8" opacity="0.75" />
                <circle cx="149" cy="136" r="4.5" fill="#ff7aa8" opacity="0.75" />
                <path d="M116,138 q14,13 28,0" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
            </>
        ),
    },
    {
        id: 'holo',
        label: 'Holographic sticker: AI sparkle',
        w: 220, h: 220, holo: true,
        pos: { x: 84, y: 30, w: 16, rot: 12 }, mob: { x: 17, y: 12, w: 28, rot: 12 },
        shape: <path d={STAR} />,
        art: (
            <>
                <defs>
                    <linearGradient id="holo-silver" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#f4f6f9" />
                        <stop offset="0.45" stopColor="#aeb7c4" />
                        <stop offset="0.6" stopColor="#e9edf2" />
                        <stop offset="1" stopColor="#9aa3b0" />
                    </linearGradient>
                </defs>
                <path d={STAR} fill="url(#holo-silver)" />
                <g stroke="#fff" strokeOpacity="0.75" strokeWidth="1.5">
                    <line x1="110" y1="110" x2="110" y2="14" />
                    <line x1="110" y1="110" x2="206" y2="110" />
                    <line x1="110" y1="110" x2="110" y2="206" />
                    <line x1="110" y1="110" x2="14" y2="110" />
                </g>
            </>
        ),
        ink: (
            <text x="110" y="124" textAnchor="middle" fontSize="38" fontWeight="800" fill="#22252b" letterSpacing="-1">
                AI
            </text>
        ),
    },
    {
        id: 'cursor',
        label: 'Sticker: pink design cursor tagged Meeday',
        w: 232, h: 178,
        pos: { x: 13, y: 24, w: 19, rot: -9 }, mob: { x: 26, y: 27, w: 34, rot: -9 },
        shape: (
            <>
                <path d={CURSOR} />
                <rect x="86" y="114" width="134" height="50" rx="25" />
            </>
        ),
        art: (
            <>
                <path d={CURSOR} fill="#ff5fa8" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
                <rect x="86" y="114" width="134" height="50" rx="25" fill="#ff5fa8" stroke={INK} strokeWidth="4" />
                <text x="153" y="148" textAnchor="middle" fontSize="25" fontWeight="800" fill="#fff">Meeday</text>
                <path d="M33,36 L33,70" stroke="#fff" strokeOpacity="0.6" strokeWidth="5" strokeLinecap="round" />
            </>
        ),
    },
    {
        id: 'heart',
        label: 'Sticker: pixel heart',
        w: 200, h: 180,
        pos: { x: 84, y: 67, w: 14, rot: 8 }, mob: { x: 83, y: 61, w: 25, rot: 8 },
        shape: <g>{heartRects({})}</g>,
        art: (
            <>
                <g>{heartRects({ fill: INK, stroke: INK, strokeWidth: 9, strokeLinejoin: 'round' })}</g>
                {HEART_CELLS.map((c) => (
                    <rect key={`f-${c.x}-${c.y}`} x={19 + c.x * 18} y={18 + c.y * 18} width="18.4" height="18.4" fill={heartFill(c)} />
                ))}
            </>
        ),
    },
    {
        id: 'shield',
        label: 'Sticker: always keep it usable, fewer clicks',
        w: 200, h: 246,
        pos: { x: 41, y: 76, w: 13.5, rot: -6 }, mob: { x: 20, y: 73, w: 27, rot: -6 },
        shape: <path d={SHIELD} />,
        art: (
            <>
                <path d={SHIELD} fill="#fff7ea" />
                <path d={SHIELD_BAND} fill="#e8312a" />
                <text x="100" y="54" textAnchor="middle" fontSize="13.5" fontWeight="800" fill="#e8312a" letterSpacing="0.5">ALWAYS KEEP IT</text>
                <text x="100" y="112" textAnchor="middle" fontSize="40" fontWeight="800" fill="#e8312a" letterSpacing="-1.5">USABLE</text>
                <line x1="38" y1="126" x2="162" y2="126" stroke="#e8312a" strokeWidth="3" />
                <text x="100" y="170" textAnchor="middle" fontSize="15" fontWeight="800" fill="#fff7ea" letterSpacing="1">FEWER CLICKS</text>
                <path d="M84,188 q16,14 32,0" fill="none" stroke="#fff7ea" strokeWidth="4.5" strokeLinecap="round" />
            </>
        ),
    },
    {
        id: 'mug',
        label: 'Sticker: steaming orange UX mug',
        w: 210, h: 220,
        pos: { x: 34, y: 26, w: 13, rot: 9 }, mob: { x: 54, y: 66, w: 27, rot: 9 },
        shape: (
            <>
                <g fill="none" strokeWidth="24" strokeLinecap="round">
                    <path d="M70,52 q-10,-12 0,-24 q10,-12 0,-22" />
                    <path d="M100,52 q-10,-12 0,-24 q10,-12 0,-22" />
                    <path d="M130,52 q-10,-12 0,-24 q10,-12 0,-22" />
                </g>
                <circle cx="152" cy="126" r="32" />
                <rect x="36" y="66" width="118" height="132" rx="16" />
            </>
        ),
        art: (
            <>
                <g fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round">
                    <path d="M70,52 q-10,-12 0,-24 q10,-12 0,-22" />
                    <path d="M100,52 q-10,-12 0,-24 q10,-12 0,-22" />
                    <path d="M130,52 q-10,-12 0,-24 q10,-12 0,-22" />
                </g>
                <circle cx="152" cy="126" r="24" fill="none" stroke={INK} strokeWidth="22" />
                <circle cx="152" cy="126" r="24" fill="none" stroke="#ff8a1f" strokeWidth="12" />
                <rect x="36" y="66" width="118" height="132" rx="16" fill="#ff8a1f" stroke={INK} strokeWidth="5" />
                <rect x="50" y="82" width="10" height="72" rx="5" fill="#fff" opacity="0.35" />
                <text x="98" y="152" textAnchor="middle" fontSize="50" fontWeight="800" fill="#fff6e6" letterSpacing="-2">UX</text>
            </>
        ),
    },
    {
        id: 'coin',
        label: 'Sticker: 80+ designers trained',
        w: 200, h: 200,
        pos: { x: 70, y: 80, w: 13, rot: -12 }, mob: { x: 81, y: 85, w: 25, rot: -12 },
        shape: <circle cx="100" cy="100" r="84" />,
        art: (
            <>
                <defs>
                    <radialGradient id="coin-grad" cx="0.35" cy="0.3" r="0.85">
                        <stop offset="0" stopColor="#ffe56b" />
                        <stop offset="0.5" stopColor="#ffa57a" />
                        <stop offset="1" stopColor="#ff6fb5" />
                    </radialGradient>
                </defs>
                <circle cx="100" cy="100" r="84" fill="url(#coin-grad)" />
                <circle cx="100" cy="100" r="71" fill="none" stroke={INK} strokeWidth="2.5" strokeDasharray="2 6" strokeLinecap="round" />
                <text x="100" y="104" textAnchor="middle" fontSize="56" fontWeight="800" fill={INK} letterSpacing="-3">80+</text>
                <text x="100" y="128" textAnchor="middle" fontSize="13" fontWeight="800" fill={INK} letterSpacing="2">DESIGNERS</text>
                <text x="100" y="145" textAnchor="middle" fontSize="13" fontWeight="800" fill={INK} letterSpacing="2">TRAINED</text>
            </>
        ),
    },
    {
        id: 'label',
        label: 'Label-maker tape: Design Engineer',
        w: 330, h: 78, cut: 0, backing: '#cf2b2b',
        pos: { x: 20, y: 86, w: 25, rot: 3 }, mob: { x: 44, y: 93, w: 52, rot: 3 },
        shape: <rect x="6" y="9" width="318" height="60" rx="3" />,
        art: (
            <>
                <rect x="6" y="9" width="318" height="60" rx="3" fill="#cf2b2b" />
                <text x="165" y="49.5" textAnchor="middle" fontSize="22" fontWeight="800" letterSpacing="3" fill="#000" opacity="0.35"
                    dy="0 -1 1 0 -1 1 0 0 1 -1 0 1 -1 0 1">DESIGN ENGINEER</text>
                <text x="165" y="48" textAnchor="middle" fontSize="22" fontWeight="800" letterSpacing="3" fill="#fbeaea"
                    dy="0 -1 1 0 -1 1 0 0 1 -1 0 1 -1 0 1">DESIGN ENGINEER</text>
            </>
        ),
    },
];

const REST = { fx: 0.28, fy: 0.18 };
const clamp01 = (n) => Math.min(1, Math.max(0, n));

function Sticker({ s, index, inView, z, onLift, boardRef, reduceMotion }) {
    const ref = useRef(null);
    const [settled, setSettled] = useState(reduceMotion);
    const tilt = { stiffness: 260, damping: 18 };
    const rotateX = useSpring(0, tilt);
    const rotateY = useSpring(0, tilt);
    const lean = useSpring(0, { stiffness: 180, damping: 14 });

    const cut = s.cut ?? 16;
    const backing = s.backing ?? CREAM;

    const track = (e) => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const fx = clamp01((e.clientX - r.left) / r.width);
        const fy = clamp01((e.clientY - r.top) / r.height);
        el.style.setProperty('--fx', fx.toFixed(3));
        el.style.setProperty('--fy', fy.toFixed(3));
        el.style.setProperty('--glare', '1');
        if (!reduceMotion) {
            rotateY.set((fx - 0.5) * 24);
            rotateX.set(-(fy - 0.5) * 24);
        }
    };

    const rest = () => {
        const el = ref.current;
        if (el) {
            el.style.removeProperty('--fx');
            el.style.removeProperty('--fy');
            el.style.removeProperty('--glare');
        }
        rotateX.set(0);
        rotateY.set(0);
    };

    // Light moves across the sticker as the pointer does; the sheen drifts the other way
    const glareMove = { transform: `translate(calc((var(--fx) - 0.5) * ${s.w}px), calc((var(--fy) - 0.5) * ${s.h}px))` };
    const sheenMove = { transform: `translate(calc((var(--fx) - 0.5) * ${-s.w * 0.7}px), calc((var(--fy) - 0.5) * ${-s.h * 0.7}px))` };
    const holoMove = { transform: `translate(calc((var(--fx) - 0.5) * ${s.w * 1.6}px), calc((var(--fy) - 0.5) * ${s.h * 0.8}px))` };
    const big = { x: -s.w, y: -s.h, width: s.w * 3, height: s.h * 3 };

    return (
        <Motion.div
            ref={ref}
            className="sticker"
            role="img"
            aria-label={s.label}
            style={{
                '--x': s.pos.x, '--y': s.pos.y, '--w': s.pos.w,
                '--xm': s.mob.x, '--ym': s.mob.y, '--wm': s.mob.w,
                '--fx': REST.fx, '--fy': REST.fy,
                zIndex: z,
                rotateX, rotateY, rotateZ: lean,
                transformPerspective: 700,
            }}
            drag
            dragConstraints={boardRef}
            dragElastic={0.12}
            dragTransition={{ power: 0.15, timeConstant: 180, bounceStiffness: 500, bounceDamping: 22 }}
            initial={reduceMotion ? false : { opacity: 0, scale: 1.6, rotate: s.pos.rot + 16 }}
            animate={inView ? { opacity: 1, scale: 1, rotate: s.pos.rot } : undefined}
            transition={settled
                ? { type: 'spring', stiffness: 400, damping: 24 }
                : { type: 'spring', stiffness: 520, damping: 22, mass: 0.9, delay: 0.1 + index * 0.08 }}
            onAnimationComplete={() => setSettled(true)}
            whileHover={{ scale: 1.04 }}
            whileDrag={{ scale: 1.1 }}
            onPointerDown={() => onLift(s.id)}
            onPointerMove={track}
            onPointerLeave={rest}
            onDrag={(_, info) => { if (!reduceMotion) lean.set(Math.max(-14, Math.min(14, info.velocity.x / 70))); }}
            onDragEnd={() => lean.set(0)}
        >
            <svg viewBox={`0 0 ${s.w} ${s.h}`} aria-hidden="true">
                <defs>
                    <mask id={`stk-mask-${s.id}`} maskUnits="userSpaceOnUse" x={big.x} y={big.y} width={big.width} height={big.height}>
                        <g fill="#fff" stroke="#fff" strokeWidth={cut} strokeLinejoin="round">{s.shape}</g>
                    </mask>
                </defs>

                <g filter="url(#stk-grain)">
                    {/* the cut edge, a hair darker than the vinyl */}
                    {cut > 0 && (
                        <g fill="#d9cfbd" stroke="#d9cfbd" strokeWidth={cut + 2.5} strokeLinejoin="round">{s.shape}</g>
                    )}
                    <g fill={backing} stroke={backing} strokeWidth={cut} strokeLinejoin="round">{s.shape}</g>
                    {s.art}
                </g>

                <g mask={`url(#stk-mask-${s.id})`} className="sticker-light">
                    {s.holo && (
                        <rect {...big} fill="url(#stk-holo)" className="sticker-holo" style={holoMove} />
                    )}
                    {s.ink && <g filter="url(#stk-grain)">{s.ink}</g>}
                    <rect {...big} fill="url(#stk-sheen)" className="sticker-sheen" style={sheenMove} />
                    <rect {...big} fill="url(#stk-glow)" className="sticker-glow" style={glareMove} />
                    <rect {...big} fill="url(#stk-spec)" className="sticker-spec" style={glareMove} />
                </g>
            </svg>
        </Motion.div>
    );
}

export default function StickerBoard() {
    const reduceMotion = useReducedMotionPreference();
    const boardRef = useRef(null);
    const inView = useInView(boardRef, { once: true, amount: 0.35 });
    const [stack, setStack] = useState(() => STICKERS.map((s) => s.id));
    const [round, setRound] = useState(0);

    const lift = (id) => setStack((prev) => (prev[prev.length - 1] === id ? prev : [...prev.filter((x) => x !== id), id]));
    const tidy = () => {
        setStack(STICKERS.map((s) => s.id));
        setRound((r) => r + 1);
    };

    return (
        <div className="sticker-wall">
            <div className="sticker-board" ref={boardRef} role="group" aria-label="Sticker collection. Drag the stickers to move them.">
                <svg className="sticker-defs" aria-hidden="true" focusable="false">
                    <defs>
                        {/* Vinyl grain plus a faint bumpy specular, clipped to each sticker */}
                        <filter id="stk-grain" x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
                            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="7" result="noise" />
                            <feColorMatrix in="noise" type="saturate" values="0" result="mono" />
                            <feComponentTransfer in="mono" result="grain">
                                <feFuncR type="linear" slope="0.32" intercept="0.8" />
                                <feFuncG type="linear" slope="0.32" intercept="0.8" />
                                <feFuncB type="linear" slope="0.32" intercept="0.8" />
                            </feComponentTransfer>
                            <feComposite in="grain" in2="SourceAlpha" operator="in" result="grainIn" />
                            <feBlend in="SourceGraphic" in2="grainIn" mode="multiply" result="printed" />
                            <feSpecularLighting in="noise" surfaceScale="1.4" specularConstant="0.5" specularExponent="20" lightingColor="#ffffff" result="spec">
                                <feDistantLight azimuth="225" elevation="52" />
                            </feSpecularLighting>
                            <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn" />
                            <feComposite in="printed" in2="specIn" operator="arithmetic" k1="0" k2="1" k3="0.18" k4="0" />
                        </filter>
                        <radialGradient id="stk-glow" cx="0.5" cy="0.5" r="0.5">
                            <stop offset="0" stopColor="#fff" stopOpacity="0.7" />
                            <stop offset="0.3" stopColor="#fff" stopOpacity="0" />
                        </radialGradient>
                        <radialGradient id="stk-spec" cx="0.5" cy="0.5" r="0.5">
                            <stop offset="0" stopColor="#fff" stopOpacity="0.65" />
                            <stop offset="0.07" stopColor="#fff" stopOpacity="0.12" />
                            <stop offset="0.12" stopColor="#fff" stopOpacity="0" />
                        </radialGradient>
                        <linearGradient id="stk-sheen" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0.43" stopColor="#fff" stopOpacity="0" />
                            <stop offset="0.48" stopColor="#fff" stopOpacity="0.28" />
                            <stop offset="0.5" stopColor="#fff" stopOpacity="0.08" />
                            <stop offset="0.53" stopColor="#fff" stopOpacity="0.2" />
                            <stop offset="0.58" stopColor="#fff" stopOpacity="0" />
                        </linearGradient>
                        <linearGradient id="stk-holo" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="90" y2="60" spreadMethod="reflect">
                            <stop offset="0" stopColor="#ff5f9e" />
                            <stop offset="0.2" stopColor="#ffd25f" />
                            <stop offset="0.4" stopColor="#7dff9b" />
                            <stop offset="0.6" stopColor="#5fd8ff" />
                            <stop offset="0.8" stopColor="#9b7bff" />
                            <stop offset="1" stopColor="#ff5fd8" />
                        </linearGradient>
                    </defs>
                </svg>

                {STICKERS.map((s, i) => (
                    <Sticker
                        key={`${s.id}-${round}`}
                        s={s}
                        index={i}
                        inView={inView}
                        z={stack.indexOf(s.id) + 1}
                        onLift={lift}
                        boardRef={boardRef}
                        reduceMotion={reduceMotion}
                    />
                ))}

                <p className="sticker-hint" aria-hidden="true">go on, peel one off</p>
                <button type="button" className="sticker-tidy" onClick={tidy}>
                    <RotateCcw size={14} aria-hidden="true" /> Tidy up
                </button>
            </div>
        </div>
    );
}
