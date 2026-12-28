export default function Campus() {
  return (
    <svg className="home-campus" viewBox="0 0 600 450" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".18" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
        </linearGradient>
        <g id="window">
          <rect width="32" height="48" rx="3" fill="#fff" />
          <path fill="currentColor" d="M3 3h26v40H3z" />
          <path fill="#fff" opacity=".36" d="M3 3h26L3 34z" />
          <path stroke="#fff" strokeWidth="2" d="M16 3v40M3 16h26" />
          <path stroke="#96aecb" strokeWidth="4" d="M-2 47h36" />
        </g>
        <g id="tree">
          <path d="M-6 2h12l-3-78h-6z" fill="#365673" />
          <ellipse cy="-86" rx="31" ry="66" fill="#42b69a" />
          <path d="M0-152a31 66 0 0 1 0 132z" fill="#16867d" />
          <path d="M0-16v-82m0 43-14-18m14 8 16-24" fill="none" stroke="#28645e" strokeWidth="3" />
        </g>
      </defs>
      <rect x="47" y="36" width="506" height="356" rx="178" fill="url(#sky)" />
      <circle cx="438" cy="111" r="58" fill="#ffca65" />
      <path fill="white" d="M60 143q0-20 25-20a35 35 0 0 1 68 0q24 0 24 20zm344 0q0-14 19-14a27 27 0 0 1 53 0q23 0 23 14z" />
      <path d="M170 86q10-3 17 7 6-11 17-11m154 41q8-3 14 5 4-8 12-9" fill="none" stroke="#466380" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="300" cy="369" rx="279" ry="37" fill="#a6debc" />
      <path d="M254 361h92l63 49q-106 12-218 0z" fill="#dfebf4" />
      <use href="#tree" transform="translate(97 344) scale(1.15)" />
      <use href="#tree" transform="translate(507 345) scale(1.2)" />
      <rect x="108" y="202" width="384" height="153" fill="#d8e6f4" />
      <path d="M93 216l26-44h362l26 44z" fill="currentColor" />
      <path stroke="#193763" strokeWidth="8" d="M93 216h414" />
      {[126, 174, 394, 442].map(x => (
        <g key={x}>
          <use href="#window" x={x} y="230" />
          <use href="#window" x={x} y="290" />
        </g>
      ))}
      <path stroke="#16365a" strokeWidth="4" d="M300 125V39" />
      <path d="M302 40q25-13 54 1l-10 13 10 13q-29-13-54 0z" fill="#ff8059" />
      <path d="M221 354V171l79-58 79 58v183z" fill="#fffaf1" />
      <path d="m205 181 95-72 95 72" stroke="#193763" strokeWidth="18" fill="none" strokeLinejoin="round" />
      <path d="m205 175 95-72 95 72" stroke="currentColor" strokeWidth="12" fill="none" strokeLinejoin="round" />
      <circle cx="300" cy="176" r="26" stroke="currentColor" strokeWidth="6" fill="#fff" />
      <path d="M300 159v17l12 7" stroke="#193763" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path fill="#193763" d="M262 354v-60a38 38 0 0 1 76 0v60z" />
      <path fill="#ffbf59" d="M269 354v-58a31 31 0 0 1 62 0v58z" />
      <path stroke="#193763" strokeWidth="4" d="M300 263v90m-33-58h66" />
      <path stroke="#ccd9e8" strokeWidth="14" d="M241 245v105m118-105v105" />
      <path stroke="currentColor" strokeWidth="14" d="M211 238h178M214 355h172" />
      <path stroke="#193763" strokeWidth="9" d="M204 366h192" />
      <use href="#tree" transform="translate(64 362) scale(.8)" />
      <use href="#tree" transform="translate(540 367) scale(.85)" />
      {[98, 133, 177, 422, 465, 504].map((cx, i) => (
        <ellipse key={cx} cx={cx} cy="354" rx="27" ry={i % 2 ? 19 : 14} fill={i % 2 ? '#23897a' : '#53bc90'} />
      ))}
    </svg>
  )
}
