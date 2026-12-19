import { Navigate, Route, Routes } from 'react-router';
import { Layout, RotaProtegida } from './components/Layout';
import { DetalhePauta } from './pages/DetalhePauta';
import { Login } from './pages/Login';
import { NovaPauta } from './pages/NovaPauta';
import { Pautas } from './pages/Pautas';
import { Relatorio } from './pages/Relatorio';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RotaProtegida />}>
        <Route element={<Layout />}>
          <Route path="/pautas" element={<Pautas />} />
          <Route element={<RotaProtegida perfis={['SECRETARIA', 'EDITOR']} />}>
            <Route path="/pautas/nova" element={<NovaPauta />} />
          </Route>
          <Route path="/pautas/:id" element={<DetalhePauta />} />
          <Route element={<RotaProtegida perfis={['EDITOR']} />}>
            <Route path="/relatorio" element={<Relatorio />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/pautas" replace />} />
    </Routes>
  );
}
