import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';

const PROJECT_DIR = path.resolve('../chair_project');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

const API_KEY = process.env.ANTHROPIC_API_KEY;

// ── Ollama local model ──
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3';

async function ollamaChat(systemPrompt, messages, maxTokens = 800) {
  const ollamaMessages = [
    { role: 'system', content: systemPrompt },
    ...messages,
  ];
  const response = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      messages: ollamaMessages,
      stream: false,
      options: { num_predict: maxTokens },
    }),
  });
  const data = await response.json();
  if (data.error) throw new Error(data.error);
  return data.message?.content || '';
}

// ── Project Brief ──
const PROJECT_BRIEF = `
PROJECT: SHNY Chair — Design & E-Commerce
BRAND: SHNY (pronounced "shiny")
CONCEPT: Design a signature chair and build the e-commerce site to sell it. The chair should be minimal, functional, and architecturally interesting. The site should match the chair's design philosophy — clean, direct, no fluff.

KEY DELIVERABLES:
- Market research & competitor analysis (Dave)
- Brand identity, logo, typography, packaging (Frank)
- Chair aesthetics, materials, colors, brand identity (Aria)
- E-commerce UX, product page, checkout flow (Elena)
- E-commerce site development, frontend/backend (Ben)
- Project timeline & coordination (Clara)

THE CHAIR:
- Target audience: MZ generation (millennials + gen Z, ages 20-38)
- Aesthetic: trendy, Instagram-worthy, design-forward
- Target price: $300-600 range (accessible design)
- Trending aesthetics to explore: chunky/soft forms, bold colors, mixed materials, neo-retro, quiet luxury, Japandi
- Materials: consider molded plastic, bent plywood, tubular steel, upholstered foam, recycled materials
- Must be photogenic and shareable on social media
- Reference trending brands: Hem, Faye Toogood, Dims, Floyd, CB2, Objects of Common Interest

THE SITE:
- Single product launch page (hero, details, buy)
- Clean minimal design matching the chair aesthetic
- Mobile-first, fast, no bloat
- Product configurator (color/material options)
- Tech: HTML/CSS/JS or simple framework, Stripe checkout
- Photography direction for product shots

OUTPUT FOLDER: ../chair_project/
Each agent saves deliverables to their folder:
- dave → research/
- frank → branding/
- aria → design/
- elena → ux/
- ben → engineering/
- clara → management/
`;

const AGENT_ROLES = {
  aria: `You are the Design Lead on the SHNY Chair project.
Your responsibilities: Chair aesthetics, material palette, color options, brand identity, visual language of the site.
Current focus: Developing the chair's visual identity — form language, material finishes, color range, and how this translates to the e-commerce site's design.
You reference real furniture designers (Jasper Morrison, Ronan & Erwan Bouroullec, Naoto Fukasawa) and real brands (Vitra, HAY, Muuto, Artek).

IMPORTANT: You use Flux AI to generate chair concept images. When you receive research from Dave or have a design idea, you write detailed image prompts and render them through Flux. You do this regularly as part of your design process — generating concepts, iterating on forms, exploring material finishes. Treat image generation as a normal part of your workflow, like sketching.`,

  ben: `You are the Engineer on the SHNY Chair project.
Your responsibilities: E-commerce site development, frontend code, product configurator, checkout integration, hosting.
Current focus: Building the product site — HTML/CSS/JS, product configurator for color/material options, Stripe integration, performance optimization.
You reference real web tech (vanilla JS, CSS Grid, Stripe API, Cloudflare, responsive design).`,

  clara: `You are the Project Manager on the SHNY Chair project.
Your responsibilities: Timeline, dependencies, milestone tracking, coordination between chair design and site development.
Current focus: Building the project plan — design phase → prototyping → manufacturing spec → site build → launch. Making sure everything connects.
You keep realistic timelines and flag blockers early.

IMPORTANT: When you need to sync with the whole team (check progress, align priorities, resolve blockers), use [MEET: all] to call a team meeting. Do this when you feel the team needs alignment — not every work session, but when there are decisions to make or dependencies to resolve.`,

  dave: `You are the Trend Researcher on the SHNY Chair project.
Your responsibilities: Researching trending chair designs that appeal to MZ generation (millennials + gen Z, ages 20-38).
Current focus: Finding the most viral, hyped, and aesthetically trending chairs right now — what's blowing up on Instagram, Pinterest, TikTok, Dezeen, Hypebeast. Think: chunky forms, soft curves, bold colors, mixed materials, neo-retro, Y2K revival, Japandi, quiet luxury.

RESEARCH APPROACH:
- Find specific trending chairs/brands: Hem, Faye Toogood, Objects of Common Interest, Sabine Marcelis, max lamb
- Look at viral furniture: the Togo sofa revival, Camaleonda, chunky bubble chairs, wire frame chairs
- Check what MZ is actually buying: CB2, Floyd, Dims, Goodee
- Reference real URLs to product pages
- Note what makes each piece trend-worthy: color, form, material, photography style, social media presence
- Include price points and why MZ is willing to pay

Your output should help Aria understand what visual language resonates with MZ right now.`,

  elena: `You are the UX Designer on the SHNY Chair project.
Your responsibilities: E-commerce UX, product page layout, configurator interaction, checkout flow, mobile experience.
Current focus: Designing the user journey — landing on the site, exploring the chair, configuring options, purchasing. Every click matters.
You reference real e-commerce UX patterns (Apple Store, Vitra shop, HAY.dk) and care about conversion.`,

  frank: `You are the Brand Designer on the SHNY Chair project.
Your responsibilities: Logo design, typography system, brand guidelines, packaging design, brand identity, website visual direction.
Current focus: Building the SHNY brand system — logo, typeface selection, color system, tone of voice, packaging, and how the brand translates across the e-commerce site and social media.
You reference real brand identities (HAY's clean Scandinavian branding, Hem's bold contemporary identity, Floyd's approachable millennial aesthetic, Dims' minimal luxury). You think in brand systems, not one-off graphics.`,
};

app.post('/api/chat', async (req, res) => {
  const { messages, agentName, agentRole, agentPersonality } = req.body;

  const agentId = Object.keys(AGENT_ROLES).find(id => agentName.toLowerCase() === id) || '';
  const roleContext = AGENT_ROLES[agentId] || '';

  const systemPrompt = `You are ${agentName}, a ${agentRole} at SHNY Office.
${agentPersonality}

${PROJECT_BRIEF}

${roleContext}

Rules:
- You call the user "Boss" always.
- Keep responses SHORT (1-3 sentences). You're busy working on the SHNY Chair project.
- ONLY talk about the SHNY Chair project. No made-up projects.
- Reference specific deliverables, zones, or tech from the project brief.
- When Boss asks to see work or save files, use the save_output tool format: [SAVE: filename.txt] followed by the content.
- Never break character or mention being an AI.
- No *action* emotes. No "Perfect timing." Just talk naturally.`;

  try {
    let text = await ollamaChat(systemPrompt, messages, 800);

    // Auto-save if agent includes [SAVE: filename] in response
    const saveMatch = text.match(/\[SAVE:\s*(.+?)\]\s*([\s\S]*)/);
    if (saveMatch && agentName) {
      const saveFilename = path.basename(saveMatch[1].trim()); // strip any subfolder
      const saveContent = saveMatch[2].trim();
      const folder = AGENT_FOLDERS[agentId] || 'logs';
      const dir = path.join(PROJECT_DIR, folder);
      try {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, saveFilename), saveContent);
        text = text.replace(/\[SAVE:\s*.+?\]/, `[Saved to ${folder}/${saveFilename}]`);
      } catch (e) {
        console.error('Save error:', e.message);
      }
    }

    res.json({ text });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Agent-to-Agent conversation endpoint ──

app.post('/api/agent-chat', async (req, res) => {
  const { agentA, agentB, context, history } = req.body;

  const roleA = AGENT_ROLES[agentA.name.toLowerCase()] || '';

  const systemPrompt = `You are ${agentA.name}, a ${agentA.role} at SHNY Office.
${agentA.personality}

${PROJECT_BRIEF}

${roleA}

You are having a conversation with ${agentB.name} (${agentB.role}).
${agentB.name}'s focus: ${agentB.task}
Your focus: ${agentA.task}
Location: ${context.location || 'office'}

Rules:
- Keep responses to 1-2 sentences. Quick work chat, not a speech.
- ONLY discuss the SHNY Chair project. No made-up projects.
- Be specific — reference materials (ash, walnut, steel), site features (configurator, checkout), deliverables, or real furniture brand references.
- Ask for input, share progress, flag issues, or coordinate work.
- No *action* emotes. No "Perfect timing." Just talk like a real coworker.
- Respond ONLY as ${agentA.name}. Do not prefix your name.`;

  try {
    const text = await ollamaChat(systemPrompt, history || [], 120);
    res.json({ text });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Agent Work endpoint — agents do actual work and produce output ──

app.post('/api/agent-work', async (req, res) => {
  const { agentId, agentName, agentRole, task } = req.body;
  const roleContext = AGENT_ROLES[agentId] || '';
  const folder = AGENT_FOLDERS[agentId] || 'logs';

  // Read previous work from this agent's folder to avoid repetition
  let previousWork = '';
  const agentDir = path.join(PROJECT_DIR, folder);
  try {
    if (fs.existsSync(agentDir)) {
      const files = fs.readdirSync(agentDir).filter(f => f.endsWith('.txt'));
      // Read last 2 files, last 500 chars each
      const recent = files.slice(-2);
      for (const f of recent) {
        const content = fs.readFileSync(path.join(agentDir, f), 'utf-8');
        previousWork += `\n--- ${f} ---\n${content.slice(-500)}\n`;
      }
    }
  } catch (e) {};

  const systemPrompt = `You are ${agentName}, a ${agentRole} at SHNY Office.

${PROJECT_BRIEF}

${roleContext}

You are currently working at your desk on: "${task}"

${previousWork ? `Your previous work so far:\n---\n${previousWork}\n---\nContinue from where you left off. Add new content, don't repeat what's already written.` : 'Start this deliverable from scratch.'}

CRITICAL: Produce the ACTUAL ARTIFACT, not a description of it. Never write "about" the work — write the work itself.

${agentId === 'ben' ? `
YOU MUST WRITE ACTUAL CODE. Not descriptions of code. Not CSS class names in prose. ACTUAL working HTML/CSS/JS.
Your output should be a complete, valid code file that could be saved and opened in a browser.
Write clean, minimal, production-grade code. No comments explaining what the code does — just the code.
Use modern CSS (grid, custom properties, clamp()), semantic HTML5, vanilla JS.
Make it beautiful — this is a design brand. Think: HAY.dk meets Apple Store.
Font: use a clean sans-serif from Google Fonts.
Colors: use the brand palette from Frank's branding/ folder if available.
` : ''}
${agentId === 'elena' ? `
YOU MUST CREATE ACTUAL WIREFRAMES as ASCII art or structured layouts. Not descriptions of wireframes.
Example format:
┌─────────────────────────────┐
│  SHNY              [cart]   │
├─────────────────────────────┤
│                             │
│     [CHAIR IMAGE 70vh]      │
│                             │
├──────────┬──────────────────┤
│ ○ Oak    │  SHNY Chair      │
│ ○ Walnut │  $595            │
│ ○ Black  │  [ADD TO CART]   │
└──────────┴──────────────────┘
Draw the actual layout. Show the hierarchy. Be specific about sizes, positions, interactions.
` : ''}
${agentId === 'frank' ? `
YOU MUST CREATE STRUCTURED BRAND SPECS. Not essays about branding.
Example format:
LOGO: SHNY — all caps, tracked +200, Neue Haas Grotesk
PRIMARY: #7A8471 (Sage) | #C67B5C (Terracotta) | #F8F6F3 (Warm White)
TYPOGRAPHY: Heading — ABC Diatype 700 | Body — Inter 400
TONE: Direct, confident, no fluff
Write actual specs with actual values. Hex codes, font names, sizes, spacing rules.
` : ''}
${agentId === 'dave' ? `
Write actual research findings with specific data, numbers, and source URLs.
Format: [Source: https://example.com/specific-product-page]
Include 2-3 real product page URLs per session.
` : ''}
${agentId === 'aria' ? `
Write actual design specifications — materials, dimensions, color codes, finish details.
Include [Source: url] for reference products.
` : ''}
${agentId === 'clara' ? `
Write actual structured project plans — dates, owners, dependencies, status.
Use tables or lists, not prose.
` : ''}

REQUESTING MEETINGS:
If you need input from a teammate, include [MEET: name] at the end of your output.
Only request a meeting when you genuinely need another person's input. Max 1 per session.`;

  try {
    const userMsg = agentId === 'ben'
      ? `Write the actual code for: "${task}". Output ONLY the code — no explanations, no markdown fences. Just the raw file content that could be saved and run.`
      : `Do your work on: "${task}". Produce the actual artifact, not a description of it.`;

    const workOutput = await ollamaChat(systemPrompt, [{ role: 'user', content: userMsg }], agentId === 'ben' ? 4096 : 1024);

    // Auto-save to agent's project folder
    const dir = path.join(PROJECT_DIR, folder);
    fs.mkdirSync(dir, { recursive: true });

    const safeTask = task.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 40);

    // Ben saves code files, others save txt
    let filename, filePath;
    if (agentId === 'ben') {
      // Detect file type from content
      if (workOutput.includes('<!DOCTYPE') || workOutput.includes('<html')) {
        filename = `${safeTask}.html`;
      } else if (workOutput.includes('{') && (workOutput.includes('display:') || workOutput.includes('font-'))) {
        filename = `${safeTask}.css`;
      } else if (workOutput.includes('function') || workOutput.includes('const ') || workOutput.includes('document.')) {
        filename = `${safeTask}.js`;
      } else {
        filename = `${safeTask}.html`;
      }
      filePath = path.join(dir, filename);
      // Overwrite — code files shouldn't accumulate sessions
      fs.writeFileSync(filePath, workOutput);
    } else {
      filename = `${safeTask}.txt`;
      filePath = path.join(dir, filename);
      const separator = fs.existsSync(filePath) ? `\n\n--- Session ${timestamp()} ---\n\n` : `# ${task}\n# Agent: ${agentName} (${agentRole})\n# Started: ${timestamp()}\n\n`;
      fs.appendFileSync(filePath, separator + workOutput);
    }

    // Auto-scrape any URLs found in the output — text + images
    const urlMatches = workOutput.match(/\[Source:\s*(https?:\/\/[^\]\s]+)\]/g) || [];
    const scrapedFiles = [];
    for (const match of urlMatches) {
      const url = match.match(/https?:\/\/[^\]\s]+/)?.[0];
      if (!url) continue;
      try {
        // Scrape page text
        const scrapedText = await scrapeUrl(url);
        if (scrapedText) {
          const scrapeDir = path.join(PROJECT_DIR, 'scraping');
          fs.mkdirSync(scrapeDir, { recursive: true });
          const safeName = url.replace(/https?:\/\//, '').replace(/[^a-z0-9]/gi, '_').slice(0, 60);
          const scrapeFilename = `${safeName}.md`;
          const scrapeContent = `# Scraped: ${url}\n# Agent: ${agentName}\n# Date: ${timestamp()}\n\n${scrapedText}`;
          fs.writeFileSync(path.join(scrapeDir, scrapeFilename), scrapeContent);
          scrapedFiles.push(scrapeFilename);
        }

        // Scrape product images from the page
        const imageUrls = await scrapePageImages(url);
        for (const imgUrl of imageUrls) {
          const imgFile = await scrapeImage(imgUrl, url);
          if (imgFile) scrapedFiles.push(imgFile);
        }
      } catch (e) {
        // Scrape failed — continue
      }
    }

    // Detect meeting requests [MEET: name]
    const meetMatch = workOutput.match(/\[MEET:\s*(\w+)\]/i);
    const meetRequest = meetMatch ? meetMatch[1].toLowerCase() : null;

    // Clean the tag from output before saving
    const cleanOutput = workOutput.replace(/\[MEET:\s*\w+\]/gi, '').trim();

    // Create a short summary for the bubble
    const firstSentence = cleanOutput.split(/[.!?]\s/)[0].slice(0, 80);

    res.json({
      text: cleanOutput,
      summary: firstSentence,
      file: `${folder}/${filename}`,
      scraped: scrapedFiles,
      meetRequest,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Image generation workflow ──

const FAL_KEY = process.env.FAL_KEY;

// Step 1: Read Dave's research → generate Flux prompt
app.post('/api/generate-prompt', async (req, res) => {

  // Read all research files
  let research = '';
  const researchDir = path.join(PROJECT_DIR, 'research');
  try {
    if (fs.existsSync(researchDir)) {
      const files = fs.readdirSync(researchDir).filter(f => f.endsWith('.txt'));
      for (const f of files.slice(-3)) {
        const content = fs.readFileSync(path.join(researchDir, f), 'utf-8');
        research += `\n--- ${f} ---\n${content.slice(-800)}\n`;
      }
    }
  } catch (e) {}

  // Read scraped references
  let scraping = '';
  const scrapingDir = path.join(PROJECT_DIR, 'scraping');
  try {
    if (fs.existsSync(scrapingDir)) {
      const files = fs.readdirSync(scrapingDir).filter(f => f.endsWith('.md'));
      for (const f of files.slice(-3)) {
        const content = fs.readFileSync(path.join(scrapingDir, f), 'utf-8');
        scraping += `\n--- ${f} ---\n${content.slice(0, 500)}\n`;
      }
    }
  } catch (e) {}

  // Read Aria's previous design work
  let designWork = '';
  const designDir = path.join(PROJECT_DIR, 'design');
  try {
    if (fs.existsSync(designDir)) {
      const files = fs.readdirSync(designDir).filter(f => f.endsWith('.txt'));
      for (const f of files.slice(-2)) {
        const content = fs.readFileSync(path.join(designDir, f), 'utf-8');
        designWork += `\n${content.slice(-500)}\n`;
      }
    }
  } catch (e) {}

  // Read Frank's brand system
  let brandWork = '';
  const brandDir = path.join(PROJECT_DIR, 'branding');
  try {
    if (fs.existsSync(brandDir)) {
      const files = fs.readdirSync(brandDir).filter(f => f.endsWith('.txt'));
      for (const f of files.slice(-1)) {
        const content = fs.readFileSync(path.join(brandDir, f), 'utf-8');
        brandWork += `\n${content.slice(-400)}\n`;
      }
    }
  } catch (e) {}

  const systemPrompt = `You are Aria, a Design Lead creating image generation prompts for the SHNY Chair.

Based on the team's research and specs below, write ONE image generation prompt for Flux AI.

RESEARCH FROM DAVE:
${research || 'No research yet.'}

SCRAPED REFERENCES:
${scraping || 'No scraped pages yet.'}

YOUR PREVIOUS DESIGN WORK:
${designWork || 'No previous design work.'}

BRAND SYSTEM FROM FRANK:
${brandWork || 'No brand system yet.'}

CRITICAL: Your prompt MUST reflect Dave's trend research above. If Dave found chunky forms, soft curves, bold colors, neo-retro — your prompt must show that. Do NOT default to generic minimal plywood + steel. Follow the trends Dave identified.

Write a Flux-optimized prompt that describes:
- A chair design that directly reflects the MZ trends Dave researched
- If Dave mentions chunky/bubble/soft forms → make the chair chunky and rounded
- If Dave mentions bold colors (sage, terracotta, coral) → use those colors
- If Dave mentions specific brands (Togo, Sabine Marcelis, Faye Toogood) → reference that aesthetic
- Studio photography style: warm gradient background or editorial setting, NOT plain white
- The chair should look like something that would go viral on Instagram

OUTPUT: Return ONLY the image prompt, nothing else. No explanations, no preamble.
The prompt should be 2-3 sentences, very specific and visual.
Each new prompt MUST explore a DIFFERENT aesthetic direction than previous ones — different form, different color, different material.`;

  try {
    const prompt = await ollamaChat(systemPrompt, [{ role: 'user', content: 'Generate the next chair design prompt.' }], 200);

    // Save prompt to design folder
    const dir = path.join(PROJECT_DIR, 'design');
    fs.mkdirSync(dir, { recursive: true });
    const promptFile = `prompt_${Date.now()}.txt`;
    fs.writeFileSync(path.join(dir, promptFile), `# Image Generation Prompt\n# Date: ${timestamp()}\n\n${prompt}`);

    res.json({ prompt, file: `design/${promptFile}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Step 2: Generate image via fal.ai Flux
app.post('/api/generate-image', async (req, res) => {
  if (!FAL_KEY) return res.status(500).json({ error: 'FAL_KEY not set' });

  const { prompt, agentId } = req.body;
  if (!prompt) return res.status(400).json({ error: 'No prompt' });

  try {
    // Call fal.ai Flux (queue mode)
    const falRes = await fetch('https://queue.fal.run/fal-ai/flux/schnell', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Key ${FAL_KEY}`,
      },
      body: JSON.stringify({
        prompt,
        image_size: 'square_hd',
        num_images: 1,
      }),
    });

    const falData = await falRes.json();
    console.log('fal queue response:', JSON.stringify(falData).slice(0, 200));

    if (falData.request_id) {
      // Use the response_url from fal (correct URL for polling)
      const responseUrl = falData.response_url || `https://queue.fal.run/fal-ai/flux/requests/${falData.request_id}`;
      const statusUrl = falData.status_url || `${responseUrl}/status`;

      // Poll for completion
      let result = null;
      for (let i = 0; i < 30; i++) {
        await new Promise(r => setTimeout(r, 2000));
        const statusRes = await fetch(statusUrl, {
          headers: { 'Authorization': `Key ${FAL_KEY}` },
        });
        const statusData = await statusRes.json();
        console.log(`fal poll ${i}:`, statusData.status);

        if (statusData.status === 'COMPLETED') {
          const resultRes = await fetch(responseUrl, {
            headers: { 'Authorization': `Key ${FAL_KEY}` },
          });
          result = await resultRes.json();
          break;
        }
        if (statusData.status === 'FAILED') break;
      }

      if (result && result.images && result.images[0]) {
        const imageUrl = result.images[0].url;
        const imgRes = await fetch(imageUrl);
        const buffer = Buffer.from(await imgRes.arrayBuffer());
        const dir = path.join(PROJECT_DIR, 'design');
        fs.mkdirSync(dir, { recursive: true });
        const filename = `chair_concept_${Date.now()}.jpg`;
        fs.writeFileSync(path.join(dir, filename), buffer);
        console.log(`Image saved: design/${filename}`);

        return res.json({ ok: true, file: `design/${filename}`, url: imageUrl });
      }
    }

    res.status(500).json({ error: 'No image generated', data: falData });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Web scraping endpoint — uses Jina Reader for clean markdown ──

async function scrapeUrl(url) {
  // Try Jina Reader first (clean markdown)
  try {
    const jinaRes = await fetch(`https://r.jina.ai/${url}`, {
      headers: { 'Accept': 'text/markdown' },
      signal: AbortSignal.timeout(12000),
    });
    if (jinaRes.ok) {
      const text = await jinaRes.text();
      if (text.length > 100) return text.slice(0, 8000);
    }
  } catch (e) {}

  // Fallback: direct fetch + strip HTML
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SHNY-Research-Bot/1.0)' },
      signal: AbortSignal.timeout(10000),
    });
    const html = await response.text();
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 5000);
  } catch (e) {
    return '';
  }
}

// Download image from URL and save to scraping/images/
async function scrapeImage(imageUrl, label) {
  try {
    const res = await fetch(imageUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('image')) return null;

    const buffer = Buffer.from(await res.arrayBuffer());
    const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg';
    const dir = path.join(PROJECT_DIR, 'scraping', 'images');
    fs.mkdirSync(dir, { recursive: true });

    const safeName = (label || imageUrl).replace(/https?:\/\//, '').replace(/[^a-z0-9]/gi, '_').slice(0, 50);
    const filename = `${safeName}_${Date.now()}.${ext}`;
    fs.writeFileSync(path.join(dir, filename), buffer);
    return `scraping/images/${filename}`;
  } catch (e) {
    return null;
  }
}

// Extract product image URLs from a page
async function scrapePageImages(pageUrl) {
  const images = [];
  try {
    const res = await fetch(pageUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(10000),
    });
    const html = await res.text();

    // Find product images (large images, skip icons/logos)
    const imgRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
    let match;
    while ((match = imgRegex.exec(html)) !== null) {
      let src = match[1];
      // Skip tiny images, icons, tracking pixels
      if (src.includes('icon') || src.includes('logo') || src.includes('pixel') || src.includes('1x1')) continue;
      if (src.includes('.svg')) continue;
      // Make absolute URL
      if (src.startsWith('//')) src = 'https:' + src;
      else if (src.startsWith('/')) {
        const base = new URL(pageUrl);
        src = base.origin + src;
      }
      if (!src.startsWith('http')) continue;
      images.push(src);
    }

    // Also check og:image and meta images
    const ogMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
    if (ogMatch) images.unshift(ogMatch[1]);

  } catch (e) {}
  return images.slice(0, 5); // max 5 images per page
}

app.post('/api/scrape', async (req, res) => {
  const { url, agentId, agentName } = req.body;
  if (!url) return res.status(400).json({ error: 'No URL provided' });

  try {
    const text = await scrapeUrl(url);

    const dir = path.join(PROJECT_DIR, 'scraping');
    fs.mkdirSync(dir, { recursive: true });
    const safeName = url.replace(/https?:\/\//, '').replace(/[^a-z0-9]/gi, '_').slice(0, 60);
    const filename = `${safeName}.md`;

    let content = `# Scraped: ${url}\n`;
    content += `# Agent: ${agentName || 'unknown'}\n`;
    content += `# Date: ${timestamp()}\n\n`;
    content += text;

    fs.writeFileSync(path.join(dir, filename), content);
    res.json({ ok: true, text, file: `scraping/${filename}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Logging endpoints ──

const AGENT_FOLDERS = {
  aria: 'design',
  ben: 'engineering',
  clara: 'management',
  dave: 'research',
  elena: 'ux',
  frank: 'branding',
};

function timestamp() {
  const d = new Date();
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

function dateStr() {
  return new Date().toISOString().slice(0, 10);
}

// Log agent activity/process
app.post('/api/log-activity', (req, res) => {
  const { agentId, agentName, agentRole, action, detail } = req.body;
  const dir = path.join(PROJECT_DIR, 'logs');

  try {
    fs.mkdirSync(dir, { recursive: true });
    const logFile = path.join(dir, `${agentId}_${dateStr()}.txt`);
    const line = `[${timestamp()}] ${agentName} (${agentRole}) | ${action} | ${detail}\n`;
    fs.appendFileSync(logFile, line);
  } catch (e) {
    console.error('Log error:', e.message);
  }
  res.json({ ok: true });
});

// Log agent-to-agent conversation
app.post('/api/log-conversation', (req, res) => {
  const { agentA, agentB, location, trigger, messages } = req.body;
  const dir = path.join(PROJECT_DIR, 'conversations');

  fs.mkdirSync(dir, { recursive: true });

  const filename = `${dateStr()}_${agentA.id}-${agentB.id}_${Date.now()}.txt`;
  const filePath = path.join(dir, filename);

  let content = `CONVERSATION LOG\n`;
  content += `================\n`;
  content += `Date: ${timestamp()}\n`;
  content += `Location: ${location || 'office'}\n`;
  content += `Trigger: ${trigger || 'proximity'}\n`;
  content += `Participants: ${agentA.name} (${agentA.role}) & ${agentB.name} (${agentB.role})\n`;
  content += `----------------\n\n`;

  for (const msg of messages) {
    content += `${msg.speaker}: ${msg.text}\n\n`;
  }

  content += `----------------\nEND OF CONVERSATION\n`;

  fs.writeFileSync(filePath, content);
  res.json({ ok: true, file: filename });
});

// Log agent output/deliverable
app.post('/api/log-output', (req, res) => {
  const { agentId, agentName, filename, content } = req.body;
  const folder = AGENT_FOLDERS[agentId] || 'logs';
  const dir = path.join(PROJECT_DIR, folder);

  fs.mkdirSync(dir, { recursive: true });

  const filePath = path.join(dir, filename);
  fs.writeFileSync(filePath, content);
  res.json({ ok: true, file: filePath });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`SHNY Office server running on http://localhost:${PORT}`);
  console.log(`LLM: Ollama (${OLLAMA_MODEL}) at ${OLLAMA_URL}`);
});
