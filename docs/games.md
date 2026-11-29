# Game posters

Marquee can show the game being played on an Xbox or PlayStation, using Home Assistant. A playing game takes over the screen like a Plex movie does (a theater movie and a live F1 session still come first), and the posters come back when the game is closed.

![Xbox game posters, a PlayStation game and the Nintendo Switch card](images/games.jpg)

## What you need

- Home Assistant connected on the settings page (the same address and token the F1 screens use). Everything below is in the **Game posters** section of the settings page; the variable names are shown for people who use the template or `docker run`.
- **Xbox:** the [Xbox integration](https://www.home-assistant.io/integrations/xbox/) in Home Assistant, signed in with an account that can see the players. Each player gets a "Now Playing" sensor and a "Poster" image, which Marquee uses.
- **PlayStation:** the [PlayStation Network integration](https://www.home-assistant.io/integrations/playstation_network/). Its "Now playing" art is square, so Marquee frames it on a poster-shaped card.
- **Switch:** Nintendo doesn't share what game is running with anyone, so there's nothing to set up. Marquee can only tell the Switch is on from a receiver input (below), and then shows a "Now Playing on Nintendo Switch" card.

Then list the players:

```
GAME_XBOX_PLAYERS=PlayerOne,PlayerTwo
GAME_PSN_PLAYERS=PlayerThree
```

Marquee finds each player's sensors by name, so the entity ids don't matter. The container log shows which entities it found.

## Only when played in one room (optional)

If the consoles are also played in other rooms, point Marquee at the receiver (or TV, or anything in Home Assistant with a `source`) for the room the poster is in, and say which input is which console:

```
GAME_GATE_ENTITY=media_player.theater_receiver
GAME_GATE_SOURCES=XBOX Series X=xbox, PS5=playstation, Switch=switch
```

Input names must match the receiver's source list in Home Assistant (not case-sensitive). With a gate:

- Games only show while the receiver is on and set to one of those inputs.
- The input decides the console, so an Xbox game being played in another room won't show while the theater is on the PlayStation.
- If several listed players report the same game (everyone signed in on that console does), the one listed first in `GAME_XBOX_PLAYERS` / `GAME_PSN_PLAYERS` is credited.
- If the input is on but no game is reported (the Xbox home screen, or any Switch game), a console card shows instead. Set `GAME_CARDS=false` to keep the regular posters then.

Leave `GAME_GATE_ENTITY` blank and Marquee shows a game whenever a listed player is playing, wherever they are.

If the poster TV is switched on and off by an automation, add "receiver is on a console input" to whatever keeps it on.
