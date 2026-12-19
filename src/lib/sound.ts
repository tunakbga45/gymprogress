// Dinlenme sayacının sesli uyarısı (Web Audio ile kısa bip).
//
// iPhone'da ses yalnızca bir dokunuşun içinde açılabilir, bu yüzden set ✓'ine
// basılınca unlockAudio() çağrılır; bipler daha sonra aynı bağlamdan çalar.
// Ses türü varsayılan bırakılır: müzikle karışır, müziği durdurmaz, ama telefon
// sessizdeyse duyulmaz. ("playback" türü sessizde de çalardı ama müziği keserdi.)

type AudioContextCtor = typeof AudioContext

let ctx: AudioContext | undefined

function audioContextCtor(): AudioContextCtor | undefined {
  if (typeof window === 'undefined') return undefined
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext
}

/** Bir dokunuşun içinde çağrılmalı: ses bağlamını açar ya da uyandırır. */
export function unlockAudio(): void {
  const Ctor = audioContextCtor()
  if (!Ctor) return
  try {
    ctx ??= new Ctor()
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    // iOS'ta bağlam ancak dokunuş sırasında bir şey çalınca gerçekten açılır.
    const silent = ctx.createBufferSource()
    silent.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
    silent.connect(ctx.destination)
    silent.start()
  } catch {
    // Ses yoksa sayaç sessiz çalışır.
  }
}

/** count kez kısa bip. Ses bağlamı hiç açılmadıysa sessiz kalır. */
export function beep(count = 1, frequency = 880): void {
  if (!ctx) return
  try {
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    const start = ctx.currentTime + 0.05
    for (let i = 0; i < count; i++) {
      const t = start + i * 0.28
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.5, t + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.2)
    }
  } catch {
    // Ses çalınamazsa ekrandaki uyarı yeterli.
  }
}
