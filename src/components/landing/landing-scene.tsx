import type { CSSProperties } from "react";

/** The same sky on every render: a tiny seeded generator, so server and client agree. */
function makeStars(count: number) {
  let seed = 11;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  return Array.from({ length: count }, () => {
    const big = rnd() < 0.12;
    return {
      left: `${(rnd() * 100).toFixed(2)}%`,
      top: `${(rnd() * 100).toFixed(2)}%`,
      size: big ? 2 : 1,
      opacity: Number((0.2 + rnd() * 0.6).toFixed(2)),
      delay: `${(rnd() * 5).toFixed(2)}s`,
    };
  });
}

const STARS = makeStars(80);

/** Night sky with the sun rising behind a planet's rim. Decoration only. */
export function DawnScene() {
  return (
    <div aria-hidden="true">
      <div className="lp-stars">
        {STARS.map((s, i) => (
          <span
            key={i}
            className="lp-star"
            style={
              {
                left: s.left,
                top: s.top,
                width: s.size,
                height: s.size,
                animationDelay: s.delay,
                "--o": s.opacity,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <div className="lp-dawn" />
      <div className="lp-haze" />
      <div className="lp-planet" />
      <div className="lp-streak" />
      <div className="lp-flare" />
    </div>
  );
}
