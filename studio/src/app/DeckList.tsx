import { useMemo, useState } from 'react'
import { CLOUD, signOut as cloudSignOut } from '../api/cloud/config'
import { clearMediaCache } from '../api/cloud/worker'
import type { DeckSummary } from '../api/client'
import { useDeck, useDeckList } from '../api/live'
import { SlideView } from '../engine/SlideView'
import { Stage } from '../engine/Stage'
import { resolveSlide } from '../engine/masters'
import { ThemeScope } from '../engine/ThemeScope'
import type { DeckMeta } from '../schema/deck'
import type { Issue } from '../schema/issues'
import { Icon } from '../ui/Icon'
import { IssueList } from '../ui/IssueList'
import { href } from './route'
import './DeckList.css'

async function signOut() {
  if (!confirm('Auf diesem Gerät abmelden? Deine Decks bleiben im Repo.')) return
  await cloudSignOut()
  await clearMediaCache()
  location.reload()
}

type Category = NonNullable<DeckMeta['category']>

/** Reihenfolge und Titel der Gruppen; Decks ohne Kategorie landen unter „Weitere“. */
const GROUPS: { key: Category | 'other'; title: string }[] = [
  { key: 'schule', title: 'Schule & Uni' },
  { key: 'kunde', title: 'Kunden & Pitches' },
  { key: 'portfolio', title: 'Portfolio' },
  { key: 'archiv', title: 'Archiv' },
  { key: 'demo', title: 'Demos' },
  { key: 'other', title: 'Weitere' },
]

/** Titel, Name, Tags und Beschreibung – alles klein geschrieben, damit die Suche nicht auf Groß/Klein achtet. */
function haystack(d: DeckSummary): string {
  return [d.title, d.name, d.description, d.meta?.description, ...(d.meta?.tags ?? [])].join(' ').toLowerCase()
}

export function DeckList({ brandIssues }: { brandIssues: Issue[] }) {
  const list = useDeckList()
  const decks = useMemo(() => list.value ?? [], [list.value])
  const [query, setQuery] = useState('')

  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = decks.filter((d) => words.every((w) => haystack(d).includes(w)))
  const groups = GROUPS.map((g) => ({
    ...g,
    decks: shown.filter((d) => (d.meta?.category ?? 'other') === g.key).sort((a, b) => (b.meta?.date ?? '').localeCompare(a.meta?.date ?? '') || a.title.localeCompare(b.title, 'de')),
  })).filter((g) => g.decks.length > 0)
  const openTotal = decks.reduce((n, d) => n + d.openNotes, 0)

  return (
    <main className="decks">
      <header className="decks__header">
        <div>
          <h1>Studio</h1>
          <p className="muted">
            Deine Präsentationen
            {openTotal > 0 && ` · ${openTotal} offene Anmerkung${openTotal === 1 ? '' : 'en'}`}
          </p>
        </div>
        <div className="decks__actions">
          <label className="search">
            <Icon name="search" size={16} />
            <input
              type="search"
              value={query}
              placeholder="Suchen"
              aria-label="Decks suchen"
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {CLOUD && (
            <button type="button" className="btn btn--tall btn--plain" onClick={() => void signOut()} title="Dieses Gerät abmelden">
              Abmelden
            </button>
          )}
        </div>
      </header>

      {brandIssues.length > 0 && <IssueList title="brand/brand.json ist ungültig" issues={brandIssues} />}
      {list.status === 'offline' && (
        <IssueList title={CLOUD ? 'Keine Verbindung zu GitHub' : 'Keine Verbindung zum Dev-Server'} issues={list.issues} />
      )}
      {CLOUD && list.status === 'invalid' && <IssueList title="GitHub" issues={list.issues} />}

      {list.status !== 'loading' && decks.length === 0 && list.status !== 'offline' && (
        <div className="decks__empty">
          <Icon name="sparkle" size={28} />
          <h2>Noch keine Präsentationen</h2>
          <p className="muted">
            Bitte Claude zum Beispiel: <em>„Bau mir ein Deck über mein Portfolio.“</em>
            <br />
            Decks liegen in <code className="mono">studio/decks/&lt;name&gt;/deck.json</code>.
          </p>
        </div>
      )}

      {decks.length > 0 && shown.length === 0 && (
        <div className="decks__empty">
          <Icon name="search" size={28} />
          <h2>Nichts gefunden</h2>
          <p className="muted">Zu „{query}“ gibt es kein Deck – gesucht wird in Titel, Beschreibung und Tags.</p>
        </div>
      )}

      {groups.map((g) => (
        <section key={g.key} className="decks__group" aria-label={g.title}>
          <h2 className="decks__group-title">
            {g.title} <span className="muted">{g.decks.length}</span>
          </h2>
          <div className="decks__grid">
            {g.decks.map((d) => (
              <DeckCard key={d.name} summary={d} />
            ))}
          </div>
        </section>
      ))}
    </main>
  )
}

function DeckCard({ summary }: { summary: DeckSummary }) {
  const deck = useDeck(summary.name)
  const first = deck.value?.slides[0] && resolveSlide(deck.value, deck.value.slides[0])
  const invalid = summary.issues.length > 0

  return (
    <a className="deck-card" href={href({ page: 'deck', name: summary.name })}>
      <div className="deck-card__thumb">
        {deck.value && first ? (
          <ThemeScope theme={deck.value.theme} intensity={deck.value.intensity} textStyles={deck.value.textStyles} colors={deck.value.colors}>
            <Stage format={deck.value.format}>
              <SlideView
                slide={first}
                deckName={summary.name}
                mode="thumb"
                width={deck.value.format.width}
                height={deck.value.format.height}
              />
            </Stage>
          </ThemeScope>
        ) : (
          <div className="deck-card__blank" />
        )}
        {invalid && (
          <span className="deck-card__badge" title={summary.issues.map((i) => `${i.path}: ${i.message}`).join('\n')}>
            <Icon name="warning" size={12} /> Prüfen
          </span>
        )}
        {summary.openNotes > 0 && (
          <span className="deck-card__notes" title={`${summary.openNotes} offene Anmerkung${summary.openNotes === 1 ? '' : 'en'}`}>
            <Icon name="comment" size={12} /> {summary.openNotes}
          </span>
        )}
      </div>
      <div className="deck-card__meta">
        <strong>{deck.value?.title ?? summary.title}</strong>
        <span className="muted">
          {invalid
            ? `${summary.issues.length} Problem${summary.issues.length === 1 ? '' : 'e'}`
            : `${summary.slideCount} Folien${summary.meta?.tags?.length ? ' · ' + summary.meta.tags.join(', ') : ''}`}
        </span>
      </div>
    </a>
  )
}
