import { useEffect, useRef, useState } from 'react'
import { allSons, saveSon, type Son } from '../engine/storage'
import { IconBack } from '../components/icons'
import { ORDRE_DES_SONS, letterOf } from './letters'
import { enregistrer, jouerBlob, micDisponible, wakeAudio, type Enregistrement } from './audio'
import { idSonParent } from './LetterLesson'

/**
 * Le studio des sons.
 *
 * La synthese vocale ne sait pas prononcer un phoneme : on lui demande « b »,
 * elle repond « bé ». Or c'est « bé » qui empeche d'assembler — « bé » + « a »
 * ne donne pas « ba ». Les sons doivent donc venir d'une vraie voix, et autant
 * que ce soit celle de la maison : rien a telecharger, rien qui sorte de
 * l'appareil, et l'enfant apprend a lire avec une voix qu'elle aime.
 */
export default function SoundStudio({ onQuitter }: { onQuitter: () => void }) {
  const [sons, setSons] = useState<Record<string, Blob>>({})
  const [actif, setActif] = useState<string | null>(null)
  const rec = useRef<Enregistrement | null>(null)

  const recharger = () =>
    void allSons().then((liste: Son[]) => {
      const m: Record<string, Blob> = {}
      for (const s of liste) m[s.id] = s.blob
      setSons(m)
    })
  useEffect(recharger, [])

  const basculer = async (char: string) => {
    wakeAudio()
    if (actif === char && rec.current) {
      const blob = await rec.current.arreter()
      rec.current = null
      setActif(null)
      await saveSon({ id: idSonParent(char), blob, updatedAt: Date.now() })
      recharger()
      void jouerBlob(blob)
      return
    }
    if (rec.current) {
      await rec.current.arreter()
      rec.current = null
    }
    try {
      rec.current = await enregistrer()
      setActif(char)
    } catch {
      setActif(null)
    }
  }

  const faits = ORDRE_DES_SONS.filter((c) => sons[idSonParent(c)]).length

  return (
    <div className="screen">
      <button className="back" onClick={onQuitter}>
        <IconBack /> Retour
      </button>
      <h2 className="section-title">Le studio des sons</h2>
      <p className="photo-note">
        Dites le <b>son</b> de la lettre, pas son nom : «&nbsp;mmmm&nbsp;» et pas
        «&nbsp;èmme&nbsp;», «&nbsp;ffff&nbsp;» et pas «&nbsp;èffe&nbsp;». C’est ce qui lui permettra
        d’assembler les syllabes. Tout reste sur cet appareil.
      </p>

      {!micDisponible() && (
        <div className="empty">Le micro n’est pas accessible sur cet appareil.</div>
      )}

      <div className="studio-compte">
        {faits} son{faits > 1 ? 's' : ''} sur {ORDRE_DES_SONS.length} enregistré
        {faits > 1 ? 's' : ''}
      </div>

      <div className="studio-grille">
        {ORDRE_DES_SONS.map((char) => {
          const l = letterOf(char)!
          const blob = sons[idSonParent(char)]
          return (
            <div key={char} className={`studio-case${blob ? ' pret' : ''}`}>
              <span className="studio-lettre">{char}</span>
              <span className="studio-mot">
                «&nbsp;{l.son}&nbsp;» · {l.mot}
              </span>
              <div className="studio-actions">
                <button
                  className={`micro petit${actif === char ? ' actif' : ''}`}
                  onClick={() => void basculer(char)}
                  disabled={!micDisponible()}
                >
                  {actif === char ? 'Stop' : blob ? 'Refaire' : 'Enregistrer'}
                </button>
                {blob && (
                  <button className="ghost petit" onClick={() => void jouerBlob(blob)}>
                    Écouter
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
