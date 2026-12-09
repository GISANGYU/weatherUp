import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { MusicProvider } from './lib/music.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MusicProvider>
      <App />
    </MusicProvider>
  </React.StrictMode>,
);
