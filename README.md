# Treadmill Walks

A walking sim for your treadmill. Pick a city on a globe, drop down into the street, and walk through it in 4K while a voice teaches you a course.

![The globe with cities to pick from, a dive into Midtown Manhattan, and a lesson board with a diagram](docs/preview.png)

There are 102 cities and 375 walks, about 620 hours of video, from Shibuya at night to Ipanema on a sunny day. While you walk, twelve short spoken lessons follow Stanford's [CS 221M, Mechanistic Interpretability](https://cs221m.github.io/). A board beside the street draws a diagram for every idea and quizzes you now and then.

**[Try it in your browser](https://chaospanda99.github.io/treadmill-walks/)**. It is free, with no account and nothing to install.

## Best setup

This was built for an indoor personal treadmill or an under desk walking pad, a standing desk and a widescreen monitor. Everything works from the keyboard, because a mouse is awkward while you walk.

It adjusts to your screen by itself, from a laptop up to 4K and ultrawide. If you want it bigger, smaller or laid out differently, see [Make it yours](#make-it-yours).

Use Chrome if you can. That is where 4K playback has been tested.

## Run your own copy

You only need this if you want to change something. Press the green **Code** button, choose **Download ZIP**, and unzip it.

**On Windows**, double-click `Start Walking`. Windows may ask if you trust a downloaded file. All it does is run `app/server.ps1`, which shows the app folder to your own computer and nobody else, then opens your browser.

**On a Mac or Linux**, open a terminal in the unzipped folder and run this, then go to http://localhost:8377

```
cd app
python3 -m http.server 8377
```

Opening `index.html` straight from the folder won't work, because YouTube refuses to play in a page opened that way.

## Keys

| On the globe | |
|---|---|
| Arrow keys | Hop to the next city |
| Any letters | Search for a city or a kind of walk, like rain or beach |
| Enter, or 1 to 9 | Start a walk |
| Tab | Switch between lively, beach, night, rain and snow |
| 0 | Surprise me |
| / | Lesson list |
| + | Add your own YouTube video |

| While walking | |
|---|---|
| Up and down | Match your treadmill speed. The video keeps pace |
| Left and right | Jump 30 seconds, or 5 minutes with Shift |
| Space | Pause the walk and the lesson |
| 1, 2 and 3 | Answer a quiz |
| , and . | Go back or skip ahead in the lesson |
| L, C and M | Lessons, captions and street sound on or off |
| N, F and Esc | Next walk, full screen, back to the globe |

It counts your miles and remembers where you stopped. That is saved in your own browser and goes nowhere else.

## Make it yours

It is plain HTML, CSS and JavaScript with no build step. Change a file, reload the page, and you will see it.

**Fit your monitor.** The settings are at the top of `app/style.css`. `--size` scales all the text, `--board` is the width of the lesson board, and `--bar` is the height of the strip along the bottom. For an ultrawide, raise `FILL` at the top of `app/app.js` to crop the video instead of leaving black bars.

**Change the pace.** `NATURAL_MPH` in `app/app.js` is the treadmill speed where the video plays at normal speed. It is set to 3.0.

**Add a city.** Add it to `app/walks.js`. Each city has a name, country, latitude, longitude and time zone, then its walks. Each walk has the YouTube ID, a short label, its length in seconds, its tags and the channel name.

```js
["Wellington", "New Zealand", -41.2924, 174.7787, "Pacific/Auckland", [
  ["YOUTUBE_ID", "Waterfront at sunset", 3600, "bn", "Channel name"],
]],
```

The tags are `n` for night, `x` for nightlife, `b` for beach, `f` for fashion and shopping, `r` for rain, `s` for snow and `c` for Christmas.

**Teach something else.** The lessons live in `app/lessons.js`. If you change what one says, delete its line from `app/voice.json` and your browser will read the new words aloud. The names there count from zero after the lesson number, so `1-0-1` is lesson 1, first topic, second point.

## Suggestions welcome

More cities, better walks, new lessons and other monitor setups are all welcome. Open an issue with an idea, or send a pull request.

## Credits

- The walking videos belong to the people who filmed them and play straight from YouTube. YouTube may show ads.
- The lessons follow [CS 221M](https://cs221m.github.io/) by Thomas Icard, Atticus Geiger and the course staff at Stanford. This project is independent and not endorsed by them. The lessons were written with AI from the course slides and notebooks, so check anything important against the originals.
- The voice is AI generated, made with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M).
- The map uses [MapLibre](https://maplibre.org/), [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://www.openmaptiles.org/), with data from [OpenStreetMap](https://www.openstreetmap.org/copyright). Places you add yourself are looked up with [Nominatim](https://nominatim.org/).
- Built with Claude.

The code is under the [MIT license](LICENSE). MapLibre keeps [its own license](app/maplibre-gl-LICENSE.txt).
