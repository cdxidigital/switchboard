'use client';

type Person = { number: number; name: string; seen: number };
export default function Office({
  agents,
  active,
  online,
  dial,
}: {
  agents: Person[];
  active: number[];
  online: (l: Person) => boolean;
  dial: (n: number) => void;
}) {
  return (
    <div className="office">
      <div className="floor">
        <svg
          viewBox="0 0 960 260"
          aria-label="Office with four workstations and a shared conference table"
        >
          <defs>
            <pattern
              id="tiles"
              width="48"
              height="48"
              patternUnits="userSpaceOnUse"
            >
              <rect width="48" height="48" stroke="#385650" fill="#284640" />
            </pattern>
            <g id="desk">
              <rect
                x="-73"
                y="-23"
                width="146"
                height="62"
                rx="8"
                fill="#142f2c"
              />
              <rect
                x="-73"
                y="-28"
                width="146"
                height="58"
                rx="8"
                fill="#b7855e"
              />
              <rect
                x="-73"
                y="-32"
                width="146"
                height="56"
                rx="8"
                fill="#eac79d"
              />
              <rect
                x="-58"
                y="-42"
                width="55"
                height="37"
                rx="5"
                fill="#122c2e"
                stroke="#87928e"
                strokeWidth="3"
              />
              <path
                d="M-49 -31h25m-25 7h15m-15 7h33"
                stroke="#80d6af"
                strokeWidth="3"
              />
              <rect
                x="-54"
                y="3"
                width="48"
                height="13"
                rx="2"
                fill="#fff5e5"
              />
              <circle cx="47" cy="-12" r="9" fill="#fff" />
              <circle cx="47" cy="-12" r="6" fill="#815435" />
            </g>
            <g id="plant">
              <circle r="22" fill="#162f28" />
              {[0, 60, 120, 180, 240, 300].map((r) => (
                <ellipse
                  key={r}
                  cy="-13"
                  rx="8"
                  ry="16"
                  fill={r % 120 ? '#68a671' : '#388059'}
                  transform={'rotate(' + r + ')'}
                />
              ))}
            </g>
          </defs>
          <rect
            x="24"
            y="10"
            width="912"
            height="238"
            rx="12"
            fill="url(#tiles)"
            stroke="#68837b"
            strokeWidth="5"
          />
          <path
            d="M296 10v78m0 82v78m368-238v78m0 82v78M24 128h190m532 0h190"
            stroke="#79938b"
            strokeWidth="7"
          />
          {[64, 896].map((x) =>
            [50, 204].map((y) => <use href="#plant" x={x} y={y} key={x + y} />),
          )}
          <rect
            x="339"
            y="45"
            width="282"
            height="170"
            fill="#203835"
            rx="72"
            stroke="#54766a"
            strokeDasharray="4 4"
          />
          <rect
            x="374"
            y="80"
            width="212"
            height="110"
            rx="53"
            fill="#122523"
          />
          <rect
            x="374"
            y="72"
            width="212"
            height="110"
            rx="53"
            fill="#b66239"
            stroke="#efad76"
            strokeWidth="5"
          />
          <text
            x="480"
            y="125"
            textAnchor="middle"
            fill="white"
            fontWeight="bold"
            fontSize="27"
          >
            411
          </text>
          <text
            x="480"
            y="147"
            textAnchor="middle"
            fill="white"
            fontSize="12"
            letterSpacing="2"
          >
            BOARDROOM
          </text>
          {[0, 1, 2, 3].map((i) => (
            <use
              key={i}
              href="#desk"
              x={i < 2 ? 155 : 787}
              y={i % 2 ? 192 : 74}
            />
          ))}
          {agents.slice(0, 4).map((l, i) => {
            const here = online(l) && active.includes(l.number);
            const x = here ? (i < 2 ? 408 : 552) : i < 2 ? 169 : 801;
            const y = here ? (i % 2 ? 190 : 62) : i % 2 ? 186 : 68;
            return (
              <g
                key={l.number}
                style={{
                  transform: 'translate(' + x + 'px,' + y + 'px)',
                  transition: 'transform 1.1s ease',
                  opacity: online(l) ? 1 : 0.52,
                }}
              >
                <ellipse cy="19" rx="23" ry="9" fill="#10272488" />
                <g fill={['#bfabff', '#87c1ff', '#ff956c', '#77ebc4'][i]}>
                  <rect x="-15" y="0" width="30" height="22" rx="8" />
                  <rect
                    x="-22"
                    y="-25"
                    width="44"
                    height="35"
                    rx="12"
                    stroke="#253735"
                    strokeWidth="2"
                  />
                </g>
                <rect
                  x="-15"
                  y="-17"
                  width="30"
                  height="19"
                  rx="8"
                  fill="#16302e"
                />
                <path d="M-6 -12v8m12-8v8" stroke="white" strokeWidth="4" />
                <rect
                  x="-47"
                  y="23"
                  width="94"
                  height="23"
                  rx="7"
                  fill="#112926"
                />
                <text y="40" textAnchor="middle" fill="white" fontSize="16">
                  {l.name.slice(0, 10)}
                </text>
              </g>
            );
          })}
        </svg>
        <button aria-label="Dial boardroom" onClick={() => dial(411)} />
        {agents.slice(0, 4).map((a, i) => (
          <button
            key={i}
            aria-label={'Dial ' + a.name}
            style={
              online(a) && active.includes(a.number)
                ? {
                    left: i < 2 ? '37%' : '53%',
                    top: i % 2 ? '59%' : '9%',
                    width: '10%',
                    height: '32%',
                  }
                : { left: i < 2 ? '9%' : '74%', top: i % 2 ? '53%' : '4%' }
            }
            onClick={() => dial(a.number)}
          />
        ))}
      </div>
    </div>
  );
}
