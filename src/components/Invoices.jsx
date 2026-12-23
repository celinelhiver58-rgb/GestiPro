import { useEffect, useState } from 'react';
import {
  Plus, Search, FileText, X, Eye, Trash2,
  CalendarDays, Download
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const money = value =>
  new Intl.NumberFormat('fr-FR').format(Number(value || 0)) + ' FCFA';

const today = new Date().toISOString().slice(0, 10);

export default function Invoices({ user }) {
  const [invoices, setInvoices] = useState([]);
  const [clients, setClients] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    client_id: '',
    issue_date: today,
    due_date: '',
    notes: '',
    items: [{
      product_id: '',
      description: '',
      quantity: '1',
      unit_price: '0'
    }]
  });

  async function loadData() {
    if (!supabase || !user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const [invoiceResult, clientResult, productResult] =
        await Promise.all([
          supabase.from('invoices')
            .select('*')
            .eq('owner_id', user.id)
            .order('created_at', { ascending: false }),

          supabase.from('clients')
            .select('*')
            .eq('owner_id', user.id)
            .order('full_name'),

          supabase.from('products')
            .select('*')
            .eq('owner_id', user.id)
            .order('name')
        ]);

      if (invoiceResult.error) throw invoiceResult.error;
      if (clientResult.error) throw clientResult.error;
      if (productResult.error) throw productResult.error;

      setInvoices(invoiceResult.data || []);
      setClients(clientResult.data || []);
      setProducts(productResult.data || []);
    } catch (err) {
      setError(err.message || 'Impossible de charger les factures.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [user?.id]);

  function openNewInvoice() {
    setSelected(null);
    setForm({
      client_id: '',
      issue_date: today,
      due_date: '',
      notes: '',
      items: [{
        product_id: '',
        description: '',
        quantity: '1',
        unit_price: '0'
      }]
    });
    setError('');
    setModal(true);
  }

  function updateItem(index, field, value) {
    setForm(current => ({
      ...current,
      items: current.items.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    }));
  }

  function addItem() {
    setForm(current => ({
      ...current,
      items: [...current.items, {
        product_id: '',
        description: '',
        quantity: '1',
        unit_price: '0'
      }]
    }));
  }

  function removeItem(index) {
    setForm(current => ({
      ...current,
      items: current.items.filter((_, i) => i !== index)
    }));
  }

  function itemTotal(item) {
    return Number(item.quantity || 0) *
      Number(item.unit_price || 0);
  }

  const subtotal = form.items.reduce(
    (sum, item) => sum + itemTotal(item), 0
  );

  const filtered = invoices.filter(invoice => {
    const client = clients.find(c => c.id === invoice.client_id);
    return `${invoice.invoice_number || ''} ${client?.full_name || ''}`
      .toLowerCase()
      .includes(search.toLowerCase());
  });


  async function saveInvoice(event) {
    event.preventDefault();
    setError('');

    if (!form.client_id) {
      setError('Sélectionne un client.');
      return;
    }

    if (form.items.length === 0 || form.items.some(item =>
      !item.description.trim() ||
      Number(item.quantity) <= 0 ||
      Number(item.unit_price) < 0
    )) {
      setError('Vérifie les articles, quantités et prix.');
      return;
    }

    setBusy(true);

    try {
      const invoiceNumber = 'FAC-' + Date.now();

      const { data: invoice, error: invoiceError } = await supabase
        .from('invoices')
        .insert({
          owner_id: user.id,
          client_id: form.client_id,
          invoice_number: invoiceNumber,
          issue_date: form.issue_date,
          due_date: form.due_date || null,
          status: 'En attente',
          subtotal,
          total: subtotal,
          notes: form.notes.trim()
        })
        .select()
        .single();

      if (invoiceError) throw invoiceError;

      const invoiceItems = form.items.map(item => ({
        owner_id: user.id,
        invoice_id: invoice.id,
        product_id: item.product_id || null,
        description: item.description.trim(),
        quantity: Number(item.quantity),
        unit_price: Number(item.unit_price),
        line_total: itemTotal(item)
      }));

      const { error: itemsError } = await supabase
        .from('invoice_items')
        .insert(invoiceItems);

      if (itemsError) {
        await supabase.from('invoices')
          .delete()
          .eq('id', invoice.id)
          .eq('owner_id', user.id);
        throw itemsError;
      }

      setModal(false);
      await loadData();
    } catch (err) {
      setError(err.message || 'Impossible de créer la facture.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteInvoice(invoice) {
    if (!window.confirm(`Supprimer la facture ${invoice.invoice_number} ?`)) {
      return;
    }

    setError('');

    const { error } = await supabase
      .from('invoices')
      .delete()
      .eq('id', invoice.id)
      .eq('owner_id', user.id);

    if (error) {
      setError(error.message);
      return;
    }

    await loadData();
  }

  async function viewInvoice(invoice) {
    const { data, error } = await supabase
      .from('invoice_items')
      .select('*')
      .eq('invoice_id', invoice.id)
      .eq('owner_id', user.id);

    if (error) {
      setError(error.message);
      return;
    }

    setSelected({ ...invoice, items: data || [] });
  }

  function downloadInvoice(invoice) {
    const client = clients.find(c => c.id === invoice.client_id);

    const lines = [
      'GESTIPRO - FACTURE',
      '',
      `Facture : ${invoice.invoice_number}`,
      `Client : ${client?.full_name || 'Client'}`,
      `Date : ${invoice.issue_date}`,
      '',
      'Articles :',
      ...(invoice.items || []).map(item =>
        `${item.description} - ${item.quantity} x ${money(item.unit_price)} = ${money(item.line_total)}`
      ),
      '',
      `TOTAL : ${money(invoice.total)}`,
      invoice.notes ? `Notes : ${invoice.notes}` : ''
    ];

    const blob = new Blob([lines.join('\n')], {
      type: 'text/plain;charset=utf-8'
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${invoice.invoice_number}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="invoices-page">
      <div className="invoices-heading">
        <div>
          <h2>Gestion des factures</h2>
          <p>Créez et suivez les factures de vos clients.</p>
        </div>
        <button className="primary" onClick={openNewInvoice}>
          <Plus size={18} /> Nouvelle facture
        </button>
      </div>

      <div className="invoices-stats">
        <article>
          <FileText size={23} />
          <span>Factures enregistrées</span>
          <strong>{invoices.length}</strong>
        </article>
        <article>
          <CalendarDays size={23} />
          <span>Montant total</span>
          <strong>{money(invoices.reduce((sum, invoice) =>
            sum + Number(invoice.total || 0), 0
          ))}</strong>
        </article>
      </div>

      <div className="invoices-search">
        <Search size={19} />
        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Rechercher une facture ou un client..."
        />
      </div>

      {error && <p className="invoices-error">{error}</p>}

      {loading ? (
        <p>Chargement des factures...</p>
      ) : filtered.length === 0 ? (
        <div className="invoices-empty">
          <FileText size={38} />
          <h3>Aucune facture trouvée</h3>
          <p>Crée ta première facture pour commencer.</p>
        </div>
      ) : (
        <div className="invoices-list">
          {filtered.map(invoice => {
            const client = clients.find(c => c.id === invoice.client_id);

            return (
              <article className="invoice-card" key={invoice.id}>
                <div>
                  <h3>{invoice.invoice_number}</h3>
                  <p>{client?.full_name || 'Client'}</p>
                  <small>{invoice.issue_date}</small>
                </div>
                <strong>{money(invoice.total)}</strong>
                <div className="invoice-actions">
                  <button onClick={() => viewInvoice(invoice)}>
                    <Eye size={16} /> Voir
                  </button>
                  <button onClick={() => deleteInvoice(invoice)}>
                    <Trash2 size={16} /> Supprimer
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modal && (
        <div className="shade">
          <form className="invoice-form" onSubmit={saveInvoice}>
            <div className="invoice-form-heading">
              <h2>Nouvelle facture</h2>
              <button type="button" onClick={() => setModal(false)}>
                <X size={20} />
              </button>
            </div>

            <label>
              Client *
              <select
                required
                value={form.client_id}
                onChange={event => setForm({
                  ...form,
                  client_id: event.target.value
                })}
              >
                <option value="">Sélectionner un client</option>
                {clients.map(client => (
                  <option key={client.id} value={client.id}>
                    {client.full_name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Date de facture *
              <input
                type="date"
                required
                value={form.issue_date}
                onChange={event => setForm({
                  ...form,
                  issue_date: event.target.value
                })}
              />
            </label>

            <label>
              Date d'échéance
              <input
                type="date"
                value={form.due_date}
                onChange={event => setForm({
                  ...form,
                  due_date: event.target.value
                })}
              />
            </label>

            <h3>Articles</h3>

            {form.items.map((item, index) => (
              <div className="invoice-item-form" key={index}>
                <label>
                  Produit
                  <select
                    value={item.product_id}
                    onChange={event => {
                      const product = products.find(p =>
                        p.id === event.target.value
                      );

                      updateItem(index, 'product_id', event.target.value);

                      if (product) {
                        updateItem(index, 'description', product.name);
                        updateItem(index, 'unit_price', String(product.selling_price));
                      }
                    }}
                  >
                    <option value="">Saisie libre</option>
                    {products.map(product => (
                      <option key={product.id} value={product.id}>
                        {product.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Description *
                  <input
                    required
                    value={item.description}
                    onChange={event =>
                      updateItem(index, 'description', event.target.value)
                    }
                  />
                </label>

                <label>
                  Quantité *
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={item.quantity}
                    onChange={event =>
                      updateItem(index, 'quantity', event.target.value)
                    }
                  />
                </label>

                <label>
                  Prix unitaire (FCFA) *
                  <input
                    type="number"
                    min="0"
                    required
                    value={item.unit_price}
                    onChange={event =>
                      updateItem(index, 'unit_price', event.target.value)
                    }
                  />
                </label>

                <p>Sous-total : {money(itemTotal(item))}</p>

                {form.items.length > 1 && (
                  <button type="button" onClick={() => removeItem(index)}>
                    Retirer cet article
                  </button>
                )}
              </div>
            ))}

            <button type="button" onClick={addItem}>
              <Plus size={16} /> Ajouter un article
            </button>

            <h3>Total : {money(subtotal)}</h3>

            <label>
              Notes
              <textarea
                value={form.notes}
                onChange={event => setForm({
                  ...form,
                  notes: event.target.value
                })}
              />
            </label>

            {error && <p className="invoices-error">{error}</p>}

            <div className="actions">
              <button type="button" onClick={() => setModal(false)}>
                Annuler
              </button>
              <button className="primary" disabled={busy}>
                {busy ? 'Enregistrement...' : 'Créer la facture'}
              </button>
            </div>
          </form>
        </div>
      )}

      {selected && (
        <div className="shade">
          <div className="invoice-form">
            <div className="invoice-form-heading">
              <h2>{selected.invoice_number}</h2>
              <button onClick={() => setSelected(null)}>
                <X size={20} />
              </button>
            </div>
            <p>
              Client : {clients.find(c => c.id === selected.client_id)?.full_name || 'Client'}
            </p>
            <p>Date : {selected.issue_date}</p>

            {selected.items.map(item => (
              <div className="invoice-detail-item" key={item.id}>
                <span>{item.description} × {item.quantity}</span>
                <strong>{money(item.line_total)}</strong>
              </div>
            ))}

            <h3>Total : {money(selected.total)}</h3>

            <button
              className="primary"
              onClick={() => downloadInvoice(selected)}
            >
              <Download size={17} /> Télécharger la facture
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
