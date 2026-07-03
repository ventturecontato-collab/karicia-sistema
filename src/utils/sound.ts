// Sons de notificacao via Web Audio API usando sintese de sino (aditiva).
//
// Browsers modernos (Chrome, Safari, Firefox) bloqueiam AudioContext
// ate o usuario fazer um gesto (click/keydown/touchstart). Se agendamos
// sons antes do gesto, eles silenciosamente nao tocam. Por isso:
//
// 1. Modulo inscreve listener global no document pra capturar o PRIMEIRO
//    gesto e, nele, criar+retomar o AudioContext.
// 2. Cada play chama getCtx() que garante estado "running".
// 3. Se o ctx continuar suspended (edge case iOS), o som falha silencioso
//    — nao quebra a app.

let audioCtx: AudioContext | null = null;
let unlocked = false;

function createCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    if (import.meta.env.DEV) {
      console.log("[sound] AudioContext criado, state:", ctx.state);
      ctx.addEventListener("statechange", () => {
        console.log("[sound] state change:", ctx.state);
      });
    }
    return ctx;
  } catch (err) {
    if (import.meta.env.DEV) console.warn("[sound] createCtx falhou:", err);
    return null;
  }
}

function getCtx(): AudioContext | null {
  if (!audioCtx) audioCtx = createCtx();
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Cria/retoma AudioContext dentro de um gesto do usuario.
 * Chamar a partir de um event handler (click, touch, etc).
 */
function unlock() {
  if (unlocked) return;
  unlocked = true;
  if (!audioCtx) audioCtx = createCtx();
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  // Toca um sample silencioso pra "quebrar o selo" em Safari
  if (audioCtx) {
    const buf = audioCtx.createBuffer(1, 1, 22050);
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(audioCtx.destination);
    src.start(0);
  }
  if (import.meta.env.DEV) console.log("[sound] unlocked por gesto do usuario");
}

// Anexa listener global no document pro primeiro gesto
if (typeof document !== "undefined") {
  const events = ["pointerdown", "keydown", "touchstart"] as const;
  const handler = () => {
    unlock();
    events.forEach((e) => document.removeEventListener(e, handler));
  };
  events.forEach((e) => document.addEventListener(e, handler, { capture: true, passive: true }));
}

/**
 * Sintese de sino via soma de parciais inarmonicos.
 * Razoes de parciais sao as tipicas de um sino real (tubular bell).
 */
function playBell(fundamentalHz: number, duration: number, startOffset = 0, volume = 0.2) {
  const ctx = getCtx();
  if (!ctx) return;
  if (ctx.state !== "running") {
    if (import.meta.env.DEV) console.warn("[sound] ctx nao esta running:", ctx.state);
    return;
  }
  const t0 = ctx.currentTime + startOffset;

  const partials = [
    { ratio: 1.0, amp: 1.0, decayScale: 1.0 },
    { ratio: 2.0, amp: 0.55, decayScale: 0.85 },
    { ratio: 2.41, amp: 0.4, decayScale: 0.7 },
    { ratio: 3.0, amp: 0.28, decayScale: 0.55 },
    { ratio: 4.16, amp: 0.15, decayScale: 0.4 },
    { ratio: 5.43, amp: 0.08, decayScale: 0.3 },
  ];

  partials.forEach((p) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = fundamentalHz * p.ratio;
    osc.connect(gain);
    gain.connect(ctx.destination);

    const peak = volume * p.amp;
    const dur = duration * p.decayScale;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  });
}

export function playReplySound() {
  if (import.meta.env.DEV) console.log("[sound] playReplySound");
  playBell(1568.0, 0.35, 0, 0.14);
  playBell(2093.0, 0.45, 0.07, 0.12);
}

export function playNewLeadSound() {
  if (import.meta.env.DEV) console.log("[sound] playNewLeadSound");
  playBell(523.25, 0.5, 0, 0.22);
  playBell(659.25, 0.5, 0.1, 0.22);
  playBell(783.99, 0.6, 0.2, 0.24);
  playBell(783.99, 0.55, 0.55, 0.2);
  playBell(1046.5, 0.7, 0.65, 0.24);
}

/** Util de debug: toca os dois sons em sequencia pra testar no console. */
export function testSounds() {
  console.log("[sound] testSounds — ctx state:", audioCtx?.state ?? "nao criado");
  playNewLeadSound();
  setTimeout(() => playReplySound(), 2000);
}

// Expor pro console pra o usuario testar: window.testSounds()
if (typeof window !== "undefined") {
  (window as unknown as { testSounds: () => void }).testSounds = testSounds;
}
