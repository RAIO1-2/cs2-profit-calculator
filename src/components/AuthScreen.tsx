import { motion } from 'framer-motion'
import { Auth } from '@supabase/auth-ui-react'
import { ThemeSupa } from '@supabase/auth-ui-shared'
import { supabase } from '../lib/supabase'

export function AuthScreen() {
  return (
    <div className="min-h-screen bg-[#050505] text-[#fafafa] flex items-center justify-center p-4 font-sans">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
        className="w-full max-w-sm"
      >
        {/* Logo */}
        <div className="mb-8 text-center">
          <h1 className="text-6xl font-black tracking-tight leading-none mb-3">
            CS2 <span className="text-[#00ffa3]">Profit</span>
          </h1>
          <p className="text-[#4b5563] text-sm">
            Iniciá sesión para guardar tus inversiones
          </p>
        </div>

        {/* Auth card */}
        <div className="p-6 rounded-2xl bg-[#0f0f0f] border border-[#2a2a2a]">
          <Auth
            supabaseClient={supabase}
            appearance={{
              theme: ThemeSupa,
              variables: {
                default: {
                  colors: {
                    brand:                       '#00ffa3',
                    brandAccent:                 '#00cc82',
                    brandButtonText:             '#050505',
                    defaultButtonBackground:     '#1a1a1a',
                    defaultButtonBackgroundHover:'#2a2a2a',
                    defaultButtonBorder:         '#2a2a2a',
                    defaultButtonText:           '#fafafa',
                    dividerBackground:           '#2a2a2a',
                    inputBackground:             '#1a1a1a',
                    inputBorder:                 '#2a2a2a',
                    inputBorderHover:            '#3a3a3a',
                    inputBorderFocus:            '#00ffa3',
                    inputText:                   '#fafafa',
                    inputLabelText:              '#6b7280',
                    inputPlaceholder:            '#3a3a3a',
                    messageText:                 '#6b7280',
                    messageTextDanger:           '#ff4444',
                    anchorTextColor:             '#00ffa3',
                    anchorTextHoverColor:        '#00cc82',
                  },
                  radii: {
                    borderRadiusButton: '12px',
                    buttonBorderRadius: '12px',
                    inputBorderRadius:  '12px',
                  },
                  fontSizes: {
                    baseBodySize:   '13px',
                    baseInputSize:  '14px',
                    baseLabelSize:  '11px',
                    baseButtonSize: '13px',
                  },
                  fonts: {
                    bodyFontFamily:   'Inter, system-ui, sans-serif',
                    buttonFontFamily: 'Inter, system-ui, sans-serif',
                    inputFontFamily:  'Inter, system-ui, sans-serif',
                  },
                  space: {
                    buttonPadding: '11px 16px',
                    inputPadding:  '11px 14px',
                  },
                },
              },
            }}
            redirectTo="https://cs2-profit-calculator.vercel.app"
            providers={[]}
            localization={{
              variables: {
                sign_in: {
                  email_label:          'Email',
                  password_label:       'Contraseña',
                  button_label:         'Iniciar Sesión',
                  loading_button_label: 'Iniciando...',
                  link_text:            '¿No tenés cuenta? Registrate',
                },
                sign_up: {
                  email_label:          'Email',
                  password_label:       'Contraseña',
                  button_label:         'Crear Cuenta',
                  loading_button_label: 'Creando cuenta...',
                  link_text:            '¿Ya tenés cuenta? Iniciá sesión',
                  confirmation_text:    'Revisá tu email para confirmar tu cuenta.',
                },
                forgotten_password: {
                  link_text:            '¿Olvidaste tu contraseña?',
                  button_label:         'Enviar instrucciones',
                  loading_button_label: 'Enviando...',
                  confirmation_text:    'Revisá tu email para resetear la contraseña.',
                },
              },
            }}
          />
        </div>

        <p className="text-center text-[10px] text-[#2a2a2a] mt-4">
          Datos protegidos con Supabase Auth · RLS activado
        </p>
      </motion.div>
    </div>
  )
}
