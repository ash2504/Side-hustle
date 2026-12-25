# Rally Room Tennis

Play the current rally test in a browser. The laptop shows the court and reads your swing through its webcam. The phone is an optional controller.

## Play the camera test

1. Open [Rally Room Tennis](https://rally-room-tennis.ashwin-thewall19.workers.dev/?game=1) in Chrome on your laptop.
2. Connect the laptop to your TV with HDMI if you want a large screen.
3. Select **Start camera** and allow camera access.
4. Stand back until your head, shoulders, and hands are in view.
5. Raise your hand and swing down to serve.
6. Swing across your body when you see **Swing now!**.
7. Select **Stop camera** to stop the video feed.

The first camera start downloads a pose model. Give it a few seconds. The game reads pose points in your laptop browser. It does not send camera video to the room server. Use bright, even light. Keep one player in the camera view.

This is a camera control test for the short rally game. It does not include full tennis scoring, sound, or two-player play yet.

## Use the phone backup

1. Open the game on the laptop.
2. Open **Phone backup** below the camera controls.
3. Scan the QR code with your phone.
4. Select **Connect to TV** on your phone.
5. Tap **Serve** to start a rally.
6. Tap **Forehand** or **Backhand** when the ball comes toward you.

You can use the phone buttons without camera access. You can also use the phone motion controls after you give sensor permission and complete calibration. The phone and laptop use WebRTC when available. They use WebSocket as a backup. The phone reconnects when you return after a dropped connection.

## Check a problem

- If the camera does not start, check its browser permission and close other apps that use it.
- If the game says it cannot see you, move back and face the laptop.
- If a swing misses, wait for **Swing now!**. The player moves by itself.
- If the phone does not connect, refresh the laptop page and scan its new QR code.
- Open **Debug** on the game page to see the link type and latency.

The TV browser may not support camera access or the pose model. Use the laptop webcam and show the laptop screen on the TV. The phone remains a backup.

## Run locally

Install Node.js 22 or newer. Run `npm ci`, then `npm run dev` in this folder. Open the local address that Wrangler prints. Local camera access works on `localhost`. Phone pairing needs a public HTTPS address.

Run `npm test` for logic checks. Run `npm run test:browser` with a local Wrangler server to check pairing and the phone controls. Run `node scripts/court-test.mjs` to check the court. Set `TEST_CAMERA=1` to include the fake camera smoke test.

Cloudflare Workers serves the page and room service. The Worker uses a Durable Object for each room. `npm run deploy` publishes the configured Worker. The live Worker is built from branch `codex/tennis-step-2` in `ash2504/Side-hustle`.
