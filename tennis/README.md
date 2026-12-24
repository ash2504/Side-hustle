# Rally Room — step 2

A browser tennis rally test. The TV creates a room. A phone joins by QR code or room code. The phone sends swing input to the TV.

**Step 2 adds a 3D court, ball flight, automatic player movement, and a computer opponent.**

Open the site with `/?game=1` on the TV or laptop to try the court. The original pairing test remains at `/`.

Swing once to serve. Swing again when the ball returns near your character. Choose Easy, Medium, or Hard above the court. A rally ends on an out ball, a net ball, or a missed return. Swing to start another rally. There is no score yet.

## What works

- Six-character room codes and a QR link.
- WebRTC input with WebSocket fallback.
- iPhone motion permission from a button tap.
- Android motion input where the browser exposes both sensors.
- Right-hand or left-hand grip calibration.
- A practice forehand to learn your grip.
- Forehand, backhand, and estimated overhead detection.
- A serve switch for a missed overhead reading.
- Swing strength, peak timestamp, and sensor processing delay.
- Small-movement filtering and repeat prevention.
- Touch backup with shot type and strength controls.
- Receipt vibration where supported.
- Automatic connection recovery and screen wake lock where supported.
- Round-trip delay and optional sensor readings.

One TV and one phone use each room in this step. Rooms expire after four hours. A second phone cannot take over a room. Create a new room to change phones. Keep the same browser tab open to keep its reconnect token.

## Deploy from your browser

You do not need to install an app on the TV or phone. You need a free Cloudflare account to publish the site.

1. Open [Cloudflare](https://dash.cloudflare.com/).
2. Sign in or create an account.
3. Open **Workers & Pages**.
4. Choose **Create application**.
5. Choose the option to connect a GitHub repository.
6. Allow access to `ash2504/Side-hustle`.
7. Select that repository.
8. Set the values below.

| Setting | Value |
| --- | --- |
| Worker name | `rally-room-tennis` |
| Production branch | `codex/tennis-step-2` |
| Root directory | `tennis` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Node version, if requested | `22` |

9. Choose **Save and Deploy**.
10. Wait for a successful deployment.
11. Open the HTTPS address shown by Cloudflare.

The address will look like `https://rally-room-tennis.YOUR-SUBDOMAIN.workers.dev`. Use the real address shown in your account. This example is not a live link.

Cloudflare installs the dependencies from `package-lock.json`. The configuration creates the room service. It also serves the TV and phone pages. Do not upload only the `dist` folder to a static host. Pairing needs the room server.

If the build reports a name mismatch, set the dashboard Worker name to `rally-room-tennis`. If Cloudflare asks you to pick a plan, use **Workers Free**. Free usage limits apply. Do not enable a paid plan for this test.

Cloudflare documents [Git builds](https://developers.cloudflare.com/workers/ci-cd/builds/) and [build settings](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/). SQLite Durable Objects are available on its [free plan](https://developers.cloudflare.com/durable-objects/platform/pricing/).

## First test on your Chroma TV

1. Connect the TV and phone to the same Wi-Fi.
2. Open the deployed HTTPS address in the TV browser.
3. Wait for the room code and QR code.
4. Scan the QR code with your phone camera.
5. Open the link in Safari on iPhone or Chrome on Android.
6. Tap **Join room**.
7. Tap **SWING** once.
8. Check that the TV count increases by one.
9. Select your hand on the phone.
10. Tap **Enable motion**.
11. Allow sensor access if asked.
12. Tap **Calibrate grip**.
13. Hold the phone upright for two seconds.
14. Make one small practice forehand when asked.
15. Wait for **You’re ready to swing**.
16. Make five separate forehands.
17. Check that the TV count increases by five.
18. Try five backhands.
19. Try an overhead swing.

Keep the screen toward you. Hold the phone firmly. Keep clear of people and objects. Use small swings. The practice forehand does not change the TV count.

## Check delay and recovery

1. Open **Connection & sensor details** on the TV.
2. Note the connection type and round-trip delay.
3. Select **Show phone sensor readings**.
4. Check that the readings change when you move the phone.
5. Select **Force WebSocket for a fallback test**.
6. Make a swing.
7. Check that the TV receives it.
8. Clear the fallback option.
9. Lock the phone for ten seconds.
10. Unlock the phone.
11. Return to the same browser tab.
12. Wait for the connection to recover.
13. Calibrate the grip again.
14. Make another swing.

The delay value measures a full round trip. It is not the delay from your hand to the TV image. Sensor processing adds up to about 180 ms before network transit. The debug view shows the time from the detected peak to the input event. These timings must be judged on real devices before step 2.

## If something does not work

| Problem | Action |
| --- | --- |
| QR code does not scan | Open the controller link shown below it. Enter the room code. |
| Motion permission was denied | Use the Swing button. Check the browser's motion settings before trying again. |
| No sensor data | Open the HTTPS link directly in Safari or Chrome. Avoid an in-app browser. |
| Swings are missed | Move the sensitivity slider right. Calibrate the grip again. |
| Small moves count as swings | Move the sensitivity slider left. |
| Forehand and backhand are reversed | Check the selected hand. Repeat calibration with a clear practice forehand. |
| An overhead reads as a forehand | Select **Make the next motion swing a serve**. |
| The phone does not vibrate | Continue the test. The browser may not support vibration. |
| The screen goes dark | Tap **Keep screen awake**. If it remains off, adjust the device screen timeout for the test. |
| A phone already owns the room | Use the original phone tab. Or create a new room on the TV. |
| TV browser stays on Loading | Update the TV browser if possible. A laptop connected by HDMI is the fallback. |
| Room expired | Create a new room on the TV. |

Phones cannot send live motion while locked. The app reconnects after you return. It does not replay swings from the disconnected period.

## Test status

Automated checks cover the detector, room service, and two Chrome browser pages. Browser checks include WebRTC, forced WebSocket, no WebRTC support, denied motion permission, network loss, reload, calibration, synthetic sensor input, debug data, duplicate input, and touch controls.

**Real iPhone, Android, and Chroma TV tests are still required.** Browser automation cannot prove sensor accuracy, physical delay, or TV compatibility. There is no live public deployment until you complete the Cloudflare steps above.

## For a developer

Use Node.js 22 or later.

```sh
npm ci
npm test
npm run dev
```

Open `http://localhost:8787` for a local desktop test. A phone cannot access the computer through `localhost`. Use the deployed HTTPS address for phone sensor tests.

For browser tests, keep the local server running. Open a second terminal in this folder.

```sh
npx playwright install chromium
npm run test:browser
```

You can set `CHROME_PATH` to an existing Chrome executable instead of installing Chromium. You can set `TEST_URL` to another test server. Tests create short-lived rooms in that server.

For command-line deployment:

```sh
npx wrangler login
npm run deploy
```

## Structure and limits

- `src/app.js`: TV and phone screens, permission, calibration, debug UI.
- `src/swing.js`: sensor filtering and swing classification.
- `src/link.js`: WebRTC negotiation, relay fallback, and reconnect.
- `server/worker.js`: room allocation, tokens, WebSocket relay, and expiry.
- `wrangler.jsonc`: static files and SQLite Durable Object binding.
- `test/`: unit tests.
- `scripts/browser-test.mjs`: full browser checks.

The TV owns its swing count. The phone sends input events. The server only stores room metadata and relays messages. Sensor readings leave the phone only when the TV debug option is on. They are not stored by the application. Tokens stay in each tab's session storage. Browser or infrastructure logs may still contain request metadata.

The relay uses HTTPS/WSS in deployment. WebRTC uses the browser's standard transport. A public STUN server helps find a direct route. There is no TURN server in this step. WebSocket remains available if the network blocks a direct route.

The detector uses thresholds and a learned rotation direction. It cannot measure an absolute racket path or phone height. Overhead classification is an estimate. The serve switch gives a predictable backup. Peak timestamps use the phone's monotonic clock. Do not compare them directly with the TV's clock in future gameplay code. Use clock alignment before doing that.

The site bundles its scripts and QR library. It does not load a remote font, game asset, or music file. The art is original CSS. The court, ball physics, computer opponent, scoring, two-player mode, and sound are reserved for later steps.

## Feedback before step 2

Send these results:

- Phone model and browser.
- Whether the Chroma TV opened the page.
- WebRTC or WebSocket, plus the delay shown.
- The count after five forehands and five backhands.
- Whether shot types were correct.
- Whether the phone reconnected after locking.

Stop here. Step 2 starts only after this test and your feedback.

Step 2 deployment: use the court URL above for the live test.
