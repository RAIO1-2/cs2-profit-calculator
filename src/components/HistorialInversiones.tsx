import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { History, Trash2, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react'
import { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

// ─── Types ────────────────────────────────────────────────────────────────────

interface Inversion {
  id: string
  nombre_arma: string
  costo_total_usd: number
  neto_steam_clp: number
  profit_usd: number
  profit_clp: number
  margen: number
  fecha: string
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const fmt = {
  usd:  (n: number) => `$${n.toFixed(2)}`,
  clp:  (n: number) => n.toLocaleString('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }),
  date: (s: string) => new Date(s).toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: '2-digit' }),
  pct:  (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`,
}

// ─── Component ────────────────────────────────────────────────────────────────

export function HistorialInversiones({ user }: { user: User }) {
  const [inversiones, setInversiones] = useState<Inversion[]>([])
  const [loading,     setLoading]     = useState(true)
  const [open,        setOpen]        = useState(true)

  const fetchInversiones = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('inversiones')
      .select('*')
      .eq('user_id', user.id)
      .order('fecha', { ascending: false })
    if (!error && data) setInversiones(data as Inversion[])
    setLoading(false)
  }, [user.id])

  useEffect(() => { fetchInversiones() }, [fetchInversiones])

  const deleteInversion = async (id: string) => {
    await supabase.from('inversiones').delete().eq('id', id)
    setInversiones(prev => prev.filter(i => i.id !== id))
  }

  const totalProfit = inversiones.reduce((s, i) => s + i.profit_usd, 0)
  const isGlobal    = totalProfit >= 0

  return (
    <div className="mt-4 rounded-2xl bg-[#0f0f0f] border border-[#2a2a2a] overflow-hidden">

      {/* Header colapsable */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between p-5 hover:bg-[#1a1a1a]/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-[#00ffa3]/10">
            <History className="w-4 h-4 text-[#00ffa3]" />
          </div>
          <div className="text-left">
            <p className="text-xs font-bold uppercase tracking-widest text-[#9ca3af]">
              Mis Registros
            </p>
            <p className="text-[10px] text-[#4b5563] mt-0.5">
              {loading ? 'Cargando...' : `${inversiones.length} inversión${inversiones.length !== 1 ? 'es' : ''} guardada${inversiones.length !== 1 ? 's' : ''}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {inversiones.length > 0 && !loading && (
            <span className={`text-sm font-black font-mono ${isGlobal ? 'text-[#00ffa3]' : 'text-[#ff4444]'}`}>
              {totalProfit >= 0 ? '+' : ''}{fmt.usd(totalProfit)}
            </span>
          )}
          {open
            ? <ChevronUp   className="w-4 h-4 text-[#4b5563]" />
            : <ChevronDown className="w-4 h-4 text-[#4b5563]" />
          }
        </div>
      </button>

      {/* Contenido */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5">

              {/* Refresh button */}
              <div className="flex justify-end mb-3">
                <button
                  onClick={fetchInversiones}
                  disabled={loading}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1a1a1a] border border-[#2a2a2a] text-[10px] text-[#4b5563] hover:border-[#3a3a3a] hover:text-[#9ca3af] disabled:opacity-30 transition-all"
                >
                  <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                  Actualizar
                </button>
              </div>

              {/* Loading */}
              {loading && (
                <div className="py-10 flex justify-center">
                  <div className="w-5 h-5 border-2 border-[#00ffa3] border-t-transparent rounded-full animate-spin" />
                </div>
              )}

              {/* Empty state */}
              {!loading && inversiones.length === 0 && (
                <div className="py-10 text-center border border-dashed border-[#2a2a2a] rounded-xl">
                  <p className="text-[#3a3a3a] text-sm font-semibold">Sin registros aún</p>
                  <p className="text-[#2a2a2a] text-xs mt-1">
                    Guardá una inversión desde la calculadora con el botón 💾
                  </p>
                </div>
              )}

              {/* Tabla */}
              {!loading && inversiones.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[580px]">
                    <thead>
                      <tr className="border-b border-[#2a2a2a]">
                        {['Fecha', 'Arma', 'Costo USD', 'Neto CLP', 'Profit USD', 'Margen', ''].map(h => (
                          <th key={h} className="text-left pb-2.5 pr-4 text-[10px] font-bold uppercase tracking-widest text-[#4b5563] whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {inversiones.map((inv, i) => {
                        const ip = inv.profit_usd >= 0
                        return (
                          <motion.tr
                            key={inv.id}
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.04 }}
                            className="border-b border-[#161616] hover:bg-[#1a1a1a]/40 transition-colors group"
                          >
                            <td className="py-3 pr-4 text-[11px] font-mono text-[#4b5563] whitespace-nowrap">
                              {fmt.date(inv.fecha)}
                            </td>
                            <td className="py-3 pr-4 text-sm font-semibold text-[#fafafa] max-w-[140px] truncate">
                              {inv.nombre_arma || 'Sin nombre'}
                            </td>
                            <td className="py-3 pr-4 text-sm font-black font-mono text-[#fafafa] whitespace-nowrap">
                              {fmt.usd(inv.costo_total_usd)}
                            </td>
                            <td className="py-3 pr-4 text-sm font-black font-mono text-[#fafafa] whitespace-nowrap">
                              {fmt.clp(inv.neto_steam_clp)}
                            </td>
                            <td className={`py-3 pr-4 text-sm font-black font-mono whitespace-nowrap ${ip ? 'text-[#00ffa3]' : 'text-[#ff4444]'}`}>
                              {inv.profit_usd >= 0 ? '+' : ''}{fmt.usd(inv.profit_usd)}
                            </td>
                            <td className={`py-3 pr-4 text-sm font-black font-mono whitespace-nowrap ${ip ? 'text-[#00ffa3]' : 'text-[#ff4444]'}`}>
                              {fmt.pct(inv.margen)}
                            </td>
                            <td className="py-3">
                              <button
                                onClick={() => deleteInversion(inv.id)}
                                className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-[#3a3a3a] hover:text-[#ff4444] hover:bg-[#ff4444]/10 transition-all"
                                title="Eliminar registro"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </motion.tr>
                        )
                      })}
                    </tbody>

                    {/* Footer con total */}
                    {inversiones.length > 1 && (
                      <tfoot>
                        <tr className="border-t border-[#2a2a2a]">
                          <td colSpan={4} className="pt-3 text-[10px] font-bold uppercase tracking-widest text-[#4b5563]">
                            Total ({inversiones.length} registros)
                          </td>
                          <td className={`pt-3 text-sm font-black font-mono ${isGlobal ? 'text-[#00ffa3]' : 'text-[#ff4444]'}`}>
                            {totalProfit >= 0 ? '+' : ''}{fmt.usd(totalProfit)}
                          </td>
                          <td colSpan={2} />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
