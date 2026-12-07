import { useCallback, useEffect, useRef, useState } from 'react'
import { getSon, saveSon } from '../engine/storage'
import { IconBack } from '../components/icons'
import type { Letter } from './letters'
import { LETTERS } from './letters'
import TracePad from './TracePad'
import {
  direMot,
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
 * retrouver. C'est l'ordre dans lequel un son entre : on l'entend, on le
 * produit, on le trace, et seulement ensuite on le reconnait a l'ecrit.
 */
export default function LetterLesson({ lettre, niveau, onFini, onQuitter }: Props) {
  const [moment, setMoment] = useState<Moment>('ecouter')
  const [sonParent, setSonParent] = useState<Blob | null>(null)
  const [sonEnfant, setSonEnfant] = useState<Blob | null>(null)
  const [enregistre, setEnregistre] = useState(false)
  const rec = useRef<Enregistrement | null>(null)

  useEffect(() => {
    setMoment('ecouter')
    setSonEnfant(null)
    void getSon(idSonParent(lettre.char)).then((s) => setSonParent(s?.blob ?? null))
  }, [lettre])

  const avancer = () => {
    const i = SUITE.indexOf(moment)
    setMoment(SUITE[Math.min(i + 1, SUITE.length - 1)])
  }

  /** La voix du parent si elle existe ; sinon le mot, dit par l'appareil. */
  const direLeSon = useCallback(() => {
    wakeAudio()
    if (sonParent) void jouerBlob(sonParent)
    else direMot(lettre.mot)
  }, [sonParent, lettre])

  useEffect(() => {
    if (moment === 'ecouter') {
      const t = setTimeout(direLeSon, 450)
      return () => clearTimeout(t)
    }
  }, [moment, direLeSon])

  const basculerEnregistrement = async () => {
    wakeAudio()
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
      // Micro refusé : ce moment n'est pas indispensable, on passe.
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
          <span className="moment-k">Écoute</span>
          <button className="grande-lettre" onClick={direLeSon} aria-label={`Entendre ${lettre.mot}`}>
            {lettre.char}
          </button>
          <p className="moment-dit">
            On dit <b>«&nbsp;{lettre.son}&nbsp;»</b>, comme dans <b>{lettre.mot}</b>.
          </p>
          {!sonParent && (
            <p className="moment-note">
              Un adulte peut enregistrer sa voix pour cette lettre, dans le studio des sons.
            </p>
          )}
          <div className="moment-actions">
            <button className="ghost" onClick={direLeSon}>
              Encore
            </button>
            <button className="primary" onClick={avancer}>
              À moi
            </button>
          </div>
        </div>
      )}

      {moment === 'dire' && (
        <div className="moment">
          <span className="moment-k">Dis-le</span>
          <div className="grande-lettre calme">{lettre.char}</div>
          <p className="moment-dit">Appuie, et dis «&nbsp;{lettre.son}&nbsp;».</p>
          {micDisponible() ? (
            <>
              <button
                className={`micro${enregistre ? ' actif' : ''}`}
                onClick={() => void basculerEnregistrement()}
              >
                {enregistre ? 'J’ai fini' : sonEnfant ? 'Recommencer' : 'Parler'}
              </button>
              {sonEnfant && (
                <div className="comparer">
                  <button className="ghost" onClick={direLeSon}>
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
          <div className="moment-actions">
            <button className="primary" onClick={avancer}>
              Maintenant, écrire
            </button>
          </div>
        </div>
      )}

      {moment === 'ecrire' && (
        <div className="moment plein">
          <span className="moment-k">Écris</span>
          <TracePad lettre={lettre} niveau={niveau} onFini={avancer} />
        </div>
      )}

      {moment === 'lire' && (
        <Retrouver
          lettre={lettre}
          onTrouve={() => {
            sonEtoile()
            setTimeout(avancer, 700)
          }}
        />
      )}

      {moment === 'bravo' && (
        <div className="moment">
          <span className="moment-k">Bravo</span>
          <div className="grande-lettre fete">{lettre.char}</div>
          <p className="moment-dit">
            Tu sais écrire le <b>{lettre.char}</b> de <b>{lettre.mot}</b>.
          </p>
          <div className="moment-actions">
            <button className="ghost" onClick={() => onFini(true)}>
              Une autre lettre
            </button>
            <button className="primary" onClick={() => setMoment('ecrire')}>
              Encore celle-ci
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Retrouver la lettre parmi d'autres : le moment ou ecrire devient lire. */
function Retrouver({ lettre, onTrouve }: { lettre: Letter; onTrouve: () => void }) {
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
      <span className="moment-k">Trouve</span>
      <p className="moment-dit">
        Où est le <b>{lettre.char}</b> ?
      </p>
      <div className="grille-lettres">
        {choix.current.map((c) => (
          <button
            key={c}
            className={`case-lettre${rate === c ? ' rate' : ''}`}
            onClick={() => (c === lettre.char ? onTrouve() : setRate(c))}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="moment-actions">
        <button className="ghost" onClick={onTrouve}>
          Passer
        </button>
      </div>
    </div>
  )
}
