import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import StudentCheckinPage from './components/StudentCheckinPage.jsx';
import './index.css';

const isCheckinRoute =
  typeof window !== 'undefined' &&
  window.location.pathname.replace(/\/+$/, '') === '/checkin';

createRoot(document.getElementById('root')).render(
  <StrictMode>{isCheckinRoute ? <StudentCheckinPage /> : <App />}</StrictMode>
);
