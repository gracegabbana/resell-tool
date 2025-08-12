import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'edge';

type GenerateBody = {
  notes: string;
  images: string[]; // data URLs
  trends: Record<string, string[]>;
};

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as GenerateBody;
    const { notes, images, trends } = body;

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ error: 'Missing OPENAI_API_KEY' }, { status: 500 });
    }
    if (!images || images.length < 1) {
      return NextResponse.json({ error: 'At least one image must be uploaded.' }, { status: 400 });
    }

    const trending = {
      depop: trends?.depop || [],
      ebay: trends?.ebay || [],
      poshmark: trends?.poshmark || [],
      mercari: trends?.mercari || []
    };

    const content: any[] = [
      { type: 'text', text:
`You are a world-class listing generator for secondhand fashion. Return JSON ONLY.

Primary goals:
- Save the seller time
- Maximize profit
- Use trending categories FIRST (from the attached lists) when composing titles and tags

Input:
Notes (can be blank): ${notes || '(none)'}
Trending tags to prioritize by platform:
- Depop: ${trending.depop.join(', ')}
- eBay: ${trending.ebay.join(', ')}
- Poshmark: ${trending.poshmark.join(', ')}
- Mercari: ${trending.mercari.join(', ')}

What to analyze from the photos:
brand, item type, silhouette, materials, era, notable details, color/pattern, wear/condition clues.

Output requirements:
- Platforms: depop, ebay, poshmark, mercari
- For EACH platform output:
  title (<=80 chars, no emojis, put highest-impact/trending terms early),
  intro (1-3 sentences, conversion-focused),
  details (bullet-like lines; call out flaws neutrally),
  tags (10-20 terms mixing trends + categorical tags relevant to that platform),
  hashtags (10-15, no emojis)
- Also provide a compact 'searchQuery' string appropriate for eBay sold comps (brand + item + top attributes).

JSON shape:
{
  "platforms": {
    "depop": { "title": "", "intro": "", "details": "", "tags": [], "hashtags": [] },
    "ebay":  { "title": "", "intro": "", "details": "", "tags": [], "hashtags": [] },
    "poshmark": { "title": "", "intro": "", "details": "", "tags": [], "hashtags": [] },
    "mercari": { "title": "", "intro": "", "details": "", "tags": [], "hashtags": [] }
  },
  "searchQuery": "brand item material style color size etc"
}`
      }
    ];
    for (const url of images.slice(0, 10)) {
      content.push({ type: 'image_url', image_url: { url } as any });
    }

    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        temperature: 0.6,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'You generate impeccable, platform-optimized secondhand fashion listings.' },
          { role: 'user', content }
        ]
      })
    });

    if (!resp.ok) {
      const text = await resp.text();
      return NextResponse.json({ error: text }, { status: 500 });
    }
    const data = await resp.json();
    const contentOut = data?.choices?.[0]?.message?.content || '{}';
    const parsed = JSON.parse(contentOut);

    return NextResponse.json(parsed);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Unknown error' }, { status: 500 });
  }
}
