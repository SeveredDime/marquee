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

The Unraid template only asks for the basics: the port, three folders, your time zone and an optional password. Everything else (Plex, Radarr, Home Assistant, how the screen looks) is set on Marquee's own settings page after it starts.

1. Open the Unraid terminal and download and build Marquee:
   ```sh
   mkdir -p /mnt/user/appdata/marquee && cd /mnt/user/appdata/marquee
   git clone https://github.com/SeveredDime/marquee.git
   cd marquee && docker build -t marquee:latest .
   ```
2. Copy the template so it shows up in Unraid:
   ```sh
   cp unraid/my-marquee.xml /boot/config/plugins/dockerMan/templates-user/my-marquee.xml
   ```
3. In Unraid go to **Docker > Add Container** and pick **marquee** from the template list. Check these, then click **Apply**:

   | Field | What it's for |
   |---|---|
   | **Web Port** | Port for the poster page and the settings page. `8686` unless something else uses it. |
   | **Settings** (`/config`) | Where your settings are saved. Leave it at `/mnt/user/appdata/marquee/config`, or settings are lost when the container is updated. |
   | **Custom Posters** (`/posters`) | Optional. A folder of your own posters or family photos to mix into the slideshow. |
   | **Movies Folder** (`/movies`) | Optional. Your movies share, read-only, so Marquee can play local trailer files. |
   | **TZ** | Your time zone, e.g. `America/Chicago`. Used for end times, rating hours and race countdowns. |
   | **Settings Password** | Optional (under **Show more settings**). Blank means anyone on your network can open the settings page. |

4. Click the Marquee icon in the Docker tab and choose **WebUI** (or open `http://<unraid-ip>:8686/settings`) and follow [First-time setup](#first-time-setup) below.
5. On the TV, open `http://<unraid-ip>:8686`.

To update later: `cd /mnt/user/appdata/marquee/marquee && git pull && docker build -t marquee:latest .`, then restart the container from the Docker tab. Your settings are kept in the `/config` folder.

## Install with Docker anywhere else

```sh
git clone https://github.com/SeveredDime/marquee.git && cd marquee
docker build -t marquee:latest .
docker run -d --name marquee -p 8686:8686 \
  -v /path/to/marquee-config:/config \
  -e TZ=America/New_York \
  --restart unless-stopped marquee:latest
```

Optional: add `-v /path/to/posters:/posters:ro` for your own images, `-v /path/to/movies:/movies:ro` for local trailer files, and `-e SETTINGS_PASSWORD=...` to password-protect the settings page.

Then open `http://<server>:8686/settings` and follow [First-time setup](#first-time-setup).

## First-time setup

Marquee shows nothing until it's connected to Plex. Open the settings page and:

1. Under **Plex**, enter your Plex server address (e.g. `http://192.168.1.100:32400`) and your Plex token. Not sure where the token is? Plex's guide, [Finding an authentication token](https://support.plex.tv/articles/204059436-finding-an-authentication-token-x-plex-token/), shows how.
2. Press **Test Plex connection**, then **Save and apply**. Posters from your movie libraries start showing on the TV within a few seconds.
3. Under **When something is playing**, add your theater player (as Plex names it, e.g. `SHIELD Android TV`) to **Theater players** if you want the screen to go dark during movies.
4. The rest is optional. Each section explains what it does:
   - **Coming Soon and trailers (Radarr):** your Radarr address and API key.
   - **Home Assistant**, then **Formula 1** and **Game posters:** see [docs/home-assistant-f1.md](docs/home-assistant-f1.md) and [docs/games.md](docs/games.md).
   - **Screen and look:** theater name, how long each poster shows, and **Rotate the display** if your TV is mounted on its side but the player only outputs landscape.

## The settings page

Open `http://<server>:8686/settings` (in Unraid, the container's **WebUI**). Settings are grouped by feature: Plex, Screen and look, When something is playing, Slideshow filters, Your own posters and photos, Coming Soon and trailers (Radarr), Home Assistant, Formula 1, Game posters and Headings. Every setting says what it does and what it changes on the screen. Rarely needed ones are hidden until you turn on **Show advanced settings**.

- **Save and apply** restarts Marquee in about a second, and the TV refreshes by itself.
- **Where they're saved:** `marquee.json` in the container's `/config` folder. The file holds your tokens, so Marquee keeps it readable only by itself. Don't share it or copy it into a public place.
- **Tokens and keys** (Plex, Home Assistant, Radarr) are never sent back to the browser. If someone changes a server address, the matching token has to be typed again, so a saved token can't be redirected to another machine.
- **Password:** set **Settings Password** in the template (or `SETTINGS_PASSWORD` with `docker run`). The browser asks for it; any user name works. After 5 wrong tries, that device has to wait 15 minutes.
- **Without a password**, the page only opens by the server's IP address or a home-network name (like `tower` or `tower.local`). To reach it through a domain name or reverse proxy, set a password.
- **Keep it at home.** Don't forward port 8686 on your router. For access away from home, use a VPN such as Tailscale or WireGuard.
- **Home Assistant tip:** Marquee only reads from Home Assistant, so you can create a separate non-admin user for it and use that user's token.
- **Not on the page:** the port, the folders, the time zone and the password. Those stay in the template.

## Upgrading from an older version

Before v1.22 every setting lived in the Unraid template. Those values still work after you update: each setting on the page shows **From template** next to it. To move everything to the settings page:

1. Make sure the template has the new **Settings** path (`/config` mapped to `/mnt/user/appdata/marquee/config`). If yours doesn't, add it with **Add another Path**, or copy the new `unraid/my-marquee.xml` over your old template and re-enter your port, folders and time zone.
2. Open the settings page, check the values, change anything you like, and **Save and apply**. Re-type the Plex, Radarr and Home Assistant tokens there.
3. Once everything shows **Set here**, you can delete the old variables from the template.

A value saved on the settings page always wins over the template. A setting you haven't changed on the page keeps following the template, and each one has a link to hand it back.

<details>
<summary>Setting things with environment variables instead</summary>

Every setting on the page can also be passed as an environment variable (`docker run -e`, Compose, or an Unraid template), which is handy for scripted installs. The variable names and defaults are listed in [settings.js](settings.js), next to each setting's description. A value saved on the settings page overrides the variable.

</details>

## Credits

Built by SeveredDime with help from Claude. F1 data comes from the [F1 Sensor](https://github.com/Nicxe/f1_sensor) Home Assistant integration. Marquee is a hobby project and is not affiliated with Plex, Radarr, Formula 1, Home Assistant, Microsoft, Sony or Nintendo. It's also not related to the other open-source projects that happen to share the name Marquee.
