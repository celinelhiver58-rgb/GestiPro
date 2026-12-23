import { useEffect, useState } from 'react';
import { Plus, Search, Package, Pencil, Trash2, X, AlertTriangle } from 'lucide-react';
import { supabase } from '../lib/supabase';

const emptyForm = {
  name: '',
  category: '',
  quantity: '0',
  purchase_price: '',
  selling_price: '',
  alert_threshold: '5',
};

const money = value =>
  new Intl.NumberFormat('fr-FR').format(Number(value || 0)) + ' FCFA';

export default function Products({ user }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  async function loadProducts() {
    if (!supabase || !user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      setError(error.message);
    } else {
      setProducts(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadProducts();
  }, [user?.id]);

  function openNew() {
    setEditing(null);
    setForm(emptyForm);
    setError('');
    setModal(true);
  }

  function openEdit(product) {
    setEditing(product);
    setForm({
      name: product.name || '',
      category: product.category || '',
      quantity: String(product.quantity ?? 0),
      purchase_price: String(product.purchase_price ?? ''),
      selling_price: String(product.selling_price ?? ''),
      alert_threshold: String(product.alert_threshold ?? 5),
    });
    setError('');
    setModal(true);
  }

  async function saveProduct(event) {
    event.preventDefault();
    setError('');

    const quantity = Number(form.quantity);
    const purchase = Number(form.purchase_price);
    const selling = Number(form.selling_price);
    const threshold = Number(form.alert_threshold);

    if (
      !form.name.trim() ||
      !Number.isInteger(quantity) || quantity < 0 ||
      !Number.isFinite(purchase) || purchase < 0 ||
      !Number.isFinite(selling) || selling < 0 ||
      !Number.isInteger(threshold) || threshold < 0
    ) {
      setError('Vérifiez les informations et les montants saisis.');
      return;
    }

    setBusy(true);

    const values = {
      owner_id: user.id,
      name: form.name.trim(),
      category: form.category.trim(),
      quantity,
      purchase_price: purchase,
      selling_price: selling,
      alert_threshold: threshold,
      updated_at: new Date().toISOString(),
    };

    try {
      let result;

      if (editing) {
        result = await supabase
          .from('products')
          .update(values)
          .eq('id', editing.id)
          .eq('owner_id', user.id);
      } else {
        result = await supabase.from('products').insert(values);
      }

      if (result.error) throw result.error;

      setModal(false);
      await loadProducts();
    } catch (err) {
      setError(err.message || 'Impossible d’enregistrer le produit.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteProduct(product) {
    const confirmed = window.confirm(
      `Supprimer le produit « ${product.name} » ?`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', product.id)
      .eq('owner_id', user.id);

    if (error) {
      setError(error.message);
    } else {
      await loadProducts();
    }
  }

  const filtered = products.filter(product =>
    `${product.name} ${product.category || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const lowStock = products.filter(
    product => Number(product.quantity) <= Number(product.alert_threshold)
  ).length;

  return (
    <div className="products-page">
      <div className="products-heading">
        <div>
          <h2>Produits & stock</h2>
          <p>Gérez les articles de votre boutique.</p>
        </div>
        <button className="primary" onClick={openNew}>
          <Plus size={17} /> Ajouter un produit
        </button>
      </div>

      <div className="products-stats">
        <article>
          <Package size={20} />
          <small>Produits enregistrés</small>
          <strong>{products.length}</strong>
        </article>
        <article>
          <AlertTriangle size={20} />
          <small>Stocks à surveiller</small>
          <strong>{lowStock}</strong>
        </article>
      </div>

      <div className="products-panel">
        <div className="products-search">
          <Search size={18} />
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Rechercher un produit..."
          />
        </div>

        {error && <p className="products-error" role="alert">{error}</p>}

        {loading ? (
          <p>Chargement des produits...</p>
        ) : filtered.length === 0 ? (
          <div className="products-empty">
            <Package size={35} />
            <h3>Aucun produit trouvé</h3>
            <p>Ajoutez votre premier produit pour commencer.</p>
          </div>
        ) : (
          <div className="products-list">
            {filtered.map(product => {
              const low = Number(product.quantity) <= Number(product.alert_threshold);

              return (
                <article className="product-card" key={product.id}>
                  <div className="product-card-top">
                    <div>
                      <h3>{product.name}</h3>
                      <small>{product.category || 'Sans catégorie'}</small>
                    </div>
                    <span className={low ? 'stock-badge low' : 'stock-badge'}>
                      {low ? 'Stock faible' : 'En stock'}
                    </span>
                  </div>

                  <div className="product-details">
                    <span>Quantité <b>{product.quantity}</b></span>
                    <span>Prix de vente <b>{money(product.selling_price)}</b></span>
                    <span>Prix d’achat <b>{money(product.purchase_price)}</b></span>
                  </div>

                  <div className="product-actions">
                    <button onClick={() => openEdit(product)}>
                      <Pencil size={15} /> Modifier
                    </button>
                    <button className="delete-product" onClick={() => deleteProduct(product)}>
                      <Trash2 size={15} /> Supprimer
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {modal && (
        <div className="shade">
          <form className="product-form" onSubmit={saveProduct}>
            <div className="product-form-heading">
              <h2>{editing ? 'Modifier le produit' : 'Nouveau produit'}</h2>
              <button type="button" onClick={() => setModal(false)}>
                <X size={20} />
              </button>
            </div>

            <label>Nom du produit *
              <input required maxLength={100} value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="Ex. : Riz parfumé" />
            </label>

            <label>Catégorie
              <input value={form.category}
                onChange={e => setForm({ ...form, category: e.target.value })}
                placeholder="Ex. : Alimentation" />
            </label>

            <label>Quantité disponible *
              <input type="number" min="0" step="1" required value={form.quantity}
                onChange={e => setForm({ ...form, quantity: e.target.value })} />
            </label>

            <label>Prix d'achat (FCFA) *
              <input type="number" min="0" step="1" required value={form.purchase_price}
                onChange={e => setForm({ ...form, purchase_price: e.target.value })} />
            </label>

            <label>Prix de vente (FCFA) *
              <input type="number" min="0" step="1" required value={form.selling_price}
                onChange={e => setForm({ ...form, selling_price: e.target.value })} />
            </label>

            <label>Seuil d'alerte du stock
              <input type="number" min="0" step="1" value={form.alert_threshold}
                onChange={e => setForm({ ...form, alert_threshold: e.target.value })} />
            </label>

            {error && <p className="products-error">{error}</p>}

            <div className="actions">
              <button type="button" onClick={() => setModal(false)}>Annuler</button>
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
