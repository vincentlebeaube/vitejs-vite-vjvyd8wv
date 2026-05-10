import React, { useState, useMemo, useEffect } from 'react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend 
} from 'recharts';
import { 
  PlusCircle, 
  TrendingUp, 
  TrendingDown, 
  Wallet, 
  Calendar, 
  PieChart as PieIcon, 
  Settings,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Target,
  Sparkles,
  BrainCircuit,
  Loader2,
  AlertCircle,
  RefreshCw
} from 'lucide-react';

const CATEGORIES = {
  REVENU: [
    { id: 'salaire', label: 'Salaire', color: '#10b981' },
    { id: 'investissement', label: 'Investissements', color: '#059669' },
    { id: 'aides', label: 'Aides & Allocations', color: '#34d399' },
    { id: 'freelance', label: 'Freelance', color: '#6ee7b7' },
    { id: 'autre_revenu', label: 'Autre Revenu', color: '#a7f3d0' },
  ],
  DEPENSE: [
    { id: 'logement', label: 'Logement (Loyer/Prêt)', color: '#3b82f6' }, // Bleu
    { id: 'alimentation', label: 'Alimentation', color: '#f59e0b' }, // Orange/Ambre
    { id: 'transport', label: 'Transport', color: '#8b5cf6' }, // Violet
    { id: 'assurances', label: 'Assurances', color: '#14b8a6' }, // Vert d'eau (Teal)
    { id: 'maison', label: 'Maison & Entretien', color: '#f97316' }, // Orange vif
    { id: 'loisirs', label: 'Loisirs & Sorties', color: '#ec4899' }, // Rose
    { id: 'vacances', label: 'Vacances & Voyages', color: '#0ea5e9' }, // Bleu ciel
    { id: 'sante', label: 'Santé', color: '#ef4444' }, // Rouge
    { id: 'investissements_depense', label: 'Épargne & Invest.', color: '#10b981' }, // Vert Émeraude
    { id: 'jardin', label: 'Jardin & Extérieur', color: '#84cc16' }, // Vert Lime
    { id: 'abonnement', label: 'Abonnements', color: '#6366f1' }, // Indigo
    { id: 'divers', label: 'Divers', color: '#64748b' }, // Gris ardoise
  ]
};

const MONTHS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
];

const App = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [budgetView, setBudgetView] = useState('month');
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState({
    logement: 1000,
    alimentation: 400,
    transport: 150,
    assurances: 100,
    maison: 150,
    loisirs: 200,
    vacances: 150,
    sante: 50,
    investissements_depense: 300,
    jardin: 50,
    abonnement: 50,
    divers: 100
  });

  // State pour l'IA Gemini
  const [aiAdvice, setAiAdvice] = useState(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState(null);

  // Transaction Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    type: 'DEPENSE',
    category: 'alimentation',
    amount: '',
    label: '',
    date: new Date().toISOString().split('T')[0],
    recurrence: 'NONE'
  });

  // --- Gemini API Logic ---
  const apiKey = ""; // La clé est injectée au runtime

  const callGemini = async (prompt, retryCount = 0) => {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          systemInstruction: { 
            parts: [{ text: "Tu es un expert en finances personnelles français. Analyse les données budgétaires fournies et donne des conseils courts, actionnables et motivants. Utilise des emojis." }] 
          }
        })
      });

      if (!response.ok) {
        if (response.status === 429 && retryCount < 5) {
          const delay = Math.pow(2, retryCount) * 1000;
          await new Promise(resolve => setTimeout(resolve, delay));
          return callGemini(prompt, retryCount + 1);
        }
        throw new Error('Erreur API Gemini');
      }

      const result = await response.json();
      return result.candidates?.[0]?.content?.parts?.[0]?.text;
    } catch (err) {
      throw err;
    }
  };

  const analyzeBudgetWithAI = async () => {
    setIsAiLoading(true);
    setAiError(null);
    
    const summary = filteredTransactions.map(t => `${t.label}: ${t.amount}€ (${t.category})`).join(', ');
    const prompt = `Analyse mon budget de ${MONTHS[selectedMonth]} ${selectedYear}. 
    Report d'épargne précédent: ${previousCarryover}€.
    Revenus du mois: ${stats.income}€. 
    Dépenses du mois: ${stats.expenses}€. 
    Nouveau solde cumulé global: ${cumulativeBalance}€. 
    Détails des transactions: ${summary || 'Aucune transaction ce mois-ci'}.
    Compare avec mes objectifs: ${JSON.stringify(budgets)}.
    Donne-moi 3 conseils spécifiques pour améliorer ma situation financière.`;

    try {
      const advice = await callGemini(prompt);
      setAiAdvice(advice);
    } catch (err) {
      setAiError("Désolé, je n'ai pas pu générer d'analyse pour le moment. Veuillez réessayer plus tard.");
    } finally {
      setIsAiLoading(false);
    }
  };

  // --- Données calculées ---
  const getTransactionsForMonthYear = (month, year, allTransactions) => {
    return allTransactions.filter(t => {
      const d = new Date(t.date);
      const txMonth = d.getMonth();
      const txYear = d.getFullYear();
      
      const viewingDate = new Date(year, month, 1);
      const startDate = new Date(txYear, txMonth, 1);

      if (viewingDate < startDate) return false;

      if (t.recurrence === 'MONTHLY') {
        return true; 
      } else if (t.recurrence === 'YEARLY') {
        return txMonth === month;
      } else {
        return txMonth === month && txYear === year;
      }
    });
  };

  // Calcule le report cumulé de tous les mois précédant la date cible
  const calculateCarryover = (targetMonth, targetYear, allTransactions) => {
    if (!allTransactions || allTransactions.length === 0) return 0;
    
    // Trouver la date de la toute première transaction
    const earliestDate = allTransactions.reduce((min, t) => {
      const d = new Date(t.date);
      return d < min ? d : min;
    }, new Date(allTransactions[0].date));
    
    let m = earliestDate.getMonth();
    let y = earliestDate.getFullYear();
    let carryover = 0;
    
    // Boucler mois par mois jusqu'au mois ciblé
    while (y < targetYear || (y === targetYear && m < targetMonth)) {
      const monthTxs = getTransactionsForMonthYear(m, y, allTransactions);
      const income = monthTxs.filter(t => t.type === 'REVENU').reduce((s, t) => s + t.amount, 0);
      const expense = monthTxs.filter(t => t.type === 'DEPENSE').reduce((s, t) => s + t.amount, 0);
      
      carryover += (income - expense);
      
      m++;
      if (m > 11) { m = 0; y++; }
    }
    return carryover;
  };

  const filteredTransactions = useMemo(() => {
    return getTransactionsForMonthYear(selectedMonth, selectedYear, transactions);
  }, [transactions, selectedMonth, selectedYear]);

  const stats = useMemo(() => {
    const income = filteredTransactions
      .filter(t => t.type === 'REVENU')
      .reduce((acc, t) => acc + t.amount, 0);
    
    const expenses = filteredTransactions
      .filter(t => t.type === 'DEPENSE')
      .reduce((acc, t) => acc + t.amount, 0);

    return { income, expenses, balance: income - expenses };
  }, [filteredTransactions]);

  const previousCarryover = useMemo(() => {
    return calculateCarryover(selectedMonth, selectedYear, transactions);
  }, [selectedMonth, selectedYear, transactions]);

  const cumulativeBalance = previousCarryover + stats.balance;

  const categoryData = useMemo(() => {
    const data = CATEGORIES.DEPENSE.map(cat => {
      const amount = filteredTransactions
        .filter(t => t.category === cat.id)
        .reduce((acc, t) => acc + t.amount, 0);
      return { name: cat.label, value: amount, color: cat.color, budget: budgets[cat.id] || 0 };
    }).filter(d => d.value > 0 || d.budget > 0);
    return data;
  }, [filteredTransactions, budgets]);

  const yearlyCategoryData = useMemo(() => {
    const data = CATEGORIES.DEPENSE.map(cat => {
      let totalValue = 0;
      // On boucle sur les 12 mois de l'année pour cumuler correctement les transactions récurrentes et ponctuelles
      for (let m = 0; m < 12; m++) {
        const monthTxs = getTransactionsForMonthYear(m, selectedYear, transactions);
        totalValue += monthTxs
          .filter(t => t.category === cat.id)
          .reduce((acc, t) => acc + t.amount, 0);
      }
      const yearlyBudget = (budgets[cat.id] || 0) * 12;
      return { name: cat.label, value: totalValue, color: cat.color, budget: yearlyBudget };
    }).filter(d => d.value > 0 || d.budget > 0);
    return data;
  }, [transactions, selectedYear, budgets]);

  const yearlyHistory = useMemo(() => {
    // Report initial au 1er janvier de l'année sélectionnée
    let runningCumul = calculateCarryover(0, selectedYear, transactions);

    return MONTHS.map((name, index) => {
      const monthTransactions = getTransactionsForMonthYear(index, selectedYear, transactions);
      
      const income = monthTransactions
        .filter(t => t.type === 'REVENU')
        .reduce((acc, t) => acc + t.amount, 0);
      
      const expenses = monthTransactions
        .filter(t => t.type === 'DEPENSE')
        .reduce((acc, t) => acc + t.amount, 0);

      const monthBalance = income - expenses;
      runningCumul += monthBalance;

      return { 
        name: name.substring(0, 3), 
        revenu: income, 
        depense: expenses, 
        solde: monthBalance,
        soldeCumule: runningCumul 
      };
    });
  }, [transactions, selectedYear]);

  const handleAddTransaction = (e) => {
    e.preventDefault();
    if (!formData.amount || !formData.label) return;

    const newTransaction = {
      id: Date.now(),
      ...formData,
      amount: parseFloat(formData.amount)
    };

    setTransactions([...transactions, newTransaction]);
    setShowAddForm(false);
    setFormData({ ...formData, amount: '', label: '', recurrence: 'NONE' });
  };

  const deleteTransaction = (id) => {
    setTransactions(transactions.filter(t => t.id !== id));
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-12">
      {/* Navigation */}
      <nav className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-2 rounded-lg shadow-indigo-200 shadow-lg">
              <Wallet className="text-white w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">EcoBudget</h1>
          </div>
          
          <div className="flex bg-slate-100 p-1 rounded-xl">
            {['dashboard', 'transactions', 'settings'].map(tab => (
              <button 
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === tab ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* Header with Month/Year Switcher */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <Calendar className="w-6 h-6 text-indigo-500" />
              {MONTHS[selectedMonth]} {selectedYear}
            </h2>
            <p className="text-slate-500">Analyse de vos finances personnelles.</p>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-3 bg-white p-2 rounded-2xl shadow-sm border">
              <button onClick={() => setSelectedMonth(p => p === 0 ? 11 : p - 1)} className="p-2 hover:bg-slate-100 rounded-lg"><ChevronLeft className="w-5 h-5" /></button>
              <span className="font-semibold min-w-[120px] text-center">{MONTHS[selectedMonth]} {selectedYear}</span>
              <button onClick={() => setSelectedMonth(p => p === 11 ? 0 : p + 1)} className="p-2 hover:bg-slate-100 rounded-lg"><ChevronRight className="w-5 h-5" /></button>
            </div>
            
            <button 
              onClick={() => setShowAddForm(true)}
              className="bg-indigo-600 text-white px-4 py-2 rounded-2xl flex items-center gap-2 hover:bg-indigo-700 transition-all font-semibold shadow-md active:scale-95"
            >
              <PlusCircle className="w-5 h-5" />
              <span className="hidden sm:inline">Nouveau</span>
            </button>

            <button 
              onClick={analyzeBudgetWithAI}
              disabled={isAiLoading}
              className="bg-indigo-50 border border-indigo-200 text-indigo-600 px-4 py-2 rounded-2xl flex items-center gap-2 hover:bg-indigo-100 transition-all font-semibold shadow-sm disabled:opacity-50"
            >
              {isAiLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
              <span>Conseiller IA ✨</span>
            </button>
          </div>
        </div>

        {/* AI Insight Card */}
        { (aiAdvice || isAiLoading || aiError) && (
          <div className="mb-8 bg-gradient-to-br from-indigo-600 to-violet-700 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <BrainCircuit className="w-32 h-32" />
            </div>
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-6 h-6 text-yellow-300" />
                <h3 className="text-lg font-bold">Analyse de votre Conseiller IA</h3>
              </div>
              
              {isAiLoading ? (
                <div className="flex items-center gap-3 animate-pulse">
                  <div className="h-4 bg-white/20 rounded w-full"></div>
                </div>
              ) : aiError ? (
                <div className="flex items-center gap-2 text-rose-200">
                  <AlertCircle className="w-5 h-5" />
                  <p>{aiError}</p>
                </div>
              ) : (
                <div className="prose prose-invert max-w-none">
                  <p className="whitespace-pre-line leading-relaxed text-indigo-50">
                    {aiAdvice}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Content Tabs */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className={`bg-white p-6 rounded-2xl shadow-sm border-l-4 border-emerald-500 transition-all hover:translate-y-[-2px]`}>
                <div className="flex justify-between items-start mb-2">
                  <span className="text-slate-500 text-sm font-medium uppercase tracking-wider">Revenus (Ce mois)</span>
                  <TrendingUp className={`text-emerald-500 w-5 h-5`} />
                </div>
                <div className={`text-3xl font-bold`}>
                  {stats.income.toLocaleString()} €
                </div>
              </div>

              <div className={`bg-white p-6 rounded-2xl shadow-sm border-l-4 border-rose-500 transition-all hover:translate-y-[-2px]`}>
                <div className="flex justify-between items-start mb-2">
                  <span className="text-slate-500 text-sm font-medium uppercase tracking-wider">Dépenses (Ce mois)</span>
                  <TrendingDown className={`text-rose-500 w-5 h-5`} />
                </div>
                <div className={`text-3xl font-bold`}>
                  {stats.expenses.toLocaleString()} €
                </div>
              </div>

              {/* Total Balance Card (Specialized) */}
              <div className="bg-gradient-to-br from-indigo-500 to-violet-600 p-6 rounded-2xl shadow-sm text-white transition-all hover:translate-y-[-2px]">
                <div className="flex justify-between items-start mb-4">
                  <span className="text-indigo-100 text-sm font-medium uppercase tracking-wider">Solde Total Cumulé</span>
                  <Wallet className="text-white w-5 h-5" />
                </div>
                <div className="text-3xl font-bold mb-4">
                  {cumulativeBalance.toLocaleString()} €
                </div>
                <div className="space-y-2 text-sm text-indigo-100 border-t border-indigo-400/30 pt-3">
                  <div className="flex justify-between">
                    <span>Report précédent :</span>
                    <span className="font-semibold">{previousCarryover.toLocaleString()} €</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Variation ce mois :</span>
                    <span className="font-semibold">{stats.balance > 0 ? '+' : ''}{stats.balance.toLocaleString()} €</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Graphique d'évolution annuelle (Revenus vs Dépenses) */}
              <div className="bg-white p-6 rounded-2xl shadow-sm border">
                <h3 className="text-lg font-semibold mb-6 flex items-center gap-2"><TrendingUp className="w-5 h-5 text-indigo-500" /> Flux de Trésorerie</h3>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={yearlyHistory}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} />
                      <YAxis axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                      <Legend verticalAlign="top" height={36}/>
                      <Line type="monotone" dataKey="revenu" stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} name="Revenus" />
                      <Line type="monotone" dataKey="depense" stroke="#ef4444" strokeWidth={3} dot={{ r: 4 }} name="Dépenses" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm border">
                <h3 className="text-lg font-semibold mb-6 flex items-center gap-2"><PieIcon className="w-5 h-5 text-indigo-500" /> Répartition (Ce mois)</h3>
                <div className="h-72 w-full flex flex-col items-center justify-center">
                  {categoryData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={categoryData} innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                          {categoryData.map((entry, index) => <Cell key={index} fill={entry.color} />)}
                        </Pie>
                        <Tooltip />
                        <Legend verticalAlign="bottom" />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : <div className="text-slate-400 italic">Aucune donnée</div>}
                </div>
              </div>
            </div>

            {/* Nouveau Graphique : Solde Cumulé */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border">
              <h3 className="text-lg font-semibold mb-6 flex items-center gap-2"><Wallet className="w-5 h-5 text-violet-500" /> Évolution du Solde Cumulé (au 1er du mois suivant)</h3>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={yearlyHistory}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} />
                    <YAxis axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                    <Legend verticalAlign="top" height={36}/>
                    <Line type="monotone" dataKey="soldeCumule" stroke="#8b5cf6" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} name="Solde Cumulé" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
                <h3 className="text-lg font-semibold flex items-center gap-2"><Target className="w-5 h-5 text-indigo-500" /> Budget vs Réel</h3>
                <div className="flex bg-slate-100 p-1 rounded-lg w-max">
                  <button 
                    onClick={() => setBudgetView('month')} 
                    className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${budgetView === 'month' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Ce mois
                  </button>
                  <button 
                    onClick={() => setBudgetView('year')} 
                    className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${budgetView === 'year' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Cette année
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-6">
                {(budgetView === 'month' ? categoryData : yearlyCategoryData).map(cat => {
                  const percent = cat.budget > 0 ? (cat.value / cat.budget) * 100 : 0;
                  return (
                    <div key={cat.name} className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium">{cat.name}</span>
                        <span className={percent > 100 ? 'text-rose-600 font-bold' : 'text-slate-500'}>{cat.value.toLocaleString()} € / {cat.budget.toLocaleString()} €</span>
                      </div>
                      <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className={`h-full transition-all duration-700 ${percent > 100 ? 'bg-rose-500' : percent > 85 ? 'bg-amber-500' : 'bg-indigo-500'}`}
                          style={{ width: `${Math.min(percent, 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'transactions' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold">Historique complet du mois</h3>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b">
                    <tr>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Date</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Libellé</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Catégorie</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Montant</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTransactions.length > 0 ? (
                      filteredTransactions.map(t => (
                        <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4 text-sm text-slate-600">{new Date(t.date).toLocaleDateString('fr-FR')}</td>
                          <td className="px-6 py-4 text-sm font-medium">{t.label}</td>
                          <td className="px-6 py-4 text-sm">
                            <span className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-tight bg-slate-100 text-slate-600 flex items-center gap-1 w-max`}>
                              {t.type === 'REVENU' 
                                ? CATEGORIES.REVENU.find(c => c.id === t.category)?.label 
                                : CATEGORIES.DEPENSE.find(c => c.id === t.category)?.label}
                              {t.recurrence !== 'NONE' && <RefreshCw className="w-3 h-3 text-indigo-500" title="Récurrent" />}
                            </span>
                          </td>
                          <td className={`px-6 py-4 text-sm font-bold ${t.type === 'REVENU' ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {t.type === 'REVENU' ? '+' : '-'} {t.amount.toLocaleString()} €
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button onClick={() => deleteTransaction(t.id)} className="p-2 text-slate-300 hover:text-rose-600 transition-colors">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : <tr><td colSpan="5" className="px-6 py-16 text-center text-slate-400 italic">Aucune donnée trouvée.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-2xl mx-auto bg-white p-8 rounded-3xl shadow-sm border">
            <h3 className="text-xl font-bold mb-6 flex items-center gap-2"><Settings className="w-6 h-6 text-indigo-500" /> Paramétrage des Limites</h3>
            <div className="space-y-6">
              {CATEGORIES.DEPENSE.map(cat => (
                <div key={cat.id} className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold shadow-sm" style={{ backgroundColor: cat.color }}>{cat.label[0]}</div>
                  <div className="flex-1 font-semibold">{cat.label}</div>
                  <div className="flex items-center gap-2">
                    <input 
                      type="number" value={budgets[cat.id]}
                      onChange={(e) => setBudgets({...budgets, [cat.id]: parseFloat(e.target.value) || 0})}
                      className="w-24 px-3 py-2 border rounded-lg text-right font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                    <span className="text-slate-400 font-medium">€</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Modal Transaction */}
      {showAddForm && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="bg-indigo-600 px-6 py-5 text-white flex justify-between items-center">
              <h3 className="font-bold text-lg">Nouvelle entrée ✨</h3>
              <button onClick={() => setShowAddForm(false)} className="hover:bg-white/20 p-1 rounded-full"><PlusCircle className="w-7 h-7 rotate-45" /></button>
            </div>
            <form onSubmit={handleAddTransaction} className="p-6 space-y-5">
              <div className="flex bg-slate-100 p-1.5 rounded-2xl">
                {['DEPENSE', 'REVENU'].map(t => (
                  <button 
                    key={t} type="button" onClick={() => setFormData({...formData, type: t, category: t === 'REVENU' ? 'salaire' : 'alimentation'})}
                    className={`flex-1 py-2 text-sm font-bold rounded-xl transition-all ${formData.type === t ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500'}`}
                  >
                    {t === 'DEPENSE' ? 'Dépense' : 'Revenu'}
                  </button>
                ))}
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Quoi ?</label>
                  <input type="text" required placeholder="ex: Courses de la semaine" className="w-full px-4 py-3 border-2 border-slate-100 rounded-xl focus:border-indigo-500 outline-none transition-colors" value={formData.label} onChange={(e) => setFormData({...formData, label: e.target.value})} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Combien (€)</label>
                    <input type="number" required step="0.01" className="w-full px-4 py-3 border-2 border-slate-100 rounded-xl focus:border-indigo-500 outline-none font-bold" value={formData.amount} onChange={(e) => setFormData({...formData, amount: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Quand</label>
                    <input type="date" required className="w-full px-4 py-3 border-2 border-slate-100 rounded-xl focus:border-indigo-500 outline-none" value={formData.date} onChange={(e) => setFormData({...formData, date: e.target.value})} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Où classer cela ?</label>
                    <select className="w-full px-4 py-3 border-2 border-slate-100 rounded-xl focus:border-indigo-500 outline-none appearance-none bg-slate-50" value={formData.category} onChange={(e) => setFormData({...formData, category: e.target.value})}>
                      {(formData.type === 'REVENU' ? CATEGORIES.REVENU : CATEGORIES.DEPENSE).map(cat => <option key={cat.id} value={cat.id}>{cat.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Récurrence</label>
                    <select className="w-full px-4 py-3 border-2 border-slate-100 rounded-xl focus:border-indigo-500 outline-none appearance-none bg-slate-50" value={formData.recurrence} onChange={(e) => setFormData({...formData, recurrence: e.target.value})}>
                      <option value="NONE">Une seule fois</option>
                      <option value="MONTHLY">Tous les mois</option>
                      <option value="YEARLY">Tous les ans</option>
                    </select>
                  </div>
                </div>
              </div>
              <button type="submit" className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-bold mt-4 hover:bg-indigo-700 transition-all shadow-lg hover:shadow-indigo-200 active:scale-[0.98]">
                Enregistrer la transaction
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;