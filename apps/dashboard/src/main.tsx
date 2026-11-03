import React from 'react';
import ReactDOM from 'react-dom/client';
import * as Sentry from '@sentry/browser';
import { App } from './App';
import './index.css';

Sentry.init({
  dsn: 'http://6973db4b1abe408291c5c33e10832f51@glitchtip-dv4p8zhcyzo61imqu3ymsifd.2.31.0.54.sslip.io/1',
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
