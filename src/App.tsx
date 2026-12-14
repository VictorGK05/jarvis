import { Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './app/Layout'
import { modules } from './modules/registry'

export default function App() {
  return (
    <Layout>
      <Suspense fallback={<p className="p-6 text-muted">Se încarcă…</p>}>
        <Routes>
          {modules.map((m) => (
            <Route key={m.id} path={m.path} element={<m.Component />} />
          ))}
          <Route path="*" element={<p className="p-6 text-muted">Pagina nu există, domnule.</p>} />
        </Routes>
      </Suspense>
    </Layout>
  )
}
