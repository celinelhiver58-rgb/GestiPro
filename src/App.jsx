import { useEffect, useState } from 'react';
import {
  LayoutDashboard, ShoppingCart, Package, Users, Wallet, FileText,
  Plus, Bell, Search, LogOut, Store, Eye, EyeOff, ArrowRight,
  ShieldCheck, Mail, Phone, LockKeyhole, UserRound, LoaderCircle,
} from 'lucide-react';
import { supabase, supabaseConfigured } from './lib/supabase';
import StoreSetup from './components/StoreSetup';
import Products from './components/Products';
import Clients from './components/Clients';
import Expenses from './components/Expenses';
import Invoices from './components/Invoices';
import './store-setup.css';

const fmt = (n) => new Intl.NumberFormat('fr-FR').format(n) + ' FCFA';
const menu = [
  ['Vue d’ensemble', LayoutDashboard], ['Ma boutique', Store],
  ['Ventes', ShoppingCart], ['Produits & stock', Package],
  ['Clients', Users], ['Dépenses', Wallet], ['Factures', FileText],
];

function Brand({ compact = false }) {
  return <div className={`brand ${compact ? 'brand-compact' : ''}`}><b>G</b><span>Gesti<strong>Pro</strong></span></div>;
}

function AuthScreen() {
  const [mode, setMode] = useState('signup');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+225 ');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const changeMode = (next) => {
    setMode(next); setNotice(null); setPassword(''); setConfirm('');
  };

  async function submit(e) {
    e.preventDefault(); setNotice(null);
    if (!supabaseConfigured) {
      setNotice({ type: 'error', text: 'La connexion à Supabase n’est pas configurée. Suivez le guide README_START_HERE.txt pour ajouter les clés du projet.' });
      return;
    }
    if (mode === 'signup' && password !== confirm) {
      setNotice({ type: 'error', text: 'Les deux mots de passe ne correspondent pas.' }); return;
    }
    if (password.length < 8) {
      setNotice({ type: 'error', text: 'Le mot de passe doit contenir au moins 8 caractères.' }); return;
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: fullName.trim(), phone: phone.trim() },
          },
        });
        if (error) throw error;
        if (data.session) {
          setNotice({ type: 'success', text: 'Compte créé ! Vous êtes connecté.' });
        } else {
          setNotice({ type: 'success', text: 'Compte créé. Consultez votre e-mail pour confirmer votre adresse, puis revenez vous connecter.' });
          setMode('login');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(), password,
        });
        if (error) throw error;
      }
    } catch (err) {
      const messages = {
        'Invalid login credentials': 'E-mail ou mot de passe incorrect.',
        'Email not confirmed': 'Confirmez votre adresse e-mail avant de vous connecter.',
        'User already registered': 'Cette adresse e-mail possède déjà un compte. Connectez-vous.',
      };
      setNotice({ type: 'error', text: messages[err.message] || err.message || 'Une erreur est survenue. Réessayez.' });
    } finally { setBusy(false); }
  }

  return <div className="auth-page">
    <div className="auth-left">
      <Brand />
      <div className="auth-pitch">
        <span className="eyebrow">VOTRE COMMERCE, EN MIEUX</span>
        <h1>Votre boutique mérite<br/><em>de grandir.</em></h1>
        <p>Gérez votre activité et préparez votre boutique en ligne, simplement depuis votre téléphone.</p>
        <div className="pitch-points"><span><ShieldCheck size={18}/> Un espace sécurisé</span><span><Store size={18}/> Votre boutique à vous</span></div>
      </div>
      <div className="auth-bottom">© GestiPro · Simplement gérer. Mieux développer.</div>
    </div>
    <div className="auth-right">
      <div className="auth-card">
        <div className="mobile-brand"><Brand/></div>
        <div className="auth-tabs"><button className={mode === 'signup' ? 'selected' : ''} onClick={() => changeMode('signup')}>Créer un compte</button><button className={mode === 'login' ? 'selected' : ''} onClick={() => changeMode('login')}>Connexion</button></div>
        <h2>{mode === 'signup' ? 'Bienvenue chez GestiPro' : 'Heureux de vous revoir'}</h2>
        <p className="auth-subtitle">{mode === 'signup' ? 'Créez votre compte marchand en quelques instants.' : 'Connectez-vous à votre espace marchand.'}</p>
        {!supabaseConfigured && <div className="notice error"><strong>Configuration nécessaire</strong><br/>Le formulaire sera activé après la connexion à votre projet Supabase et l’ajout des variables d’environnement.</div>}
        <form onSubmit={submit} className="auth-form">
          {mode === 'signup' && <>
            <label>Nom complet<div className="input-wrap"><UserRound size={17}/><input autoComplete="name" required value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Ex. : Aminata Koné"/></div></label>
            <label>Téléphone<div className="input-wrap"><Phone size={17}/><input autoComplete="tel" type="tel" required value={phone} onChange={e => setPhone(e.target.value)} placeholder="+225 07 00 00 00 00"/></div><small>Indicatif Côte d’Ivoire : +225</small></label>
          </>}
          <label>Adresse e-mail<div className="input-wrap"><Mail size={17}/><input autoComplete="email" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.com"/></div></label>
          <label>Mot de passe<div className="input-wrap"><LockKeyhole size={17}/><input autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} type={showPassword ? 'text' : 'password'} required minLength={8} value={password} onChange={e => setPassword(e.target.value)} placeholder="8 caractères minimum"/><button type="button" className="show-password" onClick={() => setShowPassword(!showPassword)} aria-label="Afficher ou masquer le mot de passe">{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>
          {mode === 'signup' && <label>Confirmer le mot de passe<div className="input-wrap"><LockKeyhole size={17}/><input autoComplete="new-password" type={showPassword ? 'text' : 'password'} required minLength={8} value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Retapez le mot de passe"/></div></label>}
          {notice && <div className={`notice ${notice.type}`}>{notice.text}</div>}
          <button className="auth-submit" disabled={busy || !supabaseConfigured}>{busy ? <><LoaderCircle className="spin" size={18}/> Traitement…</> : <>{mode === 'signup' ? 'Créer mon compte' : 'Me connecter'} <ArrowRight size={18}/></>}</button>
        </form>
        <p className="auth-switch">{mode === 'signup' ? 'Vous avez déjà un compte ?' : 'Vous n’avez pas encore de compte ?'} <button onClick={() => changeMode(mode === 'signup' ? 'login' : 'signup')}>{mode === 'signup' ? 'Se connecter' : 'Créer un compte'}</button></p>
        <div className="auth-legal">En continuant, vous acceptez les conditions d’utilisation de GestiPro.</div>
      </div>
    </div>
  </div>;
}

function Dashboard({ user, onLogout }) {
  const [tab, setTab] = useState('Vue d’ensemble');
  const [storeInfo, setStoreInfo] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadStore() {
      if (!supabase || !user?.id) return;

      const { data, error } = await supabase
        .from('stores')
        .select('*')
        .eq('owner_id', user.id)
        .maybeSingle();

      if (error) {
        console.error('Erreur chargement boutique :', error);
        return;
      }

      if (active) setStoreInfo(data);
    }

    loadStore();

    return () => {
      active = false;
    };
  }, [user?.id]);
  const [sales, setSales] = useState([]);
  const [totalCostOfGoodsSold, setTotalCostOfGoodsSold] = useState(0);
  const [salesError, setSalesError] = useState('');
  const [salesLoading, setSalesLoading] = useState(true);
  const [dashboardExpenses, setDashboardExpenses] = useState([]);
  const [dashboardExpensesError, setDashboardExpensesError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadDashboardExpenses() {
      if (!supabase || !user?.id) return;

      const { data, error } = await supabase
        .from('expenses')
        .select('amount')
        .eq('owner_id', user.id);

      if (!active) return;

      if (error) {
        console.error('Erreur chargement dépenses du tableau de bord :', error);
        setDashboardExpensesError(error.message || 'Impossible de charger les dépenses.');
        return;
      }

      setDashboardExpenses(data || []);
      setDashboardExpensesError('');
    }

    loadDashboardExpenses();

    return () => {
      active = false;
    };
  }, [user?.id, tab]);

  const totalSales = sales.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const totalDashboardExpenses = dashboardExpenses.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );
  const estimatedProfit = totalSales - totalCostOfGoodsSold - totalDashboardExpenses;

  useEffect(() => {
    let active = true;
    async function loadSales() {
      if (!supabase || !user?.id) {
        if (active) setSalesLoading(false);
        return;
      }
      const { data, error } = await supabase.from('sales')
        .select('*').eq('owner_id', user.id)
        .order('created_at', { ascending: false });

        const { data: items, error: itemsError } = await supabase.from("sale_items").select("quantity, unit_cost").eq("owner_id", user.id);
        if (itemsError) {
          console.error("Erreur chargement coût des ventes :", itemsError);
          if (active) setSalesError(itemsError.message || "Impossible de charger le coût des ventes.");
        } else if (active) {
          const totalCost = (items || []).reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_cost || 0), 0);
          setTotalCostOfGoodsSold(totalCost);
        }
      if (error) {
        console.error(error);
        if (active) setSalesError(error.message || 'Impossible de charger les ventes.');
      } else if (active) {
        setSales(data.map(row => ({
          id: row.sale_number,
          client: row.client_name,
          amount: Number(row.amount),
          date: new Date(row.created_at).toLocaleString('fr-FR'),
          status: row.status,
        })));
      }
      if (active) setSalesLoading(false);
    }
    loadSales();
    return () => { active = false; };
  }, [user?.id]);
  const [modal, setModal] = useState(false);
  const [client, setClient] = useState('');
  const [products, setProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [productsLoading, setProductsLoading] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadSaleProducts() {
      if (!modal || !supabase || !user?.id) return;

      setProductsLoading(true);
      const { data, error } = await supabase
        .from('products')
        .select('id, name, quantity, selling_price')
        .eq('owner_id', user.id)
        .order('name');

      if (!active) return;

      if (error) {
        setSalesError(error.message || 'Impossible de charger les produits.');
      } else {
        const available = (data || []).filter(p => Number(p.quantity) > 0);
        setProducts(available);
        setSelectedProductId(current =>
          available.some(p => p.id === current) ? current : (available[0]?.id || '')
        );
      }

      setProductsLoading(false);
    }

    loadSaleProducts();
    return () => { active = false; };
  }, [modal, user?.id]);

  const selectedProduct = products.find(p => p.id === selectedProductId);
  const numericQuantity = Number(quantity);
  const calculatedAmount = selectedProduct
    ? Number(selectedProduct.selling_price) * numericQuantity
    : 0;
  const name = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Marchand';
  async function save(e) {
    e.preventDefault();
    setSalesError('');

    if (!client.trim() || !selectedProductId ||
        !Number.isInteger(numericQuantity) || numericQuantity <= 0) {
      setSalesError('Vérifiez le client, le produit et la quantité.');
      return;
    }

    if (!selectedProduct || Number(selectedProduct.quantity) < numericQuantity) {
      setSalesError('Stock insuffisant pour cette quantité.');
      return;
    }

    try {
      const { data, error } = await supabase.rpc('create_sale_with_stock', {
        p_client_name: client.trim(),
        p_product_id: selectedProductId,
        p_quantity: numericQuantity,
      });

      if (error) throw error;
      if (!data?.success) {
        throw new Error(data?.message || 'La vente n’a pas pu être enregistrée.');
      }

      const { data: salesData, error: salesErrorResult } = await supabase
        .from('sales')
        .select('*')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false });

      if (salesErrorResult) throw salesErrorResult;

      setSales((salesData || []).map(row => ({
        id: row.sale_number,
        client: row.client_name,
        amount: Number(row.amount),
        date: new Date(row.created_at).toLocaleString('fr-FR'),
        status: row.status,
      })));

      const { data: costItems, error: costItemsError } = await supabase
        .from('sale_items')
        .select('quantity, unit_cost')
        .eq('owner_id', user.id);

      if (costItemsError) throw costItemsError;

      const refreshedTotalCost = (costItems || []).reduce(
        (sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_cost || 0),
        0
      );
      setTotalCostOfGoodsSold(refreshedTotalCost);

      const { data: refreshedProducts, error: productsError } = await supabase
        .from('products')
        .select('id, name, quantity, selling_price')
        .eq('owner_id', user.id)
        .order('name');

      if (productsError) throw productsError;

      setProducts((refreshedProducts || []).filter(p => Number(p.quantity) > 0));
      setModal(false);
      setClient('');
      setQuantity('1');
      setSelectedProductId('');
    } catch (err) {
      console.error(err);
      setSalesError(err.message || 'Impossible d’enregistrer la vente.');
    }
  }
  return <div className="layout"><aside><Brand/><small className="aside-tag">GESTION COMMERCIALE</small><div className="shop"><Store size={16}/>　{storeInfo?.name || 'Ma boutique'}<br/><small>{storeInfo?.category || 'Votre espace marchand'}</small></div><p>MENU PRINCIPAL</p>{menu.map(([n, Icon]) => <button key={n} className={tab === n ? 'active' : ''} onClick={() => setTab(n)}><Icon size={18}/>{n}</button>)}<div className="aside-account"><div className="avatar">{name.charAt(0).toUpperCase()}</div><div className="account-info"><b>{name}</b><small>Compte marchand</small></div><button className="logout-icon" onClick={onLogout} title="Déconnexion"><LogOut size={17}/></button></div></aside>
    <main><header><span>Espace marchand　/　<strong>{tab}</strong></span><div><Search size={18}/><Bell size={18}/><span className="header-avatar">{name.charAt(0).toUpperCase()}</span></div></header><section><div className="welcome"><div><small>VOTRE ACTIVITÉ EN UN COUP D’ŒIL</small><h1>Bonjour, {name.split(' ')[0]} ! 👋</h1><p>Voici ce qui se passe dans votre espace aujourd’hui.</p></div><button className="primary" onClick={() => setModal(true)}><Plus size={17}/> Nouvelle vente</button></div>
      {tab === 'Ma boutique' ? <StoreSetup initialStore={storeInfo} onComplete={setStoreInfo} onBack={() => setTab('Vue d’ensemble')}/> : tab === 'Produits & stock' ? <Products user={user}/> : tab === 'Clients' ? <Clients user={user} store={storeInfo}/> : tab === 'Dépenses' ? <Expenses user={user}/> : tab === 'Factures' ? <Invoices user={user} store={storeInfo}/> : tab === 'Vue d’ensemble' || tab === 'Ventes' ? <><div className="demo-banner">Vos ventes sont enregistrées dans votre espace GestiPro.</div><div className="cards"><article><small>Chiffre d’affaires</small><h2>{fmt(sales.reduce((s, x) => s + x.amount, 0))}</h2><em>↗ Aperçu de l’activité</em></article><article><small>Dépenses</small><h2>{fmt(totalDashboardExpenses)}</h2><em>{dashboardExpensesError ? "Erreur de chargement" : "Dépenses enregistrées"}</em></article><article><small>Bénéfice estimé</small><h2>{fmt(estimatedProfit)}</h2><em>Activité positive</em></article><article><small>Ventes enregistrées</small><h2>{sales.length}</h2><em>Transactions</em></article></div><div className="panel"><h3>Dernières ventes</h3><p>Les transactions récentes de votre boutique</p>{salesLoading && <p>Chargement des ventes…</p>}{salesError && <p role="alert">{salesError}</p>}{!salesLoading && sales.length === 0 && <p>Aucune vente enregistrée pour le moment.</p>}<div className="table"><div className="row heading"><span>N° VENTE</span><span>CLIENT</span><span>DATE</span><span>MONTANT</span><span>STATUT</span></div>{sales.map(s => <div className="row" key={s.id}><b>{s.id}</b><span>{s.client}</span><span>{s.date}</span><strong>{fmt(s.amount)}</strong><label>{s.status}</label></div>)}</div></div></> : <div className="panel empty"><h3>{tab}</h3><p>Cette rubrique sera développée dans les prochaines étapes.</p><button onClick={() => setTab('Vue d’ensemble')}>Retour au tableau de bord</button></div>}
      <p className="foot">© GestiPro · Simplement gérer. Mieux développer.</p></section></main>
    {modal && <div className="shade"><form onSubmit={save}><h2>Nouvelle vente</h2>{salesError && <p role="alert">{salesError}</p>}<label>Nom du client<input required value={client} onChange={e => setClient(e.target.value)} placeholder="Nom du client"/></label><label>Produit<select required value={selectedProductId} onChange={e => setSelectedProductId(e.target.value)} disabled={productsLoading || products.length === 0}><option value="">Sélectionner un produit</option>{products.map(product => <option key={product.id} value={product.id}>{product.name} — Stock : {product.quantity}</option>)}</select></label><label>Quantité<input type="number" required min="1" step="1" max={selectedProduct?.quantity || 1} value={quantity} onChange={e => setQuantity(e.target.value)}/></label><label>Montant calculé<input type="text" readOnly value={selectedProduct && Number.isInteger(numericQuantity) && numericQuantity > 0 ? fmt(calculatedAmount) : '0 FCFA'}/></label>{productsLoading && <p>Chargement des produits…</p>}{!productsLoading && products.length === 0 && <p>Aucun produit disponible en stock. Ajoutez d’abord un produit.</p>}<div className="actions"><button type="button" onClick={() => setModal(false)}>Annuler</button><button className="primary" disabled={productsLoading || products.length === 0}>Enregistrer</button></div></form></div>}
  </div>;
}

export default function App() {
  const [session, setSession] = useState(null); const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!supabaseConfigured) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, currentSession) => setSession(currentSession));
    return () => listener.subscription.unsubscribe();
  }, []);
  async function logout() { await supabase?.auth.signOut(); setSession(null); }
  if (loading) return <div className="loading-screen"><Brand/><p>Préparation de votre espace…</p></div>;
  return session?.user ? <Dashboard user={session.user} onLogout={logout}/> : <AuthScreen/>;
}
