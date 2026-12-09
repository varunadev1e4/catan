# Settle & Roll

A free, unofficial game-night helper for the CATAN® board game: dice, turn timer,
scoreboard, awards, board generator and online rooms so every player can use their own phone.

> Settle & Roll is fan-made and is not affiliated with or endorsed by CATAN GmbH.

## Folder structure

```
index.html            Page layout (all screens and pop-ups)
config.js             Your Supabase URL + anon key (edit this, never commit real keys to a public repo)
manifest.webmanifest  App name and icons for "Add to Home screen"
sw.js                 Offline support (network first, saved copy when offline)
css/
  base.css            Colours, fonts, buttons, panels
  header.css          Top header
  play.css            Play tab: timer, dice tray, players
  components.css      Tabs, scoreboard, board, phones, history, setup, pop-ups
  overlays.css        "Your turn" and winner screens
js/                   Loaded in this order (see bottom of index.html)
  util.js             $, escaping, localStorage helpers, colours
  state.js            App mode, settings (S) and game state (G) — saved separately per mode
  sound.js            Sounds, vibration, keep screen awake
  dice.js             Dice, balanced dice deck, rolling
  turns.js            Scenarios, turn order, setup placement
  overlay.js          Big messages
  score.js            Scoreboard and building costs
  awards.js           Awards and game history
  render.js           Drawing the Play / Setup / Start screens
  events.js           Buttons on Play and Setup tabs
  board.js            Board generator, pieces, placement rules
  share.js            Final picture and award cards
  online.js           Online rooms: create, join, admin approval, sync
  main.js             Clock tick, modes & main menu, tab navigation (#play, #room …), start-up
vendor/               Supabase and QR-code libraries (kept locally for offline use)
docs/supabase.sql     Database setup — run once in Supabase SQL Editor
```

## Two modes

Chosen from the **Main menu** (Menu button at the top). Each mode keeps its own saved game.

| Mode | Who uses it | Tabs |
|---|---|---|
| One phone | Everyone shares one phone; names are typed in Setup; works offline | Play, Scores, Board, History, Setup |
| Online room | Everyone uses their own phone; players join with their own name and the admin lets them in | Room, History, Setup — plus Play, Scores, Board once you are inside a room |

## Navigation

Each tab has its own address: `#play`, `#scores`, `#board`, `#room`, `#history`, `#setup`.
The phone's Back button moves between tabs, and links like `…/#board` open that tab directly.
Invite links use `#join=ROOMCODE`.

## Deploy (Netlify)

1. Put your Supabase details in `config.js`.
2. Drag the whole folder onto your site's **Deploys** page in Netlify.
3. When you change files, update `VERSION` in `sw.js` so phones pick up the new version.

## Database (Supabase)

Run `docs/supabase.sql` once in **SQL Editor**. It is safe to run again.
Rooms can only be read or changed through the `room_get`, `room_create` and `room_save`
functions; only the admin and approved players can save changes to a room.
