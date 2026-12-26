/*
  ───────────────────────────────────────────────────────────
  EDIT THIS FILE to put your own music on the site.
  ───────────────────────────────────────────────────────────
  1. Drop your audio files (MP3 or WAV) into the  audio/  folder.
  2. Replace the tracks below with your own. For each song:
       id     – short name used in share links, e.g. site.com/#porchlight
                (letters, numbers and hyphens only)
       title  – the song title
       src    – path to the audio file
       color  – main colour for the generated cover art and the player accent
       cover  – (optional) path to your own artwork, e.g. "covers/porchlight.jpg"
                Leave it out and the site draws a cover from `color`.
       notes  – (optional) a line or two shown under the player:
                credits, lyrics snippet, recording notes…
  The order here is the play order.
*/

window.SITE = {
  artist: "Feeble Strength",
  release: "Set",
  year: "2026",
  blurb: "",
  links: [
    // { label: "Bandcamp", url: "https://…" },
    // { label: "Instagram", url: "https://…" },
  ],
};

window.TRACKS = [
  {
    id: "once-in-a-while",
    title: "Once In A While",
    src: "audio/once-in-a-while.mp3",
    color: "#d4202a",
  },
  {
    id: "cloud-of-uncaring",
    title: "Cloud Of Uncaring",
    src: "audio/cloud-of-uncaring.mp3",
    color: "#5b6178",
  },
  {
    id: "various-martyrs",
    title: "Various Martyrs",
    src: "audio/various-martyrs.mp3",
    color: "#d4202a",
    cover: "covers/various-martyrs.jpg",
  },
  {
    id: "after-work",
    title: "After Work",
    src: "audio/after-work.mp3",
    color: "#4d7a2e",
  },
  {
    id: "sinead",
    title: "Sinead",
    src: "audio/sinead.mp3",
    color: "#c9962b",
  },
  {
    id: "small-man-exhausted",
    title: "Small Man Exhausted",
    src: "audio/small-man-exhausted.mp3",
    color: "#6a4a78",
    notes: "Demo",
  },
  {
    id: "call-of-the-mild",
    title: "Call Of The Mild",
    src: "audio/call-of-the-mild.mp3",
    color: "#d4202a",
    cover: "covers/various-martyrs.jpg",
  },
  {
    id: "not-inclined",
    title: "Not Inclined",
    src: "audio/not-inclined.mp3",
    color: "#5b6178",
  },
  {
    id: "viva-la-muerte",
    title: "Viva La Muerte",
    src: "audio/viva-la-muerte.mp3",
    color: "#4d7a2e",
  },
];
