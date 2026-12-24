import type { ArtifactType } from '../types';

const TYPE_PATHS: Record<ArtifactType, string> = {
  plugin: 'M2.5 2.5h5v5h-5zM10.5 2.5h5v5h-5zM2.5 10.5h5v5h-5zM10.5 13h5M13 10.5v5',
  skill: 'M4 2h7l3.5 3.5V16H4zM7 8h5M7 11.5h5',
  agent: 'M9 2.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3 16c0-3.2 2.6-5 6-5s6 1.8 6 5',
  command: 'M11.5 2.5l-5 13',
  mcp: 'M6 2v4M12 2v4M4 6h10v3a5 5 0 0 1-10 0zM9 14v2.5',
};

const SHAPES = {
  search: { path: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21', box: 24, width: 2.2 },
  close: { path: 'M4 4l12 12M16 4 4 16', box: 20, width: 2.2 },
  copy: { path: 'M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3', box: 16, width: 1.6 },
  tick: { path: 'M2.5 8.5l3.5 3.5 7.5-8', box: 16, width: 1.6 },
} as const;

/** Icons are decoration: the text next to them always says the same. */
export function Icon({ name, size }: { name: keyof typeof SHAPES; size: number }) {
  const { path, box, width } = SHAPES[name];
  return (
    <svg className="icon" aria-hidden="true" width={size} height={size} viewBox={`0 0 ${box} ${box}`} strokeWidth={width}>
      <path d={path} />
    </svg>
  );
}

export function TypeIcon({ type }: { type: ArtifactType }) {
  return (
    <svg className="icon" aria-hidden="true" width={18} height={18} viewBox="0 0 18 18" strokeWidth={1.7}>
      <path d={TYPE_PATHS[type]} />
    </svg>
  );
}
