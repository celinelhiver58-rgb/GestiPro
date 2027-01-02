import { useState } from 'react';
import {
  Store, ArrowLeft, ArrowRight, CheckCircle2,
  MapPin, Phone, Tag, FileText, LoaderCircle
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const categories = [
  'Mode & accessoires', 'Alimentation', 'Beauté & soins', 'Électronique',
  'Maison & décoration', 'Articles pour bébé', 'Services', 'Autre',
];

export default function StoreSetup({ onComplete, onBack, initialStore }) {
  const [form, setForm] = useState({
    name: initialStore?.name || '',
    category: initialStore?.category || '',
    phone: initialStore?.phone || '',
    city: initialStore?.city || 'Abidjan',
    description: initialStore?.description || '',
  });

  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [invoiceColor, setInvoiceColor] = useState(initialStore?.invoice_color || '#0B8F55');
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(initialStore?.logo_url || '');
  const [removeLogo, setRemoveLogo] = useState(false);

  const update = (key, value) =>
    setForm(current => ({ ...current, [key]: value }));

  function chooseLogo(e) {
    const selected = e.target.files?.[0];
    if (!selected) return;

    const allowed = ['image/png', 'image/jpeg', 'image/webp'];

    if (!allowed.includes(selected.type)) {
      setError('Choisissez une image PNG, JPEG ou WEBP.');
      e.target.value = '';
      return;
    }

    if (selected.size > 2 * 1024 * 1024) {
      setError('Le logo ne doit pas dépasser 2 Mo.');
      e.target.value = '';
      return;
    }

    setError('');
    setRemoveLogo(false);
    setLogoFile(selected);
    setLogoPreview(URL.createObjectURL(selected));
  }

  async function submit(e) {
    e.preventDefault();
    setError('');

    if (
      !form.name.trim() ||
      !form.category ||
      !form.phone.trim() ||
      !form.city.trim()
    ) {
      setError('Complétez les champs obligatoires pour continuer.');
      return;
    }

    if (!supabase) {
      setError('La connexion à Supabase est indisponible.');
      return;
    }

    setBusy(true);

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError) throw userError;

      const user = userData.user;

      if (!user) {
        throw new Error('Votre session a expiré. Reconnectez-vous.');
      }

      let logoUrl = removeLogo ? null : (initialStore?.logo_url || null);

      if (logoFile) {
        const extension = {
          'image/png': 'png',
          'image/jpeg': 'jpg',
          'image/webp': 'webp',
        }[logoFile.type];

        const logoPath = user.id + '/' + Date.now() + '.' + extension;

        const { error: uploadError } = await supabase.storage
          .from('store-logos')
          .upload(logoPath, logoFile, {
            contentType: logoFile.type,
            cacheControl: '3600',
            upsert: false,
          });

        if (uploadError) throw uploadError;

        const { data: publicData } = supabase.storage
          .from('store-logos')
          .getPublicUrl(logoPath);

        logoUrl = publicData.publicUrl;
      }

      const storeData = {
        owner_id: user.id,
        name: form.name.trim(),
        category: form.category,
        phone: form.phone.trim(),
        city: form.city.trim(),
        description: form.description.trim(),
        logo_url: logoUrl,
        invoice_color: invoiceColor,
        updated_at: new Date().toISOString(),
      };

      const { data, error: saveError } = await supabase
        .from('stores')
        .upsert(storeData, { onConflict: 'owner_id' })
        .select()
        .single();

      if (saveError) throw saveError;

      onComplete?.(data);
      setDone(true);
    } catch (err) {
      console.error('Erreur sauvegarde boutique :', err);
      setError(
        err.message || 'Impossible d’enregistrer la boutique. Réessayez.'
      );
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="store-setup-page">
        <div className="store-setup-success">
          <div className="store-setup-success-icon">
            <CheckCircle2 size={34} />
          </div>
          <span className="store-setup-kicker">CONFIGURATION TERMINÉE</span>
          <h1>Votre boutique est prête à être présentée !</h1>
          <p>« {form.name} » a été enregistrée dans votre espace GestiPro.</p>
          <div className="store-setup-summary">
            <b>{form.name}</b>
            <span>{form.category} · {form.city}</span>
            <span>{form.phone}</span>
          </div>
          <p className="store-setup-note">
            Vos informations sont maintenant sauvegardées dans Supabase.
          </p>
          <button
            className="store-setup-primary"
            onClick={() => onBack?.()}
          >
            Retour à mon espace <ArrowRight size={18} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="store-setup-page">
      <div className="store-setup-top">
        <button
          className="store-setup-back"
          type="button"
          onClick={onBack}
        >
          <ArrowLeft size={18} /> Retour
        </button>
        <div className="store-setup-progress"><span /></div>
        <span className="store-setup-step">ÉTAPE 1 SUR 1</span>
      </div>

      <div className="store-setup-layout">
        <div className="store-setup-intro">
          <div className="store-setup-brand-icon">
            <Store size={26} />
          </div>
          <span className="store-setup-kicker">VOTRE ESPACE MARCHAND</span>
          <h1>{initialStore ? 'Modifions votre' : 'Créons votre'}<br /><em>boutique.</em></h1>
          <p>
            Présentez votre activité aux clients et préparez votre vitrine
            sur GestiPro.
          </p>
          <div className="store-setup-benefit">
            <CheckCircle2 size={17} /> Une boutique à votre nom
          </div>
          <div className="store-setup-benefit">
            <CheckCircle2 size={17} /> Vos produits réunis au même endroit
          </div>
          <div className="store-setup-benefit">
            <CheckCircle2 size={17} /> Un espace conçu pour le commerce local
          </div>
        </div>

        <form className="store-setup-form" onSubmit={submit}>
          <div className="store-setup-form-heading">
            <h2>Informations de la boutique</h2>
            <p>Les champs marqués d'un * sont obligatoires.</p>
          </div>

          <label className="store-setup-field">
            <span><Store size={16} /> Nom de la boutique *</span>
            <input
              value={form.name}
              onChange={e => update('name', e.target.value)}
              required
              maxLength={70}
              placeholder="Ex. : Chez Awa"
            />
          </label>

          <label className="store-setup-field">
            <span><Tag size={16} /> Catégorie *</span>
            <select
              value={form.category}
              onChange={e => update('category', e.target.value)}
              required
            >
              <option value="">Choisir une catégorie</option>
              {categories.map(category => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </label>

          <label className="store-setup-field">
            <span><Phone size={16} /> Téléphone de contact *</span>
            <input
              type="tel"
              value={form.phone}
              onChange={e => update('phone', e.target.value)}
              required
              placeholder="+225 07 00 00 00 00"
            />
          </label>

          <label className="store-setup-field">
            <span><MapPin size={16} /> Ville *</span>
            <input
              value={form.city}
              onChange={e => update('city', e.target.value)}
              required
              maxLength={60}
              placeholder="Ex. : Abidjan"
            />
          </label>

          <div className="store-setup-field">
            <span>Couleur des factures</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <input
                type="color"
                value={invoiceColor}
                onChange={e => setInvoiceColor(e.target.value)}
                aria-label="Choisir la couleur des factures"
                style={{ width: '64px', height: '44px', padding: '4px', cursor: 'pointer' }}
              />
              <span>{invoiceColor.toUpperCase()}</span>
            </div>
            <small>Cette couleur sera utilisée sur vos factures PDF.</small>
          </div>

          <div className="store-setup-field">
            <span>Logo de la boutique</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={chooseLogo}
            />
            <small>PNG, JPEG ou WEBP — 2 Mo maximum.</small>
            {logoPreview && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '8px', marginTop: '10px' }}>
                <img
                  src={logoPreview}
                  alt="Aperçu du logo de la boutique"
                  style={{ maxWidth: '140px', maxHeight: '100px', objectFit: 'contain' }}
                />
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setLogoFile(null);
                    setLogoPreview('');
                    setRemoveLogo(true);
                  }}
                >
                  Supprimer le logo
                </button>
              </div>
            )}
          </div>

          <label className="store-setup-field">
            <span><FileText size={16} /> Présentation de la boutique</span>
            <textarea
              value={form.description}
              onChange={e => update('description', e.target.value)}
              maxLength={300}
              rows={4}
              placeholder="Décrivez en quelques mots vos produits ou votre activité..."
            />
            <small>{form.description.length}/300 caractères</small>
          </label>

          {error && (
            <div className="store-setup-error" role="alert">
              {error}
            </div>
          )}

          <div className="store-setup-form-footer">
            <span>Vous pourrez modifier ces informations plus tard.</span>
            <button
              className="store-setup-primary"
              type="submit"
              disabled={busy}
            >
              {busy ? (
                <> <LoaderCircle className="spin" size={18} /> Enregistrement… </>
              ) : (
                <>{initialStore ? 'Enregistrer les modifications' : 'Créer ma boutique'} <ArrowRight size={18} /></>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
