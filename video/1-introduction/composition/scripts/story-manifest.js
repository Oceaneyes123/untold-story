/**
 * Declarative Story Manifest & Camera/Aspect Presets for Unwritten Stories.
 * Supports 16:9 Landscape, 9:16 Vertical Shorts, and Thumbnail Hero Pose presets.
 */

export const CAMERA_PRESETS = {
  landscape_16_9: { width: 1920, height: 1080, fovOffset: 0, zMult: 1.0 },
  shorts_9_16: { width: 1080, height: 1920, fovOffset: 10, zMult: 1.35 },
  thumbnail_hero: {
    time: 4.1,
    pos: [0.3, 1.85, 3.8],
    target: [0.0, 1.25, 0.0],
    fov: 35,
  },
};

/**
 * Evaluates a declarative segment list [{ start, poseFn }] with 0.32s eased transitions.
 */
export function evaluateManifestPose(segments, t, talkEnv, lerpPoseFn) {
  let idx = 0;
  for (let i = 0; i < segments.length; i++) {
    if (t >= segments[i].start) idx = i;
    else break;
  }
  const cur = segments[idx].pose(t, talkEnv);
  if (idx > 0) {
    const dt = t - segments[idx].start;
    if (dt < 0.32) {
      const prev = segments[idx - 1].pose(t, talkEnv);
      return lerpPoseFn(prev, cur, dt / 0.32);
    }
  }
  return cur;
}
