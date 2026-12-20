import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App.jsx';
import { store } from './app/store.js';
import { adminSessionExpired, bootstrapAdmin } from './features/auth/authSlice.js';
import { studentSessionExpired, bootstrapStudent } from './features/auth/studentAuthSlice.js';
import './index.css';

window.addEventListener('wbbvet:admin-expired', () => store.dispatch(adminSessionExpired()));
window.addEventListener('wbbvet:student-expired', () => store.dispatch(studentSessionExpired()));

store.dispatch(bootstrapAdmin());
store.dispatch(bootstrapStudent());

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <App />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            style: { background: '#211714', color: '#FBF6EC', borderRadius: '10px', fontSize: '13.5px', padding: '10px 14px' },
            success: { iconTheme: { primary: '#E4C069', secondary: '#211714' } },
            error: { style: { background: '#6E1423', color: '#fff' } },
          }}
        />
      </BrowserRouter>
    </Provider>
  </React.StrictMode>
);
