import React from 'react';
import ReactDOM from 'react-dom/client';
import * as Sentry from '@sentry/browser';
import { App } from './App';
import './index.css';

Sentry.init({
  dsn: 'https://6973db4b1abe408291c5c33e10832f51@glitchtip.indirect.biz/1',
  tracesSampleRate: 1,
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
