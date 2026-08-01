// app/api/scrape/route.ts
import { NextResponse } from 'next/server';

// Robust helper to parse all dates and score them by relevance to find the deadline & milestones
function extractDatesAndMilestones(text: string, currentYear: number): { registrationDeadline: string; customDates: Array<{ label: string; date: string }> } {
  const datesFound: Array<{ date: string; originalText: string; index: number }> = [];
  
  // Clean text from links and image links to prevent URL structures from matching as dates
  const cleanText = text
    .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1')
    .replace(/!\[([^\]]*)\]\([^\)]+\)/g, '')
    .replace(/https?:\/\/[^\s]+/g, ''); // strip remaining raw urls

  // 1. Format: YYYY-MM-DD
  const r1 = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g;
  let m;
  while ((m = r1.exec(cleanText)) !== null) {
    const year = parseInt(m[1], 10);
    const month = parseInt(m[2], 10) - 1;
    const day = parseInt(m[3], 10);
    const dateObj = new Date(year, month, day);
    if (!isNaN(dateObj.getTime())) {
      datesFound.push({ date: dateObj.toISOString().split('T')[0], originalText: m[0], index: m.index });
    }
  }

  // Month names for Regex
  const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const monthRegexStr = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';

  // 2. Format: Month Day, Year or Month Day (e.g. "August 24, 2026" or "Aug 24")
  const r2 = new RegExp(`\\b(${monthRegexStr})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`, 'gi');
  while ((m = r2.exec(cleanText)) !== null) {
    const monthStr = m[1].toLowerCase().slice(0, 3);
    const monthIdx = months.indexOf(monthStr);
    const day = parseInt(m[2], 10);
    const year = m[3] ? parseInt(m[3], 10) : currentYear;
    
    if (monthIdx !== -1 && day >= 1 && day <= 31) {
      const dateObj = new Date(year, monthIdx, day);
      if (!isNaN(dateObj.getTime())) {
        datesFound.push({ date: dateObj.toISOString().split('T')[0], originalText: m[0], index: m.index });
      }
    }
  }

  // 3. Format: Day Month Year or Day Month (e.g. "24 August 2026" or "24 Aug")
  const r3 = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthRegexStr})(?:,?\\s+(\\d{4}))?\\b`, 'gi');
  while ((m = r3.exec(cleanText)) !== null) {
    const day = parseInt(m[1], 10);
    const monthStr = m[2].toLowerCase().slice(0, 3);
    const monthIdx = months.indexOf(monthStr);
    const year = m[3] ? parseInt(m[3], 10) : currentYear;
    
    if (monthIdx !== -1 && day >= 1 && day <= 31) {
      const dateObj = new Date(year, monthIdx, day);
      if (!isNaN(dateObj.getTime())) {
        datesFound.push({ date: dateObj.toISOString().split('T')[0], originalText: m[0], index: m.index });
      }
    }
  }

  // 4. Format: DD/MM/YYYY or MM/DD/YYYY or DD.MM.YYYY
  const r4 = /\b(\d{1,2})[\/\.-](\d{1,2})[\/\.-](\d{2,4})\b/g;
  while ((m = r4.exec(cleanText)) !== null) {
    const val1 = parseInt(m[1], 10);
    const val2 = parseInt(m[2], 10);
    let year = parseInt(m[3], 10);
    if (year < 100) year += 2000;
    
    // Basic heuristic: check if val1 can be Month (<=12). 
    // Usually DD/MM/YYYY outside US, MM/DD/YYYY inside US.
    let dateObj = new Date(year, val2 - 1, val1);
    if (val2 > 12 && val1 <= 12) {
      dateObj = new Date(year, val1 - 1, val2);
    }
    
    if (!isNaN(dateObj.getTime())) {
      datesFound.push({ date: dateObj.toISOString().split('T')[0], originalText: m[0], index: m.index });
    }
  }

  // Score and categorize dates
  const scoredDates: Array<{ date: string; label: string; score: number }> = [];
  
  for (const item of datesFound) {
    const start = Math.max(0, item.index - 100);
    const end = Math.min(cleanText.length, item.index + item.originalText.length + 100);
    const context = cleanText.slice(start, end).toLowerCase();
    
    let score = 10; // baseline
    let label = 'Milestone';

    // Check surrounding keywords
    if (/deadline|last date|register by|apply by|apply before|registration closes|registration ends/i.test(context)) {
      score += 100;
      label = 'Registration Deadline';
    } else if (/submission|project submission|submit project|upload code/i.test(context)) {
      score += 80;
      label = 'Project Submission';
    } else if (/hackathon starts|starts|begins|kickoff|opening ceremony|hackathon period/i.test(context)) {
      score += 70;
      label = 'Hackathon Starts';
    } else if (/ends|concludes|closing ceremony|finale|expo/i.test(context)) {
      score += 60;
      label = 'Hackathon Ends';
    } else if (/winner|announcement|announce|results|judging/i.test(context)) {
      score += 50;
      label = 'Winners Announced';
    } else if (/pitch|demo day|presentation|judging round/i.test(context)) {
      score += 55;
      label = 'Demo & Pitching';
    } else if (/workshop|seminar|session/i.test(context)) {
      score += 30;
      label = 'Info Session / Workshop';
    }

    // Keep highest scoring label for duplicate dates
    const existing = scoredDates.find(d => d.date === item.date);
    if (existing) {
      if (score > existing.score) {
        existing.score = score;
        existing.label = label;
      }
    } else {
      scoredDates.push({ date: item.date, label, score });
    }
  }

  // Separate primary registration deadline
  let registrationDeadline = '';
  const sortedByScore = [...scoredDates].sort((a, b) => b.score - a.score);
  
  const deadlineCandidate = sortedByScore.find(d => d.label === 'Registration Deadline');
  if (deadlineCandidate) {
    registrationDeadline = deadlineCandidate.date;
  } else if (sortedByScore.length > 0) {
    // default to the highest scoring date
    registrationDeadline = sortedByScore[0].date;
  }

  // Filter out the primary deadline from the milestones
  const customDates = sortedByScore
    .filter(d => d.date !== registrationDeadline)
    .map(d => ({ label: d.label, date: d.date }))
    .slice(0, 3); // limit to 3 milestones

  // If no deadline was found at all, default to 14 days in the future
  if (!registrationDeadline) {
    const future = new Date();
    future.setDate(future.getDate() + 14);
    registrationDeadline = future.toISOString().split('T')[0];
  }

  return { registrationDeadline, customDates };
}

export async function POST(request: Request) {
  try {
    const { url } = await request.json();
    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    // Use Jina AI Reader to scrape the URL as Markdown text
    const scraperUrl = `https://r.jina.ai/${encodeURIComponent(url)}`;
    const response = await fetch(scraperUrl, {
      headers: {
        'Accept': 'text/plain',
        'X-No-Cache': 'true',
      },
      next: { revalidate: 0 }
    });

    if (!response.ok) {
      throw new Error(`Scraper failed to access URL. Status: ${response.status}`);
    }

    const markdown = await response.text();
    if (!markdown || markdown.trim().length < 50) {
      throw new Error('Could not extract any content from the website.');
    }

    const currentYear = new Date().getFullYear();

    // 1. EXTRACT TITLE / EVENT NAME
    let eventName = '';
    const jinaTitleMatch = markdown.match(/^Title:\s*([^\n]+)/i);
    if (jinaTitleMatch) {
      eventName = jinaTitleMatch[1].trim()
        .replace(/\s*-\s*Devpost$/i, '')
        .replace(/\s*\|\s*Luma$/i, '')
        .replace(/\s*·\s*Luma$/i, '')
        .replace(/\s*-\s*DoraHacks$/i, '')
        .replace(/\s*-\s*Devfolio$/i, '')
        .replace(/\s*-\s*Unstop$/i, '')
        .replace(/\s*\|\s*Unstop$/i, '')
        .replace(/\s*\|\s*Devfolio$/i, '');
    }

    // Fallback: look for first major markdown heading
    if (!eventName || eventName.length < 5) {
      const headingMatch = markdown.match(/^#\s+([^\n]+)/m) || markdown.match(/^##\s+([^\n]+)/m);
      if (headingMatch) {
        eventName = headingMatch[1].trim();
      }
    }

    // 2. EXTRACT ORGANIZER
    let organizer = '';
    
    // Site-specific organizer defaults
    if (url.includes('devpost.com')) {
      const devpostOrg = markdown.match(/organized\s+by\s+([^\n,·|]+)/i) || 
                         markdown.match(/managed\s+by\s+([^\n,·|]+)/i);
      if (devpostOrg) organizer = devpostOrg[1].trim();
    } else if (url.includes('lu.ma')) {
      const lumaOrg = markdown.match(/by\s+([A-Za-z0-9\s&]{2,30})/m) || 
                      markdown.match(/Host:\s*([^\n]+)/i);
      if (lumaOrg) organizer = lumaOrg[1].trim();
    }

    // General organizer search
    if (!organizer) {
      const orgMatch = markdown.match(/(?:hosted\s+by|organized\s+by|presented\s+by|collaboration\s+with):\s*([^\n,·|]+)/i) ||
                       markdown.match(/^[ \t]*by\s+([A-Za-z0-9\s&]{2,30})/m);
      if (orgMatch) {
        organizer = orgMatch[1].trim();
      } else {
        try {
          const parsedUrl = new URL(url);
          const domainParts = parsedUrl.hostname.replace('www.', '').split('.');
          const baseName = domainParts[0];
          organizer = baseName.charAt(0).toUpperCase() + baseName.slice(1);
        } catch {
          organizer = 'Event Organizer';
        }
      }
    }
    // Clean organizer name
    organizer = organizer.replace(/[\[\]\(\)\*]/g, '').trim();
    if (organizer.length > 50) organizer = organizer.substring(0, 50) + '...';

    // 3. EXTRACT DATES & MILESTONES
    const { registrationDeadline, customDates } = extractDatesAndMilestones(markdown, currentYear);

    // 4. EXTRACT EVENT MODE (Online, Offline, Hybrid)
    let eventMode: 'Online' | 'Offline' | 'Hybrid' = 'Online';
    const cleanLowerText = markdown.toLowerCase();
    
    const offlineKeywords = [
      'venue', 'address', 'location', 'in-person', 'physical', 'stadium', 
      'campus', 'university', 'hall', 'room', 'hotel', 'map', 'on-site', 'onsite'
    ];
    const onlineKeywords = [
      'virtual', 'online', 'remote', 'zoom', 'discord', 'slack', 'youtube', 'gather.town'
    ];

    const hasOffline = offlineKeywords.some(word => cleanLowerText.includes(word));
    const hasOnline = onlineKeywords.some(word => cleanLowerText.includes(word));

    if (hasOffline && hasOnline) {
      eventMode = 'Hybrid';
    } else if (hasOffline) {
      eventMode = 'Offline';
    } else {
      eventMode = 'Online';
    }

    // 5. EXTRACT CURRENCY & FEE
    let currency: 'USD' | 'INR' = 'USD';
    let fee = 0;

    if (cleanLowerText.includes('₹') || cleanLowerText.includes('inr') || cleanLowerText.includes('rs.') || cleanLowerText.includes('rupees')) {
      currency = 'INR';
    }

    // Check if free
    const isFree = /free\s*(?:of\s*charge|registration|entry|ticket|to\s*attend|to\s*apply)?\b/i.test(cleanLowerText) ||
                   /no\s*entry\s*fee|zero\s*fee/i.test(cleanLowerText);

    if (!isFree) {
      // Look for numbers near "fee", "price", "ticket", "cost"
      const feePattern = /(?:entry|registration|ticket|event|apply)\s*(?:fee|price|cost|charges)?\s*[:·-]?\s*(?:\$|₹|Rs\.?)\s*(\d+(?:\.\d{2})?)/i;
      const feeMatch = markdown.match(feePattern);
      if (feeMatch) {
        fee = Math.round(parseFloat(feeMatch[1]));
      }
    }

    // 6. EXTRACT PRIZE POOL / DETAILS
    let prizeDetails = '';
    
    // Look for prize pool amounts
    const prizePattern = /(?:prize\s*pool|total\s*prizes|prizes\s*worth|cash\s*pool|awards)\s*[:·-]?\s*((?:\$|₹|Rs\.?)\s*[1-9]\d{0,3}(?:,\d{3})*(?:\s*[KkMm]|\s*Lakh)?|\b[1-9]\d{0,3},?\d{3}\s*(?:USD|INR|dollars|rupees)\b)/i;
    const prizeMatch = markdown.match(prizePattern);
    if (prizeMatch) {
      prizeDetails = prizeMatch[1].trim();
    } else {
      // Look for any large currency figures
      const largeDollar = markdown.match(/\$\s*([1-9]\d{0,2}(?:,\d{3})+)/);
      const largeRupee = markdown.match(/(?:₹|Rs\.?)\s*([1-9]\d{0,2}(?:,\d{3})+)/);
      if (largeDollar) {
        prizeDetails = largeDollar[0];
      } else if (largeRupee) {
        prizeDetails = largeRupee[0];
      }
    }
    
    // Clean prize details
    if (prizeDetails) {
      prizeDetails = prizeDetails.replace(/[\[\]\(\)\*]/g, '').trim();
    } else {
      prizeDetails = 'See Website';
    }

    // 7. EXTRACT BRIEF SNIPPET NOTES
    let myNotes = '';
    const paragraphs = markdown.split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 50 && !line.startsWith('!') && !line.startsWith('[') && !line.includes('http'));
      
    if (paragraphs.length > 0) {
      const combined = paragraphs.slice(0, 2).join(' ');
      myNotes = combined.length > 200 ? combined.substring(0, 197) + '...' : combined;
    } else {
      myNotes = `Imported from ${new URL(url).hostname}.`;
    }

    return NextResponse.json({
      success: true,
      data: {
        event_name: eventName || 'Unresolved Hackathon',
        organizer: organizer || 'Organizing Team',
        registration_deadline: registrationDeadline,
        event_mode: eventMode,
        currency: currency,
        fee: fee,
        prize_details: prizeDetails,
        my_notes: myNotes,
        custom_dates: customDates
      }
    });

  } catch (error: unknown) {
    console.error('Crawler API Failure:', error);
    const message = error instanceof Error ? error.message : 'Scraper failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}