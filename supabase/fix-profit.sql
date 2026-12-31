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
