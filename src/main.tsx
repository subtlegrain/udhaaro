import { render } from 'preact';
import '@fontsource/noto-sans-devanagari/devanagari-400.css';
import '@fontsource/noto-sans-devanagari/devanagari-700.css';
import './styles.css';
import { App } from './ui/App';
import { boot } from './state';

render(<App />, document.getElementById('app')!);
boot();
