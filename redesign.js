// Roomora: edit the user's uploaded empty-room photo with OpenAI Images API.
// The original uploaded image is sent as the edit reference; the frontend keeps the before/after slider.
const STYLES = {
  'مودرن': 'modern contemporary, clean lines, elegant neutral colors, practical furniture',
  'دافي': 'warm cozy Scandinavian, natural wood, soft textiles, earthy beige tones',
  'بوهو': 'bohemian, natural rattan, layered textiles, indoor plants, warm handmade details',
  'مينيمال': 'minimalist, uncluttered, functional furniture, calm neutral palette'
};
const ROOMS = {
  'أوضة معيشة': 'living room',
  'أوضة نوم': 'bedroom',
  'أوضة سفرة': 'dining room',
  'أوضة مكتب': 'home office',
  'أوضة أطفال': "children's room"
};

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'مفتاح OpenAI غير مضاف في إعدادات Vercel (OPENAI_API_KEY)' });

  const { image, style, room } = req.body || {};
  if (typeof image !== 'string' || !/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(image)) {
    return res.status(400).json({ error: 'ارفعي صورة واضحة للأوضة الأول (JPG أو PNG أو WebP).' });
  }
  if (image.length > 6_000_000) {
    return res.status(413).json({ error: 'الصورة كبيرة قوي. جرّب صورة أصغر.' });
  }
  if (!STYLES[style] || !ROOMS[room]) {
    return res.status(400).json({ error: 'اختاري نوع الأوضة والستايل من الاختيارات.' });
  }

  const prompt = `Edit the provided photograph of an EMPTY ${ROOMS[room]}. This is an interior-design photo edit, NOT a request to invent a different room. Furnish and decorate THIS EXACT ROOM in the ${STYLES[style]} style. Add realistic, correctly scaled furniture, rugs, curtains if appropriate, lamps, artwork and tasteful accessories, arranged naturally for the visible floor plan. CRITICAL PRESERVATION RULES: keep the exact same room architecture and geometry; preserve the original walls, wall colors unless a very subtle finish is needed, ceiling, floor, windows, doors, columns, built-ins, outlets, and all architectural details; preserve the exact camera position, perspective, lens view, framing, and lighting direction. Do not move, resize, add, or remove windows or doors. Do not change the room dimensions or viewpoint. Do not crop or rotate the photo. The result must look like a believable professional photograph of the SAME room after furnishing, photorealistic materials, natural shadows, coherent interior styling. No people, no text, no watermark.`;

  try {
    // The Images Edits API accepts base64 data URLs as image_url input.
    const response = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-image-2.6-sunburst',
        images: [{ image_url: image }],
        prompt,
        quality: 'medium',
        size: 'auto',
        output_format: 'jpeg'
      })
    });

    const data = await response.json();
    if (!response.ok) {
      const message = data?.error?.message || 'OpenAI لم يتمكن من تعديل الصورة.';
      return res.status(response.status).json({ error: message });
    }

    const base64 = data?.data?.[0]?.b64_json;
    if (!base64) return res.status(502).json({ error: 'OpenAI لم يُرجع صورة. جرّبي صورة أصغر أو بصيغة JPG.' });

    return res.status(200).json({ url: `data:image/jpeg;base64,${base64}` });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'حدث خطأ أثناء تعديل الصورة.' });
  }
};
