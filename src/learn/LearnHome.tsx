import { useEffect, useMemo, useState } from 'react'
import { IconBack, IconMagic } from '../components/icons'
import ParentGate from '../components/ParentGate'
import { getKidName, getProgres, setProgres } from '../engine/storage'
import { LETTERS, ORDRE_DES_SONS, letterOf, lettersOfWord, type Letter } from './letters'
import LetterLesson from './LetterLesson'
import Princesse from './Princesse'
import { parler, preparerVoix, taire } from './narration'
import SoundStudio from './SoundStudio'

type Vue = { nom: 'accueil' } | { nom: 'lecon'; char: string } | { nom: 'studio' }

/** Le niveau monte tout seul : elle ne choisit jamais une difficulté. */
function niveauDe(reussites: number): 1 | 2 | 3 {
  if (reussites >= 4) return 3
  if (reussites >= 2) return 2
  return 1
}

export default function LearnHome({ onQuitter }: { onQuitter: () => void }) {
  const [vue, setVue] = useState<Vue>({ nom: 'accueil' })
  const [progres, setP] = useState(getProgres)
  const [portail, setPortail] = useState(false)
  const [parle, setParle] = useState(false)

  // La consigne est dite, jamais seulement ecrite : elle ne lit pas encore.
  const consigne = () => {
    setParle(true)
    void parler('Choisis une lettre pour commencer.').then(() => setParle(false))
  }
  useEffect(() => {
    preparerVoix()
    const t = setTimeout(consigne, 500)
    return () => {
      clearTimeout(t)
      taire()
    }
  }, [])

  const prenom = (getKidName() || 'Tosca').toUpperCase()
  const lettresDuPrenom = useMemo(() => lettersOfWord(prenom), [prenom])

  const acquises = ORDRE_DES_SONS.filter((c) => (progres[c]?.reussites ?? 0) >= 2).length

  const terminer = (char: string) => {
    const avant = progres[char]
    const suivant = {
      ...progres,
      [char]: {
        id: char,
        reussites: (avant?.reussites ?? 0) + 1,
        etoiles: (avant?.etoiles ?? 0) + 1,
        niveau: niveauDe((avant?.reussites ?? 0) + 1),
        updatedAt: Date.now(),
      },
    }
    setP(suivant)
    setProgres(suivant)
    setVue({ nom: 'accueil' })
  }

  if (vue.nom === 'studio') return <SoundStudio onQuitter={() => setVue({ nom: 'accueil' })} />

  if (vue.nom === 'lecon') {
    const lettre = letterOf(vue.char)!
    return (
      <LetterLesson
        lettre={lettre}
        niveau={niveauDe(progres[vue.char]?.reussites ?? 0)}
        onFini={() => terminer(vue.char)}
        onQuitter={() => setVue({ nom: 'accueil' })}
      />
    )
  }

  const Case = ({ l }: { l: Letter }) => {
    const r = progres[l.char]?.reussites ?? 0
    const etat = r >= 4 ? 'sue' : r >= 2 ? 'en-cours' : r >= 1 ? 'vue' : ''
    return (
      <button
        className={`lettre-case ${etat}`}
        onClick={() => {
          taire()
          setVue({ nom: 'lecon', char: l.char })
        }}
      >
        <span className="lc-char">{l.char}</span>
        <span className="lc-etoiles">{'★'.repeat(Math.min(3, r))}</span>
      </button>
    )
  }

  return (
    <div className="screen">
      <button className="back" onClick={onQuitter}>
        <IconBack /> Accueil
      </button>

      <div className="apprendre-tete">
        <h2 className="section-title">Lire et écrire</h2>
        <span className="apprendre-compte">
          {acquises} lettre{acquises > 1 ? 's' : ''} sur 26
        </span>
      </div>

      <div className="accueil-guide">
        <Princesse etat={parle ? 'parle' : 'attend'} taille={104} onClick={consigne} label="Réécouter la consigne" />
        <div>
          <h3 className="sous-titre sans-marge">Mon prénom</h3>
          <p className="photo-note">
            Le premier mot qu’on apprend à écrire. Touche une lettre pour commencer.
          </p>
        </div>
      </div>
      <div className="prenom-rangee">
        {lettresDuPrenom.map((l, i) => (
          <Case key={`${l.char}-${i}`} l={l} />
        ))}
      </div>

      <h3 className="sous-titre">Toutes les lettres</h3>
      <p className="photo-note">
        Rangées par ordre des sons, pas par ordre alphabétique : les voyelles d’abord, puis les
        consonnes qu’on peut tenir avec la voix.
      </p>
      <div className="alphabet">
        {ORDRE_DES_SONS.map((c) => (
          <Case key={c} l={letterOf(c) ?? LETTERS[0]} />
        ))}
      </div>

      <button className="studio-cta" onClick={() => setPortail(true)}>
        <IconMagic />
        <span>
          <b>Le studio des sons</b>
          <i>Pour un adulte : enregistrer sa voix pour chaque lettre.</i>
        </span>
      </button>

      {portail && (
        <ParentGate
          action="ouvrir le studio des sons"
          onPass={() => {
            setPortail(false)
            setVue({ nom: 'studio' })
          }}
          onCancel={() => setPortail(false)}
        />
      )}
    </div>
  )
}
