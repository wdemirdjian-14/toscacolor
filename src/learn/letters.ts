/**
 * Les lettres capitales, decrites par leur geste.
 *
 * Chaque lettre est une suite de traits, dans l'ordre ou on les ecrit, et
 * chacun part d'un point precis pour aller dans un sens precis. C'est ce qu'on
 * appelle le ductus, et c'est la seule chose qui compte vraiment : un O trace a
 * l'envers ressemble a un O, mais ne s'attachera jamais au reste.
 *
 * Le repere va de 0 a 100 en largeur ; la lettre tient entre y=10 (le haut) et
 * y=120 (la ligne d'ecriture), dans une boite haute de 140.
 */

export const BOX_W = 100
export const BOX_H = 140
/** La ligne sur laquelle la lettre est posee. */
export const BASELINE = 120
export const CAP_TOP = 10

export interface Letter {
  char: string
  /** Les traits, dans l'ordre d'ecriture. Chaque `d` commence au point de depart. */
  strokes: string[]
  /** Le son de la lettre, tel qu'on le prononce — jamais son nom. */
  son: string
  /** L'image qui aide a s'en souvenir. */
  mot: string
  /** Une voyelle se tient avec la voix ; elle s'assemble plus facilement. */
  voyelle?: boolean
}

export const LETTERS: Letter[] = [
  { char: 'A', son: 'a',  mot: 'avion',   voyelle: true,
    strokes: ['M50,10 L15,120', 'M50,10 L85,120', 'M28,85 L72,85'] },
  { char: 'B', son: 'b',  mot: 'ballon',
    strokes: ['M25,10 L25,120', 'M25,10 C72,10 72,65 25,65', 'M25,65 C80,65 80,120 25,120'] },
  { char: 'C', son: 'k',  mot: 'cadeau',
    strokes: ['M80,32 C68,12 30,8 20,45 C11,80 26,118 50,118 C66,118 76,108 81,96'] },
  { char: 'D', son: 'd',  mot: 'dauphin',
    strokes: ['M25,10 L25,120', 'M25,10 C86,12 86,118 25,120'] },
  { char: 'E', son: 'e',  mot: 'escargot', voyelle: true,
    strokes: ['M25,10 L25,120', 'M25,10 L80,10', 'M25,65 L70,65', 'M25,120 L80,120'] },
  { char: 'F', son: 'f',  mot: 'fraise',
    strokes: ['M25,10 L25,120', 'M25,10 L80,10', 'M25,65 L70,65'] },
  { char: 'G', son: 'g',  mot: 'gâteau',
    strokes: ['M80,32 C68,12 30,8 20,45 C11,80 26,118 50,118 C72,118 82,102 82,78 L58,78'] },
  { char: 'H', son: 'h',  mot: 'hibou',
    strokes: ['M25,10 L25,120', 'M80,10 L80,120', 'M25,65 L80,65'] },
  { char: 'I', son: 'i',  mot: 'igloo',    voyelle: true,
    strokes: ['M50,10 L50,120', 'M28,10 L72,10', 'M28,120 L72,120'] },
  { char: 'J', son: 'j',  mot: 'jardin',
    strokes: ['M70,10 L70,94 C70,118 40,126 27,104'] },
  { char: 'K', son: 'k',  mot: 'koala',
    strokes: ['M25,10 L25,120', 'M78,10 L30,68', 'M44,54 L80,120'] },
  { char: 'L', son: 'l',  mot: 'licorne',
    strokes: ['M25,10 L25,120 L80,120'] },
  { char: 'M', son: 'm',  mot: 'maman',
    strokes: ['M20,120 L20,10 L50,76 L80,10 L80,120'] },
  { char: 'N', son: 'n',  mot: 'nuage',
    strokes: ['M22,120 L22,10 L78,120 L78,10'] },
  { char: 'O', son: 'o',  mot: 'orange',  voyelle: true,
    strokes: ['M50,10 C26,10 15,42 16,68 C17,100 31,120 50,120 C69,120 83,100 84,68 C85,42 74,10 50,10 Z'] },
  { char: 'P', son: 'p',  mot: 'papa',
    strokes: ['M25,10 L25,120', 'M25,10 C80,10 80,70 25,70'] },
  { char: 'Q', son: 'k',  mot: 'quille',
    strokes: ['M50,10 C26,10 15,42 16,68 C17,100 31,120 50,120 C69,120 83,100 84,68 C85,42 74,10 50,10 Z',
              'M62,94 L88,126'] },
  { char: 'R', son: 'r',  mot: 'renard',
    strokes: ['M25,10 L25,120', 'M25,10 C80,10 80,68 25,68', 'M48,68 L82,120'] },
  { char: 'S', son: 's',  mot: 'serpent',
    strokes: ['M78,30 C72,12 32,7 24,32 C16,56 50,62 63,73 C79,86 76,118 46,118 C32,118 23,110 19,99'] },
  { char: 'T', son: 't',  mot: 'tortue',
    strokes: ['M18,10 L82,10', 'M50,10 L50,120'] },
  { char: 'U', son: 'u',  mot: 'usine',   voyelle: true,
    strokes: ['M22,10 L22,88 C22,116 78,116 78,88 L78,10'] },
  { char: 'V', son: 'v',  mot: 'vélo',
    strokes: ['M20,10 L50,120 L80,10'] },
  { char: 'W', son: 'v',  mot: 'wagon',
    strokes: ['M15,10 L33,120 L50,48 L67,120 L85,10'] },
  { char: 'X', son: 'ks', mot: 'xylophone',
    strokes: ['M22,10 L78,120', 'M78,10 L22,120'] },
  { char: 'Y', son: 'i',  mot: 'yaourt',
    strokes: ['M22,10 L50,66 L78,10', 'M50,66 L50,120'] },
  { char: 'Z', son: 'z',  mot: 'zèbre',
    strokes: ['M22,10 L78,10 L22,120 L78,120'] },
]

const BY_CHAR = new Map(LETTERS.map((l) => [l.char, l]))
export const letterOf = (char: string) => BY_CHAR.get(char.toUpperCase())

/**
 * L'ordre d'apprentissage n'est pas alphabetique.
 *
 * On commence par les voyelles, puis par les consonnes qu'on peut tenir avec la
 * voix — fffff, sssss, mmmmm — parce qu'elles glissent dans la voyelle qui suit
 * et forment la syllabe toutes seules. Les consonnes qui claquent viennent
 * apres : /p/ ne se tient pas, donc « p…a » ne donne pas « pa » tout seul.
 */
export const ORDRE_DES_SONS = [
  'A', 'I', 'O', 'U', 'E',
  'L', 'M', 'R', 'F', 'S', 'V', 'J', 'Z',
  'P', 'T', 'N', 'B', 'D', 'C', 'G',
  'H', 'K', 'Q', 'W', 'X', 'Y',
]

/** Les lettres d'un mot, dans l'ordre, en ignorant ce qu'on ne sait pas tracer. */
export function lettersOfWord(word: string): Letter[] {
  return [...word.toUpperCase()]
    .map((c) => BY_CHAR.get(c))
    .filter((l): l is Letter => Boolean(l))
}
