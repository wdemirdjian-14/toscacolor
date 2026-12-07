/**
 * Verifier un trace d'enfant contre le geste attendu.
 *
 * Remplir la forme ne suffit pas. On regarde quatre choses, qui sont exactement
 * celles qu'une maitresse corrige : est-elle partie du bon endroit, est-elle
 * allee dans le bon sens, a-t-elle parcouru tout le trait, et est-elle restee
 * dessus. Un O trace a l'envers ressemble a un O, mais la main n'a pas appris
 * le mouvement qui permettra, plus tard, de l'attacher a la lettre suivante.
 */

export interface Pt {
  x: number
  y: number
}

export type Raison = 'depart' | 'sens' | 'incomplet' | 'dehors'

export interface Verdict {
  ok: boolean
  raison?: Raison
  /** Part du trait modele effectivement parcourue, de 0 a 1. */
  couverture: number
}

const SVG_NS = 'http://www.w3.org/2000/svg'
let holder: SVGSVGElement | null = null
let probe: SVGPathElement | null = null

/** Un chemin hors ecran sert de regle : il sait mesurer et se decouper. */
function getProbe(): SVGPathElement {
  if (!probe) {
    holder = document.createElementNS(SVG_NS, 'svg')
    holder.setAttribute('width', '0')
    holder.setAttribute('height', '0')
    holder.style.position = 'absolute'
    holder.style.opacity = '0'
    holder.style.pointerEvents = 'none'
    probe = document.createElementNS(SVG_NS, 'path')
    holder.appendChild(probe)
    document.body.appendChild(holder)
  }
  return probe
}

const cache = new Map<string, Pt[]>()

/** Decoupe un trait en points reguliers, dans le repere de la lettre. */
export function samplePath(d: string, step = 2): Pt[] {
  const key = `${d}|${step}`
  const hit = cache.get(key)
  if (hit) return hit

  const p = getProbe()
  p.setAttribute('d', d)
  const total = p.getTotalLength()
  const n = Math.max(2, Math.ceil(total / step))
  const out: Pt[] = []
  for (let i = 0; i <= n; i++) {
    const pt = p.getPointAtLength((total * i) / n)
    out.push({ x: pt.x, y: pt.y })
  }
  cache.set(key, out)
  return out
}

export function pathLength(d: string): number {
  const p = getProbe()
  p.setAttribute('d', d)
  return p.getTotalLength()
}

/** Le point situe a la fraction `t` du trait : sert a animer la demonstration. */
export function pointAtFraction(d: string, t: number): Pt {
  const p = getProbe()
  p.setAttribute('d', d)
  const pt = p.getPointAtLength(p.getTotalLength() * Math.max(0, Math.min(1, t)))
  return { x: pt.x, y: pt.y }
}

const dist2 = (a: Pt, b: Pt) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2

/** Index du point du modele le plus proche, et sa distance. */
function nearest(ref: Pt[], p: Pt): { i: number; d: number } {
  let best = 0
  let bd = Infinity
  for (let i = 0; i < ref.length; i++) {
    const d = dist2(ref[i], p)
    if (d < bd) {
      bd = d
      best = i
    }
  }
  return { i: best, d: Math.sqrt(bd) }
}

export interface Tolerances {
  /** Distance acceptee autour du trait modele. */
  trait: number
  /** Distance acceptee autour du point de depart. */
  depart: number
}

/**
 * `user` et `ref` sont dans le meme repere que la lettre (0-100 × 0-140).
 * Les tolerances s'expriment donc aussi dans ce repere.
 */
export function checkStroke(user: Pt[], ref: Pt[], tol: Tolerances): Verdict {
  if (user.length < 3) return { ok: false, raison: 'incomplet', couverture: 0 }

  const debut = user[0]
  const finModele = ref[ref.length - 1]
  const dDepart = Math.hypot(debut.x - ref[0].x, debut.y - ref[0].y)
  const dFin = Math.hypot(debut.x - finModele.x, debut.y - finModele.y)

  // Partie de la mauvaise extremite : c'est le sens qui est faux, pas le soin.
  if (dDepart > tol.depart) {
    return { ok: false, raison: dFin < dDepart ? 'sens' : 'depart', couverture: 0 }
  }

  const proches = user.map((p) => nearest(ref, p))

  // Reste-t-elle sur le trait ?
  const dehors = proches.filter((n) => n.d > tol.trait).length / proches.length
  if (dehors > 0.28) return { ok: false, raison: 'dehors', couverture: 0 }

  // Avance-t-elle dans le bon sens ? On regarde la progression le long du
  // modele : quelques retours en arriere sont normaux, une marche arriere non.
  let avant = 0
  let arriere = 0
  for (let i = 1; i < proches.length; i++) {
    const delta = proches[i].i - proches[i - 1].i
    if (delta > 0) avant += delta
    else if (delta < 0) arriere -= delta
  }
  if (avant + arriere > 0 && avant / (avant + arriere) < 0.68) {
    return { ok: false, raison: 'sens', couverture: 0 }
  }

  // A-t-elle parcouru tout le trait ?
  const touche = new Uint8Array(ref.length)
  for (const p of user) {
    for (let i = 0; i < ref.length; i++) {
      if (dist2(ref[i], p) <= tol.trait * tol.trait) touche[i] = 1
    }
  }
  let n = 0
  for (let i = 0; i < touche.length; i++) n += touche[i]
  const couverture = n / ref.length
  if (couverture < 0.78) return { ok: false, raison: 'incomplet', couverture }

  return { ok: true, couverture }
}

export const MESSAGE: Record<Raison, string> = {
  depart: 'Commence au point rouge',
  sens: 'Suis la flèche, dans ce sens',
  incomplet: 'Va jusqu’au bout du trait',
  dehors: 'Reste bien sur le trait',
}
