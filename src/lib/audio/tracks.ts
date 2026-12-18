/*
 * The recorded soundtracks bundled with the invitation, chosen in
 * Admin → Settings → Sound & music. All come from Pixabay under the Pixabay
 * Content License (free to use on a website, no credit required); they were
 * loudness-matched and given soft fades with ffmpeg. Pixabay labels most of
 * them as AI-generated. Delete the files you don't use from public/audio/music.
 */
export interface Track {
  id: string;
  title: string;
  artist: string;
  src: string;
  seconds: number;
  /** How it is described, to help choose before listening. */
  mood: string;
  source: string;
}

export const TRACKS: Track[] = [
  {
    id: "alhambra",
    title: "Cinematic Oud – Alhambra",
    artist: "vjgalaxy",
    src: "/audio/music/alhambra.mp3",
    seconds: 178,
    mood: "Cinematic oud, Andalusian",
    source: "https://pixabay.com/music/arabic-cinematic-oud-alhambra-599878/",
  },
  {
    id: "arabesque",
    title: "Cinematic Oud – Arabesque",
    artist: "vjgalaxy",
    src: "/audio/music/arabesque.mp3",
    seconds: 185,
    mood: "Cinematic oud",
    source: "https://pixabay.com/music/arabic-cinematic-oud-arabesque-599879/",
  },
  {
    id: "riad",
    title: "Silent Riad Courtyard",
    artist: "djovan",
    src: "/audio/music/riad.mp3",
    seconds: 249,
    mood: "Calm oud, Moroccan riad",
    source: "https://pixabay.com/music/world-silent-riad-courtyard-453950/",
  },
  {
    id: "reverie",
    title: "Oud Whisper Reverie",
    artist: "djovan",
    src: "/audio/music/reverie.mp3",
    seconds: 268,
    mood: "Soft, dreamy oud",
    source: "https://pixabay.com/music/world-oud-whisper-reverie-453951/",
  },
  {
    id: "andalusian-dreams",
    title: "Andalusian Oud Dreams",
    artist: "djovan",
    src: "/audio/music/andalusian-dreams.mp3",
    seconds: 240,
    mood: "Andalusian oud, spiritual",
    source: "https://pixabay.com/music/acoustic-group-andalusian-oud-dreams-spiritual-instrumental-489154/",
  },
  {
    id: "fall-in-love",
    title: "Fall In Love",
    artist: "trtasfiq",
    src: "/audio/music/fall-in-love.mp3",
    seconds: 159,
    mood: "Romantic Arabic instrumental",
    source: "https://pixabay.com/music/world-fall-in-love-best-arabic-instrumental-music-378952/",
  },
  {
    id: "reflections",
    title: "Arabian Reflections",
    artist: "Mohamed Hassan",
    src: "/audio/music/reflections.mp3",
    seconds: 90,
    mood: "Peaceful oud, short (loops)",
    source: "https://pixabay.com/music/world-arabian-reflections-352276/",
  },
];

export const DEFAULT_TRACK = TRACKS[0];
/** Stored in music_url to use the score generated in the browser instead. */
export const SCORE = "score";

/** What actually plays: a file URL, or null for the generated score. */
export function resolveMusic(musicUrl: string | null): string | null {
  if (musicUrl === SCORE) return null;
  return musicUrl || DEFAULT_TRACK.src;
}
