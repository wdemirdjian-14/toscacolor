/**
 * Tout ce qui est demande doit etre dit.
 *
 * Une enfant de cinq ans ne lit pas : un mode d'emploi ecrit a l'ecran ne lui
 * apprend rien et la laisse devant un ecran qu'elle ne comprend pas. Chaque
 * consigne est donc prononcee, et peut etre redite autant de fois qu'elle veut.
 *
 * La synthese vocale convient ici : elle lit tres bien une phrase francaise.
 * C'est seulement pour un phoneme isole qu'elle echoue — on lui demande « t »,
 * elle repond « té » — et ces sons-la viennent du studio, enregistres par un
 * adulte. Une consigne ne doit donc jamais contenir une lettre seule.
 */

let voix: SpeechSynthesisVoice | null = null
let prete = false

function choisirVoix(): SpeechSynthesisVoice | null {
  try {
    const toutes = speechSynthesis.getVoices()
    const fr = toutes.filter((v) => v.lang?.toLowerCase().startsWith('fr'))
    if (!fr.length) return null
    // Une voix francaise locale fonctionne hors ligne ; c'est ce qu'on prefere.
    return fr.find((v) => v.localService) ?? fr[0]
  } catch {
    return null
  }
}

export function preparerVoix() {
  if (prete || typeof speechSynthesis === 'undefined') return
  prete = true
  voix = choisirVoix()
  // Les voix arrivent parfois apres coup : on reessaie quand elles se chargent.
  speechSynthesis.addEventListener?.('voiceschanged', () => {
    voix = choisirVoix()
  })
}

export const voixDisponible = () =>
  typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'

export function taire() {
  try {
    speechSynthesis.cancel()
  } catch {
    /* rien à interrompre */
  }
}

/** Dit une phrase. La promesse se resout a la fin, pour pouvoir enchainer. */
export function parler(texte: string, options: { interrompre?: boolean } = {}): Promise<void> {
  if (!voixDisponible() || !texte.trim()) return Promise.resolve()
  preparerVoix()
  if (options.interrompre !== false) taire()

  return new Promise((resolve) => {
    try {
      const u = new SpeechSynthesisUtterance(texte)
      u.lang = 'fr-FR'
      if (voix) u.voice = voix
      // Lent et un peu haut : on s'adresse a une enfant, pas a un adulte presse.
      u.rate = 0.88
      u.pitch = 1.12
      let fini = false
      const fin = () => {
        if (fini) return
        fini = true
        resolve()
      }
      u.onend = fin
      u.onerror = fin
      // Filet de securite : sur certains navigateurs onend ne vient jamais.
      setTimeout(fin, 900 + texte.length * 95)
      speechSynthesis.speak(u)
    } catch {
      resolve()
    }
  })
}

export const silence = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/**
 * Un enchainement de consignes et de sons, joue dans l'ordre.
 * `son` est un enregistrement ; `dire` une phrase ; `pause` un silence.
 */
export type Sequence = Array<{ dire?: string; son?: Blob | null; pause?: number }>

export async function raconter(
  sequence: Sequence,
  jouerSon: (b: Blob) => Promise<void>,
  encours?: { annule: boolean },
) {
  for (const etape of sequence) {
    if (encours?.annule) return
    if (etape.dire) await parler(etape.dire)
    else if (etape.son) await jouerSon(etape.son)
    else if (etape.pause) await silence(etape.pause)
  }
}
