import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';

// All video frames stay in this browser. Only a classified swing enters the game.
export async function startCamera(video, hand, onSwing, onState) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Use the HTTPS site in a current browser.');
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, audio: false });
  let landmarker, stopped = false, frame = 0, lastFrame = -1;
  video.srcObject = stream;
  try {
    await video.play();
    const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm');
    landmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task', delegate: 'CPU' },
      runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5
    });
  } catch (e) { stream.getTracks().forEach(t => t.stop()); throw e; }
  let previous = null, armed = true, lastSwing = 0, quietAt = 0;
  const loop = () => {
    if (stopped) return;
    frame = requestAnimationFrame(loop);
    if (video.readyState < 2 || video.currentTime === lastFrame) return;
    lastFrame = video.currentTime;
    const now = performance.now();
    let result;
    try { result = landmarker.detectForVideo(video, now); }
    catch { onState('Camera paused. Try Stop camera, then Start camera.'); return; }
    const pose = result.landmarks?.[0];
    const side = hand() === 'left';
    const shoulder = pose?.[side ? 11 : 12], elbow = pose?.[side ? 13 : 14], wrist = pose?.[side ? 15 : 16];
    if (!shoulder || !wrist || (wrist.visibility ?? 1) < .55 || (shoulder.visibility ?? 1) < .55) {
      previous = null; onState('Step back until your upper body is in view.'); return;
    }
    const x = wrist.x - shoulder.x, y = wrist.y - shoulder.y;
    onState('Body found. Swing your ' + (side ? 'left' : 'right') + ' arm across your body.');
    if (previous && now - previous.at < 180) {
      const seconds = Math.max(.016, (now - previous.at) / 1000);
      const speed = Math.hypot(wrist.x - previous.x, wrist.y - previous.y) / seconds;
      const across = (side ? -1 : 1) * (wrist.x - previous.x);
      const overhead = wrist.y < shoulder.y - .16 && elbow?.y < shoulder.y + .1;
      if (!armed) {
        if (speed < .32) { if (!quietAt) quietAt = now; if (now - quietAt > 180 && now - lastSwing > 500) armed = true; }
        else quietAt = 0;
      }
      if (armed && now - lastSwing > 500 && (overhead ? speed > .85 : speed > 1.15 && Math.abs(across) > .025)) {
        armed = false; quietAt = 0; lastSwing = now;
        const shot = overhead ? 'serve' : across > 0 ? 'forehand' : 'backhand';
        onSwing({ shot, strength: Math.min(1, Math.max(.2, speed / 3)) });
        onState(shot[0].toUpperCase() + shot.slice(1) + ' detected.');
      }
    }
    previous = { x: wrist.x, y: wrist.y, at: now };
  };
  loop();
  return () => { stopped = true; cancelAnimationFrame(frame); stream.getTracks().forEach(t => t.stop()); landmarker?.close(); video.srcObject = null; };
}
