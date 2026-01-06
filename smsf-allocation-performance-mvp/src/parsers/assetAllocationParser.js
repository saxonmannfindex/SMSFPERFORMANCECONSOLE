/**
 * Asset Allocation Report Parser (TOTAL ROW BASED)
 * Parses CLASS Super "Investment Allocation" PDFs
 *
 * Source of truth:
 * - The TOTAL row at the bottom of the allocation table
 *
 * Handles:
 * - Split TOTAL rows (values and percentages on separate lines)
 * - Variable column sets (not all asset classes present in every report)
 * - Percent formatting variations (10.7%, 10.72%, 10.72 %)
 * - Grand total column (value + 100%) that must be ignored
 *
 * FIX (2024): Improved header detection to handle PDFs where '$' is missing.
 * Now performs a secondary full-document scan when header line detection fails,
 * preventing incorrect positional misclassification for funds without Australian Equities.
 */

import { parseDate, parseCurrency } from '../utils/formatters.js';

// Toggle for debug logging - set to true to inspect edge cases
const DEBUG = false;

function debugLog(...args) {
  if (DEBUG) console.log('[AssetAllocationParser:DEBUG]', ...args);
}

// Known asset class columns in expected order from CLASS reports
// The parser will dynamically detect which columns are present
const KNOWN_ASSET_CLASSES = [
  'Australian Equities',
  'Australian Fixed Interest',
  'Cash',
  'Direct Property',
  'Foreign Cash',
  'International Equities',
  'International Fixed Interest',
  'Listed Property',
  'Mortgages',
  'Other',
  'Unknown',
];

export function parseAssetAllocationReport(fullText, pages) {
  console.log('[AssetAllocationParser] Parsing asset allocation report');

  const asAtDate = extractReportDate(fullText);
  debugLog('Extracted date:', asAtDate);

  // First, try to detect column headers to know which asset classes are present
  const detectedColumns = detectColumnHeaders(fullText, pages);
  debugLog('Detected columns:', detectedColumns);

  // Find and parse the TOTAL row(s)
  const totalData = findAndParseTotalRow(pages, detectedColumns);
  debugLog('Total data extracted:', totalData);

  if (!totalData || totalData.length === 0) {
    console.warn('[AssetAllocationParser] TOTAL row not found or could not be parsed');
    return {
      reportType: 'asset_allocation',
      asAtDate,
      totalValue: null,
      assetClasses: [],
      holdings: [],
      holdingsCount: 0,
    };
  }

  const totalValue = totalData.reduce((sum, ac) => sum + (ac.value || 0), 0);

  return {
    reportType: 'asset_allocation',
    asAtDate,
    totalValue,
    assetClasses: totalData,
    holdings: [],
    holdingsCount: 0,
  };
}

/* ---------------------------------------------
   Header detection patterns for known asset classes
   Each pattern has a key (canonical name) and regex
---------------------------------------------- */
const HEADER_LABELS = [
  { key: 'Australian Equities', re: /Australian\s+Equities/i },
  { key: 'Australian Fixed Interest', re: /Australian\s+Fixed\s+Interest/i },
  { key: 'Cash', re: /\bCash\b/i },
  { key: 'Direct Property', re: /Direct\s+Property/i },
  { key: 'Foreign Cash', re: /Foreign\s+Cash/i },
  { key: 'International Equities', re: /International\s+Equities/i },
  { key: 'International Fixed Interest', re: /International\s+Fixed\s+Interest/i },
  { key: 'Listed Property', re: /Listed\s+Property/i },
  { key: 'Mortgages', re: /Mortgages/i },
  { key: 'Other', re: /\bOther\b/i },
  { key: 'Unknown', re: /\bUnknown\b/i },
];

/* ---------------------------------------------
   Detect Column Headers
   Scans for header row to determine which asset
   classes are present and their order.
   
   FIX: Now uses a multi-strategy approach:
   1. Try strict header line detection (with "Total" word)
   2. Try relaxed header line detection (without $ requirement)
   3. Fall back to full-document scan for asset class mentions
   4. Only use hardcoded default as absolute last resort
---------------------------------------------- */
function detectColumnHeaders(fullText, pages) {
  // Strategy 1: Strict header line detection (original logic)
  const strictResult = detectHeaderLineStrict(pages);
  if (strictResult && strictResult.length >= 2) {
    debugLog('Strategy 1 (strict header) succeeded:', strictResult);
    return strictResult;
  }

  // Strategy 2: Relaxed header line detection (no $ requirement)
  const relaxedResult = detectHeaderLineRelaxed(pages);
  if (relaxedResult && relaxedResult.length >= 2) {
    debugLog('Strategy 2 (relaxed header) succeeded:', relaxedResult);
    return relaxedResult;
  }

  // Strategy 3: Full document scan for asset class mentions
  const scanResult = scanDocumentForAssetClasses(fullText, pages);
  if (scanResult && scanResult.length >= 2) {
    debugLog('Strategy 3 (document scan) succeeded:', scanResult);
    return scanResult;
  }

  // Strategy 4: Absolute fallback - only used when nothing else works
  // This should rarely happen if the PDF contains any recognizable asset class names
  const defaultColumns = ['Australian Equities', 'Australian Fixed Interest', 'Cash'];
  console.warn('[AssetAllocationParser] WARNING: Could not detect asset classes from PDF. Using default fallback. This may cause misclassification.');
  debugLog('Strategy 4 (default fallback):', defaultColumns);
  return defaultColumns;
}

/* ---------------------------------------------
   Strategy 1: Strict Header Line Detection
   Original logic - requires "Total" AND "$"
---------------------------------------------- */
function detectHeaderLineStrict(pages) {
  for (const page of pages) {
    for (const rawLine of page.lines) {
      const line = String(rawLine ?? '').trim();

      // Must be a likely table header line with both "Total" and "$"
      const hasTotalHeader = /\bTotal\b/i.test(line) && /\$/i.test(line);
      if (!hasTotalHeader) continue;

      const hits = HEADER_LABELS.filter(h => h.re.test(line));
      if (hits.length >= 2) {
        const ordered = hits
          .map(h => ({ name: h.key, idx: line.search(h.re) }))
          .filter(x => x.idx >= 0)
          .sort((a, b) => a.idx - b.idx)
          .map(x => x.name);

        debugLog('Strict header line found:', line);
        return ordered.length >= 2 ? ordered : null;
      }
    }
  }
  return null;
}

/* ---------------------------------------------
   Strategy 2: Relaxed Header Line Detection
   FIX: Does NOT require "$" symbol, only "Total" word
   and multiple asset class names on the same line
---------------------------------------------- */
function detectHeaderLineRelaxed(pages) {
  for (const page of pages) {
    for (const rawLine of page.lines) {
      const line = String(rawLine ?? '').trim();

      // Relaxed: only requires "Total" word (case insensitive)
      // This catches headers like "Australian Fixed Interest Cash Direct Property Total"
      const hasTotalWord = /\bTotal\b/i.test(line);
      if (!hasTotalWord) continue;

      // Skip lines that look like data rows (contain currency values or many percentages)
      // Header lines should primarily be text labels
      const currencyCount = (line.match(/\$?\s*[\d,]+\.\d{2}/g) || []).length;
      const percentCount = (line.match(/\d+\.?\d*\s*%/g) || []).length;
      
      // If the line has many numbers, it's probably a data row, not a header
      if (currencyCount > 2 || percentCount > 2) continue;

      const hits = HEADER_LABELS.filter(h => h.re.test(line));
      if (hits.length >= 2) {
        const ordered = hits
          .map(h => ({ name: h.key, idx: line.search(h.re) }))
          .filter(x => x.idx >= 0)
          .sort((a, b) => a.idx - b.idx)
          .map(x => x.name);

        debugLog('Relaxed header line found:', line);
        return ordered.length >= 2 ? ordered : null;
      }
    }
  }
  return null;
}

/* ---------------------------------------------
   Strategy 3: Full Document Scan
   FIX: Scans the entire document to find which
   asset classes are actually mentioned, then
   returns them in a sensible order.
   
   This prevents misclassification when header
   detection fails but asset classes are mentioned
   elsewhere in the document (e.g., in holdings).
---------------------------------------------- */
function scanDocumentForAssetClasses(fullText, pages) {
  // Combine all text for scanning
  let combinedText = fullText || '';
  for (const page of pages) {
    for (const line of page.lines) {
      combinedText += ' ' + String(line ?? '');
    }
  }

  // Find all asset classes mentioned in the document
  const foundClasses = new Set();
  
  for (const label of HEADER_LABELS) {
    if (label.re.test(combinedText)) {
      foundClasses.add(label.key);
    }
  }

  // If we found asset classes, return them in the canonical order
  // This ensures consistent ordering even if they appear scattered in the document
  if (foundClasses.size >= 2) {
    const orderedResult = KNOWN_ASSET_CLASSES.filter(ac => foundClasses.has(ac));
    
    // Validate: we need at least 2 meaningful asset classes
    // Exclude 'Other' and 'Unknown' from the minimum count as they're too generic
    const meaningfulClasses = orderedResult.filter(ac => ac !== 'Other' && ac !== 'Unknown');
    
    if (meaningfulClasses.length >= 2) {
      debugLog('Document scan found asset classes:', orderedResult);
      return orderedResult;
    }
  }

  // Special case: look for very specific patterns that indicate certain asset classes
  // even if the full name isn't present
  const inferredClasses = [];
  
  // Check for Fixed Interest indicators
  if (/Fixed\s+Interest/i.test(combinedText) || /Bond/i.test(combinedText)) {
    // Determine if Australian or International based on context
    if (/Australian.*Fixed\s+Interest|Fixed\s+Interest.*Australian/i.test(combinedText)) {
      inferredClasses.push('Australian Fixed Interest');
    }
    if (/International.*Fixed\s+Interest|Fixed\s+Interest.*International/i.test(combinedText)) {
      inferredClasses.push('International Fixed Interest');
    }
    // If just "Fixed Interest" without qualifier, assume Australian as it's more common
    if (inferredClasses.length === 0 && /Fixed\s+Interest/i.test(combinedText)) {
      inferredClasses.push('Australian Fixed Interest');
    }
  }
  
  // Check for Cash
  if (/\bCash\b/i.test(combinedText) && !/Foreign\s+Cash/i.test(combinedText)) {
    inferredClasses.push('Cash');
  }
  
  // Check for Direct Property
  if (/Direct\s+Property/i.test(combinedText) || /Property\s+Direct/i.test(combinedText)) {
    inferredClasses.push('Direct Property');
  }
  
  // Check for Listed Property
  if (/Listed\s+Property/i.test(combinedText) || /Property\s+Trust|REIT/i.test(combinedText)) {
    inferredClasses.push('Listed Property');
  }

  if (inferredClasses.length >= 2) {
    debugLog('Document scan inferred asset classes:', inferredClasses);
    return inferredClasses;
  }

  return null;
}

/* ---------------------------------------------
   Find and Parse TOTAL Row
   Handles both single-line and split-line formats
---------------------------------------------- */
function findAndParseTotalRow(pages, detectedColumns) {
  const allLines = [];

  // Flatten all lines with their indices for context
  for (const page of pages) {
    for (let i = 0; i < page.lines.length; i++) {
      const line = String(page.lines[i] ?? '').trim();
      if (line) {
        allLines.push({ text: line, pageLines: page.lines, lineIndex: i });
      }
    }
  }

  // Strategy 1: Look for a line starting with "Total" that has both values and percentages
  for (let i = 0; i < allLines.length; i++) {
    const { text } = allLines[i];

    if (!isTotalRowCandidate(text)) continue;

    // Check if this single line has both values and percentages
    const singleLineResult = parseSingleLineTotalRow(text, detectedColumns);
    if (singleLineResult && singleLineResult.length > 0) {
      debugLog('Parsed single-line TOTAL row:', text);
      return singleLineResult;
    }
  }

  // Strategy 2: Look for split TOTAL rows (values on one line, percentages on next)
  for (let i = 0; i < allLines.length; i++) {
    const { text, pageLines, lineIndex } = allLines[i];

    if (!isTotalRowCandidate(text)) continue;

    // Check if this line has values but no/few percentages
    const values = extractCurrencyValues(text);
    const percentages = extractPercentages(text);

    debugLog(`Checking line "${text.substring(0, 50)}..." - values: ${values.length}, percentages: ${percentages.length}`);

    if (values.length >= 2 && percentages.length < values.length) {
      // Look for percentage line immediately after
      const nextLineIndex = lineIndex + 1;
      if (nextLineIndex < pageLines.length) {
        const nextLine = String(pageLines[nextLineIndex] ?? '').trim();
        const nextPercentages = extractPercentages(nextLine);

        debugLog(`Next line "${nextLine.substring(0, 50)}..." - percentages: ${nextPercentages.length}`);

        // The next line should have roughly matching number of percentages
        if (nextPercentages.length >= 2 && nextPercentages.length <= values.length + 1) {
          const splitResult = parseSplitTotalRow(values, nextPercentages, detectedColumns);
          if (splitResult && splitResult.length > 0) {
            debugLog('Parsed split TOTAL row');
            return splitResult;
          }
        }
      }
    }
  }

  // Strategy 3: Fallback - merge adjacent lines and try parsing
  for (let i = 0; i < allLines.length; i++) {
    const { text, pageLines, lineIndex } = allLines[i];

    if (!isTotalRowCandidate(text)) continue;

    // Try merging with next 1-2 lines
    let mergedText = text;
    for (let j = 1; j <= 2; j++) {
      const nextIdx = lineIndex + j;
      if (nextIdx < pageLines.length) {
        const nextLine = String(pageLines[nextIdx] ?? '').trim();
        // Don't merge if next line looks like a new row (starts with text that isn't a number/percent)
        if (nextLine && !isNewTableRow(nextLine)) {
          mergedText += ' ' + nextLine;
        }
      }
    }

    if (mergedText !== text) {
      debugLog('Trying merged text:', mergedText.substring(0, 100) + '...');
      const mergedResult = parseSingleLineTotalRow(mergedText, detectedColumns);
      if (mergedResult && mergedResult.length > 0) {
        debugLog('Parsed merged TOTAL row');
        return mergedResult;
      }
    }
  }

  return null;
}

/* ---------------------------------------------
   Helper: Check if line is a TOTAL row candidate
---------------------------------------------- */
function isTotalRowCandidate(text) {
  const t = text.trim().toLowerCase();

  // Must contain "total" as a word
  if (!/\btotal\b/.test(t)) return false;

  // Skip lines that are clearly NOT the allocation table total:
  // - "Total:" with colon (usually legend/summary)
  // - Lines with only "Total" and a single value (not the multi-column row)
  // - Lines containing "100.0%" alone (legend percentages)
  if (/^total:\s*[\d.]+%?$/i.test(t)) return false;

  // Should have some numeric content
  if (!/\d/.test(t)) return false;

  return true;
}

/* ---------------------------------------------
   Helper: Check if a line starts a new table row
---------------------------------------------- */
function isNewTableRow(text) {
  const t = text.trim();
  // New rows typically start with text (company name, "Total", etc.)
  // Percentage-only or value-only lines are continuations
  if (/^[\d$,.\s%]+$/.test(t)) return false; // Only numbers/currency/percent
  if (/^(AMP|ANZ|Bank|BOQ|Great|Health|Medibank|SUN|Westpac|NAB|CBA|Macquarie)/i.test(t)) return true;
  if (/^total\b/i.test(t)) return true;
  return /^[a-zA-Z]/.test(t); // Starts with letter
}

/* ---------------------------------------------
   Parse Single-Line TOTAL Row
   Handles format: "Total 115,298.06 10.61% 855,241.13 78.67% ..."
---------------------------------------------- */
function parseSingleLineTotalRow(line, detectedColumns) {
  // Extract all value-percent pairs
  // Pattern: currency value followed by percentage
  const pairRegex = /(\$?\s*[\d,]+\.?\d*)\s+(\d+\.?\d*)\s*%/g;
  const pairs = [];
  let match;

  while ((match = pairRegex.exec(line)) !== null) {
    const value = parseCurrency(match[1]);
    const percent = parseFloat(match[2]);
    if (!isNaN(value) && !isNaN(percent)) {
      pairs.push({ value, percent });
    }
  }

  debugLog('Single-line pairs found:', pairs.length, pairs);

  if (pairs.length === 0) return null;

  return mapPairsToAssetClasses(pairs, detectedColumns);
}

/* ---------------------------------------------
   Parse Split TOTAL Row
   Handles format where values and percentages are on separate lines
---------------------------------------------- */
function parseSplitTotalRow(values, percentages, detectedColumns) {
  // Values array should be >= percentages array (might include grand total)
  // Percentages array might include the 100% grand total

  debugLog('Split row - values:', values, 'percentages:', percentages);

  // Remove grand total (100%) from percentages if present
  let filteredPercentages = [...percentages];
  const last = filteredPercentages[filteredPercentages.length - 1];
  if (last && Math.abs(last - 100) < 0.1) {
    filteredPercentages.pop();
  }

  // Also need to potentially remove grand total from values
  // The grand total value is typically at the end and is the sum of others
  let filteredValues = [...values];
  if (filteredValues.length > filteredPercentages.length) {
    // Remove the last value (grand total) to match percentages count
    filteredValues.pop();
  }

  // Now pair them up
  const pairs = [];
  const count = Math.min(filteredValues.length, filteredPercentages.length);
  for (let i = 0; i < count; i++) {
    pairs.push({
      value: filteredValues[i],
      percent: filteredPercentages[i],
    });
  }

  debugLog('Split row pairs:', pairs);

  return mapPairsToAssetClasses(pairs, detectedColumns);
}

/* ---------------------------------------------
   Map Pairs to Asset Classes
   Assigns value/percent pairs to detected columns
---------------------------------------------- */
function mapPairsToAssetClasses(pairs, detectedColumns) {
  // Remove the grand total column (100%) if present at the end
  let filteredPairs = [...pairs];
  const last = filteredPairs[filteredPairs.length - 1];
  if (last && Math.abs(last.percent - 100) < 0.1) {
    filteredPairs.pop();
  }

  // Map pairs to columns
  const assetClasses = [];
  for (let i = 0; i < filteredPairs.length; i++) {
    const columnName = detectedColumns[i] || KNOWN_ASSET_CLASSES[i] || `Unknown Class ${i + 1}`;
    assetClasses.push({
      name: columnName,
      value: filteredPairs[i].value,
      percent: filteredPairs[i].percent,
      source: 'total_row',
    });
  }

  return assetClasses;
}

/* ---------------------------------------------
   Extract Currency Values from Text
---------------------------------------------- */
function extractCurrencyValues(text) {
  // Match currency values: $115,298.06 or 115,298.06 or 115298.06
  const regex = /\$?\s*([\d,]+\.\d{2})\b/g;
  const values = [];
  let match;

  while ((match = regex.exec(text)) !== null) {
    const value = parseCurrency(match[1]);
    if (!isNaN(value) && value > 0) {
      values.push(value);
    }
  }

  return values;
}

/* ---------------------------------------------
   Extract Percentages from Text
---------------------------------------------- */
function extractPercentages(text) {
  // Match percentages: 10.61%, 78.67 %, 100%
  const regex = /(\d+\.?\d*)\s*%/g;
  const percentages = [];
  let match;

  while ((match = regex.exec(text)) !== null) {
    const pct = parseFloat(match[1]);
    if (!isNaN(pct)) {
      percentages.push(pct);
    }
  }

  return percentages;
}

/* ---------------------------------------------
   Extract Report Date
---------------------------------------------- */
function extractReportDate(text) {
  const patterns = [
    /as\s+at\s+(\d{1,2}\s+\w+\s+\d{4})/i,
    /as\s+at\s+(\d{1,2}\/\d{1,2}\/\d{4})/i,
    /Investment\s+Allocation\s+as\s+at\s+(\d{1,2}\s+\w+\s+\d{4})/i,
  ];

  for (const p of patterns) {
    const match = text.match(p);
    if (match) {
      debugLog('Found date match:', match[1]);
      return parseDate(match[1]);
    }
  }

  return null;
}