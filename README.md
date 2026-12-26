# Music player site

A small, self-contained website that plays your songs: waveform scrubbing, playlist,
shuffle and repeat, volume, share links, an embeddable player, a mini player that
follows you down the page, and lock-screen / media-key controls on phones and laptops.

No build step, no frameworks, no accounts. It's plain HTML, CSS and JavaScript.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page |
| `tracks.js` | **Your songs and band info. This is the only file you need to edit.** |
| `player.js` | The player logic |
| `style.css` | The look |
| `audio/` | Your audio files go here (plus `peaks.js`, the pre-computed waveforms) |

## Add your songs

1. Copy your MP3s (or WAVs) into `audio/`.
2. Open `tracks.js` and edit the `SITE` block (band name, release title, year, blurb, links).
3. Replace the four sample entries in `TRACKS` with yours:

```js
{
  id: "first-song",              // used in share links: yoursite.com/#first-song
  title: "First Song",
  src: "audio/first-song.mp3",
  color: "#ff5a36",              // drives the cover art and page colour while it plays
  cover: "covers/first-song.jpg", // optional: your own artwork (square works best)
  notes: "Recorded live in one take.",  // optional
},
```

If you leave `cover` out, the site draws a cover from `color`. New songs work without an entry in `audio/peaks.js`; the browser then works out the waveform itself.

Tip: MP3 at 192–256 kbps is a good balance of quality and load time. WAVs work but are about 10× bigger.

## Try it on your computer

From the `Feeble Strength Set` folder (one level above `site`) run:

```bash
python3 serve.py
```

then open http://localhost:8000.

Use `serve.py` rather than `python3 -m http.server`: the built-in server can't send part of a
file, so scrubbing through a song snaps back to the start. Real web hosts don't have this problem.

## Put it online (free options)

- **Netlify Drop**: drag this whole folder onto https://app.netlify.com/drop. You get a link in seconds.
- **GitHub Pages**: push the folder to a repository, then Settings → Pages → deploy from the main branch.
- **Cloudflare Pages** or **Vercel**: same idea, connect a repository or upload the folder.

Upload everything, including `audio/`.

## Embed the player on another site

Press **Share** on any song for its link and an `<iframe>` code. The embed is the same page
with `?embed=1` added, which shows a compact card:

```html
<iframe src="https://yoursite.com/?embed=1#first-song" width="100%" height="190"
        style="border:0;border-radius:12px;max-width:640px" allow="autoplay"></iframe>
```

## Keyboard shortcuts

Space or K play/pause · ← → skip 5 seconds · N / P next / previous · M mute

## Notes

- The waveform is computed from the audio in the browser. If your audio is hosted on a
  different domain without CORS, the site falls back to a decorative waveform; playback still works.
- The page remembers each listener's volume, shuffle/repeat choice and where they left off.
