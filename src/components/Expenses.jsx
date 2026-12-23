import { useEffect, useState } from 'react';
import {
  Plus, Search, Wallet, Pencil, Trash2, X,
  CalendarDays, TrendingDown
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const emptyForm = {
  description: '',
  category: 'Autre',
  amount: '',
  expense_date: new Date().toISOString().slice(0, 10),
};

const categories = [
  'Achat de marchandises',
  'Transport',
  'Loyer',
  'Électricité',
  'Eau',
  'Internet',
  'Salaires',
  'Entretien',
  'Autre',
];

const money = value =>
  new Intl.NumberFormat('fr-FR').format(Number(value || 0)) + ' FCFA';

export default function Expenses({ user }) {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  async function loadExpenses() {
    if (!supabase || !user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .eq('owner_id', user.id)
        .order('expense_date', { ascending: false });

      if (error) throw error;
      setExpenses(data || []);
    } catch (err) {
      setError(err.message || 'Impossible de charger les dépenses.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadExpenses();
  }, [user?.id]);

  function openNew() {
    setEditing(null);
    setForm(emptyForm);
    setError('');
    setModal(true);
  }

  function openEdit(expense) {
    setEditing(expense);
    setForm({
      description: expense.description || '',
      category: expense.category || 'Autre',
      amount: String(expense.amount || ''),
      expense_date: expense.expense_date || emptyForm.expense_date,
    });
    setError('');
    setModal(true);
  }

  async function saveExpense(event) {
    event.preventDefault();

    const amount = Number(form.amount);

    if (!form.description.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError('Saisis une description et un montant valide.');
      return;
    }

    setBusy(true);
    setError('');

    try {
      const values = {
        owner_id: user.id,
        description: form.description.trim(),
        category: form.category,
        amount,
        expense_date: form.expense_date,
        updated_at: new Date().toISOString(),
      };

      const result = editing
        ? await supabase.from('expenses')
            .update(values)
            .eq('id', editing.id)
            .eq('owner_id', user.id)
        : await supabase.from('expenses').insert(values);

      if (result.error) throw result.error;

      setModal(false);
      await loadExpenses();
    } catch (err) {
      setError(err.message || 'Impossible d’enregistrer la dépense.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteExpense(expense) {
    if (!window.confirm(`Supprimer la dépense « ${expense.description} » ?`)) {
      return;
    }

    setError('');

    try {
      const { error } = await supabase
        .from('expenses')
        .delete()
        .eq('id', expense.id)
        .eq('owner_id', user.id);

      if (error) throw error;
      await loadExpenses();
    } catch (err) {
      setError(err.message || 'Impossible de supprimer la dépense.');
    }
  }

  const filtered = expenses.filter(expense =>
    `${expense.description} ${expense.category}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const total = expenses.reduce(
    (sum, expense) => sum + Number(expense.amount || 0),
    0
  );

  const today = new Date().toISOString().slice(0, 10);

  const totalToday = expenses
    .filter(expense => expense.expense_date === today)
    .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

  return (
    <div className="expenses-page">
      <div className="expenses-heading">
        <div>
          <h2>Gestion des dépenses</h2>
          <p>Suivez les sorties d’argent de votre boutique.</p>
        </div>

        <button className="primary" onClick={openNew}>
          <Plus size={18} /> Ajouter une dépense
        </button>
      </div>

      <div className="expenses-stats">
        <article>
          <Wallet size={23} />
          <span>Total des dépenses</span>
          <strong>{money(total)}</strong>
        </article>

        <article>
          <CalendarDays size={23} />
          <span>Dépenses du jour</span>
          <strong>{money(totalToday)}</strong>
        </article>

        <article>
          <TrendingDown size={23} />
          <span>Nombre de dépenses</span>
          <strong>{expenses.length}</strong>
        </article>
      </div>

      <div className="expenses-search">
        <Search size={19} />
        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Rechercher une dépense..."
        />
      </div>

      {error && <p className="expenses-error">{error}</p>}

      {loading ? (
        <p>Chargement des dépenses...</p>
      ) : filtered.length === 0 ? (
        <div className="expenses-empty">
          <Wallet size={38} />
          <h3>Aucune dépense trouvée</h3>
          <p>Ajoutez votre première dépense pour commencer.</p>
        </div>
      ) : (
        <div className="expenses-list">
          {filtered.map(expense => (
            <article className="expense-card" key={expense.id}>
              <div className="expense-card-heading">
                <div>
                  <h3>{expense.description}</h3>
                  <span>{expense.category}</span>
                </div>
                <strong>{money(expense.amount)}</strong>
              </div>

              <p className="expense-date">
                <CalendarDays size={16} />
                {new Date(expense.expense_date + 'T12:00:00')
                  .toLocaleDateString('fr-FR')}
              </p>

              <div className="expense-actions">
                <button onClick={() => openEdit(expense)}>
                  <Pencil size={16} /> Modifier
                </button>
                <button
                  className="delete-expense"
                  onClick={() => deleteExpense(expense)}
                >
                  <Trash2 size={16} /> Supprimer
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {modal && (
        <div className="shade">
          <form className="expense-form" onSubmit={saveExpense}>
            <div className="expense-form-heading">
              <h2>{editing ? 'Modifier la dépense' : 'Nouvelle dépense'}</h2>
              <button type="button" onClick={() => setModal(false)}>
                <X size={20} />
              </button>
            </div>

            <label>
              Description *
              <input
                required
                maxLength={150}
                value={form.description}
                onChange={event => setForm({
                  ...form,
                  description: event.target.value,
                })}
                placeholder="Ex. : Achat de marchandises"
              />
            </label>

            <label>
              Catégorie *
              <select
                value={form.category}
                onChange={event => setForm({
                  ...form,
                  category: event.target.value,
                })}
              >
                {categories.map(category => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Montant (FCFA) *
              <input
                type="number"
                min="1"
                step="1"
                required
                value={form.amount}
                onChange={event => setForm({
                  ...form,
                  amount: event.target.value,
                })}
                placeholder="Ex. : 5000"
              />
            </label>

            <label>
              Date de la dépense *
              <input
                type="date"
                required
                value={form.expense_date}
                onChange={event => setForm({
                  ...form,
                  expense_date: event.target.value,
                })}
              />
            </label>

            {error && <p className="expenses-error">{error}</p>}

            <div className="actions">
              <button type="button" onClick={() => setModal(false)}>
                Annuler
              </button>
              <button className="primary" disabled={busy}>
                {busy ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
