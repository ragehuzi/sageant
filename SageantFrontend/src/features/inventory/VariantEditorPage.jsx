import { navigate } from '@/shared/lib/nav.jsx'
import { setFlash } from '@/shared/components/ui/UiParts.jsx'
import VariantForm from './VariantForm.jsx'

// Full form to create a variant (/inventory/variants/new, optionally ?product=5) or edit one
// (/inventory/variants/edit?product=5&id=12). Here the product is chosen from a list.
export default function VariantEditorPage({ productId, variantId }) {
  const back = () => navigate('/inventory/variants')
  return (
    <div className="inv-tab">
      <VariantForm
        productId={variantId != null ? productId : undefined}
        variantId={variantId}
        onCreated={(v, product) => {
          setFlash('Variant created. You can add up to 5 images below.')
          navigate(`/inventory/variants/edit?product=${v.productId}&id=${v.variantId}`, { replace: true })
        }}
        onSaved={(v) => {
          setFlash(`${v.title || v.sku} saved.`)
          back()
        }}
        onDeleted={(v) => {
          setFlash(`${v.title || v.sku} deleted.`)
          back()
        }}
        onClose={back}
      />
    </div>
  )
}
