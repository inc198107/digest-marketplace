import { useState } from 'react';
import { strings } from '../strings';
import type { ArtifactType } from '../types';
import { FACETS, type Facet, type View } from '../view';

export const filterLabel = (facet: Facet, value: string): string =>
  facet === 'type' ? strings.typeMany(value as ArtifactType) : facet === 'category' ? strings.category(value) : value;

interface FiltersProps {
  view: View;
  activeCount: number;
  onToggle: (facet: Facet, value: string) => void;
}

export function Filters({ view, activeCount, onToggle }: FiltersProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="button filters-toggle" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>
        <span>{strings.filters.title}</span>
        <span className="filters-summary">{activeCount > 0 ? strings.filters.active(activeCount) : strings.filters.none}</span>
      </button>
      <aside id="filters" className="filters" data-open={open} aria-label={strings.filters.title}>
        {FACETS.filter((facet) => view.facets[facet].length > 0).map((facet) => (
          <fieldset key={facet}>
            <legend>{strings.filters[facet]}</legend>
            {view.facets[facet].map(({ value, count, active }) => (
              <label key={value} className="filter" data-empty={count === 0 && !active} data-active={active}>
                <input type="checkbox" checked={active} onChange={() => onToggle(facet, value)} />
                <span className="filter-label">{filterLabel(facet, value)}</span>
                <span className="filter-count">{count}</span>
              </label>
            ))}
          </fieldset>
        ))}
      </aside>
    </>
  );
}
