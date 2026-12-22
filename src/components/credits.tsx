import Image from "next/image";

export function Credits() {
  return (
    <>
      <a href="https://www.themoviedb.org/">
        <Image width={105} height={14} src="/tmdb.svg" alt="TMDB" />
      </a>
      <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      <p>
        Streaming availability data by <a href="https://www.justwatch.com/">JustWatch</a>. Sample
        listings are fictional. Preview scores and age ratings are a TMDB snapshot from December 22,
        2026.
      </p>
    </>
  );
}
