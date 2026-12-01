import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';

type ReactionMoodKey = 'good' | 'moderate' | 'sensitive' | 'unhealthy' | 'hazardous';

interface ReactionProfile {
  title: string;
  reactionLabel: string;
  defaultMaskOn: boolean;
  particleColor: string;
  hazeOpacity: number;
}

const REACTION_PROFILES: Record<ReactionMoodKey, ReactionProfile> = {
  good: {
    title: 'Crisp & Energized',
    reactionLabel: 'Breathing easy',
    defaultMaskOn: false,
    particleColor: '#0D9488',
    hazeOpacity: 0.16,
  },
  moderate: {
    title: 'Watchful & Cautious',
    reactionLabel: 'Mild haze detected',
    defaultMaskOn: false,
    particleColor: '#D97706',
    hazeOpacity: 0.28,
  },
  sensitive: {
    title: 'Guarded & Masked',
    reactionLabel: 'Wearing N95 respirator',
    defaultMaskOn: true,
    particleColor: '#EA580C',
    hazeOpacity: 0.42,
  },
  unhealthy: {
    title: 'Strained & Coughing',
    reactionLabel: 'Coughing · Mask sealed',
    defaultMaskOn: true,
    particleColor: '#E11D48',
    hazeOpacity: 0.54,
  },
  hazardous: {
    title: 'Distressed & Shielded',
    reactionLabel: 'Heavy particulate haze',
    defaultMaskOn: true,
    particleColor: '#9F1239',
    hazeOpacity: 0.66,
  },
};

function mapUsAqiToMoodKey(usAqi: number): ReactionMoodKey {
  if (usAqi <= 50) return 'good';
  if (usAqi <= 100) return 'moderate';
  if (usAqi <= 150) return 'sensitive';
  if (usAqi <= 200) return 'unhealthy';
  return 'hazardous';
}

interface AnimatedGirl2DProps {
  cityName: string;
  liveUsAqi: number;
}

export function AnimatedGirl2D({ cityName, liveUsAqi }: AnimatedGirl2DProps) {
  const activeMoodKey = useMemo(() => mapUsAqiToMoodKey(liveUsAqi), [liveUsAqi]);
  const [isBlinking, setIsBlinking] = useState(false);

  const activeProfile = REACTION_PROFILES[activeMoodKey];
  const isMaskOn = activeProfile.defaultMaskOn;

  // Natural blinking timer
  useEffect(() => {
    let timeoutId: number | undefined;
    const interval = window.setInterval(() => {
      setIsBlinking(true);
      timeoutId = window.setTimeout(() => setIsBlinking(false), 150);
    }, 3600);
    return () => {
      window.clearInterval(interval);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, []);

  const isCoughing =
    activeMoodKey === 'sensitive' ||
    activeMoodKey === 'unhealthy' ||
    activeMoodKey === 'hazardous';

  const isShielding = activeMoodKey === 'hazardous';
  const isChecking = activeMoodKey === 'moderate';
  const isHappy = activeMoodKey === 'good';

  // Subtle airborne particulates orbiting cleanly around the unboxed character
  const particles = [
    { cx: 82, cy: 64, r: 2.1, delay: 0 },
    { cx: 92, cy: 148, r: 1.9, delay: 0.4 },
    { cx: 118, cy: 42, r: 1.7, delay: 0.9 },
    { cx: 224, cy: 58, r: 2.2, delay: 0.2 },
    { cx: 238, cy: 126, r: 2.4, delay: 0.7 },
    { cx: 232, cy: 188, r: 1.9, delay: 1.1 },
    { cx: 88, cy: 202, r: 2.0, delay: 0.5 },
  ];

  return (
    <div
      role="img"
      aria-label={`2D atmospheric character reacting live to ${cityName}: ${activeProfile.title}`}
      className="flex flex-col items-center justify-center select-none"
    >
      <svg
        viewBox="62 34 196 226"
        className="h-[232px] w-[202px] overflow-visible"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Ground Contact Shadow beneath her planted foot */}
        <ellipse
          cx="170"
          cy="247"
          rx="34"
          ry="6"
          fill="rgba(15, 23, 42, 0.14)"
        />

        {/* ================= 2D CHARACTER (Faithful to attached illustration) ================= */}
        <motion.g
          animate={{
            y: isHappy
              ? [0, -3.5, 0]
              : isCoughing
                ? [0, 2, 0, 1.2, 0]
                : [0, -1, 0],
            rotate: isShielding ? -2 : isCoughing ? 1.5 : 0,
          }}
          transition={{
            repeat: Infinity,
            duration: isHappy ? 2.2 : isCoughing ? 1.6 : 2.8,
            ease: 'easeInOut',
          }}
          style={{ transformOrigin: '165px 245px' }}
        >
          {/* ---- VIEWER'S LEFT LEG (bent playfully back in Good air, lowered when unwell) ---- */}
          <motion.g
            animate={{
              rotate: isHappy ? 0 : -24,
              x: isHappy ? 0 : 12,
              y: isHappy ? 0 : 8,
            }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            style={{ transformOrigin: '154px 195px' }}
          >
            <path
              d="M150 188 L138 214 L117 219"
              fill="none"
              stroke="#F7BC93"
              strokeWidth="11.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M150 188 L143 203"
              fill="none"
              stroke="#E29E78"
              strokeWidth="11.5"
              strokeLinecap="round"
            />
            <path
              d="M126 217 L111 220"
              fill="none"
              stroke="#EE7991"
              strokeWidth="11.8"
              strokeLinecap="round"
            />
            <g transform="translate(107, 219) rotate(-52)">
              <rect x="-11" y="6" width="24" height="5" rx="2.5" fill="#E5E7EB" />
              <path d="M-10 6 C-10 -4, 4 -5, 11 2 L12 6 Z" fill="#4B2F6E" />
              <path d="M7 2 C10 2, 12 4, 12 6 L7 6 Z" fill="#FFFFFF" />
              <line x1="-2" y1="0" x2="1" y2="5.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="2.5" y1="0.5" x2="5.5" y2="5.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          </motion.g>

          {/* ---- VIEWER'S RIGHT LEG (planted firmly on ground) ---- */}
          <g>
            <path
              d="M174 190 L175 236"
              fill="none"
              stroke="#F7BC93"
              strokeWidth="11.5"
              strokeLinecap="round"
            />
            <path
              d="M174 190 L174.5 204"
              fill="none"
              stroke="#E29E78"
              strokeWidth="11.5"
              strokeLinecap="round"
            />
            <rect x="169" y="218" width="12" height="19" rx="2" fill="#EE7991" />
            <line x1="169" y1="220" x2="181" y2="220" stroke="#D85B76" strokeWidth="1.5" />
            <g transform="translate(179, 237)">
              <rect x="-11" y="5" width="27" height="4.5" rx="2.2" fill="#E5E7EB" />
              <path
                d="M-10 5 L-10 -3 C-10 -4, -3 -4, 1 0 C5 0, 14 1, 15 5 Z"
                fill="#4B2F6E"
              />
              <path d="M9 2 C13 2, 15 3.5, 15 5 L9 5 Z" fill="#FFFFFF" />
              <line x1="-1" y1="-0.5" x2="2" y2="4.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="3.5" y1="0.2" x2="6.2" y2="4.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          </g>

          {/* ---- STATIONARY LEFT ARM & HAND (natural pose matching photo) ---- */}
          <g>
            <path
              d="M138 138 L112 162"
              fill="none"
              stroke="#F7BC93"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <path
              d="M138 138 L128 147"
              fill="none"
              stroke="#DE9872"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <g transform="translate(109, 165) rotate(42)">
              <ellipse cx="0" cy="0" rx="5.5" ry="4.5" fill="#F7BC93" />
              <path d="M-4 1 L-9 4 M-2 3 L-6 8 M1 3 L-1 9 M4 2 L5 7" stroke="#F7BC93" strokeWidth="2.4" strokeLinecap="round" />
            </g>
            <path
              d="M144 126 C135 128, 128 136, 124 142 L138 151 L148 140 Z"
              fill="#EE6983"
            />
            <path d="M126 142 L137 149" stroke="#C94A65" strokeWidth="1.5" strokeLinecap="round" />
          </g>

          {/* ---- STATIONARY RIGHT ARM & HAND (natural pose matching photo) ---- */}
          <g>
            <path
              d="M190 138 L216 162"
              fill="none"
              stroke="#F7BC93"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <path
              d="M190 138 L200 147"
              fill="none"
              stroke="#DE9872"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <g transform="translate(219, 165) rotate(-42)">
              <ellipse cx="0" cy="0" rx="5.5" ry="4.5" fill="#F7BC93" />
              <path d="M4 1 L9 4 M2 3 L6 8 M-1 3 L1 9 M-4 2 L-5 7" stroke="#F7BC93" strokeWidth="2.4" strokeLinecap="round" />
            </g>
            <path
              d="M184 126 C193 128, 200 136, 204 142 L190 151 L180 140 Z"
              fill="#EE6983"
            />
            <path d="M202 142 L191 149" stroke="#C94A65" strokeWidth="1.5" strokeLinecap="round" />
          </g>

          {/* ---- DEEP PLUM PLEATED SKIRT ---- */}
          <g>
            <path
              d="M144 170 L186 170 L195 204 C178 212, 134 210, 120 198 Z"
              fill="#482D65"
            />
            <path d="M150 171 L133 201" stroke="#311C47" strokeWidth="1.8" />
            <path d="M158 171 L149 206" stroke="#311C47" strokeWidth="1.8" />
            <path d="M167 171 L166 208" stroke="#311C47" strokeWidth="1.8" />
            <path d="M176 171 L182 206" stroke="#311C47" strokeWidth="1.8" />
            <path d="M182 171 L191 203" stroke="#5E3C82" strokeWidth="2.5" opacity="0.6" />
            <path
              d="M143 171 Q 165 176 187 171"
              fill="none"
              stroke="#29163D"
              strokeWidth="2.2"
            />
          </g>

          {/* ---- CORAL-PINK T-SHIRT TORSO ---- */}
          <g>
            <path
              d="M146 124 C156 129, 174 129, 184 124 L189 170 C176 175, 152 175, 141 169 Z"
              fill="#EE6983"
            />
            <path
              d="M153 125 Q 165 135 177 125"
              fill="none"
              stroke="#C94A65"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M146 144 Q 152 148 148 153"
              fill="none"
              stroke="#C94A65"
              strokeWidth="1.3"
              strokeLinecap="round"
              opacity="0.7"
            />
            <path
              d="M184 145 Q 178 149 182 155"
              fill="none"
              stroke="#C94A65"
              strokeWidth="1.3"
              strokeLinecap="round"
              opacity="0.7"
            />
          </g>

          {/* ---- NECK ---- */}
          <path
            d="M158 112 L158 126 Q 165 131 172 126 L172 112 Z"
            fill="#F7BC93"
          />
          <path
            d="M158 114 Q 165 121 172 114 L172 118 Q 165 124 158 118 Z"
            fill="#DF9873"
          />

          {/* ---- HEAD & FLOWING HAIR GROUP ---- */}
          <motion.g
            animate={{
              rotate: isCoughing
                ? [0, 3.5, 0]
                : isShielding
                  ? -3
                  : [0, 1.2, 0],
            }}
            transition={{
              repeat: Infinity,
              duration: isCoughing ? 1.6 : 3.2,
              ease: 'easeInOut',
            }}
            style={{ transformOrigin: '165px 114px' }}
          >
            {/* Back Sweeping Flowing Hair Silhouette */}
            <motion.g
              animate={{
                rotate: isHappy ? [-1.5, 1.8, -1.5] : [-0.6, 0.8, -0.6],
              }}
              transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut' }}
              style={{ transformOrigin: '168px 66px' }}
            >
              <path
                d="M168 41 C195 41, 206 60, 204 86 C203 102, 190 112, 166 115 C144 117, 126 123, 114 123 C118 119, 120 115, 115 114 C101 116, 89 114, 83 111 C91 107, 94 103, 86 102 C75 101, 70 94, 78 88 C98 76, 114 60, 125 50 C138 41, 154 41, 168 41 Z"
                fill="#1A1516"
              />
              <path
                d="M155 46 C132 54, 114 78, 86 94"
                fill="none"
                stroke="#3E302F"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path
                d="M159 51 C138 64, 121 88, 92 103"
                fill="none"
                stroke="#3E302F"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <path
                d="M140 82 C128 96, 118 106, 102 110"
                fill="none"
                stroke="#3E302F"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </motion.g>

            {/* Ears */}
            <ellipse cx="129" cy="91" rx="6.5" ry="7.5" fill="#F7BC93" />
            <path d="M127 88 Q 130 91 128 94" fill="none" stroke="#D98F6C" strokeWidth="1.3" strokeLinecap="round" />
            <ellipse cx="201" cy="89" rx="6.5" ry="7.5" fill="#F7BC93" />
            <path d="M203 86 Q 200 89 202 92" fill="none" stroke="#D98F6C" strokeWidth="1.3" strokeLinecap="round" />

            {/* Face Contour */}
            <path
              d="M132 76 C132 55, 198 55, 198 76 C199 98, 186 115, 165 115 C144 115, 131 98, 132 76 Z"
              fill="#F7BC93"
            />

            {/* Center-Parted Front Hairline & Side Swept Locks */}
            <path
              d="M167 52 C156 68, 142 78, 129 86 C129 66, 144 46, 167 45 C189 46, 203 62, 202 84 C190 78, 177 67, 167 52 Z"
              fill="#1A1516"
            />
            <path
              d="M168 48 C179 58, 190 67, 198 74"
              fill="none"
              stroke="#3E302F"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M164 48 C153 59, 142 69, 133 76"
              fill="none"
              stroke="#3E302F"
              strokeWidth="1.4"
              strokeLinecap="round"
            />

            {/* Soft Rosy Cheeks */}
            <ellipse cx="141" cy="96" rx="8.5" ry="6.2" fill="#F19483" opacity="0.56" />
            <ellipse cx="190" cy="95" rx="8.5" ry="6.2" fill="#F19483" opacity="0.56" />

            {/* Eyebrows */}
            <path
              d={
                isHappy
                  ? 'M143 74 Q 150 71 156 74'
                  : isChecking
                    ? 'M143 75 Q 150 73 156 75'
                    : 'M143 76 L 156 73'
              }
              fill="none"
              stroke="#1A1516"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d={
                isHappy
                  ? 'M175 74 Q 182 71 188 74'
                  : isChecking
                    ? 'M175 74 Q 182 72 188 74'
                    : 'M175 73 L 188 76'
              }
              fill="none"
              stroke="#1A1516"
              strokeWidth="2.4"
              strokeLinecap="round"
            />

            {/* Big Expressive Eyes */}
            {isBlinking ? (
              <>
                <path d="M142 86 Q 150 90 158 86" fill="none" stroke="#1A1516" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M173 86 Q 181 90 189 86" fill="none" stroke="#1A1516" strokeWidth="2.4" strokeLinecap="round" />
              </>
            ) : (
              <>
                <g>
                  <ellipse cx="150" cy="85" rx="8.5" ry={isCoughing || isShielding ? 5.8 : 7.8} fill="#FFFFFF" />
                  <circle cx="150.5" cy="85.2" r={isCoughing || isShielding ? 5 : 6.2} fill="#181314" />
                  <circle cx="148.2" cy="83" r="2.1" fill="#FFFFFF" />
                  <circle cx="153" cy="87.5" r="0.9" fill="#FFFFFF" />
                  <path
                    d={
                      isCoughing || isShielding
                        ? 'M141 83 Q 150 78 159 83'
                        : 'M140.5 84 Q 150 75 159 83'
                    }
                    fill="none"
                    stroke="#1A1516"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                </g>
                <g>
                  <ellipse cx="181" cy="85" rx="8.5" ry={isCoughing || isShielding ? 5.8 : 7.8} fill="#FFFFFF" />
                  <circle cx="180.5" cy="85.2" r={isCoughing || isShielding ? 5 : 6.2} fill="#181314" />
                  <circle cx="178.2" cy="83" r="2.1" fill="#FFFFFF" />
                  <circle cx="183" cy="87.5" r="0.9" fill="#FFFFFF" />
                  <path
                    d={
                      isCoughing || isShielding
                        ? 'M172 83 Q 181 78 190 83'
                        : 'M172 83 Q 181 75 190.5 84'
                    }
                    fill="none"
                    stroke="#1A1516"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                </g>
              </>
            )}

            {/* Cute Small Rounded Nose */}
            <path
              d="M164.5 88 L164 93.5 Q 166.5 95.5 168.5 93"
              fill="none"
              stroke="#B86B4E"
              strokeWidth="1.5"
              strokeLinecap="round"
            />

            {/* Mouth */}
            {!isMaskOn && (
              <path
                d={
                  isHappy
                    ? 'M160 101 Q 166 106 172 101'
                    : isChecking
                      ? 'M161 103 Q 166 102 171 103'
                      : 'M160 105 Q 166 100 172 105'
                }
                fill="none"
                stroke="#6A332B"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            )}

            {/* Protective N95 Mask Overlay (auto-worn when AQI > 100) */}
            {isMaskOn && (
              <motion.g
                initial={{ scale: 0.75, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.25 }}
                style={{ transformOrigin: '165px 102px' }}
              >
                <path d="M132 91 Q 140 97 148 98" fill="none" stroke="#CBD5E1" strokeWidth="1.8" />
                <path d="M198 89 Q 190 96 182 98" fill="none" stroke="#CBD5E1" strokeWidth="1.8" />
                <path
                  d="M146 95 Q 165 86 184 95 L182 110 Q 165 117 148 110 Z"
                  fill="#F8FAFC"
                  stroke="#94A3B8"
                  strokeWidth="1.3"
                />
                <path
                  d="M159 92 Q 165 90 171 92"
                  fill="none"
                  stroke="#64748B"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <line x1="165" y1="92" x2="165" y2="112" stroke="#E2E8F0" strokeWidth="1.1" />
              </motion.g>
            )}

            {/* Cough Air Puffs when coughing */}
            {isCoughing && (
              <motion.g
                animate={{ x: [0, 12], opacity: [0.85, 0] }}
                transition={{ repeat: Infinity, duration: 1.6, ease: 'easeOut' }}
              >
                <path
                  d="M188 103 Q 196 99 201 103"
                  fill="none"
                  stroke="#E11D48"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path
                  d="M191 109 Q 199 107 204 111"
                  fill="none"
                  stroke="#E11D48"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </motion.g>
            )}
          </motion.g>
        </motion.g>

        {/* Drifting Airborne Particulates */}
        {particles.map((p, idx) => (
          <motion.circle
            key={idx}
            cx={p.cx}
            cy={p.cy}
            r={isHappy ? p.r * 0.75 : p.r * 1.1}
            fill={activeProfile.particleColor}
            initial={{ opacity: 0.12 }}
            animate={{
              cx: [p.cx, p.cx + 12, p.cx],
              cy: [p.cy, p.cy - 8, p.cy],
              opacity: [
                activeProfile.hazeOpacity * 0.65,
                activeProfile.hazeOpacity,
                activeProfile.hazeOpacity * 0.65,
              ],
            }}
            transition={{
              repeat: Infinity,
              duration: 3.2 + (idx % 3) * 0.9,
              delay: p.delay,
              ease: 'easeInOut',
            }}
          />
        ))}
      </svg>

      {/* Unboxed Live Reaction Caption */}
      <p className="mt-2.5 text-center text-xs text-slate-600">
        <span className="font-semibold text-slate-900">{activeProfile.title}</span>
        <span className="mx-1.5 text-slate-400" aria-hidden="true">·</span>
        <span>{activeProfile.reactionLabel}</span>
      </p>
    </div>
  );
}
