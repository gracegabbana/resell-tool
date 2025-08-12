import { NextRequest, NextResponse } from 'next/server';
export const runtime = 'edge';

function percentile(arr: number[], p: number) {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a,b)=>a-b);
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx), hi = Math.ceil(idx);
  if (lo === hi) return Math.round(sorted[lo]);
  const h = idx - lo;
  return Math.round(sorted[lo] * (1 - h) + sorted[hi] * h);
}

export async function POST(req: NextRequest) {
  try {
    const { notes, searchQuery } = await req.json();
    if (!process.env.EBAY_APP_ID) {
      return NextResponse.json({ error: 'Missing EBAY_APP_ID' }, { status: 500 });
    }
    const openaiKey = process.env.OPENAI_API_KEY;
    let query = (searchQuery || '').trim();

    // If no searchQuery, ask the model to craft one from notes
    if (!query) {
      if (!openaiKey) return NextResponse.json({ error: 'Missing OPENAI_API_KEY for query building' }, { status: 500 });
      const build = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: 'Craft compact eBay sold-comps queries for fashion items.' },
            { role: 'user', content: `Notes: ${notes || '(none)'}
Return JSON: {"query": "brand item material style color size"} (no markdown).` }
          ]
        })
      });
      const j = await build.json();
      try { query = JSON.parse(j.choices[0].message.content).query; } catch {}
      if (!query) query = (notes || '').slice(0, 120);
    }

    const params = new URLSearchParams({
      'OPERATION-NAME': 'findCompletedItems',
      'SERVICE-VERSION': '1.13.0',
      'SECURITY-APPNAME': process.env.EBAY_APP_ID,
      'RESPONSE-DATA-FORMAT': 'JSON',
      'REST-PAYLOAD': 'true',
      'keywords': query,
      'paginationInput.entriesPerPage': '100',
      'itemFilter(0).name': 'SoldItemsOnly',
      'itemFilter(0).value': 'true',
      'GLOBAL-ID': 'EBAY-US'
    });
    const url = 'https://svcs.ebay.com/services/search/FindingService/v1?' + params.toString();
    const resp = await fetch(url);
    if (!resp.ok) {
      const t = await resp.text();
      return NextResponse.json({ error: t }, { status: 500 });
    }
    const data = await resp.json();
    const items = data?.findCompletedItemsResponse?.[0]?.searchResult?.[0]?.item || [];
    const totals: number[] = [];
    for (const it of items) {
      const priceStr = it?.sellingStatus?.[0]?.currentPrice?.[0]?.__value__;
      const cur = it?.sellingStatus?.[0]?.currentPrice?.[0]?.['@currencyId'];
      if (!priceStr || cur !== 'USD') continue;
      const price = parseFloat(priceStr);
      let ship = 0;
      const sCost = it?.shippingInfo?.[0]?.shippingServiceCost?.[0]?.__value__;
      const sCur = it?.shippingInfo?.[0]?.shippingServiceCost?.[0]?.['@currencyId'];
      if (sCost && sCur === 'USD') ship = parseFloat(sCost);
      const total = price + (isNaN(ship) ? 0 : ship);
      if (!isNaN(total) && total > 0) totals.push(total);
    }

    const sampleCount = totals.length;
    const res = {
      query,
      sampleCount,
      quickSale: percentile(totals, 0.25),
      median: percentile(totals, 0.5),
      rightBuyer: percentile(totals, 0.9)
    };
    return NextResponse.json(res);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Unknown error' }, { status: 500 });
  }
}
