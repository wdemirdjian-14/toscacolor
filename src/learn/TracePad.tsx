import { useCallback, useEffect, useRef, useState } from 'react'
import { sparkleStroke } from '../engine/effects'
import { BASELINE, BOX_H, BOX_W, CAP_TOP, type Letter } from './letters'
import { MESSAGE, checkStroke, pointAtFraction, samplePath, type Pt, type Verdict } from './trace'
import { ChantDuTrait, sonLettreReussie, sonRecommence, sonTraitReussi, wakeAudio } from './audio'
import Princesse from './Princesse'

/** Largeur du trait modele, dans le repere de la lettre. */
const BANDE = 21
const TOLERANCES = {
  1: { trait: 13, depart: 20 },
  2: { trait: 13, depart: 20 },
  3: { trait: 16, depart: 24 },
} as const

interface Props {
  lettre: Letter
  /** 1 guidé plein, 2 pointillés, 3 de mémoire. */
  niveau: 1 | 2 | 3
  onFini: () => void
  /** Dit la consigne a voix haute : elle ne sait pas encore lire. */
  onDire?: (phrase: string) => void
}

/**
 * L'ardoise.
 *
 * Elle montre le geste, puis le fait refaire. Le trait de l'enfant est bride a
 * la bande du modele — le meme mecanisme que le « mode facile » du coloriage —
 * pour qu'une main de cinq ans qui appuie de travers rende quand meme un trait
 * propre. Ce qui est juge, en revanche, ce sont les points bruts : on ne
 * valide pas ce qu'on a corrige pour elle.
 */
export default function TracePad({ lettre, niveau, onFini, onDire }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [trait, setTrait] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const [demo, setDemo] = useState(true)

  const faits = useRef<Pt[][]>([])
  const encours = useRef<Pt[]>([])
  const pointerId = useRef<number | null>(null)
  const chant = useRef(new ChantDuTrait())
  const demoT = useRef(0)
  const anim = useRef(0)
  const secousse = useRef(0)

  const traitRef = useRef(0)
  traitRef.current = trait
  const demoRef = useRef(true)
  demoRef.current = demo

  // --------------------------------------------------------------- reperes

  const frame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const scale = Math.min((rect.width * 0.88) / BOX_W, (rect.height * 0.9) / BOX_H)
    return {
      rect,
      scale,
      ox: (rect.width - BOX_W * scale) / 2,
      oy: (rect.height - BOX_H * scale) / 2,
    }
  }, [])

  const toBox = useCallback(
    (clientX: number, clientY: number): Pt => {
      const f = frame()!
      return {
        x: (clientX - f.rect.left - f.ox) / f.scale,
        y: (clientY - f.rect.top - f.oy) / f.scale,
      }
    },
    [frame],
  )

  // ----------------------------------------------------------------- rendu

  const dessiner = useCallback(() => {
    const canvas = canvasRef.current
    const f = frame()
    if (!canvas || !f) return
    const ctx = canvas.getContext('2d')!
    const dpr = canvas.width / Math.max(f.rect.width, 1)

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const tremble = secousse.current > 0 ? Math.sin(secousse.current * 1.1) * 4 : 0
    ctx.setTransform(dpr * f.scale, 0, 0, dpr * f.scale, dpr * (f.ox + tremble), dpr * f.oy)

    // La réglure : la lettre est posée sur une ligne, comme sur le cahier.
    ctx.lineWidth = 1 / f.scale
    ctx.strokeStyle = '#C3CCE6'
    for (const y of [CAP_TOP, (CAP_TOP + BASELINE) / 2, BASELINE]) {
      ctx.beginPath()
      ctx.moveTo(-14, y)
      ctx.lineTo(BOX_W + 14, y)
      ctx.stroke()
    }
    ctx.lineWidth = 2 / f.scale
    ctx.strokeStyle = '#9FAED6'
    ctx.beginPath()
    ctx.moveTo(-14, BASELINE)
    ctx.lineTo(BOX_W + 14, BASELINE)
    ctx.stroke()

    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    // Le modèle, plus ou moins présent selon le niveau.
    lettre.strokes.forEach((d, i) => {
      const p = new Path2D(d)
      const encore = i >= traitRef.current
      ctx.save()
      ctx.lineWidth = BANDE
      if (niveau === 1) {
        ctx.strokeStyle = encore ? '#DCE3F2' : '#EEF1F8'
      } else if (niveau === 2) {
        ctx.strokeStyle = encore ? '#C9D3EA' : '#EEF1F8'
        ctx.lineWidth = 3
        ctx.setLineDash([7, 8])
      } else {
        ctx.strokeStyle = '#EDF0F7'
        ctx.lineWidth = 2
        ctx.setLineDash([3, 10])
      }
      ctx.stroke(p)
      ctx.restore()
    })

    // Ce qu'elle a déjà écrit.
    ctx.strokeStyle = '#16233D'
    ctx.lineWidth = 11
    for (const pts of faits.current) {
      if (pts.length < 2) continue
      ctx.beginPath()
      ctx.moveTo(pts[0].x, pts[0].y)
      for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y)
      ctx.stroke()
    }

    // Le trait en cours.
    if (encours.current.length > 1) {
      ctx.strokeStyle = '#E4335A'
      ctx.beginPath()
      ctx.moveTo(encours.current[0].x, encours.current[0].y)
      for (const p of encours.current.slice(1)) ctx.lineTo(p.x, p.y)
      ctx.stroke()
    }

    // La démonstration : un point parcourt le trait, comme un doigt.
    if (demoRef.current && traitRef.current < lettre.strokes.length) {
      const d = lettre.strokes[traitRef.current]
      const t = demoT.current
      ctx.save()
      ctx.strokeStyle = '#E4335A'
      ctx.lineWidth = 9
      ctx.globalAlpha = 0.45
      const trace = new Path2D(d)
      const total = samplePath(d, 1.5)
      const jusqua = Math.max(1, Math.floor(total.length * t))
      ctx.beginPath()
      ctx.moveTo(total[0].x, total[0].y)
      for (let i = 1; i < jusqua; i++) ctx.lineTo(total[i].x, total[i].y)
      ctx.stroke()
      ctx.restore()
      void trace
      const p = pointAtFraction(d, t)
      ctx.fillStyle = '#E4335A'
      ctx.beginPath()
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2)
      ctx.fill()
    }

    // Le départ du trait à faire, et son sens.
    if (traitRef.current < lettre.strokes.length) {
      const d = lettre.strokes[traitRef.current]
      const pts = samplePath(d, 2)
      const a = pts[0]
      const b = pts[Math.min(pts.length - 1, 6)]
      ctx.fillStyle = '#E4335A'
      ctx.beginPath()
      ctx.arc(a.x, a.y, 7.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#E4335A'
      ctx.lineWidth = 3.5
      const ang = Math.atan2(b.y - a.y, b.x - a.x)
      const tip = { x: a.x + Math.cos(ang) * 22, y: a.y + Math.sin(ang) * 22 }
      ctx.beginPath()
      ctx.moveTo(tip.x, tip.y)
      ctx.lineTo(tip.x - Math.cos(ang - 0.5) * 10, tip.y - Math.sin(ang - 0.5) * 10)
      ctx.moveTo(tip.x, tip.y)
      ctx.lineTo(tip.x - Math.cos(ang + 0.5) * 10, tip.y - Math.sin(ang + 0.5) * 10)
      ctx.stroke()
    }
  }, [frame, lettre, niveau])

  const invalider = useCallback(() => {
    requestAnimationFrame(dessiner)
  }, [dessiner])

  // ------------------------------------------------------------ animations

  useEffect(() => {
    if (!demo) return
    // La démonstration se mesure en temps, pas en images : sur un appareil
    // lent, ou dans un onglet que le navigateur ralentit, compter les images
    // la ferait durer indéfiniment — et pendant ce temps l'ardoise n'écoute pas.
    const DUREE = 1400
    const debut = performance.now()
    let stop = false
    const pas = () => {
      if (stop) return
      demoT.current = (performance.now() - debut) / DUREE
      if (demoT.current >= 1.2) {
        setDemo(false)
        return
      }
      dessiner()
      anim.current = requestAnimationFrame(pas)
    }
    anim.current = requestAnimationFrame(pas)
    const secours = window.setTimeout(() => setDemo(false), DUREE * 1.4)
    return () => {
      stop = true
      cancelAnimationFrame(anim.current)
      window.clearTimeout(secours)
    }
  }, [demo, trait, dessiner])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      canvas.width = Math.round(rect.width * dpr)
      canvas.height = Math.round(rect.height * dpr)
      dessiner()
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [dessiner])

  useEffect(() => {
    faits.current = []
    encours.current = []
    setTrait(0)
    setMessage(null)
    setDemo(true)
  }, [lettre, niveau])

  // -------------------------------------------------------------- pointeurs

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (trait >= lettre.strokes.length || pointerId.current !== null) return
    // Une enfant de cinq ans n'attend pas la fin de la démonstration : poser le
    // crayon l'interrompt et commence le trait.
    if (demo) setDemo(false)
    wakeAudio()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* capture refusée : on dessine quand même */
    }
    pointerId.current = e.pointerId
    encours.current = [toBox(e.clientX, e.clientY)]
    setMessage(null)
    chant.current.commencer()
    invalider()
  }

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerId !== pointerId.current) return
    // Sur iPad, un seul pointermove porte plusieurs échantillons : on les prend
    // tous, sinon une courbe rapide devient une suite de segments droits.
    const natif = e.nativeEvent
    const echantillons =
      typeof natif.getCoalescedEvents === 'function' ? natif.getCoalescedEvents() : []
    for (const ev of echantillons.length ? echantillons : [natif]) {
      encours.current.push(toBox(ev.clientX, ev.clientY))
    }
    const ref = samplePath(lettre.strokes[trait], 2)
    const dernier = encours.current[encours.current.length - 1]
    let proche = 0
    let best = Infinity
    for (let i = 0; i < ref.length; i++) {
      const d = (ref[i].x - dernier.x) ** 2 + (ref[i].y - dernier.y) ** 2
      if (d < best) {
        best = d
        proche = i
      }
    }
    chant.current.avancer(proche / Math.max(1, ref.length - 1))
    invalider()
  }

  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerId !== pointerId.current) return
    pointerId.current = null
    chant.current.arreter()

    const ref = samplePath(lettre.strokes[trait], 2)
    const verdict: Verdict = checkStroke(encours.current, ref, TOLERANCES[niveau])

    if (verdict.ok) {
      // On garde le modèle, pas le tracé : l'écriture reste belle, ce qui donne
      // envie de continuer, alors que c'est bien son geste qui a été jugé.
      faits.current.push(ref)
      encours.current = []
      const suivant = trait + 1
      setTrait(suivant)
      if (suivant >= lettre.strokes.length) {
        sonLettreReussie()
        feterLaLettre()
        setTimeout(onFini, 1100)
      } else {
        sonTraitReussi()
        onDire?.('Bravo. Encore un trait.')
        setDemo(true)
      }
    } else {
      encours.current = []
      const raison = verdict.raison ?? 'incomplet'
      setMessage(MESSAGE[raison])
      // La consigne est dite, pas seulement affichee : c'est la seule qui
      // lui parvienne.
      onDire?.(`${MESSAGE[raison]}.`)
      sonRecommence()
      secouer()
      setDemo(true)
    }
    invalider()
  }

  const secouer = () => {
    secousse.current = 12
    const pas = () => {
      secousse.current -= 1
      dessiner()
      if (secousse.current > 0) requestAnimationFrame(pas)
    }
    requestAnimationFrame(pas)
  }

  /** Des paillettes sur la lettre finie — le même semis que dans le coloriage. */
  const feterLaLettre = () => {
    const canvas = canvasRef.current
    const f = frame()
    if (!canvas || !f) return
    const ctx = canvas.getContext('2d')!
    const dpr = canvas.width / Math.max(f.rect.width, 1)
    let etape = 0
    const pas = () => {
      dessiner()
      ctx.setTransform(dpr * f.scale, 0, 0, dpr * f.scale, dpr * f.ox, dpr * f.oy)
      for (let i = 0; i < lettre.strokes.length; i++) {
        const pts = samplePath(lettre.strokes[i], 3)
        sparkleStroke(ctx, pts, 20 + etape * 2, 1000 + i * 17 + etape, 0.42)
      }
      etape++
      if (etape < 22) requestAnimationFrame(pas)
    }
    requestAnimationFrame(pas)
  }

  return (
    <div className="ardoise">
      <canvas
        ref={canvasRef}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
      <div className="ardoise-barre">
        <Princesse
          etat={message ? 'parle' : 'calme'}
          taille={74}
          label="Montre-moi encore"
          onClick={() => {
            setDemo(true)
            onDire?.('Regarde. Pose ton crayon sur le point rouge, et suis la flèche.')
          }}
        />
        <span className={`conseil${message ? ' visible' : ''}`}>{message ?? ''}</span>
        <span className="compte">
          trait {Math.min(trait + 1, lettre.strokes.length)} sur {lettre.strokes.length}
        </span>
      </div>
    </div>
  )
}
