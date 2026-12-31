BEGIN;
-- =====================================================
-- GestiPro : schema initial de la base de donnees
-- Projet neuf - tables principales
-- =====================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. BOUTIQUES
CREATE TABLE IF NOT EXISTS public.stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT 'Abidjan',
  description text NOT NULL DEFAULT '',
  logo_url text,
  invoice_color text NOT NULL DEFAULT '#16a34a',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. PRODUITS
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL DEFAULT '',
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  purchase_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
  selling_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
  alert_threshold integer NOT NULL DEFAULT 0 CHECK (alert_threshold >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. CLIENTS
CREATE TABLE IF NOT EXISTS public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. VENTES
CREATE TABLE IF NOT EXISTS public.sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sale_number text NOT NULL,
  client_name text NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  status text NOT NULL DEFAULT 'Terminée',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, sale_number)
);

-- 5. LIGNES DE VENTE
CREATE TABLE IF NOT EXISTS public.sale_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sale_id uuid NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0),
  unit_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  line_total numeric(12,2) NOT NULL CHECK (line_total >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. DETTES CLIENTS
CREATE TABLE IF NOT EXISTS public.client_debts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  description text NOT NULL,
  amount_due numeric(12,2) NOT NULL CHECK (amount_due > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. PAIEMENTS CLIENTS
CREATE TABLE IF NOT EXISTS public.client_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  debt_id uuid NOT NULL REFERENCES public.client_debts(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  note text NOT NULL DEFAULT '',
  paid_at timestamptz NOT NULL DEFAULT now()
);

-- 8. DEPENSES
CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  description text NOT NULL,
  category text NOT NULL DEFAULT '',
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 9. FACTURES
CREATE TABLE IF NOT EXISTS public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE RESTRICT,
  invoice_number text NOT NULL,
  issue_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date,
  status text NOT NULL DEFAULT 'En attente',
  subtotal numeric(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  total numeric(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, invoice_number)
);

-- 10. LIGNES DE FACTURE
CREATE TABLE IF NOT EXISTS public.invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  description text NOT NULL,
  quantity numeric(12,2) NOT NULL CHECK (quantity > 0),
  unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0),
  unit_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  line_total numeric(12,2) NOT NULL CHECK (line_total >= 0)
);

-- Index pour accélérer les recherches par propriétaire
CREATE INDEX IF NOT EXISTS idx_products_owner ON public.products(owner_id);
CREATE INDEX IF NOT EXISTS idx_sales_owner_created ON public.sales(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON public.sale_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_clients_owner ON public.clients(owner_id);
CREATE INDEX IF NOT EXISTS idx_debts_owner_client ON public.client_debts(owner_id, client_id);
CREATE INDEX IF NOT EXISTS idx_payments_owner_debt ON public.client_payments(owner_id, debt_id);
CREATE INDEX IF NOT EXISTS idx_expenses_owner_date ON public.expenses(owner_id, expense_date);
CREATE INDEX IF NOT EXISTS idx_invoices_owner_created ON public.invoices(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON public.invoice_items(invoice_id);


-- =====================================================
-- SECURITE : ROW LEVEL SECURITY
-- Chaque utilisateur accede uniquement a ses donnees
-- =====================================================

ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_debts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

-- STORES
DROP POLICY IF EXISTS stores_owner_policy ON public.stores;
CREATE POLICY stores_owner_policy ON public.stores
FOR ALL TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (owner_id = (SELECT auth.uid()));

-- PRODUCTS
DROP POLICY IF EXISTS products_owner_policy ON public.products;
CREATE POLICY products_owner_policy ON public.products
FOR ALL TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (owner_id = (SELECT auth.uid()));

-- CLIENTS
DROP POLICY IF EXISTS clients_owner_policy ON public.clients;
CREATE POLICY clients_owner_policy ON public.clients
FOR ALL TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (owner_id = (SELECT auth.uid()));

-- SALES
DROP POLICY IF EXISTS sales_owner_policy ON public.sales;
CREATE POLICY sales_owner_policy ON public.sales
FOR ALL TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (owner_id = (SELECT auth.uid()));

-- SALE ITEMS
DROP POLICY IF EXISTS sale_items_owner_policy ON public.sale_items;
CREATE POLICY sale_items_owner_policy ON public.sale_items
FOR ALL TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (owner_id = (SELECT auth.uid()));

-- CLIENT DEBTS
DROP POLICY IF EXISTS client_debts_owner_policy ON public.client_debts;
CREATE POLICY client_debts_owner_policy ON public.client_debts
FOR ALL TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (owner_id = (SELECT auth.uid()));

-- CLIENT PAYMENTS
DROP POLICY IF EXISTS client_payments_owner_policy ON public.client_payments;
CREATE POLICY client_payments_owner_policy ON public.client_payments
FOR ALL TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (owner_id = (SELECT auth.uid()));

-- EXPENSES
DROP POLICY IF EXISTS expenses_owner_policy ON public.expenses;
CREATE POLICY expenses_owner_policy ON public.expenses
FOR ALL TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (owner_id = (SELECT auth.uid()));

-- INVOICES
DROP POLICY IF EXISTS invoices_owner_policy ON public.invoices;
CREATE POLICY invoices_owner_policy ON public.invoices
FOR ALL TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (owner_id = (SELECT auth.uid()));

-- INVOICE ITEMS
DROP POLICY IF EXISTS invoice_items_owner_policy ON public.invoice_items;
CREATE POLICY invoice_items_owner_policy ON public.invoice_items
FOR ALL TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (owner_id = (SELECT auth.uid()));


-- =====================================================
-- FONCTION DE VENTE AVEC MISE A JOUR DU STOCK
-- =====================================================

CREATE OR REPLACE FUNCTION public.create_sale_with_stock(
  p_client_name text,
  p_product_id uuid,
  p_quantity integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_product public.products%ROWTYPE;
  v_sale_id uuid;
  v_sale_number text;
  v_amount numeric(12,2);
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Utilisateur non authentifie.'
    );
  END IF;

  IF p_client_name IS NULL OR btrim(p_client_name) = '' THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Le nom du client est obligatoire.'
    );
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'La quantite doit etre superieure a zero.'
    );
  END IF;

  SELECT *
  INTO v_product
  FROM public.products
  WHERE id = p_product_id
    AND owner_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Produit introuvable.'
    );
  END IF;

  IF v_product.quantity < p_quantity THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Stock insuffisant.'
    );
  END IF;

  v_amount := v_product.selling_price * p_quantity;

  v_sale_number :=
    'VTE-' ||
    to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS') ||
    '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  INSERT INTO public.sales (
    owner_id,
    sale_number,
    client_name,
    amount,
    status
  )
  VALUES (
    v_user_id,
    v_sale_number,
    btrim(p_client_name),
    v_amount,
    'Terminée'
  )
  RETURNING id INTO v_sale_id;

  INSERT INTO public.sale_items (
    owner_id,
    sale_id,
    product_id,
    product_name,
    quantity,
    unit_price,
    unit_cost,
    line_total
  )
  VALUES (
    v_user_id,
    v_sale_id,
    v_product.id,
    v_product.name,
    p_quantity,
    v_product.selling_price,
    v_product.purchase_price,
    v_amount
  );

  UPDATE public.products
  SET quantity = quantity - p_quantity,
      updated_at = now()
  WHERE id = v_product.id
    AND owner_id = v_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'sale_id', v_sale_id,
    'sale_number', v_sale_number,
    'amount', v_amount
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_sale_with_stock(text, uuid, integer)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_sale_with_stock(text, uuid, integer)
TO authenticated;


-- =====================================================
-- STOCKAGE DES LOGOS DE BOUTIQUE
-- =====================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('store-logos', 'store-logos', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public can view store logos"
ON storage.objects;

CREATE POLICY "Public can view store logos"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'store-logos');

DROP POLICY IF EXISTS "Users can upload their own store logos"
ON storage.objects;

CREATE POLICY "Users can upload their own store logos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'store-logos'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);


-- =====================================================
-- INTEGRITE : RELATIONS ENTRE DONNEES DU MEME PROPRIETAIRE
-- =====================================================

-- Identifiants composites necessaires aux relations
ALTER TABLE public.clients
ADD CONSTRAINT clients_id_owner_unique UNIQUE (id, owner_id);

ALTER TABLE public.sales
ADD CONSTRAINT sales_id_owner_unique UNIQUE (id, owner_id);

ALTER TABLE public.products
ADD CONSTRAINT products_id_owner_unique UNIQUE (id, owner_id);

ALTER TABLE public.invoices
ADD CONSTRAINT invoices_id_owner_unique UNIQUE (id, owner_id);

ALTER TABLE public.client_debts
ADD CONSTRAINT debts_id_owner_unique UNIQUE (id, owner_id);

-- Dette : client et proprietaire doivent correspondre
ALTER TABLE public.client_debts
ADD CONSTRAINT debts_client_owner_fk
FOREIGN KEY (client_id, owner_id)
REFERENCES public.clients(id, owner_id)
ON DELETE CASCADE;

-- Paiement : dette et proprietaire doivent correspondre
ALTER TABLE public.client_payments
ADD CONSTRAINT payments_debt_owner_fk
FOREIGN KEY (debt_id, owner_id)
REFERENCES public.client_debts(id, owner_id)
ON DELETE CASCADE;

-- Facture : client et proprietaire doivent correspondre
ALTER TABLE public.invoices
ADD CONSTRAINT invoices_client_owner_fk
FOREIGN KEY (client_id, owner_id)
REFERENCES public.clients(id, owner_id)
ON DELETE RESTRICT;

-- Ligne de vente : vente et proprietaire doivent correspondre
ALTER TABLE public.sale_items
ADD CONSTRAINT sale_items_sale_owner_fk
FOREIGN KEY (sale_id, owner_id)
REFERENCES public.sales(id, owner_id)
ON DELETE CASCADE;

-- Ligne de vente : produit et proprietaire doivent correspondre
ALTER TABLE public.sale_items
ADD CONSTRAINT sale_items_product_owner_fk
FOREIGN KEY (product_id, owner_id)
REFERENCES public.products(id, owner_id)
ON DELETE SET NULL (product_id);

-- Ligne de facture : facture et proprietaire doivent correspondre
ALTER TABLE public.invoice_items
ADD CONSTRAINT invoice_items_invoice_owner_fk
FOREIGN KEY (invoice_id, owner_id)
REFERENCES public.invoices(id, owner_id)
ON DELETE CASCADE;

-- Ligne de facture : produit et proprietaire doivent correspondre
ALTER TABLE public.invoice_items
ADD CONSTRAINT invoice_items_product_owner_fk
FOREIGN KEY (product_id, owner_id)
REFERENCES public.products(id, owner_id)
ON DELETE SET NULL (product_id);

COMMIT;
