import './styles.css';
import { hydrateRoot } from 'react-dom/client';
import { InstallBox, type InstallBoxProps } from './components/InstallBox';

// The rest of an artifact page is finished HTML.
for (const element of document.querySelectorAll<HTMLElement>('[data-install]')) {
  hydrateRoot(element, <InstallBox {...(JSON.parse(element.dataset.install!) as InstallBoxProps)} />);
}
