/**
 * AssetAllocation Component
 * 
 * Presentation-grade asset allocation display with pie chart
 * Visual pie chart with percentage labels and legend
 */
export default function AssetAllocation({ fund }) {
  if (!fund?.assetAllocation?.assetClasses) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200/60 shadow-sm h-full">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="text-sm font-semibold text-gray-900">Asset Allocation</h3>
        </div>
        <div className="p-6">
          <div className="flex flex-col items-center justify-center py-12">
            <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center mb-4">
              <svg className="w-7 h-7 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
              </svg>
            </div>
            <p className="text-sm text-gray-500 text-center max-w-[200px]">
              Upload Asset Allocation report to view breakdown
            </p>
          </div>
        </div>
      </div>
    );
  }

  const { assetClasses, totalValue, asAtDate, warning, parsingMethod } = fund.assetAllocation;
  
  // Calculate percentages if not provided
  const classesWithPercent = assetClasses.map(ac => ({
    ...ac,
    calculatedPercent: totalValue > 0 ? (ac.value / totalValue) * 100 : 0
  })).sort((a, b) => b.value - a.value);

  // Color palette for asset classes (hex colors for SVG)
  const colorMap = {
    'Australian Equities': '#3b5998',
    'Australian Fixed Interest': '#8b9dc3',
    'Cash': '#f7c948',
    'Direct Property': '#10b981',
    'International Equities': '#6b8e23',
    'International Fixed Interest': '#4a90a4',
    'Listed Property': '#d946ef',
    'Other': '#6b7280',
    'Unknown': '#9ca3af',
    'Foreign Cash': '#fbbf24',
    'Mortgages': '#78716c'
  };

  const getColor = (name) => {
    return colorMap[name] || '#9ca3af';
  };

  const formatCurrency = (value) => {
    if (value == null) return '—';
    return new Intl.NumberFormat('en-AU', {
      style: 'currency',
      currency: 'AUD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  // Calculate pie chart segments
  const pieSegments = [];
  let cumulativePercent = 0;
  
  classesWithPercent.forEach((ac, index) => {
    const startAngle = cumulativePercent * 3.6; // Convert percentage to degrees
    const endAngle = (cumulativePercent + ac.calculatedPercent) * 3.6;
    const midAngle = (startAngle + endAngle) / 2;
    
    pieSegments.push({
      ...ac,
      startAngle,
      endAngle,
      midAngle,
      color: getColor(ac.name),
      index
    });
    
    cumulativePercent += ac.calculatedPercent;
  });

  // SVG pie chart helpers
  const polarToCartesian = (centerX, centerY, radius, angleInDegrees) => {
    const angleInRadians = (angleInDegrees - 90) * Math.PI / 180;
    return {
      x: centerX + (radius * Math.cos(angleInRadians)),
      y: centerY + (radius * Math.sin(angleInRadians))
    };
  };

  const describeArc = (x, y, radius, startAngle, endAngle) => {
    const start = polarToCartesian(x, y, radius, endAngle);
    const end = polarToCartesian(x, y, radius, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
    
    return [
      "M", x, y,
      "L", start.x, start.y,
      "A", radius, radius, 0, largeArcFlag, 0, end.x, end.y,
      "Z"
    ].join(" ");
  };

  // Calculate label positions
  const getLabelPosition = (segment, radius, centerX, centerY) => {
    const midAngleRad = (segment.midAngle - 90) * Math.PI / 180;
    const labelRadius = radius + 15; // Distance from pie edge
    return {
      x: centerX + labelRadius * Math.cos(midAngleRad),
      y: centerY + labelRadius * Math.sin(midAngleRad)
    };
  };

  // Calculate callout line positions for labels
  const getCalloutPoints = (segment, innerRadius, outerRadius, centerX, centerY) => {
    const midAngleRad = (segment.midAngle - 90) * Math.PI / 180;
    
    // Point on the pie edge
    const pieEdge = {
      x: centerX + innerRadius * Math.cos(midAngleRad),
      y: centerY + innerRadius * Math.sin(midAngleRad)
    };
    
    // Point extending outward
    const outerPoint = {
      x: centerX + outerRadius * Math.cos(midAngleRad),
      y: centerY + outerRadius * Math.sin(midAngleRad)
    };
    
    // Horizontal endpoint for label
    const horizontalEnd = {
      x: outerPoint.x + (midAngleRad > -Math.PI/2 && midAngleRad < Math.PI/2 ? 20 : -20),
      y: outerPoint.y
    };
    
    return { pieEdge, outerPoint, horizontalEnd };
  };

  const pieRadius = 120;
  const centerX = 200;
  const centerY = 150;
  const svgWidth = 400;
  const svgHeight = 300;

  return (
    <div className="bg-white rounded-2xl border border-gray-200/60 shadow-sm h-full flex flex-col">
      {/* Warning Banner - shown when using fallback parsing or failed */}
      {warning && (
        <div className={`px-4 py-3 border-b ${
          parsingMethod === 'failed' 
            ? 'bg-red-50 border-red-100' 
            : 'bg-amber-50 border-amber-100'
        }`}>
          <div className="flex items-start gap-3">
            <div className={`flex-shrink-0 mt-0.5 ${
              parsingMethod === 'failed' ? 'text-red-500' : 'text-amber-500'
            }`}>
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" 
                />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-sm font-medium ${
                parsingMethod === 'failed' ? 'text-red-800' : 'text-amber-800'
              }`}>
                {parsingMethod === 'failed' ? 'Parsing Error' : 'Accuracy Notice'}
              </p>
              <p className={`text-xs mt-0.5 ${
                parsingMethod === 'failed' ? 'text-red-600' : 'text-amber-600'
              }`}>
                {warning}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-100">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">Asset Allocation</h3>
            {asAtDate && (
              <p className="text-xs text-gray-400 mt-0.5">As at {asAtDate}</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-400 uppercase tracking-wider">Total Value</p>
            <p className="text-lg font-bold text-gray-900 tabular-nums">
              {formatCurrency(totalValue)}
            </p>
          </div>
        </div>
      </div>

      {/* Pie Chart and Legend Container */}
      <div className="p-6 flex-1 flex flex-col lg:flex-row gap-6 items-center">
        {/* Pie Chart with Labels */}
        <div className="relative flex-shrink-0">
          <svg 
            width={svgWidth} 
            height={svgHeight} 
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="overflow-visible"
          >
            {/* Pie segments */}
            {pieSegments.map((segment, i) => {
              if (segment.calculatedPercent <= 0) return null;
              
              // Handle case where one segment is 100%
              if (segment.calculatedPercent >= 99.9) {
                return (
                  <circle
                    key={i}
                    cx={centerX}
                    cy={centerY}
                    r={pieRadius}
                    fill={segment.color}
                    stroke="#fff"
                    strokeWidth="1"
                  />
                );
              }
              
              return (
                <path
                  key={i}
                  d={describeArc(centerX, centerY, pieRadius, segment.startAngle, segment.endAngle)}
                  fill={segment.color}
                  stroke="#fff"
                  strokeWidth="1"
                />
              );
            })}
            
            {/* Labels with callout lines */}
            {pieSegments.map((segment, i) => {
              if (segment.calculatedPercent <= 0) return null;
              
              const callout = getCalloutPoints(segment, pieRadius, pieRadius + 30, centerX, centerY);
              const isRightSide = segment.midAngle >= 0 && segment.midAngle <= 180;
              
              // Calculate text position
              const textX = callout.horizontalEnd.x + (isRightSide ? 5 : -5);
              const textAnchor = isRightSide ? 'start' : 'end';
              
              return (
                <g key={`label-${i}`}>
                  {/* Callout line */}
                  <polyline
                    points={`${callout.pieEdge.x},${callout.pieEdge.y} ${callout.outerPoint.x},${callout.outerPoint.y} ${callout.horizontalEnd.x},${callout.horizontalEnd.y}`}
                    fill="none"
                    stroke="#666"
                    strokeWidth="1"
                  />
                  
                  {/* Asset class name */}
                  <text
                    x={textX}
                    y={callout.horizontalEnd.y - 6}
                    textAnchor={textAnchor}
                    fill="#374151"
                    fontSize="11"
                    fontWeight="500"
                  >
                    {segment.name}
                  </text>
                  
                  {/* Value */}
                  <text
                    x={textX}
                    y={callout.horizontalEnd.y + 8}
                    textAnchor={textAnchor}
                    fill="#6b7280"
                    fontSize="10"
                  >
                    {formatCurrency(segment.value)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Legend with Percentages */}
        <div className="flex-1 min-w-0">
          <div className="space-y-2">
            {classesWithPercent.map((ac, i) => {
              const color = getColor(ac.name);
              
              return (
                <div key={i} className="flex items-center justify-between gap-4 py-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span 
                      className="w-3 h-3 rounded-sm flex-shrink-0" 
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-sm text-gray-700 truncate">{ac.name}</span>
                  </div>
                  <span className="text-sm font-semibold text-gray-900 tabular-nums flex-shrink-0">
                    {ac.calculatedPercent.toFixed(1)}%
                  </span>
                </div>
              );
            })}
          </div>
          
          {/* Total row */}
          <div className="mt-4 pt-3 border-t border-gray-200">
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-medium text-gray-700">Total:</span>
              <span className="text-sm font-bold text-gray-900 tabular-nums">100.0%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}