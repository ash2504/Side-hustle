# Rally Room Tennis

Play one tennis game in a browser. The laptop shows the grass court and reads your swing through its webcam. The phone is an optional controller.

## Play the camera test

1. Open [Rally Room Tennis](https://rally-room-tennis.ashwin-thewall19.workers.dev/?game=1) in Chrome on your laptop.
2. Connect the laptop to your TV with HDMI if you want a large screen.
3. Choose **Playing hand**.
4. Select **Start camera play** and allow camera access.
5. Stand back until your head, shoulders, and hands are in view.
6. Raise your hand and swing down to serve.
7. Swing when you see the shot cue.
8. Select **Stop camera** to stop the video feed.

The first camera start downloads a pose model. Give it a few seconds. The game reads pose points in your laptop browser. It does not send camera video to the room server. Use bright, even light. Keep one player in the camera view.

The ball usually bounces before a return. You can also hit a volley before it bounces. Use forehand when the ball is on your racket side. Use backhand when it is on the other side. The game reverses these sides for left handers.

Cartoon spectators fill the stands. A wave moves through the crowd about every 20 seconds. The back wall has playful sponsor boards such as ABIBAS and COURT COLA.

The player serves from behind the baseline. The serving side changes after each point. Each serve lands diagonally in the opposite service box.

The score uses 0, 15, 30, 40, deuce, and advantage. One game ends the match. Serve again after each point. Sound and two-player play are still planned.

## Use the phone backup

1. Open the game on the laptop.
2. Open **Use a phone instead** below the camera controls.
3. Scan the QR code with your phone.
4. Select **Join room** on your phone.
5. Choose **Playing hand** on your phone.
6. Tap **Serve** to start a point.
7. Tap **Forehand** or **Backhand** when the ball comes toward you.

You can use the phone buttons without camera access. You can also use the phone motion controls after you give sensor permission and complete calibration. The phone and laptop use WebRTC when available. They use WebSocket as a backup. The phone reconnects when you return after a dropped connection.

## Check a problem

- If the camera does not start, check its browser permission and close other apps that use it.
- If the game says it cannot see you, move back and face the laptop.
- If a swing misses, wait for the shot cue. The player moves by itself.
- If the phone does not connect, refresh the laptop page and scan its new QR code.
- Open **Debug** on the game page to see the link type and latency.

The TV browser may not support camera access or the pose model. Use the laptop webcam and show the laptop screen on the TV. The phone remains a backup.

## Run locally

Install Node.js 22 or newer. Run `npm ci`, then `npm run dev` in this folder. Open the local address that Wrangler prints. Local camera access works on `localhost`. Phone pairing needs a public HTTPS address.

Run `npm test` for logic checks. Run `npm run test:browser` with a local Wrangler server to check pairing and the phone controls. Run `node scripts/court-test.mjs` to check the court. Set `TEST_CAMERA=1` to include the fake camera smoke test.

Cloudflare Workers serves the page and room service. The Worker uses a Durable Object for each room. `npm run deploy` publishes the configured Worker. The live Worker is built from branch `codex/tennis-step-2` in `ash2504/Side-hustle`.
