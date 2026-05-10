'use client';

import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { DollarSign, TrendingUp, Zap } from 'lucide-react';

interface CalculatorState {
  externalPrice: number | '';
  externalFee: number | '';
  steamPrice: number | '';
}

const CS2ProfitCalculator: React.FC = () => {
  const [state, setState] = useState<CalculatorState>({
    externalPrice: '',
    externalFee: 5,
    steamPrice: '',
  });

  const calculations = useMemo(() => {
    const extPrice = typeof state.externalPrice === 'number' ? state.externalPrice : 0;
    const fee = typeof state.externalFee === 'number' ? state.externalFee : 0;
    const steamPrice = typeof state.steamPrice === 'number' ? state.steamPrice : 0;

    const costWithFee = extPrice * (1 + fee / 100);
    const steamNetAfterTax = steamPrice * 0.85;
    const profit = steamNetAfterTax - costWithFee;
    const profitPercent = costWithFee > 0 ? (profit / costWithFee) * 100 : 0;
    const isProfitable = profit > 0;

    return {
      costWithFee,
      steamNetAfterTax,
      profit,
      profitPercent,
      isProfitable,
    };
  }, [state.externalPrice, state.externalFee, state.steamPrice]);

  const handleInputChange = (field: keyof CalculatorState, value: string) => {
    const numValue = value === '' ? '' : parseFloat(value);
    if (numValue === '' || !isNaN(numValue)) {
      setState(prev => ({ ...prev, [field]: numValue }));
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.12, delayChildren: 0.1 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 16 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] } },
  };

  const numberVariants = {
    hidden: { scale: 0.95, opacity: 0 },
    visible: { scale: 1, opacity: 1, transition: { duration: 0.3 } },
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#050505] via-[#0a0a0a] to-[#0f0f0f] text-[#fafafa] p-4 md:p-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="mb-12"
      >
        <div className="flex items-center gap-3 mb-3">
          <div className="p-2 rounded-lg bg-[#1a1a1a] border border-[#2a2a2a]">
            <TrendingUp className="w-6 h-6 text-[#00ffa3]" />
          </div>
          <h1 className="text-5xl md:text-7xl font-black tracking-tight">
            CS2 <span className="text-[#00ffa3]">Profit</span>
          </h1>
        </div>
        <p className="text-[#6b7280] text-lg md:text-xl font-light">
          Calcula tu ganancia en arbitraje de skins
        </p>
      </motion.div>

      {/* Main Grid */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8"
      >
        {/* COMPRA EXTERNA */}
        <motion.div
          variants={itemVariants}
          className="md:col-span-1 group"
        >
          <div className="h-full p-6 rounded-2xl bg-[#0f0f0f] border border-[#2a2a2a] hover:border-[#3a3a3a] transition-all duration-300 backdrop-blur-sm">
            <div className="flex items-center gap-2 mb-6">
              <div className="p-2 rounded-lg bg-[#1a1a1a]">
                <DollarSign className="w-4 h-4 text-[#00ffa3]" />
              </div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#9ca3af]">
                Compra Externa
              </h2>
            </div>

            {/* External Price Input */}
            <div className="space-y-3 mb-6">
              <label className="text-xs font-semibold text-[#6b7280] uppercase">
                Precio de Compra (USD)
              </label>
              <input
                type="number"
                placeholder="0.00"
                value={state.externalPrice}
                onChange={e => handleInputChange('externalPrice', e.target.value)}
                className="w-full px-4 py-3 text-lg font-semibold bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl text-[#fafafa] placeholder-[#4b5563] focus:outline-none focus:border-[#00ffa3] focus:ring-1 focus:ring-[#00ffa3]/30 transition-all"
              />
            </div>

            {/* Fee Input */}
            <div className="space-y-3 mb-6">
              <label className="text-xs font-semibold text-[#6b7280] uppercase">
                Comisión / Fees (%)
              </label>
              <input
                type="number"
                placeholder="5"
                value={state.externalFee}
                onChange={e => handleInputChange('externalFee', e.target.value)}
                className="w-full px-4 py-3 text-lg font-semibold bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl text-[#fafafa] placeholder-[#4b5563] focus:outline-none focus:border-[#00ffa3] focus:ring-1 focus:ring-[#00ffa3]/30 transition-all"
              />
            </div>

            {/* Cost Display */}
            <div className="pt-4 border-t border-[#2a2a2a]">
              <p className="text-xs font-semibold text-[#6b7280] uppercase mb-2">Costo Total</p>
              <motion.div
                variants={numberVariants}
                key={calculations.costWithFee}
                className="text-3xl font-black text-[#fafafa] font-mono"
              >
                ${calculations.costWithFee.toFixed(2)}
              </motion.div>
            </div>
          </div>
        </motion.div>

        {/* VENTA STEAM */}
        <motion.div
          variants={itemVariants}
          className="md:col-span-1 group"
        >
          <div className="h-full p-6 rounded-2xl bg-[#0f0f0f] border border-[#2a2a2a] hover:border-[#3a3a3a] transition-all duration-300 backdrop-blur-sm">
            <div className="flex items-center gap-2 mb-6">
              <div className="p-2 rounded-lg bg-[#1a1a1a]">
                <Zap className="w-4 h-4 text-[#7b61ff]" />
              </div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#9ca3af]">
                Venta Steam
              </h2>
            </div>

            {/* Steam Price Input */}
            <div className="space-y-3 mb-6">
              <label className="text-xs font-semibold text-[#6b7280] uppercase">
                Precio de Venta (USD)
              </label>
              <input
                type="number"
                placeholder="0.00"
                value={state.steamPrice}
                onChange={e => handleInputChange('steamPrice', e.target.value)}
                className="w-full px-4 py-3 text-lg font-semibold bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl text-[#fafafa] placeholder-[#4b5563] focus:outline-none focus:border-[#7b61ff] focus:ring-1 focus:ring-[#7b61ff]/30 transition-all"
              />
            </div>

            {/* Tax Info */}
            <div className="mb-6 p-3 rounded-lg bg-[#1a1a1a] border border-[#2a2a2a]">
              <p className="text-xs text-[#6b7280] font-medium">
                Impuestos Steam: <span className="text-[#fafafa] font-bold">15%</span>
              </p>
            </div>

            {/* Net Display */}
            <div className="pt-4 border-t border-[#2a2a2a]">
              <p className="text-xs font-semibold text-[#6b7280] uppercase mb-2">Neto (85%)</p>
              <motion.div
                variants={numberVariants}
                key={calculations.steamNetAfterTax}
                className="text-3xl font-black text-[#fafafa] font-mono"
              >
                ${calculations.steamNetAfterTax.toFixed(2)}
              </motion.div>
            </div>
          </div>
        </motion.div>

        {/* GANANCIA */}
        <motion.div
          variants={itemVariants}
          className="md:col-span-1 group"
        >
          <motion.div
            animate={{
              borderColor: calculations.isProfitable ? '#00ffa3' : '#ff4444',
            }}
            transition={{ duration: 0.3 }}
            className="h-full p-6 rounded-2xl bg-[#0f0f0f] border-2 backdrop-blur-sm"
          >
            <div className="flex items-center gap-2 mb-6">
              <div
                className={`p-2 rounded-lg transition-colors ${
                  calculations.isProfitable ? 'bg-[#00ffa3]/10' : 'bg-[#ff4444]/10'
                }`}
              >
                <TrendingUp
                  className={`w-4 h-4 transition-colors ${
                    calculations.isProfitable ? 'text-[#00ffa3]' : 'text-[#ff4444]'
                  }`}
                />
              </div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#9ca3af]">
                Tu Ganancia
              </h2>
            </div>

            <div className="space-y-6">
              {/* Profit Amount */}
              <div>
                <p className="text-xs font-semibold text-[#6b7280] uppercase mb-3">Profit USD</p>
                <motion.div
                  variants={numberVariants}
                  key={calculations.profit}
                  className={`text-4xl md:text-5xl font-black font-mono transition-colors ${
                    calculations.isProfitable ? 'text-[#00ffa3]' : 'text-[#ff4444]'
                  }`}
                >
                  {calculations.isProfitable ? '+' : ''}${calculations.profit.toFixed(2)}
                </motion.div>
              </div>

              {/* Profit Percent */}
              <div className="pt-6 border-t border-[#2a2a2a]">
                <p className="text-xs font-semibold text-[#6b7280] uppercase mb-3">Margen (%)</p>
                <motion.div
                  variants={numberVariants}
                  key={calculations.profitPercent}
                  className={`text-2xl font-black font-mono transition-colors ${
                    calculations.isProfitable ? 'text-[#00ffa3]' : 'text-[#ff4444]'
                  }`}
                >
                  {calculations.profitPercent.toFixed(1)}%
                </motion.div>
              </div>

              {/* Status Badge */}
              <div
                className={`p-3 rounded-lg text-center text-sm font-bold uppercase tracking-wide transition-all ${
                  calculations.isProfitable
                    ? 'bg-[#00ffa3]/10 text-[#00ffa3]'
                    : 'bg-[#ff4444]/10 text-[#ff4444]'
                }`}
              >
                {calculations.isProfitable ? '✓ Rentable' : '✗ No Rentable'}
              </div>
            </div>
          </motion.div>
        </motion.div>
      </motion.div>

      {/* Info Footer */}
      <motion.div
        variants={itemVariants}
        initial="hidden"
        animate="visible"
        transition={{ delay: 0.5 }}
        className="p-4 rounded-xl bg-[#0f0f0f] border border-[#2a2a2a] text-center text-xs text-[#6b7280]"
      >
        <p>
          <span className="font-semibold text-[#9ca3af]">Fórmula:</span> (Precio Steam × 0.85) − (Precio Externo × (1 + Comisión%))
        </p>
      </motion.div>
    </div>
  );
};

export default CS2ProfitCalculator;
