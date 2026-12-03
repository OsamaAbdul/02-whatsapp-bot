'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { CinematicHero } from '@/components/ui/cinematic-landing-hero';
import {
  MessageSquare,
  Check,
  CheckCircle2,
  ChevronDown,
  ArrowRight,
  Clock,
  Users,
  FileText,
  Camera,
  Phone,
  Lock,
  Sliders,
  Send,
  X,
  ShoppingBag,
  Store,
  Briefcase,
  Truck,
  HeartHandshake,
  BarChart3,
  Calendar,
  Sparkles
} from 'lucide-react';

export default function LandingPage() {
  // Scenario selector for the phone preview: 'reminder' | 'expense' | 'receipt'
  const [activeScenario, setActiveScenario] = useState<'reminder' | 'expense' | 'receipt'>('reminder');
  const [pollActionSelected, setPollActionSelected] = useState<string | null>(null);

  // Friendly Business Calculator
  const [monthlySales, setMonthlySales] = useState<number>(5000000);
  const [customerDebts, setCustomerDebts] = useState<number>(1500000);

  // Pricing interval: 'monthly' | 'annual'
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');

  // FAQ Accordion
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // WhatsApp Connect Modal
  const [modalOpen, setModalOpen] = useState<boolean>(false);

  // Calculations in human terms
  const estimatedDebtRecovered = Math.round(customerDebts * 0.88);
  const hoursSavedPerMonth = Math.round(20 + (monthlySales / 1000000) * 1.5);
  const moneySavedFromLeakages = Math.round(monthlySales * 0.035);

  const formatNaira = (val: number) => {
    return '₦' + val.toLocaleString('en-NG');
  };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-emerald-500 selection:text-black font-sans relative overflow-x-hidden">
      {/* GLOBAL CINEMATIC OVERLAYS */}
      <div className="film-grain fixed inset-0 pointer-events-none z-50 opacity-[0.035]" aria-hidden="true" />
      <div className="bg-grid-theme fixed inset-0 pointer-events-none z-0 opacity-40" aria-hidden="true" />

      {/* SKEUOMORPHIC LUXURY NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#070b16]/85 backdrop-blur-2xl shadow-[0_4px_30px_rgba(0,0,0,0.8)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-3 group">
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-black font-black text-base shadow-[0_4px_14px_rgba(16,185,129,0.4),inset_0_1px_1px_rgba(255,255,255,0.6),inset_0_-2px_4px_rgba(0,0,0,0.3)]"
            >
              O2
            </motion.div>
            <div>
              <span className="font-extrabold text-base tracking-tight text-white group-hover:text-emerald-400 transition-colors">
                LedgerBot
              </span>
              <p className="text-[10px] text-zinc-400 font-medium">Your WhatsApp Bookkeeper</p>
            </div>
          </Link>

          {/* Nav Links */}
          <nav className="hidden md:flex items-center gap-8 text-xs font-semibold text-zinc-300">
            <a href="#how-it-works" className="hover:text-emerald-400 transition-colors">How It Works</a>
            <a href="#demo-section" className="hover:text-emerald-400 transition-colors">Try It Live</a>
            <a href="#features" className="hover:text-emerald-400 transition-colors">Features</a>
            <a href="#calculator" className="hover:text-emerald-400 transition-colors">Savings Calculator</a>
            <a href="#pricing" className="hover:text-emerald-400 transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-emerald-400 transition-colors">Questions</a>
          </nav>

          {/* Action CTAs */}
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-zinc-200 btn-modern-dark"
            >
              <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Open Dashboard</span>
            </Link>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setModalOpen(true)}
              className="btn-modern-emerald inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold text-black"
            >
              <MessageSquare className="w-3.5 h-3.5 fill-black" />
              <span>Start on WhatsApp</span>
            </motion.button>
          </div>
        </div>
      </header>

      {/* CINEMATIC GSAP HERO SECTION */}
      <CinematicHero
        brandName="O2 LAB"
        tagline1="Never lose track of money,"
        tagline2="run business from WhatsApp."
        cardHeading="Zero manual entry."
        cardDescription={
          <>
            <span className="text-white font-semibold">LedgerBot</span> turns voice notes, text messages, and photos of paper receipts into instant double-entry bookkeeping, daily profit summaries, and automatic debtor collection.
          </>
        }
        metricValue={1200}
        metricLabel="Active Merchants"
        ctaHeading="Automate your books today."
        ctaDescription="Join over 1,200 Nigerian merchants running stress-free operations directly from WhatsApp."
      />

      {/* STATS STRIP (PHYSICAL SKEUOMORPHIC CARDS) */}
      <section className="relative py-20 border-b border-white/[0.06] overflow-hidden bg-black">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[300px] bg-emerald-500/5 blur-[120px] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="grid grid-cols-2 md:grid-cols-4 gap-5 max-w-6xl mx-auto"
          >
            {[
              { value: '₦1.8B+', label: 'Sales & Expenses Recorded', sub: 'Across 1,200+ Nigerian shops' },
              { value: '88%', label: 'Debts Collected', sub: 'Paid within 3 days of reminder' },
              { value: '5 Secs', label: 'To Record Any Entry', sub: 'Voice note or WhatsApp text' },
              { value: '24 Hours', label: 'Saved Every Month', sub: 'Zero manual spreadsheet work' }
            ].map((stat, i) => (
              <motion.div
                key={i}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2 }}
                className="premium-depth-card rounded-2xl p-6 relative overflow-hidden group"
              >
                <div className="card-sheen" />
                <div className="relative z-10">
                  <div className="text-3xl sm:text-4xl font-black font-mono tracking-tight text-silver-matte">{stat.value}</div>
                  <div className="text-xs font-bold text-emerald-400 mt-2 uppercase tracking-wider">{stat.label}</div>
                  <div className="text-[11px] text-zinc-400 mt-1 leading-snug">{stat.sub}</div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* HOW IT WORKS (SIMPLE 3 STEPS) */}
      <section id="how-it-works" className="relative py-20 sm:py-28 border-b border-white/[0.06] overflow-hidden bg-black">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="floating-ui-badge px-3.5 py-1.5 rounded-full text-emerald-400 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              Simple &amp; Painless
            </span>
            <h2 className="text-silver-matte text-3xl sm:text-5xl font-extrabold tracking-tight mt-4">
              How You Use It Every Day
            </h2>
            <p className="mt-4 text-zinc-400 text-sm sm:text-base leading-relaxed">
              You do not need to sit down at a laptop every night to balance your books.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7 max-w-6xl mx-auto">
            {[
              {
                number: '01',
                title: 'Send a quick WhatsApp text or voice note',
                desc: 'Whenever you sell goods or pay for something, just message the bot: "Customer Ada bought 2 shoes for ₦40,000" or "Paid ₦15,000 for shop fuel".'
              },
              {
                number: '02',
                title: 'The bot writes it down immediately',
                desc: 'Your balance updates right away. You can ask: "How much did I make today?" or "What is my total profit this week?" and get an instant answer.'
              },
              {
                number: '03',
                title: 'Collect what customers owe you automatically',
                desc: 'When money is due, the bot sends a polite reminder with options to mark as paid, snooze, or call the customer. You never have to feel awkward chasing debts.'
              }
            ].map((step, i) => (
              <motion.div
                key={i}
                whileHover={{ y: -6 }}
                transition={{ duration: 0.25 }}
                className="premium-depth-card rounded-3xl p-8 relative overflow-hidden group flex flex-col justify-between"
              >
                <div className="card-sheen" />
                <div className="relative z-10">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-b from-emerald-500/20 to-emerald-950/30 border border-emerald-400/30 flex items-center justify-center font-black text-emerald-300 text-base shadow-[inset_0_1px_2px_rgba(255,255,255,0.2),0_8px_16px_rgba(0,0,0,0.6)] mb-6">
                    {step.number}
                  </div>
                  <h3 className="text-xl font-bold text-white mb-3 tracking-tight">{step.title}</h3>
                  <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed font-light">{step.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* INTERACTIVE DEMO (AUTHENTIC IPHONE BEZEL & SKEUOMORPHIC CONTROLS) */}
      <section id="demo-section" className="relative py-20 sm:py-28 border-b border-white/[0.06] overflow-hidden bg-black">
        <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-[600px] h-[500px] bg-emerald-500/5 blur-[140px] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="floating-ui-badge px-3.5 py-1.5 rounded-full text-emerald-400 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              Interactive Demonstration
            </span>
            <h2 className="text-silver-matte text-3xl sm:text-5xl font-extrabold tracking-tight mt-4">
              Try It Right Here On Your Screen
            </h2>
            <p className="mt-4 text-zinc-400 text-sm sm:text-base leading-relaxed">
              Choose a real business situation below to see how LedgerBot chats with you.
            </p>

            {/* Scenario Buttons */}
            <div className="mt-8 inline-flex p-1.5 rounded-2xl bg-zinc-900/80 border border-white/[0.08] backdrop-blur-xl flex-wrap justify-center gap-2 shadow-xl">
              <button
                onClick={() => {
                  setActiveScenario('reminder');
                  setPollActionSelected(null);
                }}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${activeScenario === 'reminder'
                  ? 'btn-modern-emerald text-black font-extrabold'
                  : 'btn-modern-dark text-zinc-300 hover:text-white'
                  }`}
              >
                ⏰ Polite Debt Reminder
              </button>
              <button
                onClick={() => {
                  setActiveScenario('expense');
                  setPollActionSelected(null);
                }}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${activeScenario === 'expense'
                  ? 'btn-modern-emerald text-black font-extrabold'
                  : 'btn-modern-dark text-zinc-300 hover:text-white'
                  }`}
              >
                💬 Record An Expense
              </button>
              <button
                onClick={() => {
                  setActiveScenario('receipt');
                  setPollActionSelected(null);
                }}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${activeScenario === 'receipt'
                  ? 'btn-modern-emerald text-black font-extrabold'
                  : 'btn-modern-dark text-zinc-300 hover:text-white'
                  }`}
              >
                📸 Snap A Paper Receipt
              </button>
            </div>
          </div>

          {/* PHONE CONTAINER + HUMAN EXPLANATION */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center max-w-6xl mx-auto">
            {/* AUTHENTIC IPHONE MOCKUP */}
            <div className="lg:col-span-6 flex justify-center">
              <div className="relative w-[310px] sm:w-[330px] h-[620px] rounded-[3.2rem] iphone-bezel flex flex-col will-change-transform transform-style-3d shadow-[0_40px_100px_-20px_rgba(0,0,0,0.95)]">
                {/* Physical Hardware Buttons */}
                <div className="absolute top-[120px] -left-[3px] w-[3px] h-[25px] hardware-btn rounded-l-md z-0" aria-hidden="true" />
                <div className="absolute top-[160px] -left-[3px] w-[3px] h-[45px] hardware-btn rounded-l-md z-0" aria-hidden="true" />
                <div className="absolute top-[220px] -left-[3px] w-[3px] h-[45px] hardware-btn rounded-l-md z-0" aria-hidden="true" />
                <div className="absolute top-[170px] -right-[3px] w-[3px] h-[70px] hardware-btn rounded-r-md z-0 scale-x-[-1]" aria-hidden="true" />

                {/* Inner Screen Container */}
                <div className="absolute inset-[7px] bg-[#050914] rounded-[2.8rem] overflow-hidden shadow-[inset_0_0_20px_rgba(0,0,0,1)] text-white z-10 flex flex-col">
                  <div className="absolute inset-0 screen-glare z-40 pointer-events-none" aria-hidden="true" />

                  {/* Dynamic Island Notch */}
                  <div className="absolute top-[8px] left-1/2 -translate-x-1/2 w-[96px] h-[26px] bg-black rounded-full z-50 flex items-center justify-end px-3 shadow-[inset_0_-1px_2px_rgba(255,255,255,0.1)]">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.9)] animate-pulse" />
                  </div>

                  {/* WhatsApp Chat Header */}
                  <div className="pt-11 pb-3 px-4 bg-zinc-900/90 border-b border-white/[0.08] backdrop-blur-md flex items-center justify-between z-20">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center font-black text-black text-xs shadow-inner">
                        O2
                      </div>
                      <div>
                        <div className="font-bold text-xs text-white">LedgerBot</div>
                        <div className="text-[10px] text-emerald-400 font-medium">Online • Financial Assistant</div>
                      </div>
                    </div>
                    <Phone className="w-3.5 h-3.5 text-zinc-400" />
                  </div>

                  {/* Messages Area */}
                  <div className="flex-1 p-3.5 overflow-y-auto space-y-3 font-sans text-xs bg-[#050914] z-20">
                    <div className="text-center my-1">
                      <span className="px-3 py-0.5 rounded-full bg-zinc-900/90 border border-white/[0.06] text-[10px] text-zinc-400">
                        Today
                      </span>
                    </div>

                    <AnimatePresence mode="wait">
                      {/* SCENARIO 1: DEBT REMINDER */}
                      {activeScenario === 'reminder' && (
                        <motion.div
                          key="reminder"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.2 }}
                          className="space-y-3"
                        >
                          <div className="max-w-[92%] rounded-2xl rounded-tl-sm widget-depth p-3.5 text-zinc-200 border border-white/[0.08] leading-relaxed">
                            <p className="font-bold text-emerald-400 flex items-center gap-1.5">
                              <span>⏰</span> Customer Debt Reminder
                            </p>
                            <p className="mt-1 text-zinc-300">
                              You set a reminder to reach out to your customer by <strong className="text-white">12:00 PM tomorrow</strong>.
                            </p>
                            <div className="mt-2.5 p-2 rounded-xl bg-black/60 border border-white/[0.06] space-y-1 text-[11px]">
                              <div>Customer: <strong className="text-white">Tk</strong></div>
                              <div>Balance Due: <strong className="text-emerald-400 font-bold">₦2,000,000</strong></div>
                            </div>
                            <span className="block text-[9px] text-zinc-500 text-right mt-1">11:59 AM</span>
                          </div>

                          {/* Interactive WhatsApp Poll Choices */}
                          <div className="max-w-[92%] rounded-2xl rounded-tl-sm widget-depth p-3.5 text-white border border-white/[0.08]">
                            <div className="text-[11px] font-bold text-zinc-300 mb-2">
                              Tap to update records:
                            </div>

                            <div className="space-y-2">
                              <motion.button
                                whileHover={{ scale: 1.01 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={() => setPollActionSelected('paid')}
                                className={`w-full text-left p-2.5 rounded-xl border text-[11px] font-semibold transition-all flex items-center justify-between ${pollActionSelected === 'paid'
                                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold shadow-sm'
                                  : 'bg-black/60 border-white/[0.08] hover:border-zinc-600 text-zinc-200'
                                  }`}
                              >
                                <span>✅ Mark Debt as Paid (₦2,000,000)</span>
                                {pollActionSelected === 'paid' && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                              </motion.button>

                              <motion.button
                                whileHover={{ scale: 1.01 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={() => setPollActionSelected('snooze')}
                                className={`w-full text-left p-2.5 rounded-xl border text-[11px] font-semibold transition-all flex items-center justify-between ${pollActionSelected === 'snooze'
                                  ? 'bg-amber-500/20 border-amber-400 text-amber-300 font-bold shadow-sm'
                                  : 'bg-black/60 border-white/[0.08] hover:border-zinc-600 text-zinc-200'
                                  }`}
                              >
                                <span>⏳ Snooze Reminder (3 Days)</span>
                                {pollActionSelected === 'snooze' && <Check className="w-3.5 h-3.5 text-amber-400" />}
                              </motion.button>

                              <motion.button
                                whileHover={{ scale: 1.01 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={() => setPollActionSelected('call')}
                                className={`w-full text-left p-2.5 rounded-xl border text-[11px] font-semibold transition-all flex items-center justify-between ${pollActionSelected === 'call'
                                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 font-bold shadow-sm'
                                  : 'bg-black/60 border-white/[0.08] hover:border-zinc-600 text-zinc-200'
                                  }`}
                              >
                                <span>📞 Call Customer (+234...)</span>
                                {pollActionSelected === 'call' && <Check className="w-3.5 h-3.5 text-cyan-400" />}
                              </motion.button>
                            </div>
                          </div>

                          {/* Immediate Reaction on Click */}
                          {pollActionSelected && (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.96 }}
                              animate={{ opacity: 1, scale: 1 }}
                              className="max-w-[92%] rounded-2xl rounded-tl-sm widget-depth p-3 text-white border border-emerald-500/50"
                            >
                              {pollActionSelected === 'paid' && (
                                <>
                                  <div className="font-bold text-xs text-emerald-400 flex items-center gap-1.5">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                    Great! Debt Recorded as Paid.
                                  </div>
                                  <p className="text-[11px] text-zinc-300 mt-1">
                                    ₦2,000,000 from <strong>Tk</strong> has been added to your money in. Your ledger is up to date!
                                  </p>
                                </>
                              )}
                              {pollActionSelected === 'snooze' && (
                                <>
                                  <div className="font-bold text-xs text-amber-400 flex items-center gap-1.5">
                                    <Clock className="w-4 h-4 text-amber-400" />
                                    Reminder Postponed
                                  </div>
                                  <p className="text-[11px] text-zinc-300 mt-1">
                                    We will remind you again in 3 days. No stress!
                                  </p>
                                </>
                              )}
                              {pollActionSelected === 'call' && (
                                <>
                                  <div className="font-bold text-xs text-cyan-400 flex items-center gap-1.5">
                                    <Phone className="w-4 h-4 text-cyan-400" />
                                    Customer Phone Ready
                                  </div>
                                  <p className="text-[11px] text-zinc-300 mt-1">
                                    Tap to ring customer Tk: <span className="underline text-emerald-400 font-mono">+234 803 123 4567</span>
                                  </p>
                                </>
                              )}
                              <span className="block text-[9px] text-zinc-500 text-right mt-1">Just now</span>
                            </motion.div>
                          )}
                        </motion.div>
                      )}

                      {/* SCENARIO 2: EXPENSE */}
                      {activeScenario === 'expense' && (
                        <motion.div
                          key="expense"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.2 }}
                          className="space-y-3"
                        >
                          <div className="max-w-[85%] ml-auto rounded-2xl rounded-tr-sm bg-gradient-to-br from-emerald-500 to-emerald-600 p-3 text-black font-medium shadow-md">
                            <p className="text-xs text-black font-semibold">
                              &ldquo;Paid ₦35,000 for generator fuel this afternoon&rdquo;
                            </p>
                            <span className="block text-[9px] text-black/70 text-right mt-1 font-mono">2:14 PM</span>
                          </div>

                          <div className="max-w-[92%] rounded-2xl rounded-tl-sm widget-depth p-3.5 text-zinc-200 border border-white/[0.08]">
                            <div className="font-bold text-xs text-rose-400">
                              Expense Recorded: ₦35,000
                            </div>
                            <div className="mt-2 p-2 rounded-xl bg-black/60 border border-white/[0.06] text-[11px] space-y-1">
                              <div>Category: <span className="text-white font-medium">Shop Fuel / Generator</span></div>
                              <div>Recorded for: <span className="text-white font-medium">Today</span></div>
                            </div>
                            <p className="text-[11px] text-emerald-400 font-semibold mt-2">
                              Your cash in hand has been updated.
                            </p>
                            <span className="block text-[9px] text-zinc-500 text-right mt-1">2:14 PM</span>
                          </div>
                        </motion.div>
                      )}

                      {/* SCENARIO 3: RECEIPT */}
                      {activeScenario === 'receipt' && (
                        <motion.div
                          key="receipt"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.2 }}
                          className="space-y-3"
                        >
                          <div className="max-w-[85%] ml-auto rounded-2xl rounded-tr-sm bg-gradient-to-br from-emerald-500 to-emerald-600 p-2.5 text-black">
                            <div className="rounded-xl bg-black/20 p-2 flex items-center gap-2">
                              <Camera className="w-5 h-5 text-black" />
                              <div className="text-[11px]">
                                <div className="font-bold">Paper Receipt Photo</div>
                                <div className="text-[9px] text-black/75">Scanned with phone camera</div>
                              </div>
                            </div>
                            <span className="block text-[9px] text-black/70 text-right mt-1 font-mono">4:42 PM</span>
                          </div>

                          <div className="max-w-[92%] rounded-2xl rounded-tl-sm widget-depth p-3.5 text-zinc-200 border border-white/[0.08]">
                            <div className="font-bold text-xs text-emerald-400 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Receipt Read Successfully!</span>
                            </div>
                            <div className="mt-2 p-2 rounded-xl bg-black/60 border border-white/[0.06] text-[11px] space-y-1">
                              <div>Store: <span className="text-white font-medium">Mega Hardware Supplies</span></div>
                              <div>Items: <span className="text-zinc-300">Shop electrical cables &amp; bulbs</span></div>
                              <div>Total Amount: <span className="text-white font-bold">₦18,500</span></div>
                            </div>
                            <p className="text-[10px] text-zinc-400 mt-2">
                              Saved under <strong>Shop Repairs</strong>. No need to keep the paper!
                            </p>
                            <span className="block text-[9px] text-zinc-500 text-right mt-1">4:43 PM</span>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Input Mockup */}
                  <div className="p-2.5 bg-zinc-900/90 border-t border-white/[0.08] flex items-center gap-2 z-20">
                    <input
                      type="text"
                      disabled
                      placeholder="Type a message or send a voice note..."
                      className="flex-1 bg-black/60 rounded-xl px-3 py-1.5 text-[11px] text-zinc-400 placeholder-zinc-500 border border-white/[0.08]"
                    />
                    <div className="w-7 h-7 rounded-full bg-emerald-500 flex items-center justify-center text-black">
                      <Send className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Home Bar */}
                  <div className="pb-2 pt-1 flex justify-center z-20">
                    <div className="w-28 h-1 bg-white/20 rounded-full" />
                  </div>
                </div>
              </div>
            </div>

            {/* HUMAN BENEFITS EXPLANATION */}
            <div className="lg:col-span-6 space-y-6">
              <div className="premium-depth-card rounded-3xl p-8 relative overflow-hidden group">
                <div className="card-sheen" />
                <div className="relative z-10">
                  <span className="floating-ui-badge px-3 py-1 rounded-full text-emerald-400 text-xs font-bold uppercase tracking-wider inline-block mb-3">
                    Why Business Owners Love This
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-1 leading-snug">
                    No More Writing in Paper Notebooks That Get Lost or Torn
                  </h3>
                  <p className="text-zinc-400 text-xs sm:text-sm mt-3 leading-relaxed font-light">
                    Most accounting software feels like working for an auditor. LedgerBot feels like texting an honest assistant who keeps your money records tidy 24/7.
                  </p>

                  <div className="mt-6 space-y-3.5">
                    {[
                      {
                        icon: HeartHandshake,
                        title: 'Polite Reminders Without Arguments',
                        desc: 'Customers pay faster because the reminder is automated, clear, and gives them an easy tap to confirm.'
                      },
                      {
                        icon: Camera,
                        title: 'Receipts Are Saved Instantly',
                        desc: 'Snap a picture when your driver or clerk buys fuel or supplies on the road. The receipt is permanently recorded.'
                      },
                      {
                        icon: Lock,
                        title: 'Staff Can Record Sales Without Seeing Your Profit',
                        desc: 'Cashiers can enter what came in over the counter, but only you can see your total account balance.'
                      }
                    ].map((feat, i) => (
                      <motion.div
                        key={i}
                        whileHover={{ x: 4 }}
                        transition={{ duration: 0.2 }}
                        className="widget-depth rounded-2xl p-4 flex items-start gap-3.5 border border-white/[0.05] hover:border-white/[0.1] transition-all"
                      >
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-emerald-500/20 to-emerald-950/20 border border-emerald-400/30 flex items-center justify-center shrink-0 mt-0.5 shadow-inner">
                          <feat.icon className="w-4 h-4 text-emerald-400" />
                        </div>
                        <div>
                          <div className="font-bold text-xs sm:text-sm text-white">{feat.title}</div>
                          <div className="text-[11px] sm:text-xs text-zinc-400 mt-1 leading-relaxed">{feat.desc}</div>
                        </div>
                      </motion.div>
                    ))}
                  </div>

                  <div className="mt-8 pt-6 border-t border-white/[0.08] flex items-center justify-between flex-wrap gap-4">
                    <span className="text-xs text-zinc-400">Want to see your real books?</span>
                    <Link
                      href="/dashboard"
                      className="btn-modern-light inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-zinc-900"
                    >
                      <BarChart3 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Open Live Web Dashboard</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CORE FEATURES (PHYSICAL SKEUOMORPHIC CARDS) */}
      <section id="features" className="relative py-20 sm:py-28 border-b border-white/[0.06] overflow-hidden bg-black">
        <div className="absolute top-1/3 right-1/4 w-[600px] h-[500px] bg-emerald-500/5 blur-[140px] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="floating-ui-badge px-3.5 py-1.5 rounded-full text-emerald-400 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              Built For Real Businesses
            </span>
            <h2 className="text-silver-matte text-3xl sm:text-5xl font-extrabold tracking-tight mt-4">
              Everything You Need to Stop Money From Leaking
            </h2>
            <p className="mt-4 text-zinc-400 text-sm sm:text-base leading-relaxed">
              Created specifically for retailers, service providers, contractors, and market shop owners.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 max-w-6xl mx-auto">
            {[
              {
                icon: MessageSquare,
                title: 'Talk Like You Chat With Friends',
                desc: 'Type or send voice notes in simple English or Pidgin: "Sold 3 cartons of milk for ₦45,000". LedgerBot figures it out and writes it down.',
                badge: 'Zero Stress'
              },
              {
                icon: Clock,
                title: 'Collect Trapped Customer Debts',
                desc: 'Set a date for any customer debt. The bot sends a neat, polite reminder on that exact day with an option to mark as paid with 1 tap.',
                badge: 'Get Paid'
              },
              {
                icon: Camera,
                title: 'Snap Paper Receipts Before They Fade',
                desc: 'Take a photo of paper invoices or fuel receipts with your phone camera. We read the store name and amount and file it away.',
                badge: 'Photo Saving'
              },
              {
                icon: Users,
                title: 'Add Cashiers Without Revealing Bank Balances',
                desc: 'Let sales clerks and shop attendants record daily sales from their own phones, while your personal profits remain strictly private.',
                badge: 'Private & Secure'
              },
              {
                icon: FileText,
                title: '1-Click Reports for Bank Loans & Taxes',
                desc: 'Need a financial statement for a business loan, visa, or tax review? Download a clean, certified PDF statement with one click.',
                badge: 'Official PDF'
              },
              {
                icon: Lock,
                title: 'Your Books Are Always Safe & Protected',
                desc: 'Even if your phone is lost, your records are safely saved. Log in from any phone or computer with your secure number anytime.',
                badge: 'Safe & Cloud'
              }
            ].map((card, i) => (
              <motion.div
                key={i}
                whileHover={{ y: -6 }}
                transition={{ duration: 0.25 }}
                className="premium-depth-card rounded-3xl p-7 flex flex-col justify-between relative overflow-hidden group"
              >
                <div className="card-sheen" />
                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-b from-emerald-500/20 to-emerald-950/30 border border-emerald-400/30 flex items-center justify-center shadow-inner">
                      <card.icon className="w-5 h-5 text-emerald-400" />
                    </div>
                    <span className="floating-ui-badge text-[10px] font-bold text-emerald-400 px-3 py-1 rounded-full uppercase tracking-wider">
                      {card.badge}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2.5 tracking-tight">{card.title}</h3>
                  <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed font-light">{card.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* INTERACTIVE SAVINGS & DEBT CALCULATOR */}
      <section id="calculator" className="relative py-20 sm:py-28 border-b border-white/[0.06] overflow-hidden bg-black">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[400px] bg-emerald-500/5 blur-[150px] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="premium-depth-card rounded-[36px] p-8 sm:p-12 relative overflow-hidden group max-w-6xl mx-auto">
            <div className="card-sheen" />
            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              {/* SLIDERS */}
              <div className="lg:col-span-7 space-y-8">
                <div>
                  <span className="floating-ui-badge px-3.5 py-1.5 rounded-full text-emerald-400 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    Interactive Savings Calculator
                  </span>
                  <h3 className="text-silver-matte text-2xl sm:text-4xl font-extrabold tracking-tight mt-3">
                    See How Much Money You Can Recover
                  </h3>
                  <p className="text-zinc-400 text-xs sm:text-sm mt-2 font-light">
                    Move the sliders to match how your business operates right now.
                  </p>
                </div>

                {/* Slider 1: Sales */}
                <div className="widget-depth rounded-2xl p-5 border border-white/[0.06] space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-zinc-300">Roughly how much sales do you do per month?</span>
                    <span className="font-mono text-emerald-400 font-black text-lg">
                      {formatNaira(monthlySales)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="500000"
                    max="30000000"
                    step="250000"
                    value={monthlySales}
                    onChange={(e) => setMonthlySales(Number(e.target.value))}
                    className="w-full h-2.5 bg-black/60 rounded-lg appearance-none cursor-pointer accent-emerald-400 border border-white/[0.08]"
                  />
                  <div className="flex justify-between text-[10px] text-zinc-500 font-mono">
                    <span>₦500k</span>
                    <span>₦15M</span>
                    <span>₦30M+</span>
                  </div>
                </div>

                {/* Slider 2: Debts */}
                <div className="widget-depth rounded-2xl p-5 border border-white/[0.06] space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-zinc-300">How much money are customers owing you right now?</span>
                    <span className="font-mono text-rose-400 font-black text-lg">
                      {formatNaira(customerDebts)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="100000"
                    max="10000000"
                    step="100000"
                    value={customerDebts}
                    onChange={(e) => setCustomerDebts(Number(e.target.value))}
                    className="w-full h-2.5 bg-black/60 rounded-lg appearance-none cursor-pointer accent-emerald-400 border border-white/[0.08]"
                  />
                  <div className="flex justify-between text-[10px] text-zinc-500 font-mono">
                    <span>₦100k</span>
                    <span>₦5M</span>
                    <span>₦10M+</span>
                  </div>
                </div>
              </div>

              {/* SKEUOMORPHIC RESULTS PANEL */}
              <div className="lg:col-span-5 premium-depth-card-emerald rounded-3xl p-6 sm:p-8 space-y-5 relative overflow-hidden shadow-2xl">
                <div className="card-sheen" />
                <div className="relative z-10">
                  <div className="text-xs font-bold text-emerald-300 uppercase tracking-widest">
                    What You Stand To Gain Every Month
                  </div>

                  <div className="mt-4 space-y-3.5">
                    <div className="widget-depth rounded-2xl p-4 border border-emerald-400/20 bg-black/40">
                      <div className="text-[11px] text-emerald-200/70 font-medium">Money you can recover from customer debts:</div>
                      <div className="text-3xl sm:text-4xl font-black text-emerald-300 font-mono mt-1 text-silver-matte">
                        {formatNaira(estimatedDebtRecovered)}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="widget-depth rounded-2xl p-3.5 border border-emerald-400/20 bg-black/40">
                        <div className="text-[10px] text-zinc-400">Time saved:</div>
                        <div className="text-lg font-bold text-white font-mono mt-0.5">{hoursSavedPerMonth} hours</div>
                      </div>
                      <div className="widget-depth rounded-2xl p-3.5 border border-emerald-400/20 bg-black/40">
                        <div className="text-[10px] text-zinc-400">Saved leakages:</div>
                        <div className="text-lg font-bold text-emerald-400 font-mono mt-0.5">
                          {formatNaira(moneySavedFromLeakages)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setModalOpen(true)}
                    className="btn-modern-light w-full py-4 rounded-xl text-zinc-900 font-black text-xs uppercase tracking-wider mt-5"
                  >
                    Start Collecting Your Money Today →
                  </motion.button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HONEST PRICING (SKEUOMORPHIC TIERS) */}
      <section id="pricing" className="relative py-20 sm:py-28 border-b border-white/[0.06] overflow-hidden bg-black">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="floating-ui-badge px-3.5 py-1.5 rounded-full text-emerald-400 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              Honest, Fair Pricing
            </span>
            <h2 className="text-silver-matte text-3xl sm:text-5xl font-extrabold tracking-tight mt-4">
              Simple Plans for Every Stage
            </h2>
            <p className="mt-4 text-zinc-400 text-sm sm:text-base leading-relaxed">
              Start completely free. Pay easily in Naira via Bank Transfer, Debit Card, or USSD.
            </p>

            {/* Segmented Tactile Toggle */}
            <div className="mt-8 inline-flex items-center gap-2 p-1.5 rounded-2xl bg-zinc-900/90 border border-white/[0.08] shadow-xl backdrop-blur-xl">
              <button
                onClick={() => setBillingCycle('monthly')}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${billingCycle === 'monthly' ? 'btn-modern-light text-zinc-900 font-black' : 'text-zinc-400 hover:text-white'
                  }`}
              >
                Pay Monthly
              </button>
              <button
                onClick={() => setBillingCycle('annual')}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${billingCycle === 'annual' ? 'btn-modern-emerald text-black font-black' : 'text-zinc-400 hover:text-white'
                  }`}
              >
                <span>Pay Yearly</span>
                <span className="px-2 py-0.5 rounded-full bg-black/20 text-[9px] font-black uppercase tracking-wider">
                  Save 20%
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto items-stretch">
            {/* TIER 1: FREE */}
            <motion.div
              whileHover={{ y: -6 }}
              transition={{ duration: 0.25 }}
              className="premium-depth-card rounded-3xl p-8 flex flex-col justify-between relative overflow-hidden group"
            >
              <div className="card-sheen" />
              <div className="relative z-10">
                <div className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Starter Plan</div>
                <div className="text-3xl sm:text-4xl font-black text-white mt-3 font-mono">
                  ₦0
                  <span className="text-xs text-zinc-400 font-sans font-normal"> / forever</span>
                </div>
                <p className="text-xs text-zinc-400 mt-3 leading-relaxed font-light">
                  Best for side hustles and personal sellers starting their first business records.
                </p>

                <div className="mt-6 pt-6 border-t border-white/[0.08] space-y-3.5 text-xs text-zinc-300">
                  {[
                    'Up to 25 sales and expenses per month',
                    'Record by typing normal WhatsApp texts',
                    '1 Active customer debt reminder at a time',
                    'Access to your personal web dashboard',
                    'Download simple Excel records'
                  ].map((feat, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-400/30">
                        <Check className="w-2.5 h-2.5" />
                      </div>
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setModalOpen(true)}
                className="mt-8 w-full py-3.5 rounded-xl btn-modern-dark text-white font-bold text-xs"
              >
                Start Free Forever
              </motion.button>
            </motion.div>

            {/* TIER 2: STANDARD (FEATURED SKEUOMORPHIC EMERALD) */}
            <motion.div
              whileHover={{ y: -6 }}
              transition={{ duration: 0.25 }}
              className="premium-depth-card-emerald rounded-3xl p-8 relative flex flex-col justify-between scale-[1.03] z-10 shadow-[0_30px_90px_-15px_rgba(16,185,129,0.35)]"
            >
              <div className="card-sheen" />
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-emerald-400 text-black text-[10px] font-black uppercase tracking-widest shadow-lg">
                Most Popular For Shops
              </div>

              <div className="relative z-10">
                <div className="text-xs font-bold text-emerald-300 uppercase tracking-widest">Standard Shop Plan</div>
                <div className="text-3xl sm:text-4xl font-black text-white mt-3 font-mono">
                  {billingCycle === 'annual' ? '₦45,000' : '₦4,999'}
                  <span className="text-xs text-zinc-400 font-sans font-normal">
                    {billingCycle === 'annual' ? ' / year' : ' / month'}
                  </span>
                </div>
                <p className="text-xs text-zinc-300/80 mt-3 leading-relaxed font-light">
                  For growing shops, boutiques, and agencies that need to collect customer debts on time.
                </p>

                <div className="mt-6 pt-6 border-t border-emerald-400/20 space-y-3.5 text-xs text-zinc-200">
                  {[
                    'UNLIMITED sales, expenses, and voice notes',
                    'Take photos of receipts with your camera',
                    'Automatic customer debt reminders on WhatsApp',
                    '1-Tap buttons for customers to mark as paid',
                    'Official branded PDF financial statements',
                    'Direct customer support on WhatsApp'
                  ].map((feat, i) => (
                    <div key={i} className="flex items-center gap-3 font-medium">
                      <div className="w-4 h-4 rounded-full bg-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0 border border-emerald-400/50">
                        <Check className="w-2.5 h-2.5" />
                      </div>
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setModalOpen(true)}
                className="mt-8 w-full py-4 rounded-xl btn-modern-emerald text-black font-black text-xs uppercase tracking-wider shadow-lg"
              >
                Try Free for 14 Days →
              </motion.button>
            </motion.div>

            {/* TIER 3: TEAM / MULTI-STAFF */}
            <motion.div
              whileHover={{ y: -6 }}
              transition={{ duration: 0.25 }}
              className="premium-depth-card rounded-3xl p-8 flex flex-col justify-between relative overflow-hidden group"
            >
              <div className="card-sheen" />
              <div className="relative z-10">
                <div className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Shop &amp; Team Plan</div>
                <div className="text-3xl sm:text-4xl font-black text-white mt-3 font-mono">
                  {billingCycle === 'annual' ? '₦140,000' : '₦14,999'}
                  <span className="text-xs text-zinc-400 font-sans font-normal">
                    {billingCycle === 'annual' ? ' / year' : ' / month'}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-3 leading-relaxed font-light">
                  For supermarkets, pharmacies, and stores with cashiers and floor staff.
                </p>

                <div className="mt-6 pt-6 border-t border-white/[0.08] space-y-3.5 text-xs text-zinc-300">
                  {[
                    'Everything in the Standard Plan',
                    'Connect up to 5 Cashier / Staff phone numbers',
                    'Staff can record sales but cannot see your profit',
                    'Automatic 8:00 PM daily summary sent to your phone',
                    'Manage multiple store branches in one place',
                    'Dedicated 1-on-1 account assistant'
                  ].map((feat, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-400/30">
                        <Check className="w-2.5 h-2.5" />
                      </div>
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setModalOpen(true)}
                className="mt-8 w-full py-3.5 rounded-xl btn-modern-dark text-white font-bold text-xs"
              >
                Contact Our Team
              </motion.button>
            </motion.div>
          </div>
        </div>
      </section>

      {/* REAL MERCHANT STORIES (PHYSICAL SKEUOMORPHIC CARDS) */}
      <section className="relative py-20 sm:py-28 border-b border-white/[0.06] overflow-hidden bg-black">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] bg-emerald-500/5 blur-[160px] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="floating-ui-badge px-3.5 py-1.5 rounded-full text-emerald-400 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              Real People, Real Results
            </span>
            <h2 className="text-silver-matte text-3xl sm:text-5xl font-extrabold tracking-tight mt-4">
              Loved by Everyday Nigerian Business Owners
            </h2>
            <p className="mt-4 text-zinc-400 text-sm sm:text-base leading-relaxed">
              See how everyday merchants keep their money safe and their customers paying on time.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
            {[
              {
                icon: ShoppingBag,
                role: 'Fashion & Boutique',
                name: 'Chidinma O.',
                location: 'Lekki, Lagos',
                quote: 'I sell clothes on Instagram. Customers always said "I will transfer the balance tomorrow" and I used to forget. The WhatsApp reminder collected ₦850,000 for me in my first month.',
                highlight: '₦850k Collected'
              },
              {
                icon: Store,
                role: 'Supermarket Owner',
                name: 'Alhaji Sani M.',
                location: 'Wuse 2, Abuja',
                quote: 'My 3 store cashiers send in sales from their phones. At exactly 8:00 PM every night, LedgerBot sends me a complete breakdown of total sales and petty cash spent. Zero missing cash.',
                highlight: 'Zero Missing Cash'
              },
              {
                icon: Briefcase,
                role: 'Graphic & Media',
                name: 'Femi A.',
                location: 'Yaba, Lagos',
                quote: 'Chasing clients for design milestone payments used to give me headaches. LedgerBot handles the reminders politely, and the PDF statements look very professional.',
                highlight: '24 Hours Saved'
              },
              {
                icon: Truck,
                role: 'Logistics & Supply',
                name: 'Engr. Emeka U.',
                location: 'Port Harcourt',
                quote: 'Our drivers snap fuel and vehicle maintenance receipts with their camera on the road. The system records it immediately so paper receipts do not get lost or torn.',
                highlight: 'Receipts Never Lost'
              }
            ].map((story, i) => (
              <motion.div
                key={i}
                whileHover={{ y: -6 }}
                transition={{ duration: 0.25 }}
                className="premium-depth-card rounded-3xl p-7 flex flex-col justify-between relative overflow-hidden group"
              >
                <div className="card-sheen" />
                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-b from-emerald-500/20 to-emerald-950/30 border border-emerald-400/30 flex items-center justify-center shadow-inner">
                      <story.icon className="w-5 h-5 text-emerald-400" />
                    </div>
                    <span className="floating-ui-badge text-[10px] font-bold text-emerald-400 px-3 py-1 rounded-full uppercase tracking-wider">
                      {story.role}
                    </span>
                  </div>
                  <div className="text-base font-bold text-white mt-2">{story.name}</div>
                  <div className="text-[11px] text-zinc-400 mb-3">{story.location}</div>
                  <p className="text-xs text-zinc-300 italic leading-relaxed font-light">&ldquo;{story.quote}&rdquo;</p>
                </div>
                <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between text-[11px] font-bold text-emerald-400 relative z-10">
                  <span>{story.highlight}</span>
                  <div className="text-amber-400 drop-shadow-[0_2px_4px_rgba(245,158,11,0.4)]">★★★★★</div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* QUESTIONS & ANSWERS (ACCORDION) */}
      <section id="faq" className="relative py-20 sm:py-28 border-b border-white/[0.06] overflow-hidden bg-black">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center mb-16">
            <span className="floating-ui-badge px-3.5 py-1.5 rounded-full text-emerald-400 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              Got Questions?
            </span>
            <h2 className="text-silver-matte text-3xl sm:text-5xl font-extrabold tracking-tight mt-4">
              Frequently Asked Questions
            </h2>
            <p className="mt-3 text-zinc-400 text-sm leading-relaxed">Everything you need to know in plain English.</p>
          </div>

          <div className="space-y-4">
            {[
              {
                q: 'Do I or my staff need to download any new app on our phones?',
                a: 'No, none at all! That is the best part. Everything happens directly inside WhatsApp, which you and your staff already use every day. If you want to view graphs or print reports, you can open your private web dashboard anytime.'
              },
              {
                q: 'Can my sales cashiers see how much total money is in my business?',
                a: 'No. Cashiers only have permission to enter what came in over the counter or petty expenses they paid. They will never see your total account balance, your profit, or how much other branches made.'
              },
              {
                q: 'How does the customer debt reminder work?',
                a: 'Whenever someone owes you, you can set a reminder date. On that day, LedgerBot sends a polite, respectful WhatsApp message with options to mark as paid, snooze for 3 days, or call. It takes the awkwardness out of chasing money.'
              },
              {
                q: 'What happens if I lose my phone?',
                a: 'Your records are completely safe and backed up in the cloud. Just log in with your phone number on your new phone or computer, and everything will be right where you left it.'
              },
              {
                q: 'How do I pay for the subscription?',
                a: 'You can pay easily in Naira through Paystack using your normal bank debit card, direct bank transfer, or USSD code.'
              },
              {
                q: 'Can I print records for my tax person or bank loan application?',
                a: 'Yes! With a single click from your dashboard, you can download an official, beautifully arranged PDF financial statement that banks and tax officers accept.'
              }
            ].map((faq, i) => (
              <div
                key={i}
                className="premium-depth-card rounded-2xl overflow-hidden border border-white/[0.08]"
              >
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full p-5 text-left flex items-center justify-between text-sm sm:text-base font-bold text-white hover:text-emerald-400 transition-colors"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-zinc-400 transition-transform duration-200 shrink-0 ml-4 ${openFaq === i ? 'rotate-180 text-emerald-400' : ''
                      }`}
                  />
                </button>
                <AnimatePresence>
                  {openFaq === i && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="px-5 pb-5 text-xs sm:text-sm text-zinc-400 leading-relaxed border-t border-white/[0.06] pt-4 font-light"
                    >
                      {faq.a}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BOTTOM INVITATION (PREMIUM SKEUOMORPHIC CARD) */}
      <section className="relative py-20 sm:py-28 overflow-hidden bg-black">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="premium-depth-card rounded-[40px] p-10 sm:p-20 text-center relative overflow-hidden group shadow-2xl border border-white/[0.1]">
            <div className="card-sheen" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-emerald-500/10 blur-[130px] pointer-events-none" />
            <div className="relative z-10">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-black mx-auto mb-6 shadow-[0_8px_24px_rgba(16,185,129,0.4),inset_0_1px_1px_rgba(255,255,255,0.6)]">
                <MessageSquare className="w-8 h-8 fill-black" />
              </div>

              <h2 className="text-silver-matte text-3xl sm:text-5xl font-black tracking-tight max-w-3xl mx-auto">
                Ready to Take Control of Your Business Money?
              </h2>
              <p className="mt-4 text-base sm:text-lg text-zinc-300/80 max-w-2xl mx-auto leading-relaxed font-light">
                Join over 1,200 Nigerian shop owners who save hours every week and collect their money without fighting. Start free in under 60 seconds.
              </p>

              <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setModalOpen(true)}
                  className="w-full sm:w-auto btn-modern-emerald inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-xl text-sm font-black text-black shadow-xl"
                >
                  <MessageSquare className="w-4 h-4 fill-black" />
                  <span>Start Free on WhatsApp</span>
                  <ArrowRight className="w-4 h-4" />
                </motion.button>

                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                  <Link
                    href="/dashboard"
                    className="w-full sm:w-auto btn-modern-dark inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-sm font-bold text-white shadow-xl"
                  >
                    <BarChart3 className="w-4 h-4 text-emerald-400" />
                    <span>Open Live Dashboard</span>
                  </Link>
                </motion.div>
              </div>

              <div className="mt-8 flex items-center justify-center gap-6 text-xs text-zinc-400 font-light">
                <span>Free 14-day trial</span>
                <span>•</span>
                <span>Cancel anytime</span>
                <span>•</span>
                <span>No credit card needed</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="relative bg-[#050811] border-t border-white/[0.08] py-16 text-xs text-zinc-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-10 mb-14">
            <div className="col-span-2 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-black font-black text-sm shadow-inner">
                  O2
                </div>
                <span className="font-extrabold text-white text-lg tracking-tight">LedgerBot</span>
              </div>
              <p className="text-zinc-400 text-xs leading-relaxed max-w-sm font-light">
                The friendly WhatsApp bookkeeping and debt reminder assistant built with love for hardworking business owners in Lagos, Abuja, Port Harcourt, and across Africa.
              </p>
            </div>

            <div>
              <div className="font-bold text-white mb-4 text-xs uppercase tracking-wider">Explore</div>
              <ul className="space-y-2.5">
                <li><a href="#how-it-works" className="hover:text-emerald-400 transition-colors">How It Works</a></li>
                <li><a href="#demo-section" className="hover:text-emerald-400 transition-colors">Interactive Demo</a></li>
                <li><a href="#features" className="hover:text-emerald-400 transition-colors">Key Features</a></li>
                <li><a href="#calculator" className="hover:text-emerald-400 transition-colors">Savings Calculator</a></li>
                <li><Link href="/dashboard" className="text-emerald-400 hover:underline">Live Web Dashboard</Link></li>
              </ul>
            </div>

            <div>
              <div className="font-bold text-white mb-4 text-xs uppercase tracking-wider">Plans &amp; Pricing</div>
              <ul className="space-y-2.5">
                <li><a href="#pricing" className="hover:text-emerald-400 transition-colors">Starter Free (₦0)</a></li>
                <li><a href="#pricing" className="hover:text-emerald-400 transition-colors">Standard Shop (₦4,999)</a></li>
                <li><a href="#pricing" className="hover:text-emerald-400 transition-colors">Shop &amp; Team (₦14,999)</a></li>
              </ul>
            </div>

            <div>
              <div className="font-bold text-white mb-4 text-xs uppercase tracking-wider">Company</div>
              <ul className="space-y-2.5">
                <li><a href="/BUSINESS_MODEL.md" className="hover:text-emerald-400 transition-colors">Business Model</a></li>
                <li><a href="#" className="hover:text-emerald-400 transition-colors">Privacy &amp; Security</a></li>
                <li><a href="#" className="hover:text-emerald-400 transition-colors">Contact Support</a></li>
              </ul>
            </div>
          </div>

          <div className="pt-8 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4 text-zinc-500">
            <div>
              © {new Date().getFullYear()} O2 Innovation Lab. All rights reserved.
            </div>
            <div>
              Made for Nigerian &amp; African Business Owners
            </div>
          </div>
        </div>
      </footer>

      {/* SKEUOMORPHIC WHATSAPP MODAL */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="absolute inset-0 bg-black/85 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2 }}
              className="relative w-full max-w-md premium-depth-card rounded-3xl p-7 sm:p-9 text-center space-y-5 shadow-2xl border border-white/[0.12] overflow-hidden"
            >
              <div className="card-sheen" />
              <div className="relative z-10">
                <button
                  onClick={() => setModalOpen(false)}
                  className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-zinc-900 border border-white/10 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-black mx-auto mb-4 shadow-[0_6px_16px_rgba(16,185,129,0.4),inset_0_1px_1px_rgba(255,255,255,0.6)]">
                  <MessageSquare className="w-7 h-7 fill-black" />
                </div>

                <h3 className="text-xl font-bold text-white text-silver-matte">Start With LedgerBot on WhatsApp</h3>
                <p className="text-xs text-zinc-400 leading-relaxed font-light mt-2">
                  Click the button below to open a direct chat with your new assistant on WhatsApp. You can record your first sale in seconds.
                </p>

                <div className="pt-5 flex flex-col gap-3">
                  <motion.a
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    href="https://wa.me/?text=Hi%20LedgerBot,%20I%20want%20to%20track%20my%20business%20finances!"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-4 rounded-xl btn-modern-emerald text-black font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg"
                  >
                    <MessageSquare className="w-4 h-4 fill-black" />
                    <span>Open WhatsApp Direct Chat</span>
                  </motion.a>

                  <Link
                    href="/dashboard"
                    onClick={() => setModalOpen(false)}
                    className="w-full py-3.5 rounded-xl btn-modern-dark text-white font-bold text-xs"
                  >
                    Open Web Admin Dashboard Instead
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
