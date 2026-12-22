// A panoramic theater marquee for the sign-in screen.
export function Cinema() {
  return (
    <svg className="cinema" viewBox="0 0 440 140" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="var(--sky)" />
          <stop offset="1" stopColor="var(--horizon)" />
        </linearGradient>
        <pattern id="windows" width="12" height="10" patternUnits="userSpaceOnUse">
          <path stroke="#ffe0a9" strokeWidth="3" d="M2 4h4" />
        </pattern>
        <pattern id="lights" width="6" height="5" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="2.5" r="1.1" fill="#ffe0a9" />
        </pattern>
      </defs>
      <rect width="440" height="140" fill="url(#sky)" />
      <circle className="sun" cx="321" cy="54" r="31" fill="#ffe7b6" />
      <path fill="#ffe7b6" className="moon" d="M320 19a25 25 0 1 0 26 34a24 24 0 0 1-26-34Z" />
      <path
        stroke="#ffefce"
        d="M70 37h6m-3-3v6m208-16h6m-3-3v6m100 8h4m-2-2v4M124 17h4m-2-2v4m122 25h4m-2-2v4"
      />
      <path fill="#855d65" opacity=".55" d="M0 62q50-27 110 3T265 81T387 63L440 45v95H0Z" />
      <path
        fill="#59455a"
        d="M0 72h24v9h18V57h19v31h30V75h30v23h143V88h31v14h43V70h32v16h16V58h28v29h26v53H0Z"
      />
      <path
        fill="url(#windows)"
        opacity=".72"
        d="M44 62h14v22H44zM340 76h25v20h-25zm48-14h24v25h-24zM6 80h15v15H6z"
      />
      <path fill="#342e42" d="M0 99h67V88h31v18h228v-8h33V90h42v10h39v40H0Z" />
      <path fill="#954f48" d="M111 140V63h121v77z" />
      <path fill="#d6815a" d="M232 63l76 28v49h-76z" />
      <path fill="#55374a" d="M134 140V45h12V35h50v10h13v95z" />
      <path fill="#c15e46" d="M150 29h42v56h-42z" />
      <path
        fill="none"
        stroke="#f7b979"
        strokeWidth="2"
        d="M155 82V34h32v48m-48 0V50m5 32V50m54 32V50m5 32V50"
      />
      <circle cx="171" cy="55" r="14" fill="#ffe1a3" />
      <path fill="#aa5043" d="M167 48l11 7-11 7z" />
      <path fill="#382f42" d="M110 100h122v40H110z" />
      <path
        fill="#fdb87a"
        d="M118 108h15v23h-15zm91 0h15v23h-15zM153 110h16v30h-16zm20 0h16v30h-16z"
      />
      <path fill="#6b3945" d="M99 75h144l76 24v13l-76-7H99z" />
      <path fill="url(#lights)" d="M101 75h140v30H101z" />
      <path fill="#ffe5b3" d="M102 80h138v20H102z" />
      <path fill="#eaa46b" d="M243 80l73 21v7l-73-8z" />
      <text
        x="173"
        y="94"
        textAnchor="middle"
        fontSize="11"
        letterSpacing="4"
        fontWeight="750"
        fill="#593a45"
      >
        CINEMA
      </text>
      <path fill="none" stroke="#302b3a" strokeWidth="3" d="M68 140V80h14m290 60V79h-14" />
      <path fill="#ffcb86" opacity=".13" d="M77 84L56 140H108L87 84zM353 84L332 140H384L363 84z" />
      <path fill="#ffdf9e" d="M77 81h10v4H77zm276 0h10v4h-10z" />
    </svg>
  );
}
