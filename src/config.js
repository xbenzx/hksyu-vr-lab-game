/**
 * Device detection (including iPadOS 13+ which reports MacIntel with touch points).
 */
export const IS_IOS =
  /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export const IS_MOBILE = IS_IOS || /Android/i.test(navigator.userAgent);

/**
 * Site integration & branding configuration for the HKSYU VR Lab Web Game.
 * Edit these fields before deploying to customize links or lab metadata.
 */
export const LAB_CONFIG = {
  labName: "HKSYU Virtual Reality Laboratory",
  roomCode: "Room RHB507",
  building: "5/F, High Block, Research Complex",
  address: "Hong Kong Shue Yan University, Braemar Hill, North Point, Hong Kong",

  // Optional external URL for the Seminar / Booking Kiosk button
  // Set to your university VR Lab booking page or contact page URL
  bookingUrl: "https://vrlab.hksyu.edu/",
  bookingButtonLabel: "Visit HKSYU VR Lab Website",

  // Default look mode: 'fps' (Pointer Lock) or 'drag' (Click & Drag, iframe/mobile friendly)
  defaultLookMode: "fps",

  // Player tuning
  playerHeight: 1.68,
  walkSpeed: 4.3,
  sprintMultiplier: 1.5,

  // VR Calibration Mini-Game settings
  vrChallengeDuration: 30,
  vrChallengeTargetCount: 8,
};
