'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TrendingUp, RefreshCw, Wifi, WifiOff, Plus, Trash2, ChevronDown, ChevronUp, Package, Layers, Ticket, ArrowUpRight, ArrowDownRight, LogOut, Save } from 'lucide-react';
import { User } from '@supabase/supabase-js';
import { toast } from 'sonner';
import { supabase } from './lib/supabase';
import { HistorialInversiones } from './components/HistorialInversiones';

// ─── Types ────────────────────────────────────────────────────────────────────

interface WeaponEntry {
  id: string;
  name: string;
  externalPrice: number | '';
  externalFee: number | '';  // comisión de la página externa
  steamPriceCLP: number | '';
  steamFee: number | '';     // comisión de Steam
}

type RateStatus = 'loading' | 'live' | 'manual' | 'error';

interface SaveData {
  nombre_arma:    string;
  costo_total_usd: number;
  neto_steam_clp: number;
  profit_usd:     number;
  profit_clp:     number;
  margen:         number;
}

interface RateState {
  value: number | '';
  status: RateStatus;
  lastUpdated: Date | null;
  manualOverride: number | '';
}

// ─── API ──────────────────────────────────────────────────────────────────────

const REFRESH_MS = 5 * 60 * 1000;
const RATE_APIS = [
  async (): Promise<number> => {
    const r = await fetch('https://mindicador.cl/api/dolar');
    const d = await r.json();
    if (!d.dolar?.valor) throw new Error();
    return Math.round(d.dolar.valor);
  },
  async (): Promise<number> => {
    const r = await fetch('https://api.exchangerate-api.com/v4/latest/USD');
    const d = await r.json();
    if (!d.rates?.CLP) throw new Error();
    return Math.round(d.rates.CLP);
  },
  async (): Promise<number> => {
    const r = await fetch('https://open.er-api.com/v6/latest/USD');
    const d = await r.json();
    if (!d.rates?.CLP) throw new Error();
    return Math.round(d.rates.CLP);
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function newWeapon(): WeaponEntry {
  return {
    id: crypto.randomUUID(),
    name: '',
    externalPrice: '',
    externalFee: '',
    steamPriceCLP: '',
    steamFee: 15,
  };
}

const fmt = {
  usd: (n: number) => `$${n.toFixed(2)}`,
  clp: (n: number) => n.toLocaleString('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }),
  time: (d: Date) => d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }),
  pct: (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`,
};

function toNum(v: number | ''): number { return typeof v === 'number' ? v : 0; }

function parseInput(val: string): number | '' {
  if (val === '') return '';
  const n = parseFloat(val);
  return isNaN(n) ? '' : n;
}

// Para CLP: los puntos son separadores de miles (ej: "54.000" → 54000)
function parseCLP(val: string): number | '' {
  if (val === '') return '';
  const cleaned = val.replace(/\./g, '');
  const n = parseFloat(cleaned);
  return isNaN(n) ? '' : n;
}

function calcWeapon(w: WeaponEntry, rate: number) {
  const extPrice = toNum(w.externalPrice);
  const extFee   = toNum(w.externalFee);
  const clp      = toNum(w.steamPriceCLP);
  const sFee     = toNum(w.steamFee);

  const cost     = extPrice * (1 + extFee / 100);
  const steamUSD = rate > 0 ? clp / rate : 0;
  const net      = steamUSD * (1 - sFee / 100);
  const profit   = net - cost;
  const pct      = cost > 0 ? (profit / cost) * 100 : 0;
  const hasData  = extPrice > 0 && clp > 0 && rate > 0;
  return { cost, steamUSD, net, profit, pct, hasData };
}

// ─── Hook: tipo de cambio ─────────────────────────────────────────────────────

function useCurrencyRate() {
  const [rate, setRate] = useState<RateState>({ value: '', status: 'loading', lastUpdated: null, manualOverride: '' });
  const [showManual, setShowManual] = useState(false);

  const fetchRate = useCallback(async () => {
    setRate(prev => ({ ...prev, status: 'loading' }));
    for (const api of RATE_APIS) {
      try {
        const clp = await api();
        setRate(prev => ({ ...prev, value: clp, status: 'live', lastUpdated: new Date() }));
        setShowManual(false);
        return;
      } catch { /* try next */ }
    }
    setRate(prev => ({ ...prev, status: prev.manualOverride !== '' ? 'manual' : 'error' }));
    setShowManual(true);
  }, []);

  useEffect(() => {
    fetchRate();
    const t = setInterval(fetchRate, REFRESH_MS);
    return () => clearInterval(t);
  }, [fetchRate]);

  const effectiveRate: number | '' = rate.manualOverride !== '' ? rate.manualOverride : rate.value;

  const setManual = (val: string) => {
    const n = parseInput(val);
    setRate(prev => ({ ...prev, manualOverride: n, status: n !== '' ? 'manual' : prev.status }));
  };

  return { rate, effectiveRate, fetchRate, showManual, setShowManual, setManual };
}

// ─── StatusDot ────────────────────────────────────────────────────────────────

function StatusDot({ status }: { status: RateStatus }) {
  if (status === 'live') return (
    <span className="relative flex h-2 w-2">
      <span className="animate-ping absolute inset-0 rounded-full bg-[#00ffa3] opacity-60" />
      <span className="relative h-2 w-2 rounded-full bg-[#00ffa3]" />
    </span>
  );
  if (status === 'loading') return <span className="h-2 w-2 rounded-full bg-yellow-400 animate-pulse" />;
  if (status === 'manual')  return <span className="h-2 w-2 rounded-full bg-[#7b61ff]" />;
  return <span className="h-2 w-2 rounded-full bg-[#ff4444]" />;
}

// ─── WeaponRow ────────────────────────────────────────────────────────────────

interface WeaponRowProps {
  weapon: WeaponEntry;
  index: number;
  effectiveRate: number | '';
  onChange: (id: string, field: keyof WeaponEntry, val: string) => void;
  onRemove: (id: string) => void;
  canRemove: boolean;
  onSave?: (data: SaveData) => Promise<void>;
}

function WeaponRow({ weapon, index, effectiveRate, onChange, onRemove, canRemove, onSave }: WeaponRowProps) {
  const [saving, setSaving] = React.useState(false);
  const rate = toNum(effectiveRate);
  const c = calcWeapon(weapon, rate);
  const profitColor = !c.hasData ? 'text-[#3a3a3a]' : c.profit > 0 ? 'text-[#00ffa3]' : 'text-[#ff4444]';

  const field = (f: keyof WeaponEntry) => (e: React.ChangeEvent<HTMLInputElement>) =>
    onChange(weapon.id, f, e.target.value);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.25 }}
      className="p-4 rounded-2xl bg-[#0f0f0f] border border-[#2a2a2a] hover:border-[#333] transition-colors"
    >
      {/* Name + remove */}
      <div className="flex gap-3 items-center mb-4">
        <div className="flex-1">
          <label className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563] mb-1 block">
            Arma #{index + 1}
          </label>
          <input
            type="text"
            placeholder="ej: AK-47 Redline"
            value={weapon.name}
            onChange={field('name')}
            className="w-full px-3 py-2.5 text-sm font-semibold bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl text-[#fafafa] placeholder-[#3a3a3a] focus:outline-none focus:border-[#555] transition-all"
          />
        </div>
        <button
          onClick={() => onRemove(weapon.id)}
          disabled={!canRemove}
          className="mt-5 p-2.5 rounded-xl text-[#3a3a3a] hover:text-[#ff4444] hover:bg-[#ff4444]/10 disabled:opacity-20 disabled:cursor-not-allowed transition-all"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Prices + commissions */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr_auto_1fr] gap-3 items-start">

        {/* COMPRA: precio + comisión ext */}
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#00ffa3]/70">Compra</p>
          <div>
            <label className="text-[10px] text-[#4b5563] mb-1 block">Precio (USD)</label>
            <input
              type="number"
              placeholder="0.00"
              value={weapon.externalPrice}
              onChange={field('externalPrice')}
              className="w-full px-3 py-2.5 text-base font-black font-mono bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl text-[#fafafa] placeholder-[#3a3a3a] focus:outline-none focus:border-[#00ffa3]/40 transition-all"
            />
          </div>
          <div>
            <label className="text-[10px] text-[#4b5563] mb-1 block">Comisión pág. ext. (%)</label>
            <div className="relative">
              <input
                type="number"
                placeholder="0"
                value={weapon.externalFee}
                onChange={field('externalFee')}
                className="w-full px-3 py-2.5 pr-7 text-base font-black font-mono bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl text-[#fafafa] placeholder-[#3a3a3a] focus:outline-none focus:border-[#00ffa3]/40 transition-all"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#4b5563] font-bold">%</span>
            </div>
          </div>
          {c.cost > 0 && (
            <p className="text-[10px] text-[#4b5563] font-mono">
              Costo total: <span className="text-[#fafafa]">{fmt.usd(c.cost)}</span>
              {rate > 0 && <span className="text-[#3a3a3a]"> · {fmt.clp(c.cost * rate)}</span>}
            </p>
          )}
        </div>

        {/* Divider */}
        <div className="hidden sm:flex items-center justify-center pt-10 px-1">
          <div className="h-20 w-px bg-[#2a2a2a]" />
        </div>

        {/* VENTA: precio steam + comisión steam */}
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#7b61ff]/70">Steam</p>
          <div>
            <label className="text-[10px] text-[#4b5563] mb-1 block">Precio Steam (CLP)</label>
            <input
              type="text"
              placeholder="ej: 54000 ó 54.000"
              value={weapon.steamPriceCLP}
              onChange={field('steamPriceCLP')}
              className="w-full px-3 py-2.5 text-base font-black font-mono bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl text-[#fafafa] placeholder-[#3a3a3a] focus:outline-none focus:border-[#7b61ff]/40 transition-all"
            />
          </div>
          <div>
            <label className="text-[10px] text-[#4b5563] mb-1 block">Comisión Steam (%)</label>
            <div className="relative">
              <input
                type="number"
                placeholder="15"
                value={weapon.steamFee}
                onChange={field('steamFee')}
                className="w-full px-3 py-2.5 pr-7 text-base font-black font-mono bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl text-[#fafafa] placeholder-[#3a3a3a] focus:outline-none focus:border-[#7b61ff]/40 transition-all"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#4b5563] font-bold">%</span>
            </div>
          </div>
          {c.steamUSD > 0 && (
            <p className="text-[10px] text-[#4b5563] font-mono">
              ≈ {fmt.usd(c.steamUSD)} USD · neto: <span className="text-[#fafafa]">{fmt.usd(c.net)}</span>
            </p>
          )}
        </div>

        {/* Divider */}
        <div className="hidden sm:flex items-center justify-center pt-10 px-1">
          <div className="h-20 w-px bg-[#2a2a2a]" />
        </div>

        {/* PROFIT */}
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563]">Profit</p>
          <div className="flex flex-col justify-center h-full pt-2">
            <p className={`text-2xl font-black font-mono ${profitColor}`}>
              {c.hasData ? `${c.profit >= 0 ? '+' : ''}${fmt.usd(c.profit)}` : '—'}
            </p>
            {c.hasData && rate > 0 && (
              <p className={`text-xs font-mono mt-1 ${profitColor} opacity-70`}>
                {fmt.clp(c.profit * rate)}
              </p>
            )}
            {c.hasData && (
              <p className={`text-xs font-black font-mono mt-0.5 ${profitColor} opacity-60`}>
                {fmt.pct(c.pct)}
              </p>
            )}
            {c.hasData && onSave && (
              <button
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  await onSave({
                    nombre_arma:     weapon.name || `Arma #${index + 1}`,
                    costo_total_usd: Math.round(c.cost   * 100) / 100,
                    neto_steam_clp:  Math.round(c.net    * rate),
                    profit_usd:      Math.round(c.profit * 100) / 100,
                    profit_clp:      Math.round(c.profit * rate),
                    margen:          Math.round(c.pct    * 100) / 100,
                  });
                  setSaving(false);
                }}
                className="mt-3 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1a1a1a] border border-[#2a2a2a] text-[10px] font-bold text-[#4b5563] hover:border-[#00ffa3]/40 hover:text-[#00ffa3] disabled:opacity-30 disabled:cursor-wait transition-all w-full justify-center"
              >
                <Save className={`w-3 h-3 ${saving ? 'animate-pulse' : ''}`} />
                {saving ? 'Guardando...' : 'Guardar'}
              </button>
            )}
          </div>
        </div>

      </div>
    </motion.div>
  );
}

// ─── Armería Module ───────────────────────────────────────────────────────────

interface ArmeriaModuleProps {
  netoSteamCLP: number;       // total disponible (venta + cartera)
  netoVentaCLP: number;       // solo de la venta de armas
  saldoInicialCLP: number;    // saldo previo de cartera Steam
  precioPase: number | '';
  precioVentaCaja: number | '';
  onPrecioPaseChange: (v: number | '') => void;
  onPrecioVentaCajaChange: (v: number | '') => void;
}

function ArmeriaModule({ netoSteamCLP, netoVentaCLP, saldoInicialCLP, precioPase, precioVentaCaja, onPrecioPaseChange, onPrecioVentaCajaChange }: ArmeriaModuleProps) {
  const pase      = toNum(precioPase);
  const ventaCaja = toNum(precioVentaCaja);

  const pases       = pase > 0 ? Math.floor(netoSteamCLP / pase) : 0;
  const cajas       = pases * 20;
  const netoPorCaja = ventaCaja * 0.85;
  const dineroFinal = cajas * netoPorCaja;
  const ganancia    = dineroFinal - netoSteamCLP;
  const isProfit    = dineroFinal > netoSteamCLP;
  const hasResult   = pases > 0 && ventaCaja > 0;
  const sinSaldo    = pase > 0 && pases === 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="p-6 rounded-2xl bg-[#0f0f0f] border border-[#2a2a2a]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-[#7b61ff]/10">
            <Layers className="w-4 h-4 text-[#7b61ff]" />
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest text-[#9ca3af]">Optimización de Saldo</h2>
            <p className="text-[10px] text-[#4b5563] mt-0.5">La Armería · reinversión del neto Steam</p>
          </div>
        </div>
        <div className="text-right">
          {saldoInicialCLP > 0 ? (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563] mb-0.5">Total Disponible</p>
              <p className="text-2xl font-black font-mono text-[#fafafa]">{fmt.clp(netoSteamCLP)}</p>
              <div className="flex items-center justify-end gap-2 mt-1.5">
                <span className="text-[9px] text-[#4b5563] font-mono">
                  Venta <span className="text-[#00ffa3] font-black">{fmt.clp(netoVentaCLP)}</span>
                </span>
                <span className="text-[#2a2a2a]">+</span>
                <span className="text-[9px] text-[#4b5563] font-mono">
                  Cartera <span className="text-[#7b61ff] font-black">{fmt.clp(saldoInicialCLP)}</span>
                </span>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563] mb-0.5">Neto Steam</p>
              <p className="text-2xl font-black font-mono text-[#fafafa]">{fmt.clp(netoSteamCLP)}</p>
            </div>
          )}
        </div>
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">

        {/* Precio Pase */}
        <div>
          <label className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-[#7b61ff]/80 mb-1.5">
            <Ticket className="w-3 h-3" /> Precio del Pase (CLP)
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#4b5563] font-bold pointer-events-none">$</span>
            <input
              type="text"
              placeholder="ej: 14.500"
              value={precioPase}
              onChange={e => onPrecioPaseChange(parseCLP(e.target.value))}
              className="w-full pl-7 pr-3 py-2.5 text-base font-black font-mono bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl text-[#fafafa] placeholder-[#3a3a3a] focus:outline-none focus:border-[#7b61ff]/40 transition-all"
            />
          </div>
          {pases > 0 && (
            <p className="text-[10px] font-mono text-[#4b5563] mt-1.5">
              Puedes comprar <span className="text-[#7b61ff] font-black">{pases} pases</span>
              <span className="text-[#3a3a3a]"> · resto {fmt.clp(netoSteamCLP - pases * pase)}</span>
            </p>
          )}
          {sinSaldo && (
            <p className="text-[10px] font-mono text-[#ff4444] mt-1.5">Saldo insuficiente para un pase.</p>
          )}
        </div>

        {/* Precio Venta Caja */}
        <div>
          <label className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-[#00ffa3]/80 mb-1.5">
            <Package className="w-3 h-3" /> Precio Venta Caja (CLP)
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#4b5563] font-bold pointer-events-none">$</span>
            <input
              type="text"
              placeholder="ej: 800"
              value={precioVentaCaja}
              onChange={e => onPrecioVentaCajaChange(parseCLP(e.target.value))}
              className="w-full pl-7 pr-3 py-2.5 text-base font-black font-mono bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl text-[#fafafa] placeholder-[#3a3a3a] focus:outline-none focus:border-[#00ffa3]/40 transition-all"
            />
          </div>
          {netoPorCaja > 0 && (
            <p className="text-[10px] font-mono text-[#4b5563] mt-1.5">
              Neto por caja <span className="text-[#3a3a3a]">(−15% Steam)</span>: <span className="text-[#fafafa] font-black">{fmt.clp(netoPorCaja)}</span>
            </p>
          )}
        </div>
      </div>

      {/* Stats: pases / cajas / neto por caja */}
      <AnimatePresence>
        {pases > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="p-3 rounded-xl bg-[#1a1a1a] border border-[#2a2a2a] text-center">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563] mb-1.5">Pases</p>
                <p className="text-3xl font-black font-mono text-[#7b61ff]">{pases}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#1a1a1a] border border-[#2a2a2a] text-center">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563] mb-1.5">Cajas</p>
                <p className="text-3xl font-black font-mono text-[#fafafa]">{cajas}</p>
                <p className="text-[9px] text-[#3a3a3a] mt-0.5">× 20 por pase</p>
              </div>
              <div className="p-3 rounded-xl bg-[#1a1a1a] border border-[#2a2a2a] text-center">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563] mb-1.5">Neto / Caja</p>
                <p className="text-xl font-black font-mono text-[#fafafa]">
                  {ventaCaja > 0 ? fmt.clp(netoPorCaja) : <span className="text-[#3a3a3a]">—</span>}
                </p>
                <p className="text-[9px] text-[#3a3a3a] mt-0.5">tras 15% Steam</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Resultado final */}
      <AnimatePresence>
        {hasResult && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="space-y-3"
          >
            {/* Comparativo */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-xl bg-[#1a1a1a] border border-[#2a2a2a]">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563] mb-1">Saldo Inicial Steam</p>
                <p className="text-xl font-black font-mono text-[#fafafa]">{fmt.clp(netoSteamCLP)}</p>
              </div>
              <motion.div
                animate={{ borderColor: isProfit ? 'rgba(0,255,163,0.3)' : 'rgba(255,68,68,0.3)' }}
                transition={{ duration: 0.3 }}
                className={`p-4 rounded-xl border ${isProfit ? 'bg-[#00ffa3]/5' : 'bg-[#ff4444]/5'}`}
              >
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563] mb-1">Saldo Final tras Pases</p>
                <p className={`text-xl font-black font-mono ${isProfit ? 'text-[#00ffa3]' : 'text-[#ff4444]'}`}>
                  {fmt.clp(dineroFinal)}
                </p>
              </motion.div>
            </div>

            {/* Resultado neto */}
            <div className={`flex items-center justify-between px-5 py-3.5 rounded-xl border ${
              isProfit ? 'bg-[#00ffa3]/10 border-[#00ffa3]/20' : 'bg-[#ff4444]/10 border-[#ff4444]/20'
            }`}>
              <div className="flex items-center gap-2">
                {isProfit
                  ? <ArrowUpRight className="w-4 h-4 text-[#00ffa3]" />
                  : <ArrowDownRight className="w-4 h-4 text-[#ff4444]" />
                }
                <span className={`text-sm font-bold tracking-wide ${isProfit ? 'text-[#00ffa3]' : 'text-[#ff4444]'}`}>
                  {isProfit ? '🚀 Ganancia Extra' : '📉 Pérdida'}
                </span>
              </div>
              <span className={`text-2xl font-black font-mono ${isProfit ? 'text-[#00ffa3]' : 'text-[#ff4444]'}`}>
                {ganancia >= 0 ? '+' : ''}{fmt.clp(ganancia)}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── CashOut Module ───────────────────────────────────────────────────────────

interface CashOutModuleProps {
  saldoDisponibleCLP: number;
  inversionInicialUSD: number;
  numRate: number;
}

function CashOutModule({ saldoDisponibleCLP, inversionInicialUSD, numRate }: CashOutModuleProps) {
  const [descuentoExterno, setDescuentoExterno] = useState<number | ''>('');
  const [comisionVenta,    setComisionVenta]    = useState<number | ''>('');
  const [costosRetiro,     setCostosRetiro]     = useState<number | ''>('');

  const descuento = toNum(descuentoExterno);
  const comision  = toNum(comisionVenta);
  const retiro    = toNum(costosRetiro);

  // Cálculos en cascada (CLP)
  const precioVentaExternoCLP = saldoDisponibleCLP * (1 - descuento / 100);
  const saldoPaginaCLP        = precioVentaExternoCLP * (1 - comision / 100);
  const efectivoFinalCLP      = saldoPaginaCLP - retiro;

  // Conversión a USD
  const efectivoFinalUSD = numRate > 0 ? efectivoFinalCLP / numRate : 0;
  const roi = inversionInicialUSD > 0 ? ((efectivoFinalUSD / inversionInicialUSD) - 1) * 100 : 0;
  const isProfit  = efectivoFinalUSD >= inversionInicialUSD;
  const hasData   = descuento > 0 || comision > 0 || retiro > 0;
  const hasResult = saldoDisponibleCLP > 0 && hasData && numRate > 0;

  const pasos = [
    { label: 'Saldo disponible',                           value: saldoDisponibleCLP,     color: 'text-[#fafafa]',    show: true },
    { label: `Precio venta ext. (−${descuento}%)`,         value: precioVentaExternoCLP,  color: 'text-[#f59e0b]',   show: descuento > 0 },
    { label: `Saldo en página (−${comision}% comisión)`,   value: saldoPaginaCLP,         color: 'text-[#7b61ff]',   show: comision  > 0 },
    { label: `Efectivo final (−${fmt.clp(retiro)} retiro)`,value: efectivoFinalCLP,       color: efectivoFinalCLP >= 0 ? 'text-[#00ffa3]' : 'text-[#ff4444]', show: retiro > 0 },
  ].filter(p => p.show);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="p-6 rounded-2xl bg-[#0f0f0f] border border-[#2a2a2a]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-[#f59e0b]/10">
            <TrendingUp className="w-4 h-4 text-[#f59e0b]" />
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest text-[#9ca3af]">🏦 Ciclo de Retiro</h2>
            <p className="text-[10px] text-[#4b5563] mt-0.5">Cash-Out · del saldo Steam al banco</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563] mb-0.5">Saldo de entrada</p>
          <p className="text-2xl font-black font-mono text-[#fafafa]">{fmt.clp(saldoDisponibleCLP)}</p>
        </div>
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">

        {/* Descuento externo */}
        <div>
          <label className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-[#f59e0b]/80 mb-1.5">
            % Descuento Externo
          </label>
          <div className="relative">
            <input
              type="number"
              placeholder="ej: 30"
              value={descuentoExterno}
              onChange={e => setDescuentoExterno(parseInput(e.target.value))}
              className="w-full px-3 py-2.5 pr-7 text-base font-black font-mono bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl text-[#fafafa] placeholder-[#3a3a3a] focus:outline-none focus:border-[#f59e0b]/40 transition-all"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#4b5563] font-bold">%</span>
          </div>
          {descuento > 0 && (
            <p className="text-[10px] font-mono text-[#4b5563] mt-1.5">
              → <span className="text-[#f59e0b] font-black">{fmt.clp(precioVentaExternoCLP)}</span>
            </p>
          )}
        </div>

        {/* Comisión de venta */}
        <div>
          <label className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-[#7b61ff]/80 mb-1.5">
            % Comisión (Buff / Skinport)
          </label>
          <div className="relative">
            <input
              type="number"
              placeholder="ej: 2.5"
              value={comisionVenta}
              onChange={e => setComisionVenta(parseInput(e.target.value))}
              className="w-full px-3 py-2.5 pr-7 text-base font-black font-mono bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl text-[#fafafa] placeholder-[#3a3a3a] focus:outline-none focus:border-[#7b61ff]/40 transition-all"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#4b5563] font-bold">%</span>
          </div>
          {comision > 0 && (
            <p className="text-[10px] font-mono text-[#4b5563] mt-1.5">
              → <span className="text-[#7b61ff] font-black">{fmt.clp(saldoPaginaCLP)}</span>
            </p>
          )}
        </div>

        {/* Costos de retiro */}
        <div>
          <label className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-[#ff4444]/80 mb-1.5">
            Costos de Retiro (CLP)
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#4b5563] font-bold pointer-events-none">$</span>
            <input
              type="text"
              placeholder="ej: 2.000"
              value={costosRetiro}
              onChange={e => setCostosRetiro(parseCLP(e.target.value))}
              className="w-full pl-7 pr-3 py-2.5 text-base font-black font-mono bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl text-[#fafafa] placeholder-[#3a3a3a] focus:outline-none focus:border-[#ff4444]/40 transition-all"
            />
          </div>
          <p className="text-[10px] font-mono text-[#3a3a3a] mt-1.5">crypto, AirTM, transferencia, etc.</p>
        </div>
      </div>

      {/* Waterfall de pasos */}
      <AnimatePresence>
        {hasData && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden mb-5"
          >
            <div className="space-y-1.5">
              {pasos.map((paso, i) => (
                <div key={i} className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#1a1a1a] border border-[#2a2a2a]">
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-black text-[#3a3a3a] font-mono w-4">{i + 1}</span>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563]">{paso.label}</p>
                  </div>
                  <p className={`text-sm font-black font-mono ${paso.color}`}>{fmt.clp(paso.value)}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Resultado final: Inversión vs Efectivo + ROI */}
      <AnimatePresence>
        {hasResult && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="space-y-3"
          >
            {/* Bento comparativo */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-xl bg-[#1a1a1a] border border-[#2a2a2a]">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563] mb-1">Inversión Inicial</p>
                <p className="text-xl font-black font-mono text-[#fafafa]">{fmt.usd(inversionInicialUSD)}</p>
                <p className="text-[10px] font-mono text-[#3a3a3a] mt-0.5">{fmt.clp(inversionInicialUSD * numRate)}</p>
              </div>
              <motion.div
                animate={{ borderColor: isProfit ? 'rgba(0,255,163,0.3)' : 'rgba(255,68,68,0.3)' }}
                transition={{ duration: 0.3 }}
                className={`p-4 rounded-xl border ${isProfit ? 'bg-[#00ffa3]/5' : 'bg-[#ff4444]/5'}`}
              >
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563] mb-1">Efectivo Final</p>
                <p className={`text-xl font-black font-mono ${isProfit ? 'text-[#00ffa3]' : 'text-[#ff4444]'}`}>
                  {fmt.usd(efectivoFinalUSD)}
                </p>
                <p className={`text-[10px] font-mono mt-0.5 ${isProfit ? 'text-[#00ffa3]/60' : 'text-[#ff4444]/60'}`}>
                  {fmt.clp(efectivoFinalCLP)}
                </p>
              </motion.div>
            </div>

            {/* ROI — la métrica clave */}
            <motion.div
              animate={{ borderColor: isProfit ? 'rgba(0,255,163,0.2)' : 'rgba(255,68,68,0.2)' }}
              transition={{ duration: 0.3 }}
              className={`p-5 rounded-xl border flex items-center justify-between gap-4 ${
                isProfit ? 'bg-[#00ffa3]/10' : 'bg-[#ff4444]/10'
              }`}
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#6b7280] mb-1">ROI Total del Ciclo</p>
                <p className="text-[10px] text-[#4b5563] font-mono">((Efectivo / Inversión) − 1) × 100</p>
                <p className={`text-xs font-bold mt-2 ${isProfit ? 'text-[#00ffa3]' : 'text-[#ff4444]'}`}>
                  {isProfit ? '✓ Ciclo rentable' : '✗ Ciclo negativo'}
                </p>
              </div>
              <p className={`text-5xl font-black font-mono shrink-0 ${isProfit ? 'text-[#00ffa3]' : 'text-[#ff4444]'}`}>
                {roi >= 0 ? '+' : ''}{roi.toFixed(1)}%
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

interface CS2ProfitCalculatorProps { user: User; }

const CS2ProfitCalculator: React.FC<CS2ProfitCalculatorProps> = ({ user }) => {
  const [weapons, setWeapons] = useState<WeaponEntry[]>([newWeapon()]);
  const { rate, effectiveRate, fetchRate, showManual, setShowManual, setManual } = useCurrencyRate();

  // Estado de Armería (levantado para que CashOut pueda leer dineroFinal)
  const [precioPase,       setPrecioPase]       = useState<number | ''>('');
  const [precioVentaCaja,  setPrecioVentaCaja]  = useState<number | ''>('');
  const [saldoInicialSteam, setSaldoInicialSteam] = useState<number | ''>('');

  const numRate = toNum(effectiveRate);

  const handleChange = useCallback((id: string, field: keyof WeaponEntry, val: string) => {
    setWeapons(prev => prev.map(w => {
      if (w.id !== id) return w;
      if (field === 'name') return { ...w, name: val };
      // CLP usa punto como miles → limpiar antes de parsear
      const parsed = field === 'steamPriceCLP' ? parseCLP(val) : parseInput(val);
      return { ...w, [field]: parsed };
    }));
  }, []);

  const addWeapon = () => setWeapons(prev => [...prev, newWeapon()]);
  const removeWeapon = (id: string) => setWeapons(prev => prev.filter(w => w.id !== id));

  const summary = useMemo(() => {
    const calcs = weapons.map(w => calcWeapon(w, numRate));
    const totalCost   = calcs.reduce((s, c) => s + c.cost, 0);
    const totalNet    = calcs.reduce((s, c) => s + c.net, 0);
    const totalProfit = calcs.reduce((s, c) => s + c.profit, 0);
    const margin      = totalCost > 0 ? (totalProfit / totalCost) * 100 : 0;
    const hasAnyData  = calcs.some(c => c.hasData);
    const countData   = calcs.filter(c => c.hasData).length;
    return { totalCost, totalNet, totalProfit, profitCLP: totalProfit * numRate, margin, hasAnyData, countData, isProfitable: totalProfit > 0 };
  }, [weapons, numRate]);

  // Cálculos de Armería (memo para pasar dineroFinal a CashOut)
  const armeriaCalc = useMemo(() => {
    const netoVentaCLP = summary.totalNet * numRate;          // solo de la venta de armas
    const saldoInicial = toNum(saldoInicialSteam);            // cartera preexistente
    const netoSteamCLP = netoVentaCLP + saldoInicial;         // total disponible para Armería
    const pase      = toNum(precioPase);
    const ventaCaja = toNum(precioVentaCaja);
    const pases       = pase > 0 ? Math.floor(netoSteamCLP / pase) : 0;
    const cajas       = pases * 20;
    const netoPorCaja = ventaCaja * 0.85;
    const dineroFinal = cajas * netoPorCaja;
    return { netoSteamCLP, netoVentaCLP, saldoInicial, dineroFinal };
  }, [summary.totalNet, numRate, precioPase, precioVentaCaja, saldoInicialSteam]);

  // ─── Supabase handlers ──────────────────────────────────────────────────────

  const handleSaveWeapon = async (data: SaveData) => {
    const { error } = await supabase.from('inversiones').insert({ user_id: user.id, ...data });
    if (error) {
      toast.error('Error al guardar. Intentá de nuevo.');
    } else {
      toast.success('💾 Inversión guardada con éxito');
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="min-h-screen bg-[#050505] text-[#fafafa] p-4 md:p-8 font-sans">

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="mb-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-end gap-4 mb-1">
              <h1 className="text-5xl md:text-7xl font-black tracking-tight leading-none">
                CS2 <span className="text-[#00ffa3]">Profit</span>
              </h1>
              <span className="mb-1 text-sm font-light text-[#4b5563] tracking-widest uppercase">Calculator</span>
            </div>
            <p className="text-[#4b5563] text-sm">
              Compra en páginas externas · Vende en Steam
              <span className="ml-2 text-[#3a3a3a]">· {user.email}</span>
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0f0f0f] border border-[#2a2a2a] text-xs text-[#4b5563] hover:border-[#ff4444]/40 hover:text-[#ff4444] transition-all mt-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:block">Salir</span>
          </button>
        </div>
      </motion.div>

      {/* Tipo de cambio — solo el rate, sin comisiones */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mb-6">
        <div className="p-4 rounded-2xl bg-[#0f0f0f] border border-[#2a2a2a] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">

            {/* Rate */}
            <div className="flex items-center gap-3">
              <StatusDot status={rate.status} />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#6b7280]">USD / CLP</span>
                  {rate.status === 'live'   && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#00ffa3]/10 text-[#00ffa3] font-bold">LIVE</span>}
                  {rate.status === 'manual' && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#7b61ff]/10 text-[#7b61ff] font-bold">MANUAL</span>}
                  {rate.status === 'error'  && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#ff4444]/10 text-[#ff4444] font-bold">SIN CONEXIÓN</span>}
                </div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  {rate.status === 'loading'
                    ? <span className="text-2xl font-black text-[#4b5563] animate-pulse">—</span>
                    : <span className="text-2xl font-black font-mono">{effectiveRate !== '' ? `$1 = $${Number(effectiveRate).toLocaleString('es-CL')}` : '—'}</span>
                  }
                  {rate.lastUpdated && <span className="text-[10px] text-[#4b5563]">· {fmt.time(rate.lastUpdated)}</span>}
                </div>
              </div>
            </div>

            {/* Acciones */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowManual(v => !v)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1a1a1a] border border-[#2a2a2a] text-xs text-[#9ca3af] hover:border-[#3a3a3a] hover:text-[#fafafa] transition-all"
              >
                {showManual ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                Manual
              </button>
              <button
                onClick={fetchRate}
                disabled={rate.status === 'loading'}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1a1a1a] border border-[#2a2a2a] text-xs text-[#9ca3af] hover:border-[#00ffa3]/50 hover:text-[#00ffa3] disabled:opacity-30 transition-all"
              >
                <RefreshCw className={`w-3 h-3 ${rate.status === 'loading' ? 'animate-spin' : ''}`} />
                Actualizar
              </button>
              {rate.status === 'live' ? <Wifi className="w-4 h-4 text-[#00ffa3]" /> : <WifiOff className="w-4 h-4 text-[#ff4444]" />}
            </div>
          </div>

          {/* Input manual */}
          <AnimatePresence>
            {showManual && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="pt-3 border-t border-[#2a2a2a] flex flex-wrap items-center gap-3">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#6b7280]">
                    Tipo de cambio manual (CLP por USD)
                  </label>
                  <input
                    type="number"
                    placeholder={typeof rate.value === 'number' ? String(rate.value) : 'ej: 950'}
                    value={rate.manualOverride}
                    onChange={e => setManual(e.target.value)}
                    className="w-40 px-3 py-2 text-sm font-black font-mono bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl text-[#fafafa] placeholder-[#3a3a3a] focus:outline-none focus:border-[#7b61ff]/50 transition-all"
                  />
                  {rate.manualOverride !== '' && (
                    <button onClick={() => setManual('')} className="text-xs text-[#4b5563] hover:text-[#ff4444] transition-colors">
                      Limpiar
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      {/* Weapons */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="space-y-3 mb-4">
        <div className="flex items-center gap-2 mb-3">
          <Package className="w-4 h-4 text-[#4b5563]" />
          <span className="text-xs font-bold uppercase tracking-widest text-[#6b7280]">
            Armas ({weapons.length})
          </span>
        </div>

        <AnimatePresence mode="popLayout">
          {weapons.map((w, i) => (
            <WeaponRow
              key={w.id}
              weapon={w}
              index={i}
              effectiveRate={effectiveRate}
              onChange={handleChange}
              onRemove={removeWeapon}
              canRemove={weapons.length > 1}
              onSave={handleSaveWeapon}
            />
          ))}
        </AnimatePresence>

        <motion.button
          whileHover={{ scale: 1.005 }}
          whileTap={{ scale: 0.995 }}
          onClick={addWeapon}
          className="w-full py-3 rounded-2xl border border-dashed border-[#2a2a2a] text-[#4b5563] hover:border-[#00ffa3]/40 hover:text-[#00ffa3] hover:bg-[#00ffa3]/5 transition-all flex items-center justify-center gap-2 text-sm font-semibold"
        >
          <Plus className="w-4 h-4" />
          Agregar arma
        </motion.button>
      </motion.div>

      {/* Summary */}
      <AnimatePresence>
        {summary.hasAnyData && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            <motion.div
              animate={{ borderColor: summary.isProfitable ? '#00ffa3' : '#ff4444' }}
              transition={{ duration: 0.3 }}
              className="p-6 rounded-2xl bg-[#0f0f0f] border-2"
            >
              <div className="flex items-center gap-2 mb-5">
                <div className={`p-2 rounded-lg ${summary.isProfitable ? 'bg-[#00ffa3]/10' : 'bg-[#ff4444]/10'}`}>
                  <TrendingUp className={`w-4 h-4 ${summary.isProfitable ? 'text-[#00ffa3]' : 'text-[#ff4444]'}`} />
                </div>
                <h2 className="text-xs font-bold uppercase tracking-widest text-[#9ca3af]">
                  Resumen · {summary.countData} arma{summary.countData !== 1 ? 's' : ''}
                </h2>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563] mb-1">Total invertido</p>
                  <p className="text-xl font-black font-mono">{fmt.usd(summary.totalCost)}</p>
                  {numRate > 0 && <p className="text-[10px] font-mono text-[#4b5563] mt-0.5">{fmt.clp(summary.totalCost * numRate)}</p>}
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563] mb-1">Neto Steam</p>
                  <p className="text-xl font-black font-mono">{fmt.usd(summary.totalNet)}</p>
                  {numRate > 0 && <p className="text-[10px] font-mono text-[#4b5563] mt-0.5">{fmt.clp(summary.totalNet * numRate)}</p>}
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563] mb-1">Profit USD</p>
                  <p className={`text-3xl font-black font-mono ${summary.isProfitable ? 'text-[#00ffa3]' : 'text-[#ff4444]'}`}>
                    {summary.totalProfit >= 0 ? '+' : ''}{fmt.usd(summary.totalProfit)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563] mb-1">Profit CLP · Margen</p>
                  <p className={`text-3xl font-black font-mono ${summary.isProfitable ? 'text-[#00ffa3]' : 'text-[#ff4444]'}`}>
                    {numRate > 0 ? `${summary.profitCLP >= 0 ? '+' : ''}${fmt.clp(summary.profitCLP)}` : '—'}
                  </p>
                  <p className={`text-xs font-black font-mono mt-1 opacity-70 ${summary.isProfitable ? 'text-[#00ffa3]' : 'text-[#ff4444]'}`}>
                    {fmt.pct(summary.margin)}
                  </p>
                </div>
              </div>

              {/* Saldo Inicial Steam */}
              <div className="mt-5 pt-4 border-t border-[#2a2a2a] flex flex-wrap items-center gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#7b61ff]/80 mb-0.5">
                    + Saldo Inicial Steam (CLP)
                  </p>
                  <p className="text-[9px] text-[#3a3a3a]">Dinero previo en tu cartera</p>
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#4b5563] font-bold pointer-events-none">$</span>
                  <input
                    type="text"
                    placeholder="ej: 5.000"
                    value={saldoInicialSteam}
                    onChange={e => setSaldoInicialSteam(parseCLP(e.target.value))}
                    className="w-36 pl-7 pr-3 py-2 text-sm font-black font-mono bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl text-[#7b61ff] placeholder-[#3a3a3a] focus:outline-none focus:border-[#7b61ff]/50 transition-all"
                  />
                </div>
                <AnimatePresence>
                  {armeriaCalc.saldoInicial > 0 && (
                    <motion.div
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#7b61ff]/10 border border-[#7b61ff]/20"
                    >
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#4b5563]">Total Armería</span>
                      <span className="text-sm font-black font-mono text-[#7b61ff]">{fmt.clp(armeriaCalc.netoSteamCLP)}</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className={`mt-4 py-2.5 rounded-xl text-center text-sm font-bold uppercase tracking-widest ${
                summary.isProfitable ? 'bg-[#00ffa3]/10 text-[#00ffa3]' : 'bg-[#ff4444]/10 text-[#ff4444]'
              }`}>
                {summary.isProfitable
                  ? `✓ Rentable · +${fmt.usd(summary.totalProfit)} (${fmt.pct(summary.margin)})`
                  : `✗ No Rentable · ${fmt.usd(summary.totalProfit)}`
                }
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Armería Module */}
      <AnimatePresence>
        {summary.hasAnyData && numRate > 0 && (
          <motion.div
            key="armeria"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mt-4"
          >
            <ArmeriaModule
              netoSteamCLP={armeriaCalc.netoSteamCLP}
              netoVentaCLP={armeriaCalc.netoVentaCLP}
              saldoInicialCLP={armeriaCalc.saldoInicial}
              precioPase={precioPase}
              precioVentaCaja={precioVentaCaja}
              onPrecioPaseChange={(v) => setPrecioPase(v)}
              onPrecioVentaCajaChange={(v) => setPrecioVentaCaja(v)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* CashOut Module */}
      <AnimatePresence>
        {summary.hasAnyData && numRate > 0 && (
          <motion.div
            key="cashout"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mt-4"
          >
            <CashOutModule
              saldoDisponibleCLP={armeriaCalc.dineroFinal > 0 ? armeriaCalc.dineroFinal : armeriaCalc.netoSteamCLP}
              inversionInicialUSD={summary.totalCost}
              numRate={numRate}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Historial de inversiones del usuario */}
      <HistorialInversiones user={user} />

      <p className="text-center text-[10px] text-[#2a2a2a] mt-6 mb-2">
        Profit = (CLP ÷ cambio) × (1 − comisión Steam%) − precio ext. × (1 + comisión ext.%)
      </p>
    </div>
  );
};

export default CS2ProfitCalculator;
