# Sorting Report portal

forwardlogautomation.github.io/sorting-report/ : one page per project (Watsons, Elgini, AD Trends, SNT, Jifee, Jaya Grocer).

- **Projects page:** today so far, yesterday, last week, site PC online, 7-day bars per project.
- **Project page:** generate a report (today so far, yesterday, this week, last week, last 7 days, custom dates up to
  31 days, one wave, one order or the newest wave), watch it go Waiting → Running → Done, open the PDF / Excel,
  and browse every daily, weekly and on-request report.

## How it fits together

```
Portal (this repo, GitHub Pages) ──sign-in + fetch──▶ FLBot Reports Apps Script (FLBotQueue.gs, in the flbot-agent package)
                                                        │  Requests tab  ← portal adds rows
                                                        │  Reports tab   ← one row per finished report
                                                        ▼
Site PC: FLBot agent ──every minute──▶ picks up requests, reads the sorter, sends files → Drive SORTING REPORT/<project>
                     ──every 15 min──▶ today-so-far numbers
```

The backend is the same Apps Script web app the agents already use. Agent calls carry the agent key; portal calls carry
a Google sign-in and are checked against the control centre (portal key `sorting-report`).

## Build

```
python3 src/build.py <Apps Script /exec URL>
```

Takes the shared base styles, FL-WIDE v1 and FL-LOADER v2 from `../forwardlogautomation.github.io/index.html` so they
stay identical to the other portals, adds `src/page.css` and `src/page.js`, and writes `index.html`.
