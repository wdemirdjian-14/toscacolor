/**
 * La guide.
 *
 * Une enfant qui ne lit pas a besoin de savoir ou appuyer, tout le temps. La
 * princesse est ce repere unique : elle dit la consigne, et quand c'est a
 * l'enfant d'agir, elle s'anime a l'endroit exact ou il faut toucher. Il n'y a
 * jamais deux choses qui bougent en meme temps.
 *
 * Personnage original : aucune ressemblance avec un personnage sous licence,
 * ce qui vaut mieux pour une application publiee.
 */

export type EtatPrincesse = 'calme' | 'parle' | 'attend' | 'fete'

interface Props {
  etat?: EtatPrincesse
  taille?: number
  onClick?: () => void
  /** Ce que la princesse demande, pour les lecteurs d'écran et les adultes. */
  label?: string
}

export default function Princesse({ etat = 'calme', taille = 150, onClick, label }: Props) {
  const dessin = (
    <svg viewBox="0 0 120 120" width={taille} height={taille} aria-hidden="true">
      <circle cx="60" cy="60" r="56" fill="#FFD9E4" stroke="#E4335A" strokeWidth="3" />

      {/* chevelure, derrière la tête */}
      <path
        d="M26,62 C26,34 42,20 60,20 C78,20 94,34 94,62 C94,80 88,96 84,104 C80,86 76,74 70,70 L50,70 C44,74 40,86 36,104 C32,96 26,80 26,62 Z"
        fill="#9A6336"
      />

      {/* couronne */}
      <path
        d="M41,34 L47,20 L53,30 L60,17 L67,30 L73,20 L79,34 Z"
        fill="#FBD62F"
        stroke="#C98A12"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <circle cx="60" cy="27" r="3.4" fill="#E4335A" />

      {/* visage */}
      <circle cx="60" cy="62" r="25" fill="#F6D9BE" />
      <circle className="joue" cx="43" cy="70" r="5.4" fill="#FF8FB1" opacity=".75" />
      <circle className="joue" cx="77" cy="70" r="5.4" fill="#FF8FB1" opacity=".75" />

      <g className="yeux" fill="#231F2B">
        <ellipse cx="51" cy="60" rx="4.3" ry="5.8" />
        <ellipse cx="69" cy="60" rx="4.3" ry="5.8" />
      </g>
      <circle cx="49.4" cy="58" r="1.6" fill="#fff" />
      <circle cx="67.4" cy="58" r="1.6" fill="#fff" />

      <path
        className="bouche"
        d="M53,72 Q60,79 67,72"
        fill="none"
        stroke="#B3425C"
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* robe */}
      <path d="M33,112 C36,92 46,86 60,86 C74,86 84,92 87,112 Z" fill="#9159D6" />
      <path d="M52,86 L60,98 L68,86" fill="none" stroke="#6E36AC" strokeWidth="2.4" strokeLinejoin="round" />

      {etat === 'fete' && (
        <g className="etincelles" fill="#FBD62F">
          <path d="M14,32 l2.6,6 6,2.6 -6,2.6 -2.6,6 -2.6,-6 -6,-2.6 6,-2.6 Z" />
          <path d="M106,44 l2,4.6 4.6,2 -4.6,2 -2,4.6 -2,-4.6 -4.6,-2 4.6,-2 Z" />
          <path d="M100,16 l1.6,3.8 3.8,1.6 -3.8,1.6 -1.6,3.8 -1.6,-3.8 -3.8,-1.6 3.8,-1.6 Z" />
        </g>
      )}
    </svg>
  )

  const classe = `princesse p-${etat}`
  if (!onClick) return <div className={classe}>{dessin}</div>
  return (
    <button className={classe} onClick={onClick} aria-label={label ?? 'Continuer'}>
      {dessin}
    </button>
  )
}
