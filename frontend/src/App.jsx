import { Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { seiten, login, nichtGefunden } from './routes.jsx';

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        {login && <Route path="/login" element={login} />}
        <Route element={<Layout />}>
          {seiten.map((s) => (
            <Route key={s.pfad} path={s.pfad} element={s.element} />
          ))}
          <Route path="*" element={nichtGefunden} />
        </Route>
      </Routes>
    </Suspense>
  );
}
