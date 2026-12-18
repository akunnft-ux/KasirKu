import { render } from 'preact';
import '@fontsource-variable/inter';
import './styles/tokens.css';
import './styles/base.css';
import { App } from './app/App';

const root = document.getElementById('app');
if (!root) {
  throw new Error('Root element #app tidak ditemukan');
}

render(<App />, root);
