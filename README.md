# Marquee

Yup, it's vibe coded, deal with it.  I thought it was a fun little project. If someone gets some use out of it great, if not it was a learning experience for me. 

I have a tv operating as a digital movie poster in my theater.  It was running Posterr but I have having a lot of issues with it flickering and updating constantly so I went looking for a solution, which I didn't quite find.  I fired up Claude and this is what we came up with. 

It's a small Docker container that I run in Unraid that ties into Plex and displays movie posters on any TV with a web browser. I run it on a 42" Google TV running Fully Kiosk Browser.

![Now Available, Now Playing and Coming Soon screens](docs/images/posters.jpg)

## How it operates

- **When nothing is playing,** it slowly cycles through posters from your Plex movie library, with the year, studio, rating and scores underneath.
- **When a movies is started,** it switches to that poster with a progress bar, how much time is left and what time it ends, along with movie information 4K, HDR or Dolby TrueHD.
- **I didn't care for the poster to be lit while watching a movie, I find it distracting. When a movie plays,** the screen fades to black, it does not turn off. You may find that distracting as well, if you have some automation in your home you could likely have it automatically fully turn off. 
- **It pulls in Coming Soon from Radar for movies not yet released.  I didn't want past released movies in the queue to be included as there is no quartentee they will show up. 
- **If you have your own posters or family photos,** you can drop them in a folder and they'll show up in the rotation as we;;.

### And for race weekends

We are big F1 Fans, so Marquee can also hook into F1 integration in Home Assistant. During a race it shows who's leading with their team colours, who's in 2nd and 3rd and how far back they are, a banner when the safety car comes out, a pop-up for pit stops and fastest laps, and the winner once it's over. During race week it adds a countdown to the next race and the championship standings in the poster rotation.  It works when watching race replays but Home Assistant is required for that.

![F1 race leader, safety car, fastest lap and race winner screens](docs/images/f1-live.jpg)

### And for game nights

When someone is playing on Xbox or PlayStation, Marquee shows the game's poster with the console colour, using Home Assistant's Xbox and PlayStation Network integrations. The Switch doesn't share what game is running, so it gets a "Now Playing on Nintendo Switch" card instead. See [Game posters](docs/games.md) for setup, including how to only show games played through one room's receiver.

![Xbox game posters, a PlayStation game and the Nintendo Switch card](docs/images/games.jpg)

_Two Xbox games with their poster art, a PlayStation game's square art framed as a poster, and the Switch card._


## A few things I cared about

- **No flicker.** Each new poster is fully loaded before it fades in, and the screen only changes when it actually needs to.
- **Home comes first.** The theater player wins, then a game in the theater, then streams at home, and only then people watching your Plex remotely.
- **Paused streams don't hold the screen.** With several people on Plex, someone is always paused, so paused streams are skipped and the slideshow keeps going. Resume and the poster comes back.
- **Light on the server.** It's a single small Node.js program with nothing extra to install, and it checks Plex every few seconds.
- **Your passwords stay put.** The Plex, Radarr and Home Assistant keys live in the container. The TV's browser never sees them.
- **Easy to tweak.** Headings, the theater name across the top, how often things rotate, what ratings or genres to skip at certain hours: all of it on a settings page in your browser, with a plain-English explanation next to every option.

## Install on Unraid

1. Open the Unraid terminal and download the code:
   ```sh
   mkdir -p /mnt/user/appdata/marquee && cd /mnt/user/appdata/marquee
   git clone https://github.com/SeveredDime/marquee.git
   cd marquee && docker build -t marquee:latest .
   ```
2. Copy the template so it shows up in Unraid:
   ```sh
   cp unraid/my-marquee.xml /boot/config/plugins/dockerMan/templates-user/my-marquee.xml
   ```
3. In Unraid go to **Docker > Add Container**, pick **marquee** from the template list and click **Apply**.
4. Click the Marquee icon in the Docker tab and choose **WebUI** (or open `http://<unraid-ip>:8686/settings`). Enter your Plex address and token, press **Test Plex connection**, then **Save and apply**. Everything else is optional and explained on the page.
5. On the TV, open `http://<unraid-ip>:8686`.

To update later: `cd /mnt/user/appdata/marquee/marquee && git pull && docker build -t marquee:latest .`, then restart the container from the Docker tab.

## Install with Docker anywhere else

```sh
git clone https://github.com/SeveredDime/marquee.git && cd marquee
docker build -t marquee:latest .
docker run -d --name marquee -p 8686:8686 \
  -v /path/to/marquee-config:/config \
  -e TZ=America/New_York \
  --restart unless-stopped marquee:latest
```

Then open `http://<server>:8686/settings` to connect Plex and set everything up.

Add `-v /path/to/posters:/posters:ro` for your own images and `-v /path/to/movies:/movies:ro` for local trailer files.

## Optional extras

- **Coming Soon and trailers:** connect Radarr on the settings page.
- **Formula 1 screens:** see [docs/home-assistant-f1.md](docs/home-assistant-f1.md).
- **Game posters:** see [docs/games.md](docs/games.md).
- **Sideways TV:** set **Rotate the display** if your TV is mounted on its side but the player only outputs landscape.

## The settings page

Open `http://<server>:8686/settings` (in Unraid, the container's **WebUI**). Settings are grouped by feature (Plex, screen and look, what happens when something plays, slideshow filters, your own pictures, Radarr, Home Assistant, Formula 1, games and headings), and every one says what it does and what it changes on the screen. **Save and apply** restarts Marquee in about a second and the TV refreshes by itself.

- **Where they're saved:** `marquee.json` in the container's `/config` folder. Map it to a folder on your server (the Unraid template does: `/mnt/user/appdata/marquee/config`) or settings are lost when the container is updated.
- **Template values still work.** Every setting is also an environment variable, so older templates and `docker run -e` keep working. A value saved on the settings page wins; anything you haven't changed there keeps following the template. Each setting shows where its value comes from, with a link to hand it back to the template.
- **Tokens and keys** (Plex, Home Assistant, Radarr) can be entered on the page. They are never sent back to the browser, and if someone changes a server address the matching token has to be typed again, so a saved token can't be redirected to another machine.
- **Password:** by default anyone on your home network can open the settings page. Set `SETTINGS_PASSWORD` in the template to require a password (the browser asks for it; any user name works).
- **Template only:** the port, the folders (`/config`, `/posters`, `/movies`), `TZ` and `SETTINGS_PASSWORD`.

## All settings

The settings page covers all of these. The variable names are for templates and `docker run`.

| Variable | Default | Meaning |
|---|---|---|
| `SETTINGS_PASSWORD` | *(blank)* | Template only. Password for the settings page; blank = no password |
| `CONFIG_DIR` | `/config` | Template only. Folder where the settings page saves `marquee.json` |
| `PLEX_URL` | `http://localhost:32400` | Your Plex server |
| `PLEX_TOKEN` | (required) | Plex token |
| `LIBRARIES` | all movie libraries | Comma-separated library names for idle posters |
| `SLIDE_SECONDS` | `30` | Seconds per idle poster |
| `THEATER_PLAYERS` | (none) | Comma-separated player names that trigger the black screen, e.g. `SHIELD` |
| `THEATER_MODE` | `black` | `black` = fade to black for theater playback, `poster` = show it like any other stream |
| `THEATER_FADE` | `all` | `all` = any theater playback fades to black, `movies` = only movies do, TV episodes show like any other stream. Either way the screen comes back once playback ends, even if the player sits on its end or Up Next screen (about 3 minutes after it stops moving), or after 30 minutes paused. |
| `HIDE_USER` | `true` | Hide who is watching. Set to `false` to show "Watching: name" under the progress bar |
| `USER_NAMES` | (none) | Friendly names for Plex users, e.g. `jsmith=John, kidsaccount=The Kids`. Matched on Plex user name or user id, not case-sensitive. Users not listed show their Plex name. The container log prints each Plex user name the first time it is seen |
| `HIDE_PLAYER` | `true` | Hide the player/device name next to the viewer |
| `LOCAL_FIRST` | `true` | Streams on your home network win: while anyone at home is playing something, streams from people watching remotely are left off the screen |
| `POLL_SECONDS` | `5` | How often Plex is checked |
| `THEATER_NAME` | *(blank)* | Your theater's name, shown large across the top (e.g. `My Home Theater`). The mode line (Now Available, Now Playing, Coming Soon, Now Previewing, Spotlight) moves underneath in smaller type. Blank keeps the original header. |
| `ROTATE` | `0` | Turn the whole display for a sideways-mounted TV whose player only outputs landscape: `270` (counter-clockwise), `90` (clockwise) or `180`. Add `?rotate=` to the page URL to try a value without restarting. |
| `HEADING_LIBRARY` | `Now Available` | Heading over posters from your Plex library |
| `HEADING_PLAYING` | `Now Playing` | Heading while something is playing |
| `HEADING_COMING_SOON` | `Coming Soon` | Heading over Radarr Coming Soon posters |
| `HEADING_TRAILER` | `Now Previewing` | Heading while a trailer plays |
| `HEADING_CUSTOM` | `Spotlight` | Heading over your own posters and photos |
| `HA_URL` | *(blank)* | Home Assistant address, e.g. `http://192.168.1.100:8123` (for the F1 leader) |
| `HA_TOKEN` | *(blank)* | Home Assistant long-lived access token (Profile > Security). Read-only use. |
| `F1_LEADER` | `true` | While an F1 session is live (HA F1 integration), show the leader's photo in the team colour instead of posters. A theater movie in Plex still wins. |
| `HEADING_F1` | `Race Leader` | Heading for the F1 leader during a race or sprint (other sessions say e.g. `Qualifying leader`) |
| `F1_WINNER_MINUTES` | `15` | After a race or sprint, show the winner with the final podium for this many minutes (0 = off) |
| `F1_CARDS_EVERY` | `8` | During race week, add a countdown card and the driver standings to the slideshow every N posters (0 = off) |
| `HEADING_F1_WINNER` / `HEADING_F1_WEEK` / `HEADING_F1_STANDINGS` | `Race Winner` / `Race Week` / `Championship` | Headings for the winner screen and the race-week cards |
| `F1_LEADER_ENTITY` etc. | `sensor.f1_drivers_top_three_p1` | Entity ids, in case the integration names them differently (`F1_SESSION_ENTITY`, `F1_DRIVERS_ENTITY`, `F1_LAP_ENTITY`) |
| `GAME_XBOX_PLAYERS` | *(blank)* | Xbox gamertags to follow, e.g. `PlayerOne,PlayerTwo` (needs the HA Xbox integration). See [Game posters](docs/games.md) |
| `GAME_PSN_PLAYERS` | *(blank)* | PlayStation online IDs to follow (needs the HA PlayStation Network integration) |
| `GAME_GATE_ENTITY` | *(blank)* | Optional. Only show games while this HA entity is on one of the inputs below, e.g. `media_player.living_room_receiver`. Blank = show games whenever a listed player is playing |
| `GAME_GATE_SOURCES` | *(blank)* | Which input is which console, e.g. `HDMI 1=xbox, PS5=playstation, Switch=switch` (names exactly as the receiver lists them) |
| `GAME_CARDS` | `true` | With a gate, show a console card when that input is on but no game is reported (always the case for Switch) |
| `HEADING_GAME` | `Now Playing` | Heading over game posters |
| `SHOW_TITLE` | `false` | Show the title as a big line under the poster. Off by default because the poster already shows it, which makes the poster larger. TV episodes still show `S02E04 · Episode name`, and trailers show the title in the small line. |
| `SHOW_SCORES` | `true` | Critic and audience scores (from Plex) under the poster |
| `SHOW_STUDIO` | `true` | Studio next to the year |
| `EXCLUDE_RATINGS` | (none) | Content ratings to leave out of the idle slideshow, e.g. `R,NC-17` |
| `EXCLUDE_RATINGS_HOURS` | (always) | Only apply `EXCLUDE_RATINGS` between these hours, e.g. `07-21` (overnight ranges like `21-07` work) |
| `INCLUDE_GENRES` | (all) | Only show these genres in the idle slideshow, e.g. `Comedy,Animation` |
| `EXCLUDE_GENRES` | (none) | Leave these genres out, e.g. `Horror` |
| `CUSTOM_DIR` | `/posters` | Folder of your own posters/photos (jpg, png, webp, gif). Map a host folder to it |
| `CUSTOM_EVERY` | `4` | Show one of your own images after every N movie posters (0 = off) |
| `CUSTOM_CAPTIONS` | `true` | Use the file name as the caption (`Family_Photo.jpg` -> "Family Photo") |
| `RADARR_URL` | (none) | Radarr address, e.g. `http://192.168.1.100:7878`. Needed for Coming Soon and trailers |
| `RADARR_API_KEY` | (none) | Radarr API key (Radarr > Settings > General) |
| `COMING_SOON_EVERY` | `6` | Show a Coming Soon poster (Radarr movies that are not out yet: theatrical date, or digital date if there is none, in the future) after every N posters (0 = off) |
| `COMING_SOON_DAYS` | `120` | How far ahead to look |
| `TRAILERS_EVERY` | `8` | Play a trailer after every N posters (0 = off) |
| `TRAILER_SOURCE` | `both` | `both` = local file first, then YouTube; `files` or `youtube` only |
| `TRAILER_MAX_SECONDS` | `150` | Longest a trailer plays before moving on |
| `TRAILER_MUTED` | `true` | `false` plays trailers with sound. Fully Kiosk must allow it: Web Content Settings > Autoplay Videos on (and Autoplay Audio, where offered). If the browser still blocks sound the trailer plays silently. Trailers never play while anything is playing in Plex. |
| `TRAILER_VOLUME` | `60` | Trailer volume, 0-100 (only when sound is on) |
| `MOVIES_DIR` | `/movies` | Your movies folder mapped read-only into the container, for local trailer files (`*-trailer.mp4` or a `Trailers` sub-folder) |

## Credits

Built by SeveredDime with help from Claude. F1 data comes from the [F1 Sensor](https://github.com/Nicxe/f1_sensor) Home Assistant integration. Marquee is a hobby project and is not affiliated with Plex, Radarr, Formula 1, Home Assistant, Microsoft, Sony or Nintendo. It's also not related to the other open-source projects that happen to share the name Marquee.
