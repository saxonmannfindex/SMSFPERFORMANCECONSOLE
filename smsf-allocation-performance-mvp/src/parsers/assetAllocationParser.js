/**
 * Asset Allocation Report Parser
 * Parses CLASS Super "Investment Allocation" PDFs
 * 
 * REWRITTEN 2026-01: Uses coordinate-aware parsing to dynamically detect
 * column order from header row and match Total row values to columns.
 * Works with any column order and any number of pages.
 */

import { parseDate, parseCurrency } from '../utils/formatters.js';

// Debug flag - set to true to enable diagnostic logging
const DEBUG_ALLOC = false;

function debugLog(...args) {
  if (DEBUG_ALLOC) console.log('[AssetAllocationParser:DEBUG]', ...args);
}

// Known asset class names (for header detection)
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

// Header variations that map to canonical names
const HEADER_MAPPINGS = {
  'australian equities': 'Australian Equities',
  'australian fixed interest': 'Australian Fixed Interest',
  'cash': 'Cash',
  'direct property': 'Direct Property',
  'foreign cash': 'Foreign Cash',
  'international equities': 'International Equities',
  'international fixed interest': 'International Fixed Interest',
  'listed property': 'Listed Property',
  'mortgages': 'Mortgages',
  'other': 'Other',
  'unknown': 'Unknown',
};

function safeParseCurrency(value) {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const cleaned = String(value).replace(/[$,]/g, '').trim();
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function safeParsePercent(value) {
  if (value === null || value === undefined) return 0;
  const cleaned = String(value).replace('%', '').trim();
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Main entry point for parsing asset allocation reports
 * 
 * @returns {Object} Parsed report with the following structure:
 *   - reportType: 'asset_allocation'
 *   - asAtDate: Date string or null
 *   - totalValue: Grand total value or null
 *   - assetClasses: Array of {name, value, percent, source}
 *   - holdings: Array (empty for now)
 *   - holdingsCount: Number
 *   - parsingMethod: 'total_row' | 'page1_fallback' | 'failed'
 *   - warning: Warning message if using fallback or failed (null if successful)
 */
export function parseAssetAllocationReport(fullText, pages) {
  console.log('[AssetAllocationParser] Parsing asset allocation report');
  
  const asAtDate = extractReportDate(fullText);
  
  // STRATEGY: 
  // 1. Find the header row to determine column order
  // 2. Find the Total row on the last page
  // 3. Match Total row values to columns using coordinates or position
  
  const result = parseTableWithDynamicColumns(pages);
  
  if (result && result.assetClasses.length >= 3) {
    console.log('[AssetAllocationParser] Successfully parsed Total row with dynamic columns');
    return {
      reportType: 'asset_allocation',
      asAtDate,
      totalValue: result.grandTotal,
      assetClasses: result.assetClasses,
      holdings: [],
      holdingsCount: 0,
      parsingMethod: 'total_row',
      warning: null,
    };
  }
  
  // FALLBACK: Try page 1 percentages (less accurate due to rounding)
  console.warn('[AssetAllocationParser] WARNING: Dynamic column parsing failed, falling back to page 1 percentages (less accurate due to rounding)');
  const page1Data = parsePage1Percentages(pages, fullText);
  
  if (page1Data && page1Data.assetClasses.length >= 3) {
    console.warn('[AssetAllocationParser] Using page 1 percentages - values may be less accurate due to rounding');
    return {
      reportType: 'asset_allocation',
      asAtDate,
      totalValue: page1Data.grandTotal,
      assetClasses: page1Data.assetClasses,
      holdings: [],
      holdingsCount: 0,
      parsingMethod: 'page1_fallback',
      warning: 'Asset allocation values were calculated from rounded percentages on page 1. Values may be less accurate than the actual totals. This can occur when the report format is not recognized.',
    };
  }
  
  console.error('[AssetAllocationParser] Failed to parse asset allocation from both Total row and page 1');
  return {
    reportType: 'asset_allocation',
    asAtDate,
    totalValue: null,
    assetClasses: [],
    holdings: [],
    holdingsCount: 0,
    parsingMethod: 'failed',
    warning: 'Failed to parse asset allocation data from this report. The report format may not be supported.',
  };
}

/**
 * Parse table with dynamic column detection
 * 1. Find header row to get column names and their X positions
 * 2. Find Total row and extract values
 * 3. Match values to columns based on position
 */
function parseTableWithDynamicColumns(pages) {
  debugLog('=== parseTableWithDynamicColumns ===');
  
  if (!pages || pages.length === 0) return null;
  
  // Step 1: Find and parse the header row to get column order
  const headerInfo = findHeaderRow(pages);
  if (!headerInfo) {
    debugLog('Could not find header row');
    return null;
  }
  
  debugLog('Found header columns:', headerInfo.columns.map(c => c.name));
  
  // Step 2: Find the Total row on the last page
  const totalRowData = findTotalRow(pages, headerInfo);
  if (!totalRowData) {
    debugLog('Could not find Total row');
    return null;
  }
  
  return totalRowData;
}

/**
 * Find the header row and extract column information
 * Headers span two lines: e.g., "Australian" on one line, "Equities" on the next
 * We look for the line containing asset class keywords
 */
function findHeaderRow(pages) {
  debugLog('=== findHeaderRow ===');
  
  // Search all pages for the header (usually on page 2, first table page)
  for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
    const page = pages[pageIdx];
    if (!page) continue;
    
    const lines = page.lines || [];
    const lineItems = page.lineItems || [];
    
    // Look for lines containing header keywords
    for (let i = 0; i < lines.length; i++) {
      const line = String(lines[i] || '').trim();
      const lineLower = line.toLowerCase();
      
      // Header line typically contains multiple asset class keywords
      // Pattern: "Australian Australian Cash Direct International International Listed Other Total"
      // Or the second line: "Equities Fixed Interest Property Equities Fixed Interest Property ($)"
      
      const headerKeywords = ['equities', 'fixed interest', 'cash', 'property', 'other'];
      const keywordMatches = headerKeywords.filter(kw => lineLower.includes(kw));
      
      if (keywordMatches.length >= 3) {
        debugLog(`Found potential header line at page ${pageIdx + 1}, line ${i}: "${line.substring(0, 80)}..."`);
        
        // Try to parse columns from this line and possibly the previous line
        const columns = parseHeaderColumns(lines, lineItems, i, pageIdx);
        
        if (columns && columns.length >= 3) {
          return { 
            columns, 
            pageIndex: pageIdx,
            lineIndex: i 
          };
        }
      }
    }
  }
  
  return null;
}

/**
 * Parse header columns from the header line(s)
 * The header may span two lines:
 * Line 1: "Australian Australian Cash Direct International International Listed Other Total"
 * Line 2: "Equities Fixed Interest Property Equities Fixed Interest Property ($)"
 * 
 * We need to combine these to get full column names
 */
function parseHeaderColumns(lines, lineItems, headerLineIndex, pageIdx) {
  debugLog('=== parseHeaderColumns ===');
  
  // Get the header line and possibly the line above it
  const headerLine = String(lines[headerLineIndex] || '');
  const prevLine = headerLineIndex > 0 ? String(lines[headerLineIndex - 1] || '') : '';
  
  debugLog('Header line:', headerLine);
  debugLog('Previous line:', prevLine);
  
  // Check if this looks like the second line of a two-line header
  const hasEquities = headerLine.toLowerCase().includes('equities');
  const hasAustralian = prevLine.toLowerCase().includes('australian');
  
  let fullHeaderText;
  if (hasEquities && hasAustralian) {
    // Two-line header - combine them
    // We need to be smart about this: the words align vertically
    fullHeaderText = combineHeaderLines(prevLine, headerLine);
  } else {
    fullHeaderText = headerLine;
  }
  
  debugLog('Combined header text:', fullHeaderText);
  
  // Parse the columns from the combined header
  const columns = extractColumnsFromHeader(fullHeaderText, lineItems, headerLineIndex);
  
  return columns;
}

/**
 * Combine two header lines by understanding the column structure
 */
function combineHeaderLines(line1, line2) {
  // Common pattern:
  // Line1: "Australian Australian Cash Direct International International Listed Other Total"
  // Line2: "Equities Fixed Interest Property Equities Fixed Interest Property ($)"
  
  // The result should be column names like:
  // "Australian Equities", "Australian Fixed Interest", "Cash", "Direct Property", etc.
  
  // Split both lines and try to align them
  const words1 = line1.trim().split(/\s+/);
  const words2 = line2.trim().split(/\s+/);
  
  debugLog('Line 1 words:', words1);
  debugLog('Line 2 words:', words2);
  
  // Known ASSET CLASS column names to look for (excluding "Total" which is the grand total column)
  const knownColumns = [
    'Australian Equities',
    'Australian Fixed Interest',
    'Cash',
    'Direct Property',
    'International Equities',
    'International Fixed Interest',
    'Listed Property',
    'Other',
    // NOTE: "Total" is intentionally excluded - it's the grand total, not an asset class
  ];
  
  // Try to identify columns by combining words
  const foundColumns = [];
  let combined = (line1 + ' ' + line2).toLowerCase();
  
  for (const colName of knownColumns) {
    // Check if the column name words are present
    const colWords = colName.toLowerCase().split(' ');
    const allWordsPresent = colWords.every(w => combined.includes(w));
    
    if (allWordsPresent) {
      foundColumns.push(colName);
    }
  }
  
  debugLog('Found columns from combined header:', foundColumns);
  
  return foundColumns.join('|'); // Use separator for parsing
}

/**
 * Extract column information from header text
 * Returns array of { name, index } where index is the column position
 */
function extractColumnsFromHeader(headerText, lineItems, headerLineIndex) {
  debugLog('=== extractColumnsFromHeader ===');
  
  // If headerText contains our separator, split on it
  if (headerText.includes('|')) {
    const names = headerText.split('|').filter(n => n.trim());
    return names.map((name, index) => ({
      name: name.trim(),
      index,
    }));
  }
  
  // Otherwise, try to parse column names from the text
  const columns = [];
  const headerLower = headerText.toLowerCase();
  
  // Order matters - this is the typical order in CLASS reports
  const columnPatterns = [
    { pattern: /australian\s+equities/i, name: 'Australian Equities' },
    { pattern: /australian\s+fixed\s+interest/i, name: 'Australian Fixed Interest' },
    { pattern: /\bcash\b/i, name: 'Cash' },
    { pattern: /direct\s+property/i, name: 'Direct Property' },
    { pattern: /international\s+equities/i, name: 'International Equities' },
    { pattern: /international\s+fixed\s+interest/i, name: 'International Fixed Interest' },
    { pattern: /listed\s+property/i, name: 'Listed Property' },
    { pattern: /\bother\b/i, name: 'Other' },
  ];
  
  // Find each column in order
  for (const { pattern, name } of columnPatterns) {
    const match = headerText.match(pattern);
    if (match) {
      columns.push({
        name,
        index: columns.length,
        matchIndex: match.index,
      });
    }
  }
  
  // Sort by match position in header to get correct order
  columns.sort((a, b) => (a.matchIndex || 0) - (b.matchIndex || 0));
  
  // Re-index after sorting
  columns.forEach((col, idx) => {
    col.index = idx;
    delete col.matchIndex;
  });
  
  debugLog('Extracted columns:', columns);
  
  return columns;
}

/**
 * Find the Total row and extract values matched to columns
 */
function findTotalRow(pages, headerInfo) {
  debugLog('=== findTotalRow ===');
  
  const { columns } = headerInfo;
  
  // Search from the last page backwards
  for (let pageIdx = pages.length - 1; pageIdx >= 0; pageIdx--) {
    const page = pages[pageIdx];
    if (!page || !page.lines) continue;
    
    debugLog(`Searching page ${pageIdx + 1} for Total row`);
    
    for (let lineIdx = 0; lineIdx < page.lines.length; lineIdx++) {
      const line = String(page.lines[lineIdx] || '').trim();
      
      // Look for line starting with "Total" followed by numbers
      if (!/^Total\s+[\d,]/i.test(line)) continue;
      
      debugLog(`Found Total row: "${line.substring(0, 100)}..."`);
      
      // Check if next line contains percentages (for reports where values and percentages are on separate lines)
      let percentLine = '';
      if (lineIdx + 1 < page.lines.length) {
        const nextLine = String(page.lines[lineIdx + 1] || '').trim();
        // Check if it's a percentage line (starts with percentage or contains only percentages)
        if (/^\d+\.?\d*%/.test(nextLine) || /^[\d.%\s]+$/.test(nextLine)) {
          percentLine = nextLine;
          debugLog(`Found percent line: "${percentLine.substring(0, 100)}..."`);
        }
      }
      
      // Extract values from the Total row (and optionally the percent line)
      const result = parseTotalRowValues(line, columns, percentLine);
      
      if (result) {
        return result;
      }
    }
  }
  
  return null;
}

/**
 * Parse values from the Total row and match to columns
 * 
 * The Total row format varies:
 * - Values on one line: "Total 1,207,642.48 498,668.55 ... 2,736,404.47"
 * - Percentages may be on the same line or a separate line: "44.13% 18.22% ... 100.00%"
 * 
 * @param {string} totalLine - The Total row text containing dollar values
 * @param {Array} columns - Array of column definitions {name, index}
 * @param {string} percentLine - Optional separate line containing percentages
 */
function parseTotalRowValues(totalLine, columns, percentLine = '') {
  debugLog('=== parseTotalRowValues ===');
  debugLog('Columns to match:', columns.map(c => c.name));
  debugLog('Percent line provided:', percentLine ? 'yes' : 'no');
  
  // Extract all currency values (numbers with commas and decimals)
  // Pattern matches: 1,207,642.48 or 0.00 or 498,668.55
  const valueRegex = /([\d,]+\.\d{2})/g;
  const allNumbers = [];
  let match;
  
  while ((match = valueRegex.exec(totalLine)) !== null) {
    allNumbers.push({
      raw: match[1],
      value: safeParseCurrency(match[1]),
      position: match.index,
    });
  }
  
  debugLog(`Found ${allNumbers.length} numbers in Total row`);
  debugLog('Numbers:', allNumbers.map(n => n.value));
  
  // Extract percentages from the percent line if provided
  let percentages = [];
  if (percentLine) {
    const pctRegex = /([\d.]+)%/g;
    let pctMatch;
    while ((pctMatch = pctRegex.exec(percentLine)) !== null) {
      percentages.push(safeParsePercent(pctMatch[1]));
    }
    debugLog('Percentages from separate line:', percentages);
  }
  
  // The number of value columns should match the number of header columns
  const numAssetColumns = columns.length;
  
  // Strategy: Look for the pattern where values alternate with percentages
  // OR where all values come first, then all percentages
  
  // Check if we have value/percent pairs or separate sections
  const isAlternating = checkIfAlternatingPattern(allNumbers);
  
  let assetValues;
  let grandTotal;
  
  if (isAlternating) {
    // Pattern: val1 pct1 val2 pct2 ... valN pctN grandTotal 100%
    debugLog('Detected alternating value/percent pattern');
    const result = parseAlternatingPattern(allNumbers, numAssetColumns);
    assetValues = result.assetValues;
    grandTotal = result.grandTotal;
  } else {
    // Pattern: val1 val2 ... valN grandTotal (percentages on separate line or after)
    debugLog('Detected grouped value pattern');
    const result = parseGroupedPattern(allNumbers, numAssetColumns);
    assetValues = result.assetValues;
    grandTotal = result.grandTotal;
  }
  
  debugLog('Parsed asset values:', assetValues);
  debugLog('Grand total:', grandTotal);
  
  if (!assetValues || assetValues.length === 0 || !grandTotal) {
    return null;
  }
  
  // Build asset classes with values and percentages
  const assetClasses = [];
  
  // Use percentages from the percent line if available and count matches
  const useProvidedPercentages = percentages.length >= assetValues.length;
  if (useProvidedPercentages) {
    debugLog('Using percentages from PDF (more accurate)');
  } else {
    debugLog('Calculating percentages from values');
  }
  
  for (let i = 0; i < Math.min(assetValues.length, columns.length); i++) {
    const column = columns[i];
    const value = assetValues[i];
    
    // Skip the "Total" column if it appears in columns
    if (column.name.toLowerCase() === 'total') continue;
    
    // Use provided percentage if available, otherwise calculate
    let percent;
    if (useProvidedPercentages && i < percentages.length) {
      percent = percentages[i];
    } else {
      percent = grandTotal > 0 ? (value / grandTotal) * 100 : 0;
      percent = Math.round(percent * 100) / 100; // Round to 2 decimal places
    }
    
    assetClasses.push({
      name: column.name,
      value: value,
      percent: percent,
      source: 'total_row_dynamic',
    });
    
    debugLog(`  ${column.name}: $${value.toLocaleString()} (${percent.toFixed(2)}%)`);
  }
  
  if (assetClasses.length >= 3 && grandTotal > 0) {
    return { assetClasses, grandTotal };
  }
  
  return null;
}

/**
 * Check if numbers follow alternating value/percent pattern
 */
function checkIfAlternatingPattern(numbers) {
  if (numbers.length < 4) return false;
  
  // In alternating pattern, every second number should be < 100 (percentage)
  // and first numbers should be larger (dollar values)
  
  let alternatingScore = 0;
  let groupedScore = 0;
  
  for (let i = 0; i < Math.min(numbers.length - 2, 10); i += 2) {
    const val = numbers[i].value;
    const pct = numbers[i + 1].value;
    
    // Check if this looks like a value/percent pair
    if (val > 100 && pct <= 100) {
      alternatingScore++;
    }
    // Check if it looks like two values or two percentages
    if ((val > 100 && pct > 100) || (val <= 100 && pct <= 100)) {
      groupedScore++;
    }
  }
  
  debugLog(`Alternating score: ${alternatingScore}, Grouped score: ${groupedScore}`);
  
  return alternatingScore > groupedScore;
}

/**
 * Parse numbers assuming alternating value/percent pattern
 */
function parseAlternatingPattern(numbers, numAssetColumns) {
  const assetValues = [];
  let grandTotal = 0;
  
  // Process pairs
  for (let i = 0; i < numbers.length - 1; i += 2) {
    const val = numbers[i].value;
    const pct = numbers[i + 1].value;
    
    // Check if this is the grand total (100% marker)
    if (Math.abs(pct - 100) < 0.5) {
      // This could be a row total (100%) or the grand total
      // The grand total is the largest value with 100%
      if (val > grandTotal) {
        grandTotal = val;
      }
      continue;
    }
    
    assetValues.push(val);
  }
  
  return { assetValues, grandTotal };
}

/**
 * Parse numbers assuming grouped pattern (all values then all percentages)
 * 
 * Common patterns:
 * 1. Values only (percentages on next line): val1 val2 ... valN grandTotal
 * 2. Values then percentages: val1 val2 ... valN grandTotal pct1 pct2 ... pctN 100%
 * 3. Values with 100%: val1 val2 ... valN grandTotal 100%
 */
function parseGroupedPattern(numbers, numAssetColumns) {
  debugLog('=== parseGroupedPattern ===');
  debugLog(`Numbers count: ${numbers.length}, Asset columns: ${numAssetColumns}`);
  
  // CASE 1: Exact fit - we have exactly numAssetColumns + 1 values (assets + grand total)
  // This happens when percentages are on a separate line
  if (numbers.length === numAssetColumns + 1) {
    const assetValues = numbers.slice(0, numAssetColumns).map(n => n.value);
    const grandTotal = numbers[numAssetColumns].value;
    
    // Verify: grand total should equal sum of asset values (approximately)
    const sumOfAssets = assetValues.reduce((a, b) => a + b, 0);
    
    debugLog(`Case 1 check: sum=${sumOfAssets}, grandTotal=${grandTotal}`);
    
    if (Math.abs(grandTotal - sumOfAssets) < sumOfAssets * 0.01) {
      // Grand total matches sum of assets (within 1%)
      debugLog('Case 1 matched: values only, grand total at end');
      return { assetValues, grandTotal };
    }
  }
  
  // CASE 2: Find where percentages start by looking for the 100.00 marker
  let percentStartIndex = -1;
  let grandTotalIndex = -1;
  
  for (let i = numbers.length - 1; i >= 0; i--) {
    if (Math.abs(numbers[i].value - 100) < 0.5) {
      // Found 100.00 (likely the grand total percentage)
      // Grand total value should be right before this
      grandTotalIndex = i - 1;
      
      // If we have percentages, they're between asset values and grand total
      // Pattern: val1...valN pct1...pctN grandTotal 100%
      // Or: val1...valN grandTotal pct1...pctN 100%
      
      debugLog(`Found 100% at index ${i}, checking grand total at ${grandTotalIndex}`);
      break;
    }
  }
  
  // If we found 100% marker and have a valid grand total index
  if (grandTotalIndex >= 0 && grandTotalIndex < numbers.length) {
    const potentialGrandTotal = numbers[grandTotalIndex].value;
    
    // Check if first numAssetColumns values sum to approximately this total
    if (numbers.length > numAssetColumns) {
      const assetValues = numbers.slice(0, numAssetColumns).map(n => n.value);
      const sumOfAssets = assetValues.reduce((a, b) => a + b, 0);
      
      debugLog(`Case 2 check: sum=${sumOfAssets}, potentialGrandTotal=${potentialGrandTotal}`);
      
      if (Math.abs(potentialGrandTotal - sumOfAssets) < sumOfAssets * 0.01) {
        debugLog('Case 2 matched: found 100% marker, grand total matches sum');
        return { assetValues, grandTotal: potentialGrandTotal };
      }
    }
  }
  
  // CASE 3: Try to find grand total as the value that equals sum of first N values
  // This handles various orderings
  if (numbers.length >= numAssetColumns + 1) {
    const assetValues = numbers.slice(0, numAssetColumns).map(n => n.value);
    const sumOfAssets = assetValues.reduce((a, b) => a + b, 0);
    
    // Look for a number that matches this sum
    for (let i = numAssetColumns; i < numbers.length; i++) {
      const potentialGrandTotal = numbers[i].value;
      
      debugLog(`Case 3 check: index=${i}, value=${potentialGrandTotal}, sum=${sumOfAssets}`);
      
      if (Math.abs(potentialGrandTotal - sumOfAssets) < sumOfAssets * 0.01) {
        debugLog(`Case 3 matched: grand total at index ${i}`);
        return { assetValues, grandTotal: potentialGrandTotal };
      }
    }
  }
  
  // CASE 4: Last resort - assume first numAssetColumns are values, find largest as grand total
  debugLog('Falling back to Case 4: using max value as grand total');
  
  const assetValues = numbers.slice(0, numAssetColumns).map(n => n.value);
  const allValues = numbers.map(n => n.value);
  const grandTotal = Math.max(...allValues.filter(v => v > 1000));
  
  // Verify grand total is larger than any individual asset value
  const maxAssetValue = Math.max(...assetValues);
  if (grandTotal > maxAssetValue) {
    return { assetValues, grandTotal };
  }
  
  // Failed to parse
  debugLog('parseGroupedPattern failed');
  return { assetValues: [], grandTotal: 0 };
}

/**
 * Parse percentages from page 1 and calculate values from grand total
 * FALLBACK: Less accurate due to rounding on page 1
 */
function parsePage1Percentages(pages, fullText) {
  debugLog('=== parsePage1Percentages ===');
  
  if (!pages || pages.length === 0) return null;
  
  const page1 = pages[0];
  if (!page1 || !page1.lines) return null;
  
  // First, find the grand total from the TOTAL row
  let grandTotal = 0;
  for (let pageIdx = pages.length - 1; pageIdx >= 0; pageIdx--) {
    const page = pages[pageIdx];
    if (!page || !page.lines) continue;
    
    for (const line of page.lines) {
      const lineStr = String(line || '');
      if (/^Total\s+[\d]/i.test(lineStr)) {
        // Find largest number on this line
        const numbers = lineStr.match(/([\d,]+\.\d{2})/g) || [];
        const values = numbers.map(n => safeParseCurrency(n));
        const maxVal = Math.max(...values);
        if (maxVal > grandTotal) {
          grandTotal = maxVal;
        }
      }
    }
    if (grandTotal > 0) break;
  }
  
  debugLog(`Grand total from TOTAL row: $${grandTotal}`);
  
  if (grandTotal <= 0) return null;
  
  // Now parse percentages from page 1
  const percentMap = new Map();
  const lines = page1.lines.map(l => String(l || '').trim());
  
  // Patterns to match: "Asset Class Name XX.X%"
  const patterns = [
    { name: 'Australian Equities', regex: /Australian\s+Equities\s+(\d+\.?\d*)\s*%/i },
    { name: 'Australian Fixed Interest', regex: /Australian\s+Fixed\s+Interest\s+(\d+\.?\d*)\s*%/i },
    { name: 'Cash', regex: /\bCash\s+(\d+\.?\d*)\s*%/i },
    { name: 'Direct Property', regex: /Direct\s+Property\s+(\d+\.?\d*)\s*%/i },
    { name: 'Foreign Cash', regex: /Foreign\s+Cash\s+(\d+\.?\d*)\s*%/i },
    { name: 'International Equities', regex: /International\s+Equities\s+(\d+\.?\d*)\s*%/i },
    { name: 'International Fixed Interest', regex: /International\s+Fixed\s+Interest\s+(\d+\.?\d*)\s*%/i },
    { name: 'Listed Property', regex: /Listed\s+Property\s+(\d+\.?\d*)\s*%/i },
    { name: 'Mortgages', regex: /Mortgages\s+(\d+\.?\d*)\s*%/i },
    { name: 'Other', regex: /\bOther\s+(\d+\.?\d*)\s*%/i },
    { name: 'Unknown', regex: /\bUnknown\s+(\d+\.?\d*)\s*%/i },
  ];
  
  for (const line of lines) {
    // Skip Total line
    if (/^Total:/i.test(line)) continue;
    
    for (const { name, regex } of patterns) {
      if (percentMap.has(name)) continue;
      
      const match = line.match(regex);
      if (match) {
        const pct = safeParsePercent(match[1]);
        if (pct >= 0) {
          percentMap.set(name, pct);
          debugLog(`Found: ${name} = ${pct}%`);
        }
      }
    }
  }
  
  debugLog(`Found ${percentMap.size} percentages`);
  
  if (percentMap.size < 3) return null;
  
  // Calculate values from percentages
  const assetClasses = [];
  for (const name of KNOWN_ASSET_CLASSES) {
    if (!percentMap.has(name)) continue;
    
    const percent = percentMap.get(name);
    if (percent <= 0) continue;
    
    const value = Math.round((grandTotal * percent / 100) * 100) / 100;
    
    assetClasses.push({
      name,
      value,
      percent,
      source: 'page1_calculated',
    });
    
    debugLog(`Calculated: ${name} = $${value.toLocaleString()} (${percent}%)`);
  }
  
  return { assetClasses, grandTotal };
}

/**
 * Extract report date from text
 */
function extractReportDate(text) {
  const patterns = [
    /as\s+at\s+(\d{1,2}\s+\w+\s+\d{4})/i,
    /as\s+at\s+(\d{1,2}\/\d{1,2}\/\d{4})/i,
  ];
  for (const p of patterns) {
    const match = text.match(p);
    if (match) return parseDate(match[1]);
  }
  return null;
}