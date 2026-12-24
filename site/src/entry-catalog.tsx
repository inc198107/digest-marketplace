import './styles.css';
import { hydrateRoot } from 'react-dom/client';
import { CatalogPage } from './components/CatalogPage';
import catalog from './generated/catalog.json';
import type { CatalogData } from './types';

hydrateRoot(document.getElementById('root')!, <CatalogPage catalog={catalog as unknown as CatalogData} />);
