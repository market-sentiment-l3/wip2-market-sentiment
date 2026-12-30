import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import Fehlergrenze from './components/Fehlergrenze.jsx';
import './styles.css';

try {
  document.documentElement.classList.toggle('tagmodus', localStorage.getItem('ms-modus') === 'tag');
} catch {
  // Standard ist der Nachtmodus.
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Fehlergrenze>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Fehlergrenze>
  </React.StrictMode>
);
