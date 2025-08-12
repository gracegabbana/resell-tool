'use client';
import { useEffect, useMemo, useState } from 'react';

type PricingOut = { quickSale: number; median: number; rightBuyer: number; sampleCount: number; query: string };
type PlatformBlock = {
  title: string; intro: string; details: string;
  tags: string[]; hashtags: string[]; pricing?: { price: number; listHigh: number; minAccept: number };
};
type GenOut = {
  platforms: Record<'depop'|'ebay'|'poshmark'|'mercari', PlatformBlock>;
  searchQuery?: string;
};

export default function Home() {
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [trends, setTrends] = useState<Record<string,string[]>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<GenOut | null>(null);
  const [pricing, setPricing] = useState<PricingOut | null>(null);

  useEffect(() => {
    fetch('/trends.json').then(r=>r.json()).then(setTrends).catch(()=>{});
  }, []);

  function onFilesSelected(list: FileList | null) {
    if (!list) return;
    const arr = Array.from(list).slice(0, 10);
    setFiles(arr);
    const readers = arr.map(f => new Promise<string>((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result));
      fr.readAsDataURL(f);
    }));
    Promise.all(readers).then(setPreviews);
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (files.length < 1) {
      setError('Please upload at least 1 image (up to 10).');
      return;
    }
    setLoading(true);
    setResult(null);
    setPricing(null);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          notes,
          images: previews, // data URLs
          trends
        })
      });
      const data: GenOut = await res.json();
      if (!res.ok) throw new Error((data as any)?.error || 'Failed to generate listings');
      setResult(data);

      // Now fetch comps (use searchQuery if provided)
      const comps = await fetch('/api/comps', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ notes, searchQuery: data.searchQuery || '' })
      });
      const compData: PricingOut | any = await comps.json();
      if (comps.ok) setPricing(compData);
    } catch (err: any) {
      setError(err?.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  function copyText(txt: string) {
    navigator.clipboard.writeText(txt);
  }

  const layout: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 };
  const card: React.CSSProperties = { border: '1px solid #e5e7eb', borderRadius: 16, padding: 16, background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.04)' };
  const label: React.CSSProperties = { fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5, color: '#6b7280', marginBottom: 6 };
  const pre: React.CSSProperties = { whiteSpace: 'pre-wrap', fontSize: 14, background: '#f9fafb', padding: 10, borderRadius: 10 };
  const btn: React.CSSProperties = { background: '#111827', color: 'white', border: 0, padding: '10px 14px', borderRadius: 10, cursor: 'pointer' };
  const lightBtn: React.CSSProperties = { background: '#e5e7eb', color: '#111827', border: 0, padding: '8px 12px', borderRadius: 8, cursor: 'pointer' };

  return (
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: 24, fontFamily: 'ui-sans-serif, system-ui, -apple-system' }}>
      <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>Resale Listing Generator</h1>
      <p style={{ marginTop: 6, color: '#4b5563' }}>Drop quick notes + 1–10 photos. Get platform-ready SEO titles, descriptions, and a pricing range based on sold eBay comps.</p>

      <form onSubmit={handleGenerate} style={{ marginTop: 18 }}>
        <div style={layout}>
          <div style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: 600 }}>Item Notes</div>
              <div style={{ fontSize: 12, color: '#6b7280' }}>Optional</div>
            </div>
            <textarea
              placeholder={'Type of item, brand, size, condition, materials, era, measurements, flaws...'}
              value={notes}
              onChange={e=>setNotes(e.target.value)}
              style={{ width: '100%', minHeight: 160, marginTop: 8, borderRadius: 12, border: '1px solid #e5e7eb', padding: 12 }}
            />
          </div>

          <div style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: 600 }}>Upload Photos</div>
              <div style={{ fontSize: 12, color: '#6b7280' }}>1–10 images</div>
            </div>
            <input
              type="file" accept="image/*" multiple
              onChange={e=>onFilesSelected(e.target.files)}
              style={{ marginTop: 10 }}
            />
            {previews.length > 0 &&
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, marginTop: 12 }}>
                {previews.map((src, i) => (
                  <img key={i} src={src} alt={'preview '+(i+1)} style={{ width: '100%', height: 90, objectFit: 'cover', borderRadius: 10, border: '1px solid #e5e7eb' }} />
                ))}
              </div>
            }
          </div>
        </div>

        <div style={{ marginTop: 16, display: 'flex', gap: 12, alignItems: 'center' }}>
          <button type="submit" disabled={loading || files.length < 1} style={btn}>
            {loading ? 'Working…' : 'Generate Listings + Pricing'}
          </button>
          {error && <span style={{ color: '#b00020' }}>{error}</span>}
        </div>
      </form>

      {pricing && (
        <div style={{ ...card, marginTop: 20 }}>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>Suggested Pricing (sold eBay comps)</div>
          <div style={{ fontSize: 13, color: '#374151' }}>Query: <span style={{ fontFamily: 'monospace' }}>{pricing.query}</span> • Samples: {pricing.sampleCount}</div>
          <div style={{ display: 'flex', gap: 16, marginTop: 10, flexWrap: 'wrap' }}>
            <div style={{ ...card, padding: 12 }}><div style={label}>Quick Sale</div><div style={{ fontSize: 20, fontWeight: 700 }}>${pricing.quickSale}</div></div>
            <div style={{ ...card, padding: 12 }}><div style={label}>Median</div><div style={{ fontSize: 20, fontWeight: 700 }}>${pricing.median}</div></div>
            <div style={{ ...card, padding: 12 }}><div style={label}>Right Buyer</div><div style={{ fontSize: 20, fontWeight: 700 }}>${pricing.rightBuyer}</div></div>
          </div>
        </div>
      )}

      {result && (
        <div style={{ marginTop: 20, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          {(['depop','ebay','poshmark','mercari'] as const).map((p) => {
            const block = result.platforms[p];
            const text = [
              block.title,'',
              block.intro,'',
              block.details,'',
              'Trending Style Tags & Categories:', block.tags.join(', '),'',
              'Hashtags:', block.hashtags.join(' ')
            ].join('\n');
            return (
              <div key={p} style={card}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <div style={{ fontWeight: 700, textTransform: 'capitalize' }}>{p}</div>
                  <button onClick={()=>copyText(text)} style={lightBtn}>Copy</button>
                </div>
                <div style={{ marginTop: 10 }}>
                  <div style={label}>SEO-Optimized Title</div>
                  <pre style={pre}>{block.title}</pre>
                  <div style={label}>Intro Paragraph</div>
                  <pre style={pre}>{block.intro}</pre>
                  <div style={label}>Details</div>
                  <pre style={pre}>{block.details}</pre>
                  <div style={label}>Trending Style Tags & Categories</div>
                  <pre style={pre}>{block.tags.join(', ')}</pre>
                  <div style={label}>Hashtags</div>
                  <pre style={pre}>{block.hashtags.join(' ')}</pre>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ marginTop: 24, color: '#6b7280', fontSize: 12 }}>
        Titles aim for ~80 chars. No emojis. Tool prioritizes current trending categories from <code>trends.json</code>.
      </div>
    </main>
  );
}
