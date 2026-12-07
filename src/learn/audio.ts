/**
 * Le son de l'atelier des lettres.
 *
 * Deux choses sans rapport : des sons de synthese, fabriques a la volee, qui
 * accompagnent le geste ; et des voix enregistrees, qui portent les phonemes.
 *
 * Pourquoi enregistrer : la synthese vocale d'un iPad ne sait pas dire un
 * phoneme. On lui demande « b », elle repond « bé » — soit exactement ce qu'il
 * ne faut pas apprendre, puisque « bé » + « a » ne donne pas « ba ». Les sons
 * isoles doivent donc venir d'une vraie voix.
 */

let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  try {
    if (!ctx) ctx = new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

/** A appeler au premier geste : les navigateurs refusent le son avant ça. */
export function wakeAudio() {
  audio()
}

function note(freq: number, start: number, duree: number, gain = 0.18, type: OscillatorType = 'sine') {
  const a = audio()
  if (!a) return
  const osc = a.createOscillator()
  const vol = a.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, a.currentTime + start)
  // Attaque et extinction douces : un créneau brut claque désagréablement.
  vol.gain.setValueAtTime(0, a.currentTime + start)
  vol.gain.linearRampToValueAtTime(gain, a.currentTime + start + 0.015)
  vol.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + duree)
  osc.connect(vol).connect(a.destination)
  osc.start(a.currentTime + start)
  osc.stop(a.currentTime + start + duree + 0.02)
}

/** Do majeur qui monte : le trait est juste. */
export const sonTraitReussi = () => {
  ;[523.25, 659.25, 783.99].forEach((f, i) => note(f, i * 0.07, 0.22, 0.14))
}

/** La lettre entière est écrite. */
export const sonLettreReussie = () => {
  ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(f, i * 0.09, 0.42, 0.16))
  ;[1567.98, 2093].forEach((f, i) => note(f, 0.42 + i * 0.06, 0.3, 0.07, 'triangle'))
}

/**
 * On recommence. Deux notes basses et douces, jamais un buzz : a cinq ans, un
 * son d'echec arrete l'envie d'essayer, et c'est l'envie qu'on protege ici.
 */
export const sonRecommence = () => {
  note(392, 0, 0.18, 0.1)
  note(329.63, 0.1, 0.26, 0.09)
}

export const sonEtoile = () => {
  ;[1318.5, 1760, 2093].forEach((f, i) => note(f, i * 0.05, 0.26, 0.08, 'triangle'))
}

/**
 * Le trait qui chante : un son continu dont la hauteur monte pendant que la
 * main avance. Rend le geste agreable en lui-meme, ce qui vaut mieux qu'une
 * fanfare apres coup.
 */
export class ChantDuTrait {
  private osc: OscillatorNode | null = null
  private vol: GainNode | null = null

  commencer() {
    const a = audio()
    if (!a || this.osc) return
    this.osc = a.createOscillator()
    this.vol = a.createGain()
    this.osc.type = 'sine'
    this.osc.frequency.setValueAtTime(330, a.currentTime)
    this.vol.gain.setValueAtTime(0, a.currentTime)
    this.vol.gain.linearRampToValueAtTime(0.07, a.currentTime + 0.06)
    this.osc.connect(this.vol).connect(a.destination)
    this.osc.start()
  }

  /** `t` va de 0 a 1 le long du trait. */
  avancer(t: number) {
    const a = audio()
    if (!a || !this.osc) return
    const cible = 330 * Math.pow(2, Math.max(0, Math.min(1, t)))
    this.osc.frequency.linearRampToValueAtTime(cible, a.currentTime + 0.08)
  }

  arreter() {
    const a = audio()
    if (!a || !this.osc || !this.vol) return
    this.vol.gain.cancelScheduledValues(a.currentTime)
    this.vol.gain.setValueAtTime(this.vol.gain.value, a.currentTime)
    this.vol.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.12)
    this.osc.stop(a.currentTime + 0.15)
    this.osc = null
    this.vol = null
  }
}

// ------------------------------------------------------------- enregistrement

export const micDisponible = () =>
  typeof navigator !== 'undefined' &&
  !!navigator.mediaDevices?.getUserMedia &&
  typeof MediaRecorder !== 'undefined'

/** Choisit un format que le navigateur sait produire et relire. */
function formatEnregistrement(): string | undefined {
  for (const t of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']) {
    if (MediaRecorder.isTypeSupported?.(t)) return t
  }
  return undefined
}

export interface Enregistrement {
  arreter: () => Promise<Blob>
}

export async function enregistrer(): Promise<Enregistrement> {
  const flux = await navigator.mediaDevices.getUserMedia({ audio: true })
  const mimeType = formatEnregistrement()
  const rec = new MediaRecorder(flux, mimeType ? { mimeType } : undefined)
  const morceaux: BlobPart[] = []
  rec.ondataavailable = (e) => {
    if (e.data.size) morceaux.push(e.data)
  }
  rec.start()

  return {
    arreter: () =>
      new Promise<Blob>((resolve) => {
        rec.onstop = () => {
          flux.getTracks().forEach((t) => t.stop())
          resolve(new Blob(morceaux, { type: rec.mimeType || 'audio/webm' }))
        }
        rec.stop()
      }),
  }
}

let enCours: HTMLAudioElement | null = null

/** Joue un son enregistre. Un seul a la fois : deux voix qui se chevauchent
 *  n'apprennent rien. */
export function jouerBlob(blob: Blob): Promise<void> {
  enCours?.pause()
  const url = URL.createObjectURL(blob)
  const el = new Audio(url)
  enCours = el
  return new Promise((resolve) => {
    const fin = () => {
      URL.revokeObjectURL(url)
      resolve()
    }
    el.onended = fin
    el.onerror = fin
    void el.play().catch(fin)
  })
}

/**
 * Pour un mot entier, la synthese vocale francaise de l'iPad fait tres bien
 * l'affaire, et ne coute rien. On ne la fuit que pour les sons isoles.
 */
export function direMot(mot: string) {
  try {
    const u = new SpeechSynthesisUtterance(mot)
    u.lang = 'fr-FR'
    u.rate = 0.85
    speechSynthesis.cancel()
    speechSynthesis.speak(u)
  } catch {
    /* pas de synthèse vocale sur cet appareil : on reste muet */
  }
}
