import { useCallback, useEffect, useRef, useState } from 'react'
import { getSon, saveSon } from '../engine/storage'
import { IconBack } from '../components/icons'
import type { Letter } from './letters'
import { LETTERS } from './letters'
import Princesse, { type EtatPrincesse } from './Princesse'
import TracePad from './TracePad'
import { parler, preparerVoix, raconter, taire } from './narration'
import {
  enregistrer,
  jouerBlob,
  micDisponible,
  sonEtoile,
  wakeAudio,
  type Enregistrement,
} from './audio'

export const idSonParent = (char: string) => `lettre:${char}`
export const idSonEnfant = (char: string) => `lettre:${char}:enfant`

type Moment = 'ecouter' | 'dire' | 'ecrire' | 'lire' | 'bravo'
const SUITE: Moment[] = ['ecouter', 'dire', 'ecrire', 'lire', 'bravo']

interface Props {
  lettre: Letter
  niveau: 1 | 2 | 3
  onFini: (reussi: boolean) => void
  onQuitter: () => void
}

/**
 * Une lettre, en quatre moments : ecouter le son, le dire, l'ecrire, le
 * retrouver.
 *
 * Tout est dit a voix haute. Une enfant de cinq ans ne lit pas encore : le
 * texte a l'ecran est la pour l'adulte qui passe derriere, jamais pour elle.
 * Et a chaque instant une seule chose bouge — la princesse, ou le bouton a
 * toucher — pour qu'elle sache toujours ou appuyer.
 */
export default function LetterLesson({ lettre, niveau, onFini, onQuitter }: Props) {
  const [moment, setMoment] = useState<Moment>('ecouter')
  const [sonParent, setSonParent] = useState<Blob | null>(null)
  const [sonEnfant, setSonEnfant] = useState<Blob | null>(null)
  const [enregistre, setEnregistre] = useState(false)
  const [parle, setParle] = useState(false)
  const rec = useRef<Enregistrement | null>(null)
  const vivant = useRef({ annule: false })

  useEffect(() => {
    preparerVoix()
    return () => {
      vivant.current.annule = true
      taire()
    }
  }, [])

  useEffect(() => {
    setMoment('ecouter')
    setSonEnfant(null)
    void getSon(idSonParent(lettre.char)).then((s) => setSonParent(s?.blob ?? null))
  }, [lettre])

  const avancer = () => {
    taire()
    const i = SUITE.indexOf(moment)
    setMoment(SUITE[Math.min(i + 1, SUITE.length - 1)])
  }

  /** Le son de la lettre : la voix enregistrée si elle existe, sinon le mot. */
  const direLeSon = useCallback(async () => {
    wakeAudio()
    if (sonParent) await jouerBlob(sonParent)
    else await parler(lettre.mot)
  }, [sonParent, lettre])

  /** Joue la consigne du moment. Une seule à la fois, annulable. */
  const annoncer = useCallback(
    async (sequence: Parameters<typeof raconter>[0]) => {
      const jeton = { annule: false }
      vivant.current.annule = true
      vivant.current = jeton
      setParle(true)
      await raconter(sequence, jouerBlob, jeton)
      if (!jeton.annule) setParle(false)
    },
    [],
  )

  // La consigne part dès l'arrivée sur le moment, sans qu'elle ait à demander.
  useEffect(() => {
    const t = setTimeout(() => {
      if (moment === 'ecouter') {
        void annoncer([
          { dire: 'Écoute bien.' },
          { son: sonParent },
          ...(sonParent ? [] : [{ dire: lettre.mot }]),
          { dire: `Comme dans ${lettre.mot}.` },
          { dire: 'Appuie sur la princesse.' },
        ])
      } else if (moment === 'dire') {
        void annoncer([
          { dire: 'À toi maintenant.' },
          { dire: micDisponible() ? 'Appuie sur le micro, et répète le son.' : 'Répète le son.' },
        ])
      } else if (moment === 'ecrire') {
        void annoncer([
          { dire: 'Maintenant, on écrit.' },
          { dire: 'Pose ton crayon sur le point rouge, et suis la flèche.' },
        ])
      } else if (moment === 'lire') {
        void annoncer([
          { dire: 'Trouve la lettre qui fait' },
          { son: sonParent },
          ...(sonParent ? [] : [{ dire: `comme dans ${lettre.mot}` }]),
          { dire: 'Touche-la.' },
        ])
      } else if (moment === 'bravo') {
        void annoncer([{ dire: `Bravo ! Tu sais écrire la lettre de ${lettre.mot}.` }])
      }
    }, 320)
    return () => clearTimeout(t)
  }, [moment, annoncer, sonParent, lettre])

  const etat: EtatPrincesse = parle ? 'parle' : moment === 'bravo' ? 'fete' : 'attend'

  const basculerEnregistrement = async () => {
    wakeAudio()
    taire()
    if (rec.current) {
      const blob = await rec.current.arreter()
      rec.current = null
      setEnregistre(false)
      setSonEnfant(blob)
      await saveSon({ id: idSonEnfant(lettre.char), blob, updatedAt: Date.now() })
      setTimeout(() => void jouerBlob(blob), 250)
      return
    }
    try {
      rec.current = await enregistrer()
      setEnregistre(true)
    } catch {
      setMoment('ecrire')
    }
  }

  return (
    <div className="lecon">
      <div className="lecon-barre">
        <button className="icon-btn" onClick={onQuitter} aria-label="Retour">
          <IconBack />
        </button>
        <div className="etapes-points" aria-hidden="true">
          {SUITE.slice(0, 4).map((m) => (
            <i key={m} className={SUITE.indexOf(m) <= SUITE.indexOf(moment) ? 'on' : ''} />
          ))}
        </div>
        <span className="lecon-titre">{lettre.char}</span>
      </div>

      {moment === 'ecouter' && (
        <div className="moment">
          <button
            className="grande-lettre"
            onClick={() => void direLeSon()}
            aria-label="Entendre encore"
          >
            {lettre.char}
          </button>
          <p className="moment-dit">
            On dit le son de <b>{lettre.mot}</b>.
          </p>
          <Princesse etat={etat} taille={160} onClick={avancer} label="Continuer" />
        </div>
      )}

      {moment === 'dire' && (
        <div className="moment">
          <button
            className="grande-lettre calme"
            onClick={() => void direLeSon()}
            aria-label="Entendre encore"
          >
            {lettre.char}
          </button>
          {micDisponible() ? (
            <>
              <button
                className={`micro${enregistre ? ' actif' : sonEnfant ? '' : ' appelle'}`}
                onClick={() => void basculerEnregistrement()}
              >
                {enregistre ? 'J’ai fini' : sonEnfant ? 'Recommencer' : 'Parler'}
              </button>
              {sonEnfant && (
                <div className="comparer">
                  <button className="ghost" onClick={() => void direLeSon()}>
                    Le modèle
                  </button>
                  <button className="ghost" onClick={() => void jouerBlob(sonEnfant)}>
                    Ma voix
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="moment-note">Le micro n’est pas disponible ici.</p>
          )}
          <Princesse
            etat={parle ? 'parle' : sonEnfant || !micDisponible() ? 'attend' : 'calme'}
            taille={120}
            onClick={avancer}
            label="Passer à l’écriture"
          />
        </div>
      )}

      {moment === 'ecrire' && (
        <div className="moment plein">
          <TracePad
            lettre={lettre}
            niveau={niveau}
            onFini={avancer}
            onDire={(phrase) => void parler(phrase)}
          />
        </div>
      )}

      {moment === 'lire' && (
        <Retrouver
          lettre={lettre}
          etat={etat}
          onRedire={() => void direLeSon()}
          onTrouve={() => {
            sonEtoile()
            void parler('Oui ! C’est bien elle.')
            setTimeout(avancer, 1100)
          }}
        />
      )}

      {moment === 'bravo' && (
        <div className="moment">
          <div className="grande-lettre fete">{lettre.char}</div>
          <Princesse etat="fete" taille={150} />
          <p className="moment-dit">
            Tu sais écrire le <b>{lettre.char}</b> de <b>{lettre.mot}</b>.
          </p>
          <div className="moment-actions">
            <button
              className="ghost"
              onClick={() => {
                taire()
                setMoment('ecrire')
              }}
            >
              Encore celle-ci
            </button>
            <button
              className="primary"
              onClick={() => {
                taire()
                onFini(true)
              }}
            >
              Une autre lettre
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Retrouver la lettre d'apres son son : c'est deja lire. */
function Retrouver({
  lettre,
  etat,
  onTrouve,
  onRedire,
}: {
  lettre: Letter
  etat: EtatPrincesse
  onTrouve: () => void
  onRedire: () => void
}) {
  const [rate, setRate] = useState<string | null>(null)
  const choix = useRef<string[]>([])

  if (!choix.current.length) {
    const autres = LETTERS.filter((l) => l.char !== lettre.char)
      .sort(() => Math.random() - 0.5)
      .slice(0, 5)
      .map((l) => l.char)
    choix.current = [...autres, lettre.char].sort(() => Math.random() - 0.5)
  }

  return (
    <div className="moment">
      <div className="guide-coin">
        <Princesse etat={etat === 'parle' ? 'parle' : 'calme'} taille={90} onClick={onRedire} label="Réécouter" />
        <p className="moment-dit">
          Où est le <b>{lettre.char}</b> ?
        </p>
      </div>
      <div className="grille-lettres">
        {choix.current.map((c) => (
          <button
            key={c}
            className={`case-lettre${rate === c ? ' rate' : ''}`}
            onClick={() => {
              if (c === lettre.char) onTrouve()
              else {
                setRate(c)
                void parler('Non, regarde encore.')
              }
            }}
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  )
}
