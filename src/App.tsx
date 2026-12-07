import { useEffect, useMemo, useState } from 'react'
import { THEMES, previewUrl, type Coloring, type Level, type Theme } from './art'
import ColoringView from './components/ColoringView'
import PhotoStudio from './components/PhotoStudio'
import LearnHome from './learn/LearnHome'
import { IconBack, IconCamera, IconPencil } from './components/icons'
import { watchOffline, type OfflineState } from './engine/offline'
import {
  allPapers,
  allWorks,
  deletePaper,
  deleteWork,
  getKidName,
  setKidName,
  type Paper,
  type Work,
} from './engine/storage'

type View =
  | { name: 'home' }
  | { name: 'theme'; themeId: string }
  | { name: 'color'; themeId: string; pageId: string }
  | { name: 'photo' }
  | { name: 'learn' }

const PHOTO_THEME_ID = 'mes-photos'

const OFFLINE_LABEL: Record<OfflineState, string> = {
  preparation: 'Préparation…',
  pret: '✓ Marche sans réseau',
  indisponible: 'Réseau nécessaire',
}

const OFFLINE_HINT: Record<OfflineState, string> = {
  preparation: "L'application se met en mémoire, patiente quelques secondes.",
  pret: "Tout est enregistré sur cet appareil : tu peux couper le Wi-Fi et colorier jusqu'au bout.",
  indisponible: 'Le mode hors ligne demande une connexion sécurisée (https).',
}

export default function App() {
  const [view, setView] = useState<View>({ name: 'home' })
  const [works, setWorks] = useState<Work[]>([])
  const [papers, setPapers] = useState<Paper[]>([])
  const [kid, setKid] = useState(getKidName())
  const [offline, setOffline] = useState<OfflineState>('preparation')
  const [loaded, setLoaded] = useState(false)

  useEffect(() => watchOffline(setOffline), [])

  const refresh = () => {
    void Promise.all([allWorks(), allPapers()]).then(([w, p]) => {
      setWorks(w.sort((a, b) => b.updatedAt - a.updatedAt))
      setPapers(p.sort((a, b) => b.createdAt - a.createdAt))
      setLoaded(true)
    })
  }
  useEffect(refresh, [])

  const byId = useMemo(() => new Map(works.map((w) => [w.id, w])), [works])

  // Les photos transformées forment un thème comme les autres, ce qui leur donne
  // la même galerie, la même reprise et la même impression sans rien dupliquer.
  const photoTheme = useMemo<Theme>(
    () => ({
      id: PHOTO_THEME_ID,
      name: 'Mes photos',
      accent: '#7B4FC0',
      pages: papers.map<Coloring>((p) => ({
        id: p.id,
        title: p.title,
        level: 'moyen' as Level,
        thumb: p.thumb,
        art: () => ({ kind: 'png', url: p.linePng }),
      })),
    }),
    [papers],
  )

  const themes = useMemo(
    () => (papers.length ? [photoTheme, ...THEMES] : THEMES),
    [papers.length, photoTheme],
  )

  // Un coloriage dont le modèle a disparu ne doit plus s'afficher. On se
  // contente de le masquer : effacer d'office pourrait emporter des données
  // pendant que la base est encore en train de se charger.
  const visibleWorks = works.filter((w) =>
    themes.some((t) => t.id === w.themeId && t.pages.some((p) => p.id === w.pageId)),
  )

  if (view.name === 'learn') {
    return <LearnHome onQuitter={() => setView({ name: 'home' })} />
  }

  if (view.name === 'photo') {
    return (
      <PhotoStudio
        onBack={() => setView({ name: 'home' })}
        onCreated={(paper) => {
          refresh()
          setView({ name: 'color', themeId: PHOTO_THEME_ID, pageId: paper.id })
        }}
      />
    )
  }

  if (view.name === 'color') {
    const theme = themes.find((t) => t.id === view.themeId)
    const page = theme?.pages.find((p) => p.id === view.pageId)
    if (!theme || !page) {
      return (
        <div className="screen">
          <button className="back" onClick={() => setView({ name: 'home' })}>
            <IconBack /> Accueil
          </button>
          <div className="empty">Ce coloriage n'existe plus.</div>
        </div>
      )
    }
    return (
      <ColoringView
        theme={theme}
        page={page}
        saved={byId.get(`${theme.id}:${page.id}`)}
        onExit={() => {
          refresh()
          setView({ name: 'theme', themeId: theme.id })
        }}
      />
    )
  }

  if (view.name === 'theme') {
    const theme = themes.find((t) => t.id === view.themeId)
    if (!theme) return null
    return (
      <ThemeScreen
        theme={theme}
        works={byId}
        onBack={() => setView({ name: 'home' })}
        onOpen={(page) => setView({ name: 'color', themeId: theme.id, pageId: page.id })}
        onDelete={
          theme.id === PHOTO_THEME_ID
            ? (page) => {
                if (!confirm(`Supprimer « ${page.title} » ?`)) return
                // Le modèle et le coloriage en cours sont deux enregistrements
                // distincts : n'effacer que le premier laissait une vignette
                // orpheline dans « Mes coloriages ».
                void Promise.all([
                  deletePaper(page.id),
                  deleteWork(`${PHOTO_THEME_ID}:${page.id}`),
                ]).then(refresh)
              }
            : undefined
        }
      />
    )
  }

  return (
    <div className="screen">
      <div className="masthead">
        <div className="logo">
          <img src="/logo.png" alt="" width={54} height={54} />
          <span className="wordmark">
            Tosca<span>Color</span>
          </span>
        </div>
        <div className="masthead-right">
          <span className={`offline offline-${offline}`} title={OFFLINE_HINT[offline]}>
            {OFFLINE_LABEL[offline]}
          </span>
          <div className="kid">
            <label htmlFor="kid">Prénom</label>
            <input
              id="kid"
              value={kid}
              placeholder="Toi"
              maxLength={18}
              onChange={(e) => {
                setKid(e.target.value)
                setKidName(e.target.value)
              }}
            />
          </div>
        </div>
      </div>

      <button className="apprendre-cta" onClick={() => setView({ name: 'learn' })}>
        <IconPencil />
        <span>
          <b>Lire et écrire</b>
          <i>Apprendre les lettres : les entendre, les dire, les tracer.</i>
        </span>
      </button>

      <button className="photo-cta" onClick={() => setView({ name: 'photo' })}>
        <IconCamera />
        <span>
          <b>Une photo en coloriage</b>
          <i>Ton chat, ton doudou, toi — la photo reste sur cet appareil.</i>
        </span>
      </button>

      {loaded && visibleWorks.length > 0 && (
        <>
          <h2 className="section-title">Mes coloriages</h2>
          <div className="grid">
            {visibleWorks.map((w) => (
              <button
                key={w.id}
                className="page-card"
                onClick={() => setView({ name: 'color', themeId: w.themeId, pageId: w.pageId })}
              >
                <img className="thumb" src={w.thumb} alt="" />
                <div className="meta">
                  <b>{w.title}</b>
                  <span>{w.done ? `Fini${w.signature ? ` · ${w.signature}` : ''}` : 'En cours'}</span>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      <h2 className="section-title">Choisis un thème</h2>
      <div className="grid">
        {themes.map((t) => (
          <button
            key={t.id}
            className={`theme-card${t.soon ? ' soon' : ''}`}
            disabled={t.soon}
            onClick={() => setView({ name: 'theme', themeId: t.id })}
          >
            <div className="dots">
              <i style={{ background: t.accent }} />
              <i style={{ background: '#FBD62F' }} />
              <i style={{ background: '#41A7DB' }} />
            </div>
            <div>
              <div className="name">{t.name}</div>
              <div className="count">{t.soon ? 'Bientôt' : `${t.pages.length} coloriages`}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

function ThemeScreen({
  theme,
  works,
  onBack,
  onOpen,
  onDelete,
}: {
  theme: Theme
  works: Map<string, Work>
  onBack: () => void
  onOpen: (page: Coloring) => void
  onDelete?: (page: Coloring) => void
}) {
  const [level, setLevel] = useState<Level | 'tous'>('tous')
  const thumbs = useMemo(() => new Map(theme.pages.map((p) => [p.id, previewUrl(p)])), [theme])
  const pages = theme.pages.filter((p) => level === 'tous' || p.level === level)

  return (
    <div className="screen">
      <button className="back" onClick={onBack}>
        <IconBack /> Thèmes
      </button>
      <h2 className="section-title">{theme.name}</h2>
      {!onDelete && (
        <div className="filters">
          {(['tous', 'facile', 'moyen'] as const).map((l) => (
            <button key={l} aria-pressed={level === l} onClick={() => setLevel(l)}>
              {l === 'tous' ? 'Tous' : l === 'facile' ? 'Grandes zones' : 'Plus détaillé'}
            </button>
          ))}
        </div>
      )}
      {pages.length === 0 ? (
        <div className="empty">Rien ici pour l'instant.</div>
      ) : (
        <div className="grid">
          {pages.map((p) => {
            const w = works.get(`${theme.id}:${p.id}`)
            return (
              <div key={p.id} className="page-slot">
                <button className="page-card" onClick={() => onOpen(p)}>
                  <img className="thumb" src={w?.thumb ?? thumbs.get(p.id)} alt={p.title} />
                  <div className="meta">
                    <b>{p.title}</b>
                    <span>
                      {p.level === 'facile' ? 'Grandes zones' : 'Plus détaillé'}
                      {w ? (w.done ? ' · fini' : ' · en cours') : ''}
                    </span>
                  </div>
                </button>
                {onDelete && (
                  <button
                    className="page-delete"
                    aria-label={`Supprimer ${p.title}`}
                    onClick={() => onDelete(p)}
                  >
                    ×
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
