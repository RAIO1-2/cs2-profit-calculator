import { useState, useEffect } from 'react'
import { Session } from '@supabase/supabase-js'
import { Toaster } from 'sonner'
import { supabase } from './lib/supabase'
import CS2ProfitCalculator from './CS2_Profit_Calculator'
import { AuthScreen } from './components/AuthScreen'

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Leer sesión existente al cargar
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })

    // Escuchar cambios de auth (login / logout)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-[#00ffa3] border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background:   '#0f0f0f',
            border:       '1px solid #2a2a2a',
            color:        '#fafafa',
            fontSize:     '13px',
            fontFamily:   'Inter, system-ui, sans-serif',
            borderRadius: '12px',
          },
        }}
      />
      {session ? <CS2ProfitCalculator user={session.user} /> : <AuthScreen />}
    </>
  )
}

export default App
