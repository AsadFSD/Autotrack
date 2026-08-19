import React, { Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router-dom';
import { store } from './app/store';
import { router } from './app/routes';
import AppWrapper from './app/AppWrapper';import './styles/tailwind.css';import './styles/globals.css';
import './styles/layout.css';

const Fallback = () => (
  <div style={{
    height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: '#f0f4f8', color: '#1e40af', fontSize: '1.1rem', fontWeight: 700,
  }}>
    🚗 Loading AutoTrack…
  </div>
);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <AppWrapper>
        <Suspense fallback={<Fallback />}>
          <RouterProvider router={router} />
        </Suspense>
      </AppWrapper>
    </Provider>
  </React.StrictMode>
);
