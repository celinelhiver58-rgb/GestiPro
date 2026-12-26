import { useEffect, useState } from 'react';
import {
  Plus, Search, Users, Phone, Pencil, X,
  Wallet, CreditCard, AlertTriangle
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const emptyClient = {
  full_name: '',
  phone: '',
  email: '',
  address: '',
  notes: '',
};

const money = value =>
  new Intl.NumberFormat('fr-FR').format(Number(value || 0)) + ' FCFA';

export default function Clients({ user }) {
  const [clients, setClients] = useState([]);
  const [debts, setDebts] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [clientModal, setClientModal] = useState(false);
  const [debtModal, setDebtModal] = useState(false);
  const [paymentModal, setPaymentModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selectedDebt, setSelectedDebt] = useState(null);
  const [clientForm, setClientForm] = useState(emptyClient);
  const [debtForm, setDebtForm] = useState({
    client_id: '', description: '', amount_due: ''
  });
  const [paymentForm, setPaymentForm] = useState({
    amount: '', note: ''
  });
  const [busy, setBusy] = useState(false);

  async function loadData() {
    if (!supabase || !user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const [c, d, p] = await Promise.all([
        supabase.from('clients').select('*')
          .eq('owner_id', user.id)
          .order('created_at', { ascending: false }),
        supabase.from('client_debts').select('*')
          .eq('owner_id', user.id)
          .order('created_at', { ascending: false }),
        supabase.from('client_payments').select('*')
          .eq('owner_id', user.id)
          .order('paid_at', { ascending: false }),
      ]);

      if (c.error) throw c.error;
      if (d.error) throw d.error;
      if (p.error) throw p.error;

      setClients(c.data || []);
      setDebts(d.data || []);
      setPayments(p.data || []);
    } catch (err) {
      setError(err.message || 'Impossible de charger les données.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [user?.id]);

  function remaining(debt) {
    const paid = payments
      .filter(p => p.debt_id === debt.id)
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);

    return Math.max(0, Number(debt.amount_due || 0) - paid);
  }

  function openNewClient() {
    setEditing(null);
    setClientForm(emptyClient);
    setError('');
    setClientModal(true);
  }

  function openEditClient(client) {
    setEditing(client);
    setClientForm({
      full_name: client.full_name || '',
      phone: client.phone || '',
      email: client.email || '',
      address: client.address || '',
      notes: client.notes || '',
    });
    setError('');
    setClientModal(true);
  }

  async function saveClient(event) {
    event.preventDefault();
    setError('');

    if (!clientForm.full_name.trim()) {
      setError('Le nom du client est obligatoire.');
      return;
    }

    setBusy(true);

    try {
      const values = {
        owner_id: user.id,
        full_name: clientForm.full_name.trim(),
        phone: clientForm.phone.trim(),
        email: clientForm.email.trim(),
        address: clientForm.address.trim(),
        notes: clientForm.notes.trim(),
        updated_at: new Date().toISOString(),
      };

      const result = editing
        ? await supabase.from('clients').update(values)
            .eq('id', editing.id).eq('owner_id', user.id)
        : await supabase.from('clients').insert(values);

      if (result.error) throw result.error;

      setClientModal(false);
      await loadData();
    } catch (err) {
      setError(err.message || 'Impossible d’enregistrer le client.');
    } finally {
      setBusy(false);
    }
  }

  function openNewDebt(client) {
    setDebtForm({
      client_id: client.id,
      description: '',
      amount_due: '',
    });
    setError('');
    setDebtModal(true);
  }

  async function saveDebt(event) {
    event.preventDefault();
    const amount = Number(debtForm.amount_due);

    if (!debtForm.description.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError('Vérifiez la description et le montant.');
      return;
    }

    setBusy(true);
    setError('');

    try {
      const { error } = await supabase.from('client_debts').insert({
        owner_id: user.id,
        client_id: debtForm.client_id,
        description: debtForm.description.trim(),
        amount_due: amount,
      });

      if (error) throw error;

      setDebtModal(false);
      await loadData();
    } catch (err) {
      setError(err.message || 'Impossible d’enregistrer la dette.');
    } finally {
      setBusy(false);
    }
  }

  function openPayment(debt) {
    setSelectedDebt(debt);
    setPaymentForm({ amount: '', note: '' });
    setError('');
    setPaymentModal(true);
  }

  async function savePayment(event) {
    event.preventDefault();
    const amount = Number(paymentForm.amount);

    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !selectedDebt ||
      amount > remaining(selectedDebt)
    ) {
      setError('Le montant doit être positif et ne pas dépasser le reste dû.');
      return;
    }

    setBusy(true);
    setError('');

    try {
      const { error } = await supabase.from('client_payments').insert({
        owner_id: user.id,
        debt_id: selectedDebt.id,
        amount,
        note: paymentForm.note.trim(),
      });

      if (error) throw error;

      setPaymentModal(false);
      await loadData();
    } catch (err) {
      setError(err.message || 'Impossible d’enregistrer le paiement.');
    } finally {
      setBusy(false);
    }
  }

  const filtered = clients.filter(client =>
    `${client.full_name} ${client.phone || ''} ${client.email || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const totalDue = debts.reduce(
    (sum, debt) => sum + remaining(debt), 0
  );

  const clientsWithDebt = clients.filter(client =>
    debts.some(debt =>
      debt.client_id === client.id && remaining(debt) > 0
    )
  ).length;

  return (
    <div className="clients-page">
      <div className="clients-heading">
        <div>
          <h2>Clients & dettes</h2>
          <p>Suivez vos clients, leurs dettes et leurs paiements.</p>
        </div>
        <button className="primary" onClick={openNewClient}>
          <Plus size={18} /> Ajouter un client
        </button>
      </div>

      <div className="clients-stats">
        <article>
          <Users size={22} />
          <span>Clients enregistrés</span>
          <strong>{clients.length}</strong>
        </article>
        <article>
          <Wallet size={22} />
          <span>Reste à encaisser</span>
          <strong>{money(totalDue)}</strong>
        </article>
        <article>
          <AlertTriangle size={22} />
          <span>Clients avec dette</span>
          <strong>{clientsWithDebt}</strong>
        </article>
      </div>

      <div className="clients-search">
        <Search size={19} />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Rechercher un client..."
        />
      </div>

      {error && <p className="clients-error" role="alert">{error}</p>}

      {loading ? (
        <p>Chargement des clients...</p>
      ) : filtered.length === 0 ? (
        <div className="clients-empty">
          <Users size={36} />
          <h3>Aucun client trouvé</h3>
          <p>Ajoutez votre premier client pour commencer.</p>
        </div>
      ) : (
        <div className="clients-list">
          {filtered.map(client => {
            const clientDebts = debts.filter(
              debt => debt.client_id === client.id
            );

            const balance = clientDebts.reduce(
              (sum, debt) => sum + remaining(debt), 0
            );

            return (
              <article className="client-card" key={client.id}>
                <div className="client-card-heading">
                  <div>
                    <h3>{client.full_name}</h3>
                    {client.phone && (
                      <p><Phone size={15} /> {client.phone}</p>
                    )}
                    {client.email && <small>{client.email}</small>}
                  </div>
                  <button onClick={() => openEditClient(client)}>
                    <Pencil size={16} /> Modifier
                  </button>
                </div>

                {client.address && <p>{client.address}</p>}

                <div className="client-balance">
                  <span>Reste à payer</span>
                  <strong>{money(balance)}</strong>
                </div>

                <button
                  className="client-add-debt"
                  onClick={() => openNewDebt(client)}
                >
                  <Plus size={16} /> Ajouter une dette
                </button>

                {clientDebts.length > 0 && (
                  <div className="client-debts">
                    <h4>Historique des dettes</h4>

                    {clientDebts.map(debt => {
                      const rest = remaining(debt);
                      const debtPayments = payments.filter(
                        payment => payment.debt_id === debt.id
                      );

                      return (
                        <div className="client-debt" key={debt.id}>
                          <div>
                            <b>{debt.description}</b>
                            <small>
                              Dette initiale : {money(debt.amount_due)}
                            </small>
                            <small>Reste : {money(rest)}</small>

                            {debtPayments.length > 0 && (
                              <div className="debt-payment-history">
                                <b>Paiements enregistrés</b>
                                {debtPayments.map(payment => (
                                  <small key={payment.id}>
                                    {money(payment.amount)}
                                    {' — '}
                                    {payment.paid_at
                                      ? new Date(payment.paid_at).toLocaleDateString('fr-FR')
                                      : 'Date non disponible'}
                                    {payment.note ? ` — ${payment.note}` : ''}
                                  </small>
                                ))}
                              </div>
                            )}
                          </div>

                          {rest > 0 ? (
                            <button onClick={() => openPayment(debt)}>
                              <CreditCard size={15} /> Paiement
                            </button>
                          ) : (
                            <span className="debt-paid">Réglée</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {clientModal && (
        <div className="shade">
          <form className="client-form" onSubmit={saveClient}>
            <div className="client-form-heading">
              <h2>{editing ? 'Modifier le client' : 'Nouveau client'}</h2>
              <button type="button" onClick={() => setClientModal(false)}>
                <X size={20} />
              </button>
            </div>

            <label>Nom complet *
              <input
                required
                maxLength={120}
                value={clientForm.full_name}
                onChange={e => setClientForm({
                  ...clientForm, full_name: e.target.value
                })}
              />
            </label>

            <label>Téléphone
              <input
                value={clientForm.phone}
                onChange={e => setClientForm({
                  ...clientForm, phone: e.target.value
                })}
              />
            </label>

            <label>E-mail
              <input
                type="email"
                value={clientForm.email}
                onChange={e => setClientForm({
                  ...clientForm, email: e.target.value
                })}
              />
            </label>

            <label>Adresse
              <input
                value={clientForm.address}
                onChange={e => setClientForm({
                  ...clientForm, address: e.target.value
                })}
              />
            </label>

            <label>Notes
              <textarea
                value={clientForm.notes}
                onChange={e => setClientForm({
                  ...clientForm, notes: e.target.value
                })}
              />
            </label>

            <div className="actions">
              <button type="button" onClick={() => setClientModal(false)}>
                Annuler
              </button>
              <button className="primary" disabled={busy}>
                {busy ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {debtModal && (
        <div className="shade">
          <form className="client-form" onSubmit={saveDebt}>
            <div className="client-form-heading">
              <h2>Nouvelle dette</h2>
              <button type="button" onClick={() => setDebtModal(false)}>
                <X size={20} />
              </button>
            </div>

            <label>Description *
              <input
                required
                value={debtForm.description}
                onChange={e => setDebtForm({
                  ...debtForm, description: e.target.value
                })}
                placeholder="Ex. : Marchandises achetées"
              />
            </label>

            <label>Montant dû (FCFA) *
              <input
                type="number"
                min="1"
                step="1"
                required
                value={debtForm.amount_due}
                onChange={e => setDebtForm({
                  ...debtForm, amount_due: e.target.value
                })}
              />
            </label>

            <div className="actions">
              <button type="button" onClick={() => setDebtModal(false)}>
                Annuler
              </button>
              <button className="primary" disabled={busy}>
                {busy ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {paymentModal && (
        <div className="shade">
          <form className="client-form" onSubmit={savePayment}>
            <div className="client-form-heading">
              <h2>Enregistrer un paiement</h2>
              <button type="button" onClick={() => setPaymentModal(false)}>
                <X size={20} />
              </button>
            </div>

            <p>
              Reste à payer : <b>{money(remaining(selectedDebt))}</b>
            </p>

            <label>Montant reçu (FCFA) *
              <input
                type="number"
                min="1"
                step="1"
                required
                value={paymentForm.amount}
                onChange={e => setPaymentForm({
                  ...paymentForm, amount: e.target.value
                })}
              />
            </label>

            <label>Note
              <input
                value={paymentForm.note}
                onChange={e => setPaymentForm({
                  ...paymentForm, note: e.target.value
                })}
              />
            </label>

            <div className="actions">
              <button type="button" onClick={() => setPaymentModal(false)}>
                Annuler
              </button>
              <button className="primary" disabled={busy}>
                {busy ? 'Enregistrement...' : 'Confirmer le paiement'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
