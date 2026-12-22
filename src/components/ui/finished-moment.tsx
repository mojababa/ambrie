import Image from "next/image";

import finished from "./illustrations/moment-finished.svg";

// The bright colours, the same in both themes, with hot pink for the brand.
const colours = ["pink", "lemon", "mint", "lavender", "periwinkle", "rose"];

const pieceCount = 18;

/**
 * The confetti's pieces, fanned out above where they start: where each
 * flies to (px), how far it turns (deg), and its colour and shape. Fixed
 * rather than random, so every finish looks as kind as the last.
 */
const pieces = Array.from({ length: pieceCount }, (_, i) => {
  const angle = ((-165 + (150 * i) / (pieceCount - 1)) * Math.PI) / 180;
  const distance = 80 + ((i * 37) % 50);
  return {
    x: Math.round(Math.cos(angle) * distance),
    y: Math.round(Math.sin(angle) * distance),
    turn: (i % 2 ? 1 : -1) * (180 + ((i * 67) % 360)),
    colour: colours[i % colours.length],
    round: i % 3 === 0,
  };
});

/**
 * The finished moment, for the toast saying a project is finished: a burst
 * of confetti from behind it, once and in under a second (the only
 * confetti in the app). With reduced motion, the design system's
 * `moment-finished` illustration shows above the toast instead. Both are
 * decoration: the toast's words carry the meaning.
 */
export function FinishedMoment() {
  return (
    <>
      <Image
        src={finished}
        alt=""
        data-slot="finished-illustration"
        className="hidden h-[137px] w-[180px] motion-reduce:block"
      />
      {/* Over the toast, which paints on top: the pieces start at its
          middle. */}
      <span
        aria-hidden
        data-slot="confetti"
        className="absolute inset-0 motion-reduce:hidden"
      >
        {pieces.map(({ x, y, turn, colour, round }, i) => (
          <span
            key={i}
            className="absolute top-1/2 left-1/2 h-1.5 w-2.5 animate-confetti data-round:size-2 data-round:rounded-full"
            data-round={round || undefined}
            style={
              {
                backgroundColor: `var(--${colour})`,
                "--confetti-x": `${x}px`,
                "--confetti-y": `${y}px`,
                "--confetti-turn": `${turn}deg`,
              } as React.CSSProperties
            }
          />
        ))}
      </span>
    </>
  );
}
