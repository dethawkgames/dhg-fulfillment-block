import "@shopify/ui-extensions/preact";
import { render } from "preact";
import { useState, useEffect } from "preact/hooks";

const API_BASE = "https://dhg-bin-tracker-app.vercel.app";

export default async () => {
  render(<Extension />, document.body);
};

function supplierTone(source) {
  if (source === 'Asmodee' || source === 'Universal Dist') return 'info';
  return 'warning'; // ACDD (or unmapped) - not a guaranteed match, flagged for visibility
}

function preorderTone(daysUntil) {
  if (daysUntil < 0) return 'critical';
  if (daysUntil <= 7) return 'warning';
  return 'attention';
}

function preorderLabel(info) {
  if (info.daysUntil < 0) return `Preorder - release date passed (${info.releaseDate})`;
  if (info.daysUntil === 0) return `Preorder - releases today`;
  return `Preorder - releases in ${info.daysUntil}d (${info.releaseDate})`;
}

function Extension() {
  const { data } = shopify;
  const orderId = data?.selected?.[0]?.id;

  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      setError("No order context found.");
      return;
    }

    let active = true;
    setLoading(true);

    fetch(`${API_BASE}/api/order-bin-info?orderId=${encodeURIComponent(orderId)}`)
      .then(res => {
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        return res.json();
      })
      .then(result => {
        if (active) {
          setInfo(result);
          setLoading(false);
        }
      })
      .catch(err => {
        if (active) {
          setError(err.message);
          setLoading(false);
        }
      });

    return () => { active = false; };
  }, [orderId]);

  if (loading) {
    return (
      <s-admin-block heading="DHG Fulfillment Info">
        <s-stack direction="inline" gap="small" alignItems="center">
          <s-spinner size="small" />
          <s-text>Loading bin locations...</s-text>
        </s-stack>
      </s-admin-block>
    );
  }

  if (error) {
    return (
      <s-admin-block heading="DHG Fulfillment Info">
        <s-text tone="critical">{error}</s-text>
      </s-admin-block>
    );
  }

  return (
    <s-admin-block heading="DHG Fulfillment Info">
      <s-stack direction="block" gap="base">

        {info.dhgStatus && (
          <s-stack direction="inline" gap="small" alignItems="center">
            <s-text fontWeight="bold">Status:</s-text>
            <s-badge tone="info">{info.dhgStatus}</s-badge>
          </s-stack>
        )}

        <s-stack direction="block" gap="small-300">
          <s-text fontWeight="bold">Bin Locations &amp; Supplier</s-text>
          {info.lineItems.map((item, i) => (
            <s-stack direction="inline" gap="small" alignItems="center" key={i}>
              <s-text>{item.title}</s-text>
              {item.locations.length === 0 && (
                <s-badge tone="warning">Not in bins</s-badge>
              )}
              {item.locations.map((loc, j) => (
                <s-badge key={j} tone={loc.binNumber === "shelf" ? "attention" : "neutral"}>
                  {loc.binNumber === "shelf" ? "Shelf" : `Bin ${loc.binNumber}`} ×{loc.quantity}
                </s-badge>
              ))}
              {item.supplierSource && (
                <s-badge tone={supplierTone(item.supplierSource)}>
                  {item.supplierSource}
                </s-badge>
              )}
              {item.preorderInfo && (
                <s-badge tone={preorderTone(item.preorderInfo.daysUntil)}>
                  {preorderLabel(item.preorderInfo)}
                </s-badge>
              )}
            </s-stack>
          ))}
        </s-stack>

        <s-stack direction="inline" gap="small" alignItems="center">
          <s-text fontWeight="bold">Fulfillment readiness:</s-text>
          {info.allItemsInBins ? (
            <s-badge tone="success">Ready to pick from bins</s-badge>
          ) : (
            <s-badge tone="warning">Some items not in bins</s-badge>
          )}
        </s-stack>

      </s-stack>
    </s-admin-block>
  );
}
