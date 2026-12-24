# FamMiles for vivoactive 5

Open FamMiles. Tap to let the app read today's step total and goal for this session.
Press Back to exit. The app stores and sends no activity data.
The ring shows the daily goal. Each 1,000 steps gives 1 virtual km.
The screen refreshes every five seconds while visible.

Install the vivoactive5 profile in Garmin SDK Manager. Use Java 17 and the Connect IQ SDK.
Run the following command in this directory with your own local signing key.

    monkeyc -f monkey.jungle -d vivoactive5 -y PATH_TO_PRIVATE_KEY -o FamMiles.prg -r

Keep the signing key outside the repository. For a simulator build, omit -r.
Start the Connect IQ simulator. Run `monkeydo FamMiles.prg vivoactive5`.
Check the consent prompt, step total, goal and virtual distance.
