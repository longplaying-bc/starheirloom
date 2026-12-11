// Music per context: audio/travel.mp3, audio/place.mp3, audio/combat.mp3, audio/death.mp3.
// Missing files are ignored. Browsers block sound until the first click, so we wait for it.
let current = null, currentName = null, unlocked = false, wanted = null;

export function play(context) {
  wanted = context;
  if (!unlocked || currentName === context) return;
  current?.pause();
  currentName = context;
  current = new Audio(`audio/${context}.mp3`);
  current.loop = true;
  current.volume = 0.5;
  current.play().catch(() => { currentName = null; });
}

export function setupAudio() {
  const unlock = () => {
    unlocked = true;
    document.removeEventListener('click', unlock);
    if (wanted) play(wanted);
  };
  document.addEventListener('click', unlock);
}
